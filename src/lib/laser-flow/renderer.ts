import { VERTEX, FRAGMENT } from './shaders';

// Native Astro adapter for the user-supplied React Bits LaserFlow.
// Keep the optical shader; limit this adapter to the site's ambient background.
export interface LaserSettings {
  dark: boolean;
  paused: boolean;
  reduced: boolean;
  compact: boolean;
}

const TINTS = [[0, 1], [-11.5, .77], [9.5, .95], [-53.5, .79], [39.5, .77], [16, .81], [-16.3, .92], [13.3, .96], [3, 1.01], [1, .68], [1, 1.15], [142.5, .51], [113.6, .28], [-7.5, .13], [-2.7, .32], [7.5, .81]];
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function palette(dark: boolean) {
  return new Float32Array(TINTS.flatMap(([shift, strength]) => {
    const hue = (((258 + shift) % 360 + 360) % 360) / 60;
    const saturation = clamp((dark ? .48 : .64) * strength, 0, 1);
    const x = saturation * (1 - Math.abs(hue % 2 - 1));
    const colors = hue < 1 ? [saturation, x, 0] : hue < 2 ? [x, saturation, 0] : hue < 3 ? [0, saturation, x] : hue < 4 ? [0, x, saturation] : hue < 5 ? [x, 0, saturation] : [saturation, 0, x];
    return colors.map(value => value + 1 - saturation);
  }));
}

export function createLaserFlow(canvas: HTMLCanvasElement, readSettings: () => LaserSettings, onReady: (ready: boolean) => void) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const release = () => { if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext(); };

  function compile(type: number, source: string) {
    const shader = gl!.createShader(type);
    if (shader) { gl!.shaderSource(shader, source); gl!.compileShader(shader); }
    return shader;
  }
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) {
    gl.deleteShader(vertex); gl.deleteShader(fragment); gl.deleteProgram(program);
    release();
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const buffer = gl.createBuffer();
  const vao = gl.createVertexArray();
  const texture = gl.createTexture();
  if (!buffer || !vao || !texture) {
    gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); gl.deleteTexture(texture); gl.deleteProgram(program);
    release();
    return null;
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  let ready = false;
  let alive = true;
  let visible = true;
  let frameId = 0;
  let last = 0;
  let time = 0;
  let intro = 0;
  let width = 1;
  let height = 1;
  let ratio = 1;
  let dirty = true;
  let previousDark: boolean | undefined;
  let pointerX = 0;
  let pointerY = 0;
  let pointerInside = false;
  let lensStrength = 0;

  const initialize = () => {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    for (const name of ['uResolution', 'uDpr', 'uScale', 'uTime', 'uBeamX', 'uSurface', 'uRadius', 'uIntro', 'uPour', 'uRun', 'uLens', 'uReveal', 'uRevealMap', 'uRevealInfo', 'uAtmosphere', 'uAmount', 'uShape', 'uExtra', 'uTheme', 'uTint']) {
      uniforms[name] = gl.getUniformLocation(program, name);
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    ready = true;
    return true;
  };

  const measure = (settings: LaserSettings) => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const maxPixels = settings.compact ? 600_000 : 1_600_000;
    ratio = Math.min(window.devicePixelRatio || 1, settings.compact ? 1 : 1.5, 1920 / Math.max(width, height), Math.sqrt(maxPixels / (width * height)));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    ratio = canvas.width / width;
    dirty = false;
  };

  const draw = (settings: LaserSettings) => {
    if (dirty) measure(settings);
    const scale = Math.max(.2, Math.min(width / 585, height / 507));
    const beamX = width * (settings.compact ? .84 : .82);
    const surfaceY = height * (settings.compact ? .42 : .52);
    const left = width * .16;
    const right = width * .94;
    const radius = 16 * scale;
    const startY = -.15 * height;
    const span = surfaceY - startY + .3 * height;
    const settled = intro >= 5;
    const front = settled ? surfaceY + .3 * height : startY + span * Math.pow(clamp(intro / 1.25, 0, 1), 1.3);
    const impact = 1.25 * Math.pow((surfaceY - startY) / span, 1 / 1.3);
    const tau = Math.max(0, intro - impact);
    const bloom = settled ? 1 : 1 - Math.exp(-5 * tau);
    const runRange = 1.5 * 250 * 1.3 + 80;
    const runFront = settled ? 100000 : tau <= 0 ? -40 : runRange * (1 - Math.exp(-1.15 * tau));
    const pour = (reach: number) => {
      if (settled) return [1000, 1];
      const target = Math.min(reach, runRange * .97);
      const elapsed = tau + Math.log(1 - target / runRange) / 1.15;
      const ease = clamp((elapsed + .15) / .8, 0, 1);
      return [elapsed <= 0 ? runFront - target : 1.15 * (runRange - target) * elapsed + 260 * elapsed * elapsed, ease * ease * (3 - 2 * ease)];
    };
    const [frontL, fillL] = pour((beamX - left) / scale);
    const [frontR, fillR] = pour((right - beamX) / scale);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    if (settings.dark !== previousDark) {
      gl.uniform3fv(uniforms.uTint, palette(settings.dark));
      previousDark = settings.dark;
    }
    gl.uniform2f(uniforms.uResolution, width, height);
    gl.uniform1f(uniforms.uDpr, ratio);
    gl.uniform1f(uniforms.uScale, scale);
    gl.uniform1f(uniforms.uTime, time);
    gl.uniform1f(uniforms.uBeamX, beamX);
    gl.uniform4f(uniforms.uSurface, left, surfaceY, right, height * 3);
    gl.uniform1f(uniforms.uRadius, radius);
    gl.uniform3f(uniforms.uIntro, front, bloom, 0);
    gl.uniform4f(uniforms.uPour, frontL, frontR, fillL, fillR);
    gl.uniform2f(uniforms.uRun, runFront, 0);
    gl.uniform4f(uniforms.uLens, pointerX, pointerY, 95 * scale, lensStrength);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniforms.uReveal, 0);
    gl.uniform4f(uniforms.uRevealMap, 1, 1, 0, 0);
    gl.uniform2f(uniforms.uRevealInfo, 1, 0);
    gl.uniform1f(uniforms.uAtmosphere, settled ? 1 : .3 + .7 * bloom);
    gl.uniform4f(uniforms.uAmount, settings.dark ? 1.3 : 1.5, settings.compact ? .06 : .16, settings.compact ? .2 : .55, .9);
    gl.uniform4f(uniforms.uShape, 1.1, 1.25, 1.5, .7);
    gl.uniform4f(uniforms.uExtra, .45, .18, 56.27, 21.09);
    gl.uniform1f(uniforms.uTheme, settings.dark ? 0 : 1);
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    onReady(true);
  };

  const frame = (now: number) => {
    frameId = 0;
    if (!alive || !visible || document.hidden || gl.isContextLost()) return;
    if (!ready) {
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) { wake(); return; }
      if (!initialize()) { dispose(true); return; }
    }
    const settings = readSettings();
    const still = settings.paused || settings.reduced;
    // 30 fps is sufficient for a slow ambient effect, including high-refresh screens.
    if (!dirty && !still && last && now - last < 1000 / 30) { wake(); return; }
    const dt = last ? Math.min(.08, (now - last) / 1000) : 1 / 30;
    last = now;
    if (still) { intro = 5; lensStrength = 0; }
    else { time += dt * .65; intro = Math.min(5, intro + dt); }
    const active = !still && !settings.compact && pointerInside;
    lensStrength += ((active ? .65 : 0) - lensStrength) * (1 - Math.exp(-dt / .35));
    draw(settings);
    if (!still) wake();
    else last = 0;
  };
  const wake = () => {
    if (alive && visible && !document.hidden && !frameId && !gl.isContextLost()) frameId = requestAnimationFrame(frame);
  };
  const update = () => { dirty = true; wake(); };
  const visibility = () => {
    cancelAnimationFrame(frameId); frameId = 0; last = 0;
    wake();
  };
  const move = (event: PointerEvent) => {
    if (readSettings().paused || readSettings().reduced || event.pointerType === 'touch') return;
    pointerX = event.clientX; pointerY = event.clientY; pointerInside = true;
  };
  const leave = () => { pointerInside = false; };
  const lost = (event: Event) => { event.preventDefault(); onReady(false); cancelAnimationFrame(frameId); frameId = 0; };
  const resize = new ResizeObserver(update);
  resize.observe(canvas);
  const intersection = new IntersectionObserver(entries => { visible = entries.some(entry => entry.isIntersecting); visibility(); });
  intersection.observe(canvas);
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('pointermove', move, { passive: true });
  document.documentElement.addEventListener('pointerleave', leave);
  canvas.addEventListener('webglcontextlost', lost);

  const dispose = (releaseContext = false) => {
    if (!alive) { if (releaseContext) release(); return; }
    alive = false;
    cancelAnimationFrame(frameId);
    resize.disconnect(); intersection.disconnect();
    document.removeEventListener('visibilitychange', visibility);
    window.removeEventListener('pointermove', move);
    document.documentElement.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('webglcontextlost', lost);
    gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteVertexArray(vao); gl.deleteProgram(program);
    if (releaseContext) release();
    onReady(false);
  };
  wake();
  return { update, dispose };
}
