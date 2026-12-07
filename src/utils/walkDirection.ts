/**
 * Which way the visitor last moved through the page. The walk plays its arrival animations (words typing,
 * things rising in) only when the visitor comes down into a scene; coming back up, the scene is already
 * complete — so each scene asks, as it begins to hold the screen, whether it was entered from below.
 * Registered at import, so it has seen a scroll before any scene reacts to it.
 */
let last = typeof window === 'undefined' ? 0 : window.scrollY;
let up = false;

if (typeof window !== 'undefined') {
  window.addEventListener(
    'scroll',
    () => {
      const y = window.scrollY;
      if (y !== last) up = y < last;
      last = y;
    },
    { passive: true },
  );
}

/** True when the page was last moving up. */
export const movingUp = () => up;
