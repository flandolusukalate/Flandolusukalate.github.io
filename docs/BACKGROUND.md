# LaserFlow background

The public website uses the LaserFlow shader supplied by the owner from React Bits. It is adapted to Astro's custom-element lifecycle without adding a React runtime. The Writing Desk is separate and unchanged.

- `src/components/LaserBackground.astro`: background placement, reading-page opacity, localized pause/play control, theme and motion preferences, route cleanup.
- `src/lib/laser-flow/renderer.ts`: WebGL setup, silver/lilac palette, beam placement, rendering budget and resource cleanup.
- `src/lib/laser-flow/shaders.ts`: supplied LaserFlow optical shader. Attribution and the upstream license are in `THIRD_PARTY_NOTICES.md`.

The beam lands on a virtual surface at 82% across / 52% down the desktop viewport (84% / 42% on phones). It sits behind content and cannot intercept clicks. Interior page headers use this background; the homepage keeps its dragon illustration and scroll opening.

The animation renders at no more than 30 fps and caps the buffer at 1.6 million pixels on desktop, 600,000 on phones, and 1,920 pixels on its longest side. It stops in hidden tabs and when offscreen. Article and project detail pages render a dimmed still frame. `prefers-reduced-motion` also renders a still frame and responds to preference changes immediately.

The pause button remembers the visitor's choice in `flandolu-background-paused` local storage. If storage is unavailable it still works for the current page. WebGL unavailability, context loss or shader failure leaves a CSS light fallback. Astro route changes dispose listeners, observers, buffers and the old graphics context; a restored context is initialized again.

The effect and its assets are local. It sends no content or credentials to an external service.
