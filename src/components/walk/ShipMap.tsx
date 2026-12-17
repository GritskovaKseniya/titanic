import React, { useEffect, useRef, useState } from 'react';
import { Anchor } from 'lucide-react';
import { WALK_PLACES, placeName, placeTime } from '../../data/walkPlaces';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveImageSrc } from '../../utils/publicUrl';
import { createSmoother } from '../../utils/smoothScroll';
import { Typed } from './Typed';
import { movingUp } from '../../utils/walkDirection';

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
export const PINS: Record<string, { x: number; y: number }> = {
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

/** The order a block arrives in: its delay, in ms. */
/** Where the crew's marker sits on the drawing, in % of it: the bow, where the anchor hangs. */
export const TEAM_PIN = { x: 87, y: 53 };

const d = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * The flood, held at every berth: it climbs for the first part of each
 * passenger's stretch and then stands still while that berth is lit, so the
 * water never slides past the one the visitor is reading.
 */
function stepped(u: number, n: number): number {
  const x = clamp(u) * n;
  const i = Math.min(n - 1, Math.floor(x));
  const rise = 0.55; // of each stretch spent climbing; the rest holds
  return (i + Math.min(1, (x - i) / rise)) / n;
}

/** The stage holds the viewport for this many screens. */
const TRACK = 3.4;
/** Scroll spent arriving and leaving, so the flood has room to read. */
const WINDOW: [number, number] = [0.12, 0.88];

/**
 * Scroll to the map as it stands the moment the berth at `index` has just
 * lit (its name in the readout, its pin gold, the water at that hour). With no
 * index — the crew, after the tenth — the whole night has run.
 */
export function mapScrollTop(index: number | null): number | null {
  const el = document.getElementById('walk-map');
  if (!el) return null;
  const n = WALK_PLACES.length;
  const u = index === null ? 1 : Math.min(1, (index + 1.5) / n);
  const p = WINDOW[0] + u * (WINDOW[1] - WINDOW[0]);
  return el.getBoundingClientRect().top + window.scrollY + p * (el.offsetHeight - window.innerHeight);
}

export function jumpToMap(index: number | null) {
  const top = mapScrollTop(index);
  if (top !== null) window.scrollTo({ top, behavior: 'instant' });
}

export const ShipMap: React.FC<{
  names: Record<number, string>;
  onGo: (episode: number) => void;
  /** The way on to the people who made the series; its label. */
  team?: { label: string; onGo: () => void };
}> = ({ names, onGo, team }) => {
  const { t } = useLanguage();
  const w = t.walk;
  const wordsRef = useRef(w);
  wordsRef.current = w;
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<HTMLDivElement>(null);
  const pinRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const readoutTime = useRef<HTMLSpanElement>(null);
  const readoutName = useRef<HTMLSpanElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [here, setHere] = useState(false);
  const [instant, setInstant] = useState(false);
  const hereRef = useRef(false);
  const hullRef = useRef<HTMLDivElement>(null);
  const keyPosRef = useRef<HTMLDivElement>(null);
  const keyLineRef = useRef<HTMLSpanElement>(null);
  const keyWordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const track = trackRef.current;
    if (!track) return;

    let raf = 0;
    let reached = -1;
    let narrow = window.matchMedia('(max-width: 767px)').matches;

    // the night runs across the drawing; it glides with the scroll instead of stepping
    const smooth = createSmoother((p) => {
      // On a phone the whole hull across 375px is a thumbnail, so the drawing is blown up and the ship
      // pans past instead: bow to stern as the night goes on.
      if (hullRef.current) {
        hullRef.current.style.transform = narrow ? `translate3d(${lerp(8, -58, easeOutCubic(range(p, 0.06, 0.94)))}%, 0, 0)` : '';
      }
      const u = range(p, ...WINDOW);
      // the water rises between berths and holds at each one while it is lit:
      // nobody has to race the tide to pick where to go
      const uw = stepped(u, WALK_PLACES.length);
      if (waterRef.current) {
        waterRef.current.style.height = `${6 + easeOutCubic(uw) * 40}%`;
      }
      // the key to the water line rides up with the water for a stretch, thinning out until it is gone
      const water = 6 + easeOutCubic(uw) * 40;
      if (keyPosRef.current) keyPosRef.current.style.bottom = `${water}%`;
      // it evaporates in order, as on the hero scenes: the line first, then the words one after another
      {
        const gone = clamp((u - 0.02) / 0.34, 0, 1);
        const line = keyLineRef.current;
        if (line) line.style.opacity = String(1 - clamp(gone / 0.35, 0, 1));
        const ws = keyWordRefs.current;
        ws.forEach((el, k) => {
          if (!el) return;
          const a = clamp((gone - 0.15 - (k * 0.5) / Math.max(1, ws.length)) / 0.35, 0, 1);
          el.style.opacity = String(1 - a);
          el.style.transform = a > 0 ? `translateY(${(-a * 7).toFixed(1)}px)` : '';
        });
      }
      const lit = Math.floor(u * WALK_PLACES.length);
      WALK_PLACES.forEach((_, i) => {
        const el = pinRefs.current[i];
        if (!el) return;
        el.dataset.lit = i <= lit - 1 ? 'yes' : 'no';
      });
      if (lit !== reached) {
        reached = lit;
        const place = WALK_PLACES[clamp(lit - 1, 0, WALK_PLACES.length - 1)];
        if (readoutTime.current) readoutTime.current.textContent = lit > 0 ? placeTime(place, wordsRef.current) : wordsRef.current.startDate;
        // the name belongs to the card the pointer opens; down here it is the state of the ship
        if (readoutName.current)
          readoutName.current.textContent =
            lit > 0 ? wordsRef.current.tide[Math.min(3, Math.floor((lit - 1) / 2.5))] : wordsRef.current.startPlace;
      }
    });
    let first = true;
    let away = false;

    const render = () => {
      raf = 0;
      const rect = track.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) {
        away = true;
        // out of sight: the next arrival is a new one, and decides afresh whether it plays
        if (hereRef.current && stageRef.current) {
          hereRef.current = false;
          stageRef.current.dataset.here = 'false';
          setHere(false);
        }
        return;
      }
      const p = clamp(-rect.top / Math.max(1, rect.height - vh));
      if (first || away) {
        // arriving from elsewhere (a jump back from a room): it is drawn at that moment at once, not glided to from where it was left
        away = false;
        smooth.snap(p);
        first = false;
      } else {
        smooth.set(p);
      }
      // the drawing and its words arrive, one after another, once the stage is
      // mostly in view — a timed animation, whatever the scroll is doing
      const h = reduced || (rect.top < vh * 0.9 && rect.bottom > vh * 0.55);
      if (stageRef.current && hereRef.current !== h) {
        hereRef.current = h;
        // coming up into the map from a room: it is already drawn, nothing plays
        if (h) setInstant(movingUp());
        stageRef.current.dataset.instant = String(h && movingUp());
        setHere(h);
        stageRef.current.dataset.here = String(h);
      }
    };

    const onScroll = () => {
      narrow = window.matchMedia('(max-width: 767px)').matches;
      if (!raf) raf = requestAnimationFrame(render);
    };
    render();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
      smooth.stop();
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
      <div ref={stageRef} data-here="false" className="sticky top-0 flex h-screen items-center overflow-hidden bg-dark">
        {/* the grid the drawing is pinned to, furthest back */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(rgba(120,160,200,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(120,160,200,.07) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative mx-auto w-full max-w-6xl px-6">
          <Typed as="p" active={here} skip={instant} delay={0} cps={50} text={w.chooseWhere} className="block text-center text-xs uppercase tracking-[0.42em] text-gold/80" />
          <Typed as="h2" active={here} skip={instant} delay={450} cps={32} text={w.mapTitle} className="mt-3 block text-center font-display text-2xl tracking-tight sm:text-3xl" />

          {/* on a phone the drawing is blown up and the ship pans past (see `pan`); wide screens show it whole */}
          <div className="reveal relative mt-10 overflow-hidden md:overflow-visible" style={d(1300)}>
          <div ref={hullRef} className="relative w-[260%] will-change-transform md:w-full">
            <img
              src={resolveImageSrc('walk/layers/blueprint.webp')}
              alt={w.mapAria}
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

            {/* the key to the water line, outside the drawing: a leader from the line out to its name; it rides up with the water and evaporates */}
            <div ref={keyPosRef} aria-hidden className="reveal pointer-events-none absolute left-full hidden min-[1440px]:block" style={{ bottom: '6%', ...d(1900) }}>
              <div>
                <span ref={keyLineRef} className="absolute -bottom-px left-0 block h-px w-10 bg-gold/60" />
                <span className="absolute bottom-0 left-[50px] w-24 translate-y-1/2 text-[10px] uppercase leading-snug tracking-[0.22em] text-bone/70">
                  {w.waterLevel.split(' ').map((word, k, all) => (
                    <span
                      key={k}
                      ref={(el) => {
                        keyWordRefs.current[k] = el;
                        keyWordRefs.current.length = all.length;
                      }}
                      className="inline-block pr-[0.5em]"
                    >
                      {word}
                    </span>
                  ))}
                </span>
              </div>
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
                  className="group absolute -translate-x-1/2 -translate-y-1/2 hover:z-20 focus-visible:z-20"
                  style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                  aria-label={`${names[place.episode] ?? ''}, ${placeName(place, w)}, ${placeTime(place, w)}`}
                >
                  <span className="relative flex h-4 w-4 items-center justify-center transition-opacity duration-500 group-data-[lit=no]:opacity-60">
                    {/* the dot is small; what answers the pointer is not */}
                    <span aria-hidden className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full" />
                    {/* the heartbeat: slow and quiet until the night reaches this berth, then quick and gold */}
                    <span
                      aria-hidden
                      style={{ animationDelay: `${(i * 0.43) % 2}s` }}
                      className="pointer-events-none absolute inset-0 rounded-full border border-bone/80 opacity-0 motion-reduce:hidden animate-[heartbeat_3.8s_ease-out_infinite] group-data-[lit=yes]:border-gold group-data-[lit=yes]:animate-[heartbeat_1.15s_ease-out_infinite]"
                    />
                    <span className="absolute inline-flex h-full w-full rounded-full bg-gold/30 opacity-0 group-data-[lit=yes]:opacity-100" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-bone/40 ring-2 ring-dark transition-all duration-500 group-data-[lit=yes]:h-2.5 group-data-[lit=yes]:w-2.5 group-data-[lit=yes]:bg-gold group-data-[lit=yes]:ring-[1.5px] group-data-[lit=yes]:ring-[#134874] group-hover:bg-gold" />
                  </span>
                  {/* a berth the night has not reached: a muted, darker card; a reached one: the full dark card */}
                  <span
                    className={`pointer-events-none absolute left-1/2 top-5 w-max max-w-[13rem] -translate-x-1/2 rounded-md border border-bone/10 bg-[#0e1822]/55 px-3 py-2 text-left backdrop-blur-sm transition group-data-[lit=yes]:border-bone/15 group-data-[lit=yes]:bg-dark/95 ${
                      open ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    <span className="block text-[10px] uppercase tracking-[0.28em] text-bone/50 group-data-[lit=yes]:text-gold/80">
                      {String(place.episode).padStart(2, '0')} · {placeTime(place, w)}
                    </span>
                    <span className="mt-0.5 block text-sm text-bone/80 group-data-[lit=yes]:text-bone">{names[place.episode]}</span>
                    <span className="mt-0.5 block text-[11px] text-bone/70 group-data-[lit=yes]:text-bone/65">{placeName(place, w)}</span>
                    <span className="mt-1.5 block text-[10px] uppercase tracking-[0.2em] text-gold/85">{w.openStory} →</span>
                  </span>
                </button>
              );
            })}

            {/* the way on to the people who made the series: a marker of its own, on the boat deck */}
            {team && (
              <button
                type="button"
                onClick={team.onGo}
                onPointerEnter={() => setHover(-1)}
                onPointerLeave={() => setHover((h) => (h === -1 ? null : h))}
                onFocus={() => setHover(-1)}
                onBlur={() => setHover((h) => (h === -1 ? null : h))}
                className="group absolute -translate-x-1/2 -translate-y-1/2 hover:z-20 focus-visible:z-20"
                style={{ left: `${TEAM_PIN.x}%`, top: `${TEAM_PIN.y}%` }}
                aria-label={`${team.label}, ${w.crewWhere}`}
              >
                <span className="relative flex h-7 w-7 items-center justify-center">
                  <span aria-hidden className="pointer-events-none absolute inset-0 rounded-full border border-[#d4a455]/75 opacity-0 motion-reduce:hidden animate-[heartbeat-small_3.8s_ease-out_infinite]" />
                  <Anchor
                    strokeWidth={1.5}
                    className="relative h-5 w-5 text-[#d4a455] drop-shadow-[0_0_4px_rgba(212,164,85,.55)] transition group-hover:scale-110 group-hover:text-[#e8b866]"
                  />
                </span>
                <span
                  className={`pointer-events-none absolute left-1/2 top-7 w-max -translate-x-1/2 rounded-md border border-bone/15 bg-dark/95 px-3 py-2 text-left transition ${
                    hover === -1 ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <span className="block text-[10px] uppercase tracking-[0.28em] text-gold/80">{w.crewWhere}</span>
                  <span className="mt-0.5 block text-sm text-bone">{team.label}</span>
                </span>
              </button>
            )}
          </div>
          </div>

          {/* where the night stands, read off the drawing */}
          <p className="reveal mt-7 text-center font-mono text-[11px] uppercase tracking-[0.3em] text-bone/65" style={d(1700)}>
            <span ref={readoutTime}>{w.startDate}</span>
            <span className="mx-3 text-bone/35">·</span>
            <span ref={readoutName} className="text-bone/85">{w.startPlace}</span>
          </p>
          <p className="reveal mt-3 text-center text-[11px] uppercase tracking-[0.3em] text-bone/55" style={d(1850)}>
            {w.pickBerth}
          </p>
        </div>
      </div>
    </section>
  );
};
