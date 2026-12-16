import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveImageSrc } from '../../utils/publicUrl';
import { splitLastWord } from '../../utils/splitAccent';
import { createSmoother } from '../../utils/smoothScroll';
import { Smoke } from './Smoke';
import { SkipButton, Typed, typingPlan } from './Typed';

/**
 * Scene 00 — the opening of the walk.
 *
 * A wide cinematic frame: the Titanic on the right, a column of text on the left.
 * Scrolling does not scroll the page past it — it drives a camera. The frame is
 * built from separate plates (sky, sea, ship, near water) that move, scale and
 * drift at different rates, so the picture opens into depth instead of zooming
 * flat. The mouse adds a small amount of the same parallax while the visitor is
 * still, which is what makes a still image read as a volume.
 *
 * Layers come from public/walk/layers: bg.webp (sky + sea, opaque) and
 * ship.webp (the liner, cut out with alpha) — the plates the earlier intro
 * already shipped, used here as depth instead of as one flat picture.
 */

type Layer = {
  /** 0 = infinitely far (barely moves), 1 = right at the lens (moves most). */
  depth: number;
  /** Extra zoom across the whole scroll, on top of the depth-driven move. */
  zoom: number;
  /** Where it sits horizontally at rest, in % of the frame. */
  x: number;
};

const PLATES: Record<string, Layer> = {
  // One plate. bg.webp has the ship painted into it, with its smoke and bow
  // wave, so a cutout on top can never line up (masts double) and loses both.
  // The camera pushes in on the ship itself: one picture, one smooth move.
  sky: { depth: 0, zoom: 0.75, x: 0 },
};

/**
 * The picture is laid out at its largest size (where the push-in ends) and
 * scaled DOWN from there: it is drawn once, at full detail, and then only
 * moved — growing a small layer is re-drawn blurry or slow. `Z` is that ratio,
 * and `pad` how far the oversize box hangs past the frame on each side.
 */
const PLATE_Z = 1 + PLATES.sky.zoom;
const PLATE_PAD = ((PLATE_Z - 1) / 2) * 100;
/** Where the liner sits in the frame, as fractions: the point the camera pushes in on. */
const SHIP_AT = { x: 1, y: 0.84 };
/** …and where it ends: the push-in slides its centre up to the liner's level, so the funnels stay in frame. */
const SHIP_END = { x: 0.9, y: 0.6 };
/** The view at rest is already this close: the liner is larger, and the push-in carries it toward the middle. */
const START_ZOOM = 1.3;

/** The transform that shows the oversize plate as a view `s` times closer (1..Z), pushing in on SHIP_AT. */
function plateTransform(w: number, h: number, s: number, at: { x: number; y: number } = SHIP_AT) {
  const k = s / PLATE_Z;
  const axis = (size: number, o: number) => {
    const left = (-(PLATE_Z - 1) * size) / 2;
    const c = o * size * (1 - s) + s * (size / 2) * (1 - 1 / PLATE_Z);
    return left * (k - 1) + c;
  };
  return `translate3d(${axis(w, at.x)}px, ${axis(h, at.y)}px, 0) scale(${k})`;
}

/** How long the scene holds the viewport, in screen heights. */
const TRACK = 2;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 2);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Reading speeds, characters a second. */
const CPS = { subline: 110, title: 46, pitch: 140 };
/** After the last letter: how long until the arrow shows. */
const READY_AFTER = 300;

export const OpeningScene: React.FC<{
  onReady?: () => void;
  onStart?: () => void;
  /** Where the walk was left last time, if it was left anywhere. */
  resume?: { label: string; go: () => void };
}> = ({ onReady, onStart, resume }) => {
  const { t } = useLanguage();
  const [titleLead, titleLast] = splitLastWord(t.hero.title);
  const trackRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [typing, setTyping] = useState(false);
  const [skipped, setSkipped] = useState(false);

  useEffect(() => {
    let raf = 0;

    // the scene glides toward where the scroll is instead of stepping with the wheel
    const smooth = createSmoother((p) => {
      const e = easeOut(p);
      const plate = skyRef.current;
      if (plate && plate.parentElement) {
        const { clientWidth: w, clientHeight: h } = plate.parentElement;
        plate.style.transform = plateTransform(w, h, START_ZOOM + (PLATE_Z - START_ZOOM) * e, {
          x: SHIP_AT.x + (SHIP_END.x - SHIP_AT.x) * e,
          y: SHIP_AT.y + (SHIP_END.y - SHIP_AT.y) * e,
        });
      }
      // the words go when the camera has moved on, and come back when it returns —
      // a quick timed fade either way, not a fade that follows the scrollbar
      const el = textRef.current;
      if (el) {
        const away = p > 0.14;
        if (el.dataset.away !== String(away)) {
          el.dataset.away = String(away);
          el.style.opacity = away ? '0' : '1';
          el.style.transform = away ? 'translate3d(0, -4vh, 0)' : 'translate3d(0, 0, 0)';
        }
      }
    });

    const read = () => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      smooth.set(span > 0 ? clamp01(-rect.top / span) : 0);
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; read(); });
    };
    {
      const rect = trackRef.current?.getBoundingClientRect();
      const span = rect ? rect.height - window.innerHeight : 0;
      smooth.snap(rect && span > 0 ? clamp01(-rect.top / span) : 0);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    const onResize = () => smooth.refresh();
    window.addEventListener('resize', onScroll);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('resize', onResize);
      if (raf) cancelAnimationFrame(raf);
      smooth.stop();
    };
  }, []);

  const pitchLines = t.hero.pitch.split('\n');
  const title = `${titleLead} ${titleLast}`;
  const plan = typingPlan(
    [
      { text: t.hero.subline, cps: CPS.subline },
      { text: title, cps: CPS.title },
      ...pitchLines.map((text) => ({ text, cps: CPS.pitch })),
    ],
    90,
    0,
  );

  // The arrival: the words come up like subtitles, then the arrow shows. All timed. Any move by the visitor — wheel,
  // touch, key, click, or arriving already scrolled — skips straight to the end.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let over = false;
    const timers: number[] = [];
    const later: number[] = []; // the arrow's own cue, which a skip does not cancel
    const EVENTS = ['wheel', 'touchstart', 'keydown', 'pointerdown', 'scroll'] as const;

    const finish = () => {
      if (over) return;
      over = true;
      timers.forEach((t) => window.clearTimeout(t));
      EVENTS.forEach((ev) => window.removeEventListener(ev, skip));
      setTyping(true);
      setSkipped(true);
      // skipping jumps everything to the end: the words and the arrow
      later.push(window.setTimeout(() => onReady?.(), 0));
    };
    const skip = () => finish();

    if (reduced || window.scrollY > 40) {
      finish();
      return;
    }
    EVENTS.forEach((ev) => window.addEventListener(ev, skip, { passive: true }));
    const START = 350; // a beat of just the picture before the first letter
    timers.push(window.setTimeout(() => setTyping(true), START));
    timers.push(window.setTimeout(() => finish(), START + plan.end + READY_AFTER));
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      later.forEach((t) => window.clearTimeout(t));
      EVENTS.forEach((ev) => window.removeEventListener(ev, skip));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section
      ref={trackRef}
      id="walk-opening"
      aria-label="Opening: the Titanic at dusk"
      style={{ height: `${TRACK * 100}vh` }}
      className="relative"
    >
      <div ref={stageRef} className="sticky top-0 h-screen overflow-hidden bg-dark">
        {/* the frame itself — one plate */}
        <div className="absolute inset-0" style={{ perspective: '1200px' }}>
          <div
            ref={skyRef}
            className="absolute will-change-transform"
            style={{ left: `-${PLATE_PAD}%`, top: `-${PLATE_PAD}%`, width: `${PLATE_Z * 100}%`, height: `${PLATE_Z * 100}%`, transformOrigin: '0 0' }}
          >
            <img
              src={resolveImageSrc('walk/layers/bg.webp')}
              alt=""
              className="h-full w-full object-cover"
              draggable={false}
            />
            {/* the funnels keep breathing out, in the plate so they follow the camera */}
            <Smoke />
          </div>
        </div>

        {/* keeps the left third readable over the sea without flattening the picture */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,10,16,.86) 0%, rgba(6,10,16,.55) 26%, rgba(6,10,16,.08) 48%, rgba(6,10,16,0) 62%)',
          }}
        />
        {/* cinema vignette + a touch of halation in the corners */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(125% 95% at 58% 48%, rgba(0,0,0,0) 45%, rgba(0,0,0,.5) 100%)',
          }}
        />

        {/* any click skips the arrival (the window listener); this is the visible way to */}
        {!skipped && <SkipButton />}

        {/* the text column, the nearest plane */}
        <div className="absolute inset-0 flex items-center">
          <div
            ref={textRef}
            style={{ transition: 'opacity 450ms ease, transform 600ms cubic-bezier(.2,.7,.2,1)' }}
            className="w-full max-w-[34rem] px-8 sm:px-14 lg:px-20"
          >
            <Typed as="p" active={typing} skip={skipped} delay={plan.starts[0]} cps={CPS.subline} text={t.hero.subline} className="mb-4 block text-xs uppercase tracking-[0.42em] text-gold/80" />
            <Typed
              as="h1"
              active={typing}
              skip={skipped}
              delay={plan.starts[1]}
              cps={CPS.title}
              text={title}
              accentFrom={titleLead.length + 1}
              accentClass="text-gold"
              className="block font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl"
            />
            <div className="mt-6 max-w-md text-base leading-relaxed text-bone/85 [text-wrap:pretty]">
              {pitchLines.map((line, i) => (
                <Typed key={i} as="span" active={typing} skip={skipped} delay={plan.starts[2 + i]} cps={CPS.pitch} text={line} className="block" />
              ))}
            </div>
            {/* the arrow alone left the visitor guessing: the way in, said in words */}
            <div
              style={{ transition: 'opacity 600ms ease' }}
              className={`mt-8 flex flex-wrap items-center gap-3 ${skipped ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStart?.();
                }}
                className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-xs uppercase tracking-[0.2em] text-dark transition hover:bg-gold/90"
              >
                {t.walk.start}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              {/* a visitor who has been here before is offered the room they left */}
              {resume && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    resume.go();
                  }}
                  className="group inline-flex min-w-0 items-center gap-2 py-2 text-xs text-bone/70 transition hover:text-gold"
                >
                  <span className="truncate">
                    <span className="uppercase tracking-[0.2em] text-bone/50 group-hover:text-gold/70">{t.walk.resume}: </span>
                    {resume.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" />
                </button>
              )}
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};
