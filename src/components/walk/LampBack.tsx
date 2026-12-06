import { forwardRef } from 'react';

/* The tap on the desk lamp that leads back to the ship. The lamp hangs at this spot of the desk
   photo (2752 x 1536); the parent places the button on screen as the photo moves. */
export const LAMP = { x: 1380, y: 372 };

export const LampBack = forwardRef<HTMLButtonElement, { onTap?: () => void; active?: boolean }>(({ onTap, active = true }, ref) => (
  <button
    ref={ref}
    type="button"
    onClick={onTap}
    className="absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none"
    style={{ opacity: active ? 1 : 0, pointerEvents: active ? 'auto' : 'none' }}
    aria-label="Back to the ship"
    tabIndex={active ? 0 : -1}
  >
    <span className="relative flex items-center justify-center w-16 h-16">
      <span className="absolute inset-0 rounded-full border border-bone/60 animate-ping" />
      <span className="absolute inset-2 rounded-full border border-accent bg-dark/30 backdrop-blur-sm transition-colors group-hover:bg-accent/30 group-focus-visible:bg-accent/30" />
      <span className="relative w-2 h-2 rounded-full bg-accent" />
    </span>
    <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap timecode text-xs uppercase tracking-[0.2em] text-bone drop-shadow-[0_1px_8px_rgb(0_0_0/0.9)]">
      Back to the ship
    </span>
  </button>
));
LampBack.displayName = 'LampBack';
