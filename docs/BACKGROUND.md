# LaserFlow background

The public website uses the LaserFlow shader supplied by the owner from React Bits. It is adapted to Astro's custom-element lifecycle without adding a React runtime. The Writing Desk is separate and unchanged.

- `src/components/LaserBackground.astro`: background placement, reading-page opacity, localized pause/play control, theme and motion preferences, route cleanup.
- `src/lib/laser-flow/renderer.ts`: WebGL setup, silver/lilac palette, beam placement, rendering budget and resource cleanup.
- `src/lib/laser-flow/shaders.ts`: adapted LaserFlow optical shader. Attribution and the upstream license are in `THIRD_PARTY_NOTICES.md`.

The homepage and interior pages share a single fixed viewport canvas with the same palette, beam, particles, timing and fallback. Its soft focus is at 82% across and 52% down the viewport on desktop, or 84% across and 42% down on phones. The light fades continuously through the focus and at the bottom edge.

On both language versions of the homepage, the illustration and the notebook's paper background paint behind the light. Headings, buttons and cards paint above it. The illustration and its copy share the same opening animation while the beam stays in place as the reader scrolls.

The animation renders at no more than 30 fps and caps the buffer at 1.6 million pixels on desktop, 600,000 on phones, and 1,920 pixels on its longest side. It stops in hidden tabs and when offscreen. Article and project detail pages render a dimmed still frame. `prefers-reduced-motion` also renders a still frame and responds to preference changes immediately.

The pause button remembers the visitor's choice in `flandolu-background-paused` local storage. If storage is unavailable it still works for the current page. WebGL unavailability, context loss or shader failure leaves a CSS light fallback. Astro route changes dispose listeners, observers, buffers and the old graphics context; a restored context is initialized again.

The effect and its assets are local. It sends no content or credentials to an external service.

## Pointer target frame

`src/components/TargetFrame.astro` keeps only the four-corner lock from the supplied React Bits Crosshair reference, using the site's theme-aware lilac color. There are no viewport axes, coordinate/dimension labels, click pulses or cursor replacement. Links, enabled buttons and explicit `[data-crosshair-target]` elements receive the frame; it does not capture input or replace keyboard focus outlines. Touch/coarse-pointer devices hide it, and reduced motion snaps directly to targets. Updates run on pointer/scroll/resize events and briefly while a target's existing hover transform settles, with no permanent rendering loop. Astro navigation removes listeners, the resize observer and any pending animation frame.

Check a navigation link, card and icon button in both themes; only four short corners should appear, six pixels outside the target. Move to empty space and use Tab: the decoration must disappear. Scroll beneath a stationary pointer and change routes: the frame must track the current target without leaving stale corners behind.

Pause the background and compare home and the blog index at the same viewport size and theme. Check that the beam stays at the same position over the opening illustration and as the notebook scrolls into view. At the bottom of the dark blog index, check for a smooth glow with no hard rectangular edge. Home → blog → home navigation should leave one canvas inside `laser-background` and retain the pause preference. Check both languages, desktop and phone layouts, and light and dark themes.
