import React, { useEffect, useRef } from 'react';
import { resolveImageSrc } from '../../utils/publicUrl';

/* Scene 01 of the walk-through: the approach.
   A layered stage (pattern from Scrolltide's SELENE hero): one render cut into
   a sea/sky layer and the ship, pinned for a few screens. Scrolling flies the
   camera toward the hull; near layers move faster than far ones.

   PROTOTYPE: the layers are cut from the hero still (public/walk/layers) — a
   stand-in. The real walk-through (decks, cabins, restaurant) needs its own
   renders, each cut into layers the same way. */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => t * t * (3 - 2 * t);

// Where the hull sits in the picture, as the zoom's focal point.
const ORIGIN = '66% 62%';

export const ApproachScene: React.FC = () => {
  const stageRef = useRef<HTMLElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const shipRef = useRef<HTMLDivElement>(null);
  const mistRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const doorRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let target = 0;
    let shown = 0;
    let raf = 0;

    const read = () => {
      const rect = stage.getBoundingClientRect();
      target = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight));
    };

    const paint = (p: number, now: number) => {
      const zoom = easeInOut(range(p, 0, 0.85));
      const doom = range(p, 0.6, 1); // 0 = calm; rises toward the end of the scene

      // One camera move for both picture layers. They must share it exactly:
      // the sea layer still contains the ship (this is a stand-in cut from a
      // single still), so any difference in scale would show a ghost hull.
      // True depth between layers needs renders where the far layer is clean.
      const cam = `translate3d(0, ${lerp(0, -3, zoom)}vh, 0) scale(${lerp(1.04, 1.32, zoom)}) rotate(${-doom * 1.4}deg)`;
      if (bgRef.current) bgRef.current.style.transform = cam;
      if (shipRef.current) {
        shipRef.current.style.transform = cam;
        // The lights falter as the scene darkens — the ship layer alone, so it's visible.
        const f = Math.sin(now / 90) * Math.sin(now / 370);
        shipRef.current.style.filter = doom > 0.01 ? `brightness(${1 - doom * 0.22 * Math.max(0, f)})` : '';
      }
      if (mistRef.current) {
        mistRef.current.style.transform = `translate3d(${lerp(-4, 8, p)}vw, 0, 0)`;
        mistRef.current.style.opacity = String(lerp(0.55, 0.9, doom));
      }

      // copy
      const tOut = range(p, 0.1, 0.3);
      if (titleRef.current) {
        titleRef.current.style.opacity = String(1 - tOut);
        titleRef.current.style.transform = `translate3d(0, ${-tOut * 6}vh, 0)`;
      }
      if (hintRef.current) hintRef.current.style.opacity = String(1 - range(p, 0.02, 0.1));

      // fade to the dark "doorway" at the end — where the next scene will begin
      const dim = easeInOut(range(p, 0.72, 0.95));
      if (dimRef.current) dimRef.current.style.opacity = String(dim);
      const dIn = easeOutCubic(range(p, 0.84, 0.97));
      if (doorRef.current) {
        doorRef.current.style.opacity = String(dIn);
        doorRef.current.style.transform = `translate3d(0, ${lerp(3, 0, dIn)}vh, 0)`;
      }
    };

    const tick = () => {
      read();
      shown = reduced ? target : shown + (target - shown) * 0.12;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      paint(shown, performance.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const crop: React.CSSProperties = { objectPosition: '66% 50%' };

  return (
    <section ref={stageRef} className="relative bg-dark" style={{ height: '420svh' }} aria-label="Scene 1: the approach">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* far: sea and sky */}
        <div ref={bgRef} className="absolute inset-0 will-change-transform" style={{ transformOrigin: ORIGIN }}>
          <img
            src={resolveImageSrc('walk/layers/bg.webp')}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover"
            style={crop}
          />
        </div>

        {/* drifting mist between the sea and the ship */}
        <div
          ref={mistRef}
          className="absolute -inset-x-[10%] inset-y-0 pointer-events-none will-change-transform"
          style={{
            background:
              'radial-gradient(60% 18% at 30% 72%, rgb(150 175 195 / 0.16), transparent 70%), radial-gradient(50% 14% at 75% 78%, rgb(150 175 195 / 0.12), transparent 70%)',
          }}
          aria-hidden="true"
        />

        {/* near: the ship, cut from the same render */}
        <div ref={shipRef} className="absolute inset-0 will-change-transform" style={{ transformOrigin: ORIGIN }}>
          <img
            src={resolveImageSrc('walk/layers/ship.webp')}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover"
            style={crop}
          />
        </div>

        {/* legibility scrim for the title */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgb(var(--color-dark) / 0.75) 0%, rgb(var(--color-dark) / 0.25) 45%, transparent 70%), linear-gradient(180deg, transparent 60%, rgb(var(--color-dark) / 0.7) 100%)',
          }}
          aria-hidden="true"
        />

        <div ref={titleRef} className="absolute left-0 right-0 top-[26%] px-5 sm:px-8 pointer-events-none">
          <div className="max-w-6xl mx-auto">
            <span className="slate-label">Scene 01 · The approach</span>
            <h2 className="mt-3 text-4xl sm:text-5xl lg:text-6xl font-heading font-semibold uppercase text-bone leading-[1.02] max-w-xl">
              Come <span className="text-accent">aboard</span>
            </h2>
            <p className="mt-4 max-w-md text-ash">Ten passengers. One ship. Walk it before it's gone.</p>
          </div>
        </div>

        <div
          ref={hintRef}
          className="absolute bottom-8 left-0 right-0 text-center timecode text-[11px] uppercase tracking-[0.2em] text-ash pointer-events-none"
        >
          Scroll to approach
        </div>

        <div ref={dimRef} className="absolute inset-0 bg-dark pointer-events-none" style={{ opacity: 0 }} aria-hidden="true" />

        <div
          ref={doorRef}
          className="absolute inset-0 flex items-center justify-center px-5 text-center pointer-events-none"
          style={{ opacity: 0 }}
        >
          <div>
            <span className="slate-label">Next</span>
            <p className="mt-3 text-2xl sm:text-3xl font-heading uppercase text-bone">First-class deck</p>
            <p className="mt-2 text-ash text-sm">Scene 02 is in production.</p>
          </div>
        </div>
      </div>
    </section>
  );
};
