import React, { useEffect, useRef, useState } from 'react';
import { WALK_PLACES } from '../../data/walkPlaces';
import { resolveImageSrc } from '../../utils/publicUrl';

/**
 * The map: a pinned stage where scrolling floods the ship.
 *
 * Built on the Scrolltide scroll engine — one rAF loop, the section reads its
 * own pinned progress and writes styles straight onto its elements, so nothing
 * re-renders mid-scroll. The drawing is three plates at three depths (grid,
 * hull, water) that part as the visitor scrolls and lean with the pointer, and
 * the night runs across it: the water climbs the hull, each passenger's berth
 * lights in the hour their story reaches, and a readout names whoever has just
 * been reached.
 *
 * It is also the way around. Nobody should have to scroll past six strangers
 * to reach the one they came for: every berth is a button, and a click goes
 * straight to that station.
 */

/** Where each room sits on the blueprint, in % of the drawing. Bow is to the right. */
const PINS: Record<string, { x: number; y: number }> = {
  bridge: { x: 72, y: 52 },
  'writing-room': { x: 36, y: 57 },
  'crew-corridor': { x: 66, y: 67 },
  'promenade-suite': { x: 53, y: 57 },
  'third-class-berth': { x: 79, y: 72 },
  'first-class-lounge': { x: 46, y: 54 },
  'grand-staircase': { x: 57, y: 55 },
  'second-class-cabin': { x: 30, y: 63 },
  'smoking-room': { x: 34, y: 54 },
  'first-class-cabin': { x: 61, y: 58 },
};

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The stage holds the viewport for this many screens. */
const TRACK = 3.4;
/** Scroll spent arriving and leaving, so the flood has room to read. */
const WINDOW: [number, number] = [0.12, 0.88];

export const ShipMap: React.FC<{
  names: Record<number, string>;
  onGo: (episode: number) => void;
}> = ({ names, onGo }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const hullRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const readoutTime = useRef<HTMLSpanElement>(null);
  const readoutName = useRef<HTMLSpanElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const track = trackRef.current;
    if (!track) return;

    let raf = 0;
    let last = -1;
    let narrow = window.matchMedia('(max-width: 767px)').matches;
    let mx = 0;
    let my = 0;
    let reached = -1;

    const render = () => {
      raf = 0;
      const rect = track.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) return;
      const p = clamp(-rect.top / Math.max(1, rect.height - vh));
      if (Math.abs(p - last) < 0.0005 && !reduced) return;
      last = p;

      // the drawing opens: the plates part and lean
      const inAt = easeOutCubic(range(p, 0, 0.16));
      const depth = (el: HTMLElement | null, d: number) => {
        if (!el) return;
        el.style.transform =
          `translate3d(${mx * d * 1.6}%, ${(1 - inAt) * d * 6 + my * d * 0.9}%, 0) scale(${1 + d * 0.04 * inAt})`;
      };
      depth(gridRef.current, 0.3);
      // On a phone the whole hull across 375px is a thumbnail, so the drawing
      // is blown up and the ship pans past instead: bow to stern as you scroll.
      if (narrow && hullRef.current) {
        const pan = lerp(8, -58, easeOutCubic(range(p, 0.06, 0.94)));
        hullRef.current.style.transform =
          `translate3d(${pan + mx * 2}%, ${(1 - inAt) * 4}%, 0)`;
      } else {
        depth(hullRef.current, 1);
      }
      if (titleRef.current) {
        titleRef.current.style.opacity = String(inAt * (1 - range(p, 0.9, 1)));
        titleRef.current.style.transform = `translate3d(0, ${(1 - inAt) * 3}vh, 0)`;
      }

      // the night runs across the drawing
      const u = range(p, ...WINDOW);
      if (waterRef.current) {
        waterRef.current.style.height = `${6 + easeOutCubic(u) * 40}%`;
      }
      const lit = Math.floor(u * WALK_PLACES.length);
      WALK_PLACES.forEach((_, i) => {
        const el = pinRefs.current[i];
        if (!el) return;
        const on = i <= lit - 1;
        el.dataset.lit = on ? 'yes' : 'no';
        el.style.opacity = String(0.35 + (on ? 0.65 : 0) * 1);
      });
      if (lit !== reached) {
        reached = lit;
        const place = WALK_PLACES[clamp(lit - 1, 0, WALK_PLACES.length - 1)];
        if (readoutTime.current) readoutTime.current.textContent = lit > 0 ? place.time : '10 April 1912';
        if (readoutName.current) readoutName.current.textContent = lit > 0 ? names[place.episode] ?? '' : 'Southampton';
      }
    };

    const onScroll = () => {
      narrow = window.matchMedia('(max-width: 767px)').matches;
      if (!raf) raf = requestAnimationFrame(render);
    };
    const onMove = (e: PointerEvent) => {
      if (reduced) return;
      mx = (e.clientX / window.innerWidth - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
      onScroll();
    };

    render();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [names]);

  return (
    <section
      ref={trackRef}
      id="walk-map"
      aria-label="Map of the ship"
      style={{ height: `${TRACK * 100}svh` }}
      className="relative"
    >
      <div className="sticky top-0 flex h-screen items-center overflow-hidden bg-dark">
        {/* the grid the drawing is pinned to, furthest back */}
        <div
          ref={gridRef}
          aria-hidden
          className="absolute inset-0 will-change-transform"
          style={{
            backgroundImage:
              'linear-gradient(rgba(120,160,200,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(120,160,200,.07) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative mx-auto w-full max-w-6xl px-6">
          <div ref={titleRef} className="will-change-transform">
            <p className="text-center text-xs uppercase tracking-[0.42em] text-gold/80">Choose where to go</p>
            <h2 className="mt-3 text-center font-display text-2xl tracking-tight sm:text-3xl">
              Ten passengers, one ship
            </h2>
          </div>

          <div className="relative mt-10 overflow-hidden">
          <div ref={hullRef} className="relative w-[260%] will-change-transform md:w-full">
            <img
              src={resolveImageSrc('walk/layers/blueprint.webp')}
              alt="Cutaway drawing of the Titanic with a berth marked for every passenger"
              className="w-full select-none"
              draggable={false}
            />

            {/* the water, climbing the hull as the night goes on */}
            <div
              ref={waterRef}
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden"
              style={{ height: '6%' }}
            >
              <div className="absolute inset-0 bg-[rgba(8,26,40,.62)]" />
              <div className="absolute inset-x-0 top-0 h-px bg-gold/60" />
            </div>

            {WALK_PLACES.map((place, i) => {
              const pin = PINS[place.id] ?? { x: 50, y: 55 };
              const open = hover === place.episode;
              return (
                <button
                  key={place.episode}
                  ref={(el) => {
                    pinRefs.current[i] = el;
                  }}
                  type="button"
                  data-lit="no"
                  onClick={() => onGo(place.episode)}
                  onPointerEnter={() => setHover(place.episode)}
                  onPointerLeave={() => setHover((h) => (h === place.episode ? null : h))}
                  onFocus={() => setHover(place.episode)}
                  onBlur={() => setHover((h) => (h === place.episode ? null : h))}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500"
                  style={{ left: `${pin.x}%`, top: `${pin.y}%`, opacity: 0.35 }}
                  aria-label={`${names[place.episode] ?? ''}, ${place.where}, ${place.time}`}
                >
                  <span className="relative flex h-4 w-4 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-gold/30 opacity-0 group-data-[lit=yes]:opacity-100 group-hover:animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-bone/40 ring-2 ring-dark transition-colors group-data-[lit=yes]:bg-gold group-hover:bg-gold" />
                  </span>
                  <span
                    className={`pointer-events-none absolute left-1/2 top-5 w-max max-w-[13rem] -translate-x-1/2 rounded-md border border-bone/15 bg-dark/95 px-3 py-2 text-left transition ${
                      open ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    <span className="block text-[10px] uppercase tracking-[0.28em] text-gold/80">
                      {String(place.episode).padStart(2, '0')} · {place.time}
                    </span>
                    <span className="mt-0.5 block text-sm text-bone">{names[place.episode]}</span>
                    <span className="mt-0.5 block text-[11px] text-bone/50">{place.where}</span>
                  </span>
                </button>
              );
            })}
          </div>
          </div>

          {/* where the night stands, read off the drawing */}
          <p className="mt-7 text-center font-mono text-[11px] uppercase tracking-[0.3em] text-bone/45">
            <span ref={readoutTime}>10 April 1912</span>
            <span className="mx-3 text-bone/25">·</span>
            <span ref={readoutName} className="text-bone/70">Southampton</span>
          </p>
          <p className="mt-3 text-center text-[11px] uppercase tracking-[0.3em] text-bone/35">
            Pick a berth, or keep scrolling — the night goes on either way
          </p>
        </div>
      </div>
    </section>
  );
};
