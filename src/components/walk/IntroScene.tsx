import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronUp } from 'lucide-react';
import { resolveImageSrc } from '../../utils/publicUrl';
import { useSiteSettings } from '../../data/siteSettings';
import { buildVimeoEmbed } from '../../utils/video';
import { TrailerHall } from './TrailerHall';
import { DeskRoomFrame } from './EntryScene';

/* Scene 00 of the walk-through: the welcome.

   1. Only the ship at dusk, a pulsing dot on the bow. The page is held still
      until the visitor touches the ship (or tries to scroll).
   2. Touch the bow: the ship turns to face us and the camera rises until we
      look down on it. It plays by itself, a few seconds, no scrolling. The
      story appears line by line, then the trailer button and "Enter the story".
   3. Enter the story (tap, or scroll): the camera dives from the view of the
      ship into the drawing office, turning as it goes, and lands on the first
      frame of the next scene (the table with the drawing). The page is then
      released and scrolls on from there.

   The turn is a short sequence of stills (bg + ship_f1..f4, cross-faded). Until
   the purpose-made frames exist those files are copies of the first still, so
   the timing and the text can be tuned already.
   Copy is English only for now; it moves into i18n with the other scenes. */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const easeInOut = (t: number) => t * t * (3 - 2 * t);
const easeIn = (t: number) => t * t;

const FRAMES = ['bg.webp'];
// the turn itself is a video: the ship at dusk -> bow-on, seen from above (1280x720, 5 s)
const TURN_VIDEO = 'walk/layers/turn.mp4';
const TURN_VIDEO_S = 5.0;
// The first still and where the bow tip sits in it (picture pixels).
const IMG_W = 2400;
const IMG_H = 1339;
const BOW = { x: 1475, y: 790 };
// How far the ship is raised at rest, as a share of the screen height (more = more sea below it).
const LIFT = 0.1;

// Where the funnels breathe out, in picture pixels (the fourth funnel is a dummy).
// each funnel has its own plume in the still: climb (px/s), drift speed (px/s) and slope of the drift
const MOUTHS = [
  { x: 1832, y: 512, climb: 34, speed: 44, slope: -0.07, rate: 1, dark: 1 }, // rises high, then streams right and a little up
  { x: 1915, y: 580, climb: 18, speed: 36, slope: -0.38, rate: 0.9, dark: 0.9 }, // short column that leans up into the main plume
  { x: 1978, y: 635, climb: 8, speed: 38, slope: -0.1, rate: 0.5, dark: 0.55 }, // almost flat, trails off right into the haze
];

type Puff = { x: number; y: number; vx: number; vy: number; age: number; life: number; r0: number; r1: number; seed: number; spin: number; kind: number; speed: number; slope: number; dark: number };

/** A soft, lumpy puff of smoke as a small sprite: a handful of overlapping blurred discs, in one colour. */
function makeSprite(rgb: string, seed: number): HTMLCanvasElement {
  const size = 160;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  let rnd = seed;
  const rand = () => {
    rnd = (rnd * 16807) % 2147483647;
    return rnd / 2147483647;
  };
  for (let i = 0; i < 34; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * 44;
    const x = size / 2 + Math.cos(a) * d;
    const y = size / 2 + Math.sin(a) * d;
    const r = 6 + rand() * 13;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},0.5)`);
    g.addColorStop(0.5, `rgba(${rgb},0.26)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}

/** Smoke rising from the funnel mouths and bending down-wind, drawn over the still (whose own
    smoke is frozen) so the plume keeps moving. Drawn in screen pixels with the same cover-fit as
    the picture, inside the camera layer, so it follows every camera move. */
function useSmoke(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const soot = [11, 23, 37, 51].map((seed) => makeSprite('30,27,31', seed));
    // only a faint warmth at the mouth: the sprites are mostly grey now
    const haze = [13, 29].map((seed) => makeSprite('112,72,68', seed));
    const lit = [7, 19].map((seed) => makeSprite('104,84,76', seed));
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    const puffs: Puff[] = [];
    const acc = MOUTHS.map(() => 0);
    const size = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = w;
      c.height = h;
    };
    size();
    window.addEventListener('resize', size);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      if (Number(c.style.opacity || 1) < 0.02) {
        puffs.length = 0;
        raf = requestAnimationFrame(frame);
        return;
      }
      const s = Math.max(w / IMG_W, h / IMG_H);
      const ox = (w - IMG_W * s) * 0.75;
      const oy = (h - IMG_H * s) * 0.55;
      // the funnels do not breathe evenly: a slow pulse in how much comes out
      const pulse = 0.65 + 0.35 * Math.sin(now / 1500);
      MOUTHS.forEach((m, i) => {
        acc[i] += dt * pulse * m.rate;
        while (acc[i] > 0.15) {
          acc[i] -= 0.15;
          puffs.push({
            x: ox + m.x * s + (Math.random() - 0.5) * 18 * s,
            y: oy + m.y * s,
            vx: 0,
            vy: -(m.climb * (0.85 + Math.random() * 0.3)) * s,
            age: 0,
            life: 12 + Math.random() * 4,
            r0: (22 + Math.random() * 8) * s,
            r1: (52 + Math.random() * 22) * s,
            seed: Math.random() * 6.28,
            spin: (Math.random() - 0.5) * 0.5,
            kind: Math.floor(Math.random() * 4),
            speed: m.speed * (0.85 + Math.random() * 0.3) * s,
            slope: m.slope,
            dark: m.dark,
          });
        }
      });
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.age += dt;
        if (p.age >= p.life) {
          puffs.splice(i, 1);
          continue;
        }
        const t = p.age / p.life;
        // wind takes over from the funnel's own push: it rises first, then bends away to the right
        // like the plume in the still: a short climb out of the funnel, then a long drift to the right
        // that keeps rising a little and spreads out
        const lean = Math.min(1, t / 0.16) ** 1.3;
        p.x += (p.speed * lean + Math.sin(p.age * 0.8 + p.seed) * 3 * s) * dt;
        p.y += (p.vy * (1 - Math.min(1, t / 0.2)) ** 1.5 + p.speed * p.slope * lean + Math.sin(p.age * 0.6 + p.seed) * 1.5 * s) * dt;
        const r = p.r0 + (p.r1 - p.r0) * Math.sqrt(t);
        const a = Math.min(1, t / 0.1) * (1 - t) ** 1.3;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.seed + p.age * p.spin);
        const far = Math.min(1, Math.max(0, (t - 0.3) / 0.45)); // charcoal at the funnel, brown-pink haze further out
        ctx.globalAlpha = a * 0.55 * p.dark * (1 - far * 0.85);
        ctx.drawImage(soot[p.kind], -r, -r, r * 2, r * 2);
        if (far > 0.02) {
          ctx.globalAlpha = a * 0.5 * far;
          ctx.drawImage(haze[p.kind % 2], -r, -r, r * 2, r * 2);
        }
        const warm = Math.max(0, 1 - p.age / 0.8);
        if (warm > 0.02) {
          ctx.globalAlpha = warm * 0.14;
          ctx.drawImage(lit[p.kind % 2], -r, -r, r * 2, r * 2);
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
    };
  }, [canvasRef]);
}

type Gull = { id: number; dir: 1 | -1; y: number; size: number; dur: number; flap: number };

/** One gull crossing the sky: a dark silhouette on flapping wings, on a slow wavering path. */
const GullFlight: React.FC<Gull & { onDone: (id: number) => void }> = ({ id, dir, y, size, dur, flap, onDone }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = dir === 1 ? -8 : 108;
    const to = dir === 1 ? 108 : -8;
    const anim = el.animate(
      [
        { transform: `translate3d(${from}vw, ${y}vh, 0)` },
        { transform: `translate3d(${lerp(from, to, 0.35)}vw, ${y - 4}vh, 0)`, offset: 0.35 },
        { transform: `translate3d(${lerp(from, to, 0.7)}vw, ${y + 1.5}vh, 0)`, offset: 0.7 },
        { transform: `translate3d(${to}vw, ${y - 2}vh, 0)` },
      ],
      { duration: dur * 1000, easing: 'linear', fill: 'forwards' },
    );
    anim.onfinish = () => onDone(id);
    return () => anim.cancel();
  }, [id, dir, y, dur, onDone]);

  return (
    <div ref={ref} className="absolute left-0 top-0 will-change-transform">
      <svg width={size} viewBox="-26 -14 52 22" fill="rgb(10 14 22)" fillOpacity="0.85" aria-hidden="true">
        <g>
          <animateTransform attributeName="transform" type="rotate" values="-22 0 0;16 0 0;-22 0 0" dur={`${flap}s`} repeatCount="indefinite" />
          <path d="M0,0 C-6,-8 -15,-10 -25,-4 C-16,-5.5 -8,-2 0,2 Z" />
        </g>
        <g transform="scale(-1,1)">
          <g>
            <animateTransform attributeName="transform" type="rotate" values="-22 0 0;16 0 0;-22 0 0" dur={`${flap}s`} repeatCount="indefinite" />
            <path d="M0,0 C-6,-8 -15,-10 -25,-4 C-16,-5.5 -8,-2 0,2 Z" />
          </g>
        </g>
        <ellipse cx="0" cy="0.6" rx="2.2" ry="1.4" />
      </svg>
    </div>
  );
};

/** Now and then a gull crosses the sky. */
const Gulls: React.FC = () => {
  const [gulls, setGulls] = useState<Gull[]>([]);
  const done = useCallback((id: number) => setGulls((g) => g.filter((x) => x.id !== id)), []);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let id = 0;
    let timer = 0;
    const spawn = () => {
      if (!document.hidden) {
        id += 1;
        setGulls((g) => [
          ...g,
          {
            id,
            dir: Math.random() < 0.5 ? 1 : -1,
            y: 10 + Math.random() * 28,
            size: 24 + Math.random() * 22,
            dur: 15 + Math.random() * 9,
            flap: 0.7 + Math.random() * 0.4,
          },
        ]);
      }
      timer = window.setTimeout(spawn, 9000 + Math.random() * 10000);
    };
    timer = window.setTimeout(spawn, 3500);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      {gulls.map((g) => (
        <GullFlight key={g.id} {...g} onDone={done} />
      ))}
    </div>
  );
};

// Seconds after the touch.
const TURN_S = 5.0;
const LINES_AT = [3.4, 4.8, 6.2];
const TRAILER_AT = 7.6;
const CAPTION_AT = 8.2;
const DONE_AT = 8.6;
// anchor points in the last video frame (1280x720): the deckhouse (tap target for "Enter the story")
// and the tip of the bow (where the swipe-up for the trailer sits), both on the ship's centre line
const VID_W = 1280;
const VID_H = 720;
const HATCH = { x: 640, y: 185 };
const BOW_TIP = { x: 640, y: 600 };
// Seconds of the dive into the room.
const DIVE_S = 2.9;

type Phase = 'idle' | 'running' | 'done' | 'entering' | 'entered' | 'leaving';

export const IntroScene: React.FC = () => {
  const stageRef = useRef<HTMLElement>(null);
  const shipRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const endRef = useRef<HTMLImageElement>(null);
  const tapCamRef = useRef<HTMLDivElement>(null);
  const frameRefs = useRef<(HTMLImageElement | null)[]>([]);
  const dotRef = useRef<HTMLButtonElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const welcomeRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLElement | null)[]>([]);
  const enterDotRef = useRef<HTMLButtonElement>(null);
  const swipeRef = useRef<HTMLButtonElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const subScrimRef = useRef<HTMLDivElement>(null);
  const mistRef = useRef<HTMLDivElement>(null);
  const smokeRef = useRef<HTMLCanvasElement>(null);

  const { trailerVimeoId } = useSiteSettings();
  const hasTrailer = !!buildVimeoEmbed(trailerVimeoId);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const trailerWantedRef = useRef(false); // from the swipe until the hall is closed
  const trailerZoomRef = useRef(0); // 0 = the welcome as it is, 1 = zoomed into the ship, hall taking over
  const hallTimerRef = useRef<number | null>(null);

  useSmoke(smokeRef);

  const [phase, setPhase] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const startRef = useRef<number | null>(null); // performance.now() of the touch on the ship
  const diveRef = useRef<number | null>(null); // ... and of "Enter the story"
  const leaveRef = useRef<number | null>(null); // ... and of the way back from the drawing

  const setPhaseBoth = (p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const begin = useCallback(() => {
    if (phaseRef.current !== 'idle') return;
    startRef.current = performance.now() - (reducedMotion() ? DONE_AT * 1000 : 0);
    setPhaseBoth('running');
  }, []);

  const enter = useCallback(() => {
    if (phaseRef.current !== 'done') return;
    diveRef.current = performance.now() - (reducedMotion() ? DIVE_S * 1000 : 0);
    setPhaseBoth('entering');
  }, []);

  const skip = () => {
    if (startRef.current != null) startRef.current = Math.min(startRef.current, performance.now() - (TRAILER_AT + 0.2) * 1000);
  };

  // The lamp on the desk (in the drawing scene) sends the visitor back to the ship: the dive, in reverse.
  useEffect(() => {
    const back = () => {
      if (phaseRef.current !== 'entered' || startRef.current == null) return;
      leaveRef.current = performance.now() - (reducedMotion() ? DIVE_S * 1000 : 0);
      setPhaseBoth('leaving');
    };
    window.addEventListener('walk:back', back);
    return () => window.removeEventListener('walk:back', back);
  }, []);

  // the welcome stage is back in the page for the way back: start at its top
  useEffect(() => {
    if (phase === 'leaving') window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [phase]);

  // The page stays put until the dive has landed. Once the words are up, an
  // upward swipe (or wheel / arrow down) at the bottom opens the trailer.
  const openTrailer = useCallback(() => {
    if (trailerWantedRef.current) return;
    trailerWantedRef.current = true;
    // first the camera drives into the ship; the hall is laid over it half-way (a double exposure)
    hallTimerRef.current = window.setTimeout(() => setTrailerOpen(true), 1100);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.style.overflow = phase === 'entered' ? '' : 'hidden';
    return () => {
      root.style.overflow = '';
    };
  }, [phase]);
  useEffect(() => {
    const go = phase === 'done' && hasTrailer ? openTrailer : null;
    if (!go) return;
    const onWheel = (e: WheelEvent) => e.deltaY > 0 && go();
    let y0 = 0;
    const onTouchStart = (e: TouchEvent) => {
      y0 = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => y0 - e.touches[0].clientY > 24 && go();
    const onKey = (e: KeyboardEvent) => ['ArrowDown', 'PageDown', ' '].includes(e.key) && !(e.target as HTMLElement)?.closest?.('button,a,input') && go();
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKey);
    };
  }, [phase, hasTrailer, openTrailer]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let raf = 0;

    // Arrived mid-page (reload, anchor): nothing to hold.
    if (stage.getBoundingClientRect().top < -8) setPhaseBoth('entered');

    const fade = (el: HTMLElement | null, o: number, rise = 0) => {
      if (!el) return;
      el.style.opacity = String(o);
      el.style.transform = `translate3d(0, ${(1 - o) * rise}vh, 0)`;
    };

    const paint = (t: number, d: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const started = t >= 0;
      const diving = d >= 0;

      // where the bow is on screen: the picture is "cover"-fitted, pinned 75% / 55%
      const s = Math.max(vw / IMG_W, vh / IMG_H);
      const bowX = (vw - IMG_W * s) * 0.75 + BOW.x * s;
      const bowY = (vh - IMG_H * s) * 0.55 + BOW.y * s;

      // 0 = the ship at dusk, 1 = bow-on and seen from above
      const view = easeInOut(range(t, 0, TURN_S));
      const f = view * (FRAMES.length - 1);
      frameRefs.current.forEach((el, i) => {
        if (el) el.style.opacity = String(clamp(1 - Math.abs(f - i)));
      });

      // the dive: closer and closer to the ship, then the room takes over
      if (camRef.current) {
        // bigger ship at rest, a slow swell so the frame is never dead
        const wide = vw >= vh;
        const restScale = wide ? 1.42 : 1.05;
        const lift = lerp(wide ? vh * LIFT : 0, 0, view); // and raised, so there is sea under the hull
        const shift = lerp(wide ? vw * 0.14 : 0, 0, view); // the ship sits nearer the centre at rest
        const swell = 1 + 0.012 * Math.sin(performance.now() / 2600);
        const bob = Math.sin(performance.now() / 1900) * 3;
        // The camera is two moves, written out as one matrix (origin 0 0):
        //   B: the resting framing, scale s0 about the old bow spot, then shifted (what the turn is tuned to);
        //   Z: the zoom (dive / trailer), about a point on the ship's centre line, so the middle stays put.
        const s0 = lerp(restScale, 1.1, view) * swell;
        const zoom = lerp(1, 2.2, easeIn(range(d, 0, 2.2))) * lerp(1, 1.75, easeInOut(trailerZoomRef.current));
        const svv = Math.max(vw / VID_W, vh / VID_H);
        const pxv = lerp(0.75, wide ? 0.75 : 0.5, view);
        // the ship's centre line (and the point to zoom into) in plain screen coordinates...
        const qx = (vw - VID_W * svv) * pxv + 640 * svv;
        const qy = (vh - VID_H * svv) * 0.55 + (diving ? HATCH.y : 330) * svv;
        // ...and nudged so that, once the turn is over, the centre line sits in the middle of the screen
        const baseX = s0 * qx + (1 - s0) * bowX;
        const t0x = -shift + (vw / 2 - baseX) * view;
        const t0y = bob - lift;
        const fixX = baseX + t0x; // where that point is after B
        const fixY = s0 * qy + (1 - s0) * bowY + t0y;
        const cx = zoom * ((1 - s0) * bowX + t0x) + (1 - zoom) * fixX;
        const cy = zoom * ((1 - s0) * bowY + t0y) + (1 - zoom) * fixY;
        camRef.current.style.transformOrigin = '0 0';
        camRef.current.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${s0 * zoom})`;
        if (tapCamRef.current) {
          tapCamRef.current.style.transformOrigin = camRef.current.style.transformOrigin;
          tapCamRef.current.style.transform = camRef.current.style.transform;
        }
      }
      if (smokeRef.current) smokeRef.current.style.opacity = String(started ? 1 - range(t, 0, 0.5) : 1);
      const v = videoRef.current;
      if (v) {
        v.style.opacity = String(started ? range(t, 0, 0.5) : 0);
        if (started && v.readyState >= 2) {
          const want = Math.min(t, TURN_VIDEO_S);
          if (t < TURN_VIDEO_S) {
            if (v.paused) void v.play().catch(() => undefined);
            if (Math.abs(v.currentTime - want) > 0.5) v.currentTime = want; // e.g. after "Skip"
          } else if (!v.paused || v.currentTime < v.duration - 0.05) {
            v.pause();
            v.currentTime = v.duration || TURN_VIDEO_S;
          }
        } else if (!started && !v.paused) {
          v.pause();
          v.currentTime = 0;
        }
      }
      if (shipRef.current) shipRef.current.style.opacity = String((1 - range(d, 1.1, 2.3)) * (1 - range(trailerZoomRef.current, 0.5, 1)));
      if (shipRef.current) shipRef.current.style.pointerEvents = d >= 2.3 ? 'none' : '';
      if (roomRef.current) {
        const e = easeInOut(range(d, 1.0, DIVE_S - 0.1));
        roomRef.current.style.opacity = String(range(d, 1.0, 2.0));
        roomRef.current.style.transform = `perspective(1400px) rotateX(${lerp(-12, 0, e)}deg) scale(${lerp(1.8, 1, e)})`;
        roomRef.current.style.visibility = diving ? 'visible' : 'hidden';
      }

      if (dotRef.current) {
        dotRef.current.style.left = `${bowX - (vw >= vh ? vw * 0.14 : 0) * (1 - view)}px`;
        dotRef.current.style.top = `${bowY - (vw >= vh ? vh * LIFT : 0) * (1 - view)}px`;
        const o = started ? 0 : 1;
        dotRef.current.style.opacity = String(o);
        dotRef.current.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
      }

      if (mistRef.current) mistRef.current.style.transform = `translate3d(${Math.sin(performance.now() / 9000) * 5}vw, 0, 0)`;

      // copy
      const out = (1 - range(d, 0, 0.6)) * (1 - range(trailerZoomRef.current, 0, 0.25));
      fade(welcomeRef.current, 1 - range(t, 0, 0.8), 3);
      lineRefs.current.forEach((el, i) => fade(el, range(t, LINES_AT[i], LINES_AT[i] + 0.9) * out, 3));
      const tr = range(t, TRAILER_AT, TRAILER_AT + 0.9) * out;
      // The two tap points sit on the last frame of the video, which is cover-fitted (and, on a phone,
      // slid so the ship's centre line ends up in the middle of the screen).
      const sv = Math.max(vw / VID_W, vh / VID_H);
      const px = lerp(0.75, vw >= vh ? 0.75 : 0.5, view);
      const ox = (vw - VID_W * sv) * px;
      const oy = (vh - VID_H * sv) * 0.55;
      if (videoRef.current) videoRef.current.style.objectPosition = `${px * 100}% 55%`;
      if (endRef.current) {
        // the video is only 720p: for the last second it melts into the sharp still of the same frame
        endRef.current.style.objectPosition = `${px * 100}% 55%`;
        endRef.current.style.opacity = String(started ? range(t, TURN_VIDEO_S - 0.6, TURN_VIDEO_S + 0.2) : 0);
      }
      if (enterDotRef.current) {
        // on a phone the text covers the upper deck, so the tap point moves down the centre line
        const hy = vw >= vh ? HATCH.y : 280;
        enterDotRef.current.style.left = `${ox + HATCH.x * sv}px`;
        enterDotRef.current.style.top = `${oy + hy * sv}px`;
        enterDotRef.current.style.opacity = String(tr);
        enterDotRef.current.style.pointerEvents = tr > 0.5 ? 'auto' : 'none';
      }
      if (swipeRef.current) {
        swipeRef.current.style.left = `${ox + BOW_TIP.x * sv}px`;
        swipeRef.current.style.top = `${Math.min(oy + BOW_TIP.y * sv, vh - 70)}px`;
        swipeRef.current.style.opacity = String(tr);
        swipeRef.current.style.pointerEvents = tr > 0.5 ? 'auto' : 'none';
      }
      fade(captionRef.current, range(t, CAPTION_AT, CAPTION_AT + 1.2) * out, 2);
      if (skipRef.current) {
        const o = started && t < TRAILER_AT ? range(t, 0.8, 1.4) : 0;
        skipRef.current.style.opacity = String(o);
        skipRef.current.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
      }
      if (scrimRef.current) {
        scrimRef.current.style.opacity = String(started ? (1 - range(t, 0, 1)) * out : 1);
      }
      if (subScrimRef.current) subScrimRef.current.style.opacity = String(started ? range(t, 2.5, 3.5) * out : 0);
    };

    let lastTick = performance.now();
    const tick = () => {
      const dt = Math.min(0.05, (performance.now() - lastTick) / 1000);
      lastTick = performance.now();
      const zt = trailerWantedRef.current ? 1 : 0;
      trailerZoomRef.current += Math.max(-dt / 1.4, Math.min(dt / 2.2, zt - trailerZoomRef.current));
      const now = performance.now();
      const t = startRef.current == null ? -1 : (now - startRef.current) / 1000;
      let d = diveRef.current == null ? -1 : (now - diveRef.current) / 1000;
      if (phaseRef.current === 'leaving' && leaveRef.current != null) {
        // the dive in reverse: out of the drawing, back to the ship
        d = DIVE_S - (now - leaveRef.current) / 1000;
        if (d <= 0) {
          d = -1;
          diveRef.current = null;
          leaveRef.current = null;
          setPhaseBoth('done');
        }
      }
      const ph = phaseRef.current;
      if (ph === 'running' && t >= DONE_AT) setPhaseBoth('done');
      if (ph === 'entering' && d >= DIVE_S) {
        // landed on the first frame of the next scene: release the page there
        setPhaseBoth('entered');
        document.documentElement.style.overflow = '';
        // The welcome stage is taken out of the page (see the section's style), so the drawing scene
        // starts at the very top: nothing above to scroll to, and the same frame stays on screen.
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
      paint(t, d);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section ref={stageRef} className="relative bg-dark" style={{ height: '100svh', display: phase === 'entered' ? 'none' : undefined }} aria-label="Scene 0: welcome">
      <div className="grain absolute inset-0 overflow-hidden" style={{ background: '#060504' }}>
        {/* the next scene's first frame, waiting under the ship for the dive */}
        <div ref={roomRef} className="absolute inset-0 will-change-transform" style={{ opacity: 0, visibility: 'hidden' }}>
          <DeskRoomFrame onBack={phase === 'entered' ? () => window.dispatchEvent(new Event('walk:back')) : undefined} />
        </div>

        {/* the ship: the frames of the turn */}
        <div ref={shipRef} className="absolute inset-0">
          <div ref={camRef} className="absolute inset-0 will-change-transform">
            {FRAMES.map((file, i) => (
              <img
                key={file}
                ref={(el) => {
                  frameRefs.current[i] = el;
                }}
                src={resolveImageSrc(`walk/layers/${file}`)}
                alt={i === 0 ? 'The Titanic at dusk' : ''}
                aria-hidden={i === 0 ? undefined : true}
                fetchPriority={i === 0 ? 'high' : 'low'}
                decoding="async"
                draggable={false}
                className="absolute inset-0 w-full h-full object-cover"
                style={{ objectPosition: '75% 55%', opacity: i === 0 ? 1 : 0 }}
              />
            ))}
            <video
              ref={videoRef}
              src={resolveImageSrc(TURN_VIDEO)}
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              tabIndex={-1}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{ objectPosition: '75% 55%', opacity: 0 }}
            />
            <img
              ref={endRef}
              src={resolveImageSrc('walk/layers/ship_f4.webp')}
              alt=""
              aria-hidden="true"
              decoding="async"
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              style={{ opacity: 0 }}
            />
            <canvas ref={smokeRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />
          </div>

          <Gulls />

          {/* mist drifting over the water */}
          <div
            ref={mistRef}
            className="absolute -inset-x-[15%] inset-y-0 pointer-events-none will-change-transform"
            style={{
              background:
                'radial-gradient(55% 16% at 30% 80%, rgb(150 175 195 / 0.16), transparent 70%), radial-gradient(45% 12% at 78% 86%, rgb(150 175 195 / 0.12), transparent 70%), radial-gradient(60% 10% at 50% 72%, rgb(120 150 175 / 0.1), transparent 70%)',
            }}
            aria-hidden="true"
          />

          {/* legibility for the text on the left */}
          <div
            ref={scrimRef}
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(90deg, rgb(6 8 14 / 0.82) 0%, rgb(6 8 14 / 0.5) 40%, transparent 70%)' }}
            aria-hidden="true"
          />
          {/* ... and under the subtitles at the bottom */}
          <div
            ref={subScrimRef}
            className="absolute inset-0 pointer-events-none"
            style={{ opacity: 0, background: 'linear-gradient(0deg, rgb(6 8 14 / 0.85) 0%, rgb(6 8 14 / 0.6) 34%, transparent 62%)' }}
            aria-hidden="true"
          />

          {/* the two tap points ride on a copy of the camera, above the scrims so they stay bright */}
          <div ref={tapCamRef} className="absolute inset-0 pointer-events-none will-change-transform">
            {/* "Enter the story": tap the deckhouse */}
            <button
              ref={enterDotRef}
              type="button"
              onClick={enter}
              className="absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none"
              style={{ opacity: 0, pointerEvents: 'none' }}
              aria-label="Enter the story"
            >
              <span className="relative flex items-center justify-center w-14 h-14">
                <span className="absolute inset-0 rounded-full border border-bone/70 animate-ping" />
                <span className="absolute inset-2 rounded-full border border-accent bg-dark/40 backdrop-blur-sm transition-colors group-hover:bg-accent/30 group-focus-visible:bg-accent/30" />
                <span className="relative w-2 h-2 rounded-full bg-accent" />
              </span>
              <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap timecode text-xs uppercase tracking-[0.2em] text-bone drop-shadow-[0_1px_8px_rgb(0_0_0/0.9)]">
                Enter the story
              </span>
            </button>

            {/* bottom, on the bow: swipe up for the trailer */}
              {hasTrailer ? (
                <button
                  ref={swipeRef}
                  type="button"
                  onClick={openTrailer}
                  className="absolute -translate-x-1/2 flex flex-col items-center gap-1 text-bone drop-shadow-[0_1px_8px_rgb(0_0_0/0.9)]"
                  style={{ opacity: 0, pointerEvents: 'none' }}
                  aria-label="Watch the trailer"
                >
                  <ChevronUp className="w-6 h-6 animate-bounce" />
                  <span className="whitespace-nowrap timecode text-xs uppercase tracking-[0.2em]">Swipe up · Watch the trailer</span>
                </button>
              ) : (
                <span
                  ref={swipeRef as unknown as React.RefObject<HTMLSpanElement>}
                  className="absolute -translate-x-1/2 whitespace-nowrap timecode text-xs uppercase tracking-[0.2em] text-ash"
                  style={{ opacity: 0 }}
                >
                  Trailer · coming soon
                </span>
              )}
          </div>

          {/* the dot on the bow */}
          <button
            ref={dotRef}
            type="button"
            onClick={begin}
            className="absolute -translate-x-1/2 -translate-y-1/2 group focus:outline-none"
            aria-label="Touch the ship"
          >
            <span className="relative flex items-center justify-center w-14 h-14">
              <span className="absolute inset-0 rounded-full border border-bone/70 animate-ping" />
              <span className="absolute inset-2 rounded-full border border-accent bg-dark/40 backdrop-blur-sm transition-colors group-hover:bg-accent/30 group-focus-visible:bg-accent/30" />
              <span className="relative w-2 h-2 rounded-full bg-accent" />
            </span>
            <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap timecode text-xs uppercase tracking-[0.2em] text-bone drop-shadow-[0_1px_8px_rgb(0_0_0/0.9)]">
              Touch the ship
            </span>
          </button>

          {/* welcome */}
          <div ref={welcomeRef} className="absolute left-0 right-0 top-[18%] px-5 sm:px-8 pointer-events-none">
            <div className="max-w-6xl mx-auto">
              <span className="slate-label">Welcome aboard</span>
              <h1 className="mt-3 max-w-md text-3xl sm:text-5xl font-heading font-semibold uppercase text-bone leading-[1.05] drop-shadow-[0_2px_12px_rgb(0_0_0/0.7)]">
                This is <span className="text-accent">Titanic:</span> Ship of Legends
              </h1>
            </div>
          </div>

          {/* the story */}
          <div className="absolute left-0 right-0 top-[50%] sm:top-[58%] px-5 sm:px-8 pointer-events-none text-center">
            <div className="max-w-5xl mx-auto">
              <h2
                ref={(el) => {
                  lineRefs.current[0] = el;
                }}
                className="text-2xl sm:text-4xl lg:text-5xl font-heading font-semibold uppercase text-bone leading-[1.05] drop-shadow-[0_2px_12px_rgb(0_0_0/0.7)]"
                style={{ opacity: 0 }}
              >
                An iceberg. Dreams. <span className="text-accent">Second chances.</span>
              </h2>
              <p
                ref={(el) => {
                  lineRefs.current[1] = el;
                }}
                className="mt-4 mx-auto max-w-4xl text-bone/90 text-base sm:text-xl leading-relaxed drop-shadow-[0_1px_8px_rgb(0_0_0/0.8)]"
                style={{ opacity: 0 }}
              >
                The Titanic carried more than passengers. It carried ambition, desperation and hope.
              </p>
              <p
                ref={(el) => {
                  lineRefs.current[2] = el;
                }}
                className="mt-2 mx-auto max-w-4xl text-bone/90 text-base sm:text-xl leading-relaxed drop-shadow-[0_1px_8px_rgb(0_0_0/0.8)]"
                style={{ opacity: 0 }}
              >
                Follow ten lives from the shores they left behind to the choices that defined them.
              </p>
            </div>
          </div>

          {/* bottom: swipe up for the trailer; and the caption, like a documentary title card */}
          <div
            ref={captionRef}
            className="absolute right-5 sm:right-8 bottom-32 sm:bottom-8 text-right pointer-events-none drop-shadow-[0_1px_8px_rgb(0_0_0/0.9)]"
            style={{ opacity: 0 }}
          >
            <p className="timecode text-xs uppercase tracking-[0.25em] text-ash">Southampton, England</p>
            <p className="mt-1 font-heading text-2xl sm:text-3xl uppercase text-bone">10 April 1912</p>
          </div>

          <button
            ref={skipRef}
            type="button"
            onClick={skip}
            className="absolute bottom-6 right-6 timecode text-[11px] uppercase tracking-[0.2em] text-ash hover:text-bone transition-colors"
            style={{ opacity: 0, pointerEvents: 'none' }}
          >
            Skip
          </button>
        </div>
      </div>

      {trailerOpen && (
        <TrailerHall
          video={trailerVimeoId}
          onLeave={() => {
            // the way back is the same shot in reverse: the hall dissolves while the camera pulls out of the ship
            trailerWantedRef.current = false;
          }}
          onClose={() => setTrailerOpen(false)}
        />
      )}
    </section>
  );
};
