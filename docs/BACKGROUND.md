# LaserFlow background

The public website uses the LaserFlow shader supplied by the owner from React Bits. It is adapted to Astro's custom-element lifecycle without adding a React runtime. The Writing Desk is separate and unchanged.

- `src/components/LaserBackground.astro`: background placement, reading-page opacity, localized pause/play control, theme and motion preferences, route cleanup.
- `src/lib/laser-flow/renderer.ts`: WebGL setup, silver/lilac palette, beam placement, rendering budget and resource cleanup.
- `src/lib/laser-flow/shaders.ts`: adapted LaserFlow optical shader. Attribution and the upstream license are in `THIRD_PARTY_NOTICES.md`.

Interior pages place the beam's soft focus at 82% across / 52% down the viewport (84% / 42% on phones). The original rounded-card distance field, occlusion and corner spill have been removed: they produced a hard dark rectangle on otherwise empty areas. Light now dissolves on both sides of its focus and fades before the canvas edge.

On the homepage, the same single canvas moves into the illustration's `data-laser-home` host, beneath the existing text protection gradient. Its focus is at 64% across / 60% down the artwork (50% / 60% on phones), near the book and away from the face. Colored light is used over the already luminous image in both themes. It follows the illustration's clip and scroll opening. The pause control remains outside the clipped hero. Cleanup returns the owned scene to its component before any reconnection; there is never a second homepage canvas.

The animation renders at no more than 30 fps and caps the buffer at 1.6 million pixels on desktop, 600,000 on phones, and 1,920 pixels on its longest side. It stops in hidden tabs and when offscreen. Article and project detail pages render a dimmed still frame. `prefers-reduced-motion` also renders a still frame and responds to preference changes immediately.

The pause button remembers the visitor's choice in `flandolu-background-paused` local storage. If storage is unavailable it still works for the current page. WebGL unavailability, context loss or shader failure leaves a CSS light fallback. Astro route changes dispose listeners, observers, buffers and the old graphics context; a restored context is initialized again.

The effect and its assets are local. It sends no content or credentials to an external service.

## Pointer target frame

`src/components/TargetFrame.astro` keeps only the four-corner lock from the supplied React Bits Crosshair reference, using the site's theme-aware lilac color. There are no viewport axes, coordinate/dimension labels, click pulses or cursor replacement. Links, enabled buttons and explicit `[data-crosshair-target]` elements receive the frame; it does not capture input or replace keyboard focus outlines. Touch/coarse-pointer devices hide it, and reduced motion snaps directly to targets. Updates run on pointer/scroll/resize events and briefly while a target's existing hover transform settles, with no permanent rendering loop. Astro navigation removes listeners, the resize observer and any pending animation frame.

Check a navigation link, card and icon button in both themes; only four short corners should appear, six pixels outside the target. Move to empty space and use Tab: the decoration must disappear. Scroll beneath a stationary pointer and change routes: the frame must track the current target without leaving stale corners behind.

Visual regression check: pause the animation, scroll the dark blog index to the bottom, and inspect the empty area around the beam's focus. There must be no straight horizontal cut or rounded dark corner. Also verify home → blog → home client navigation leaves exactly one `.laser-canvas`, that `.laser-scene[data-ready]` is present in the correct host, and that the pause button remains reachable after scrolling. Check desktop and phone layouts in both themes.
