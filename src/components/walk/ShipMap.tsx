import React, { useEffect, useRef, useState } from 'react';
import { WALK_PLACES } from '../../data/walkPlaces';
import { resolveImageSrc } from '../../utils/publicUrl';

/**
 * The map of the ship: where the visitor chooses who to visit next.
 *
 * The walk is linear if you simply keep scrolling, but nobody should have to
 * scroll past six strangers to reach the one they came for. This is a cutaway
 * of the Titanic with a berth marked for every passenger: hover reads the name
 * and the hour, a click goes to them. The water line on the drawing stands
 * where the night stands — it rises as the visitor gets further through the
 * voyage, so the map is also a clock.
 */

/** Where each room sits on the blueprint, in % of the drawing. Bow is to the right. */
const PINS: Record<string, { x: number; y: number }> = {
  bridge: { x: 72, y: 52 },
  restaurant: { x: 36, y: 57 },
  'writing-room': { x: 36, y: 57 },
  'crew-corridor': { x: 66, y: 67 },
  'promenade-suite': { x: 53, y: 57 },
  'third-class-berth': { x: 79, y: 72 },
  'first-class-lounge': { x: 46, y: 54 },
  'grand-staircase': { x: 57, y: 55 },
  'second-class-cabin': { x: 30, y: 63 },
  'smoking-room': { x: 34, y: 54 },
  'boat-deck': { x: 34, y: 54 },
  'first-class-cabin': { x: 61, y: 58 },
};

export const ShipMap: React.FC<{
  names: Record<number, string>;
  /** How far through the voyage the visitor has gone, 0–1: the water on the drawing. */
  progress: number;
  onGo: (episode: number) => void;
}> = ({ names, progress, onGo }) => {
  const [hover, setHover] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      setTilt({ x: (e.clientX / window.innerWidth - 0.5) * 2, y: (e.clientY / window.innerHeight - 0.5) * 2 });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return (
    <section
      aria-label="Map of the ship"
      id="walk-map"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-dark py-20"
    >
      <div className="relative w-full max-w-6xl px-6">
        <p className="text-center text-xs uppercase tracking-[0.42em] text-gold/80">Choose where to go</p>
        <h2 className="mt-3 text-center font-display text-2xl tracking-tight sm:text-3xl">
          Ten passengers, one ship
        </h2>

        <div
          ref={wrapRef}
          className="relative mt-10"
          style={{
            transform: `perspective(1400px) rotateY(${tilt.x * 2.5}deg) rotateX(${-tilt.y * 1.6}deg)`,
            transition: 'transform .25s ease-out',
          }}
        >
          <img
            src={resolveImageSrc('walk/layers/blueprint.webp')}
            alt="Cutaway drawing of the Titanic"
            className="w-full select-none"
            draggable={false}
          />

          {/* the night, read off the drawing: the water stands where the voyage stands */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden transition-[height] duration-700"
            style={{ height: `${10 + progress * 32}%` }}
          >
            <div className="absolute inset-0 bg-[rgba(10,30,45,.55)] backdrop-blur-[1px]" />
            <div className="absolute inset-x-0 top-0 h-px bg-gold/50" />
          </div>

          {WALK_PLACES.map((place) => {
            const pin = PINS[place.id] ?? { x: 50, y: 55 };
            const open = hover === place.episode;
            return (
              <button
                key={place.episode}
                type="button"
                onClick={() => onGo(place.episode)}
                onPointerEnter={() => setHover(place.episode)}
                onPointerLeave={() => setHover((h) => (h === place.episode ? null : h))}
                onFocus={() => setHover(place.episode)}
                onBlur={() => setHover((h) => (h === place.episode ? null : h))}
                className="group absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                aria-label={`${names[place.episode] ?? ''}, ${place.where}`}
              >
                <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-gold/35 group-hover:animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-gold ring-2 ring-dark" />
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

        <p className="mt-8 text-center text-[11px] uppercase tracking-[0.3em] text-bone/40">
          Or keep scrolling — the night goes on either way
        </p>
      </div>
    </section>
  );
};
