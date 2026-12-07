import React, { useEffect, useRef } from 'react';
import { LampBack, LAMP } from './LampBack';
import { resolveImageSrc } from '../../utils/publicUrl';

/* Scene 00 → 01 of the walk-through: from the drawing on the desk into the ship.

   1. A desk photo with a blank sheet; an ink plan of the ship is laid onto the
      sheet with a perspective (homography) transform so it sits in the photo.
   2. The camera pushes in and falls into a point of the plan.
   3. The plan floods with light and gives way to a corridor between staterooms
      (one-point perspective, vanishing point at the frame centre, so the zoom
      lands in it).
   4. The camera walks down the corridor while the ship's state turns: the calm
      render cross-fades into the sinking one, the frame rolls, the lights fail.

   Everything on the desk lives in the photo's own pixel space (DESK_W x DESK_H)
   inside one element, so the camera is a single translate+scale. */

const DESK_W = 2752;
const DESK_H = 1536;
const PLAN_W = 3168; // plan_ink.png (the 1584px plan at 2x)
const PLAN_H = 1344;

// Corners of the blank sheet in the desk photo, in photo pixels: TL, TR, BR, BL.
// Re-measure these whenever the desk render changes.
const SHEET: [number, number][] = [
  [834, 1009],
  [1959, 1009],
  [2026, 1263],
  [771, 1263],
];
// The spot on the plan we fall into, as a fraction of the plan (amidships).
const FOCUS = { x: 0.52, y: 0.6 };
// Where the corridor's vanishing point sits, as a fraction of the frame.
const VP = '50% 51%';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) => t * t * (3 - 2 * t);

/** 3x3 homography taking the unit rectangle (0,0)(w,0)(w,h)(0,h) to four points. */
function homography(w: number, h: number, dst: [number, number][]): number[] {
  const src: [number, number][] = [[0, 0], [w, 0], [w, h], [0, h]];
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  // Gauss-Jordan on the 8x8 system.
  const n = 8;
  for (let i = 0; i < n; i++) {
    let max = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[max][i])) max = r;
    [A[i], A[max]] = [A[max], A[i]];
    [b[i], b[max]] = [b[max], b[i]];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const h8 = b.map((v, i) => v / A[i][i]);
  return [...h8, 1];
}

/** Inverse and product of 3x3 matrices (row-major). */
function inv3(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}
function mul3(p: number[], q: number[]): number[] {
  const r: number[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(p[i * 3] * q[j] + p[i * 3 + 1] * q[3 + j] + p[i * 3 + 2] * q[6 + j]);
  return r;
}

/** Apply the homography to a point. */
function project(H: number[], x: number, y: number): [number, number] {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

/** One word of the heading: it rises and fades in a beat after the one before, once the drawing scene is on screen. */
const Word: React.FC<{ i: number; accent?: boolean; children: React.ReactNode }> = ({ i, accent, children }) => (
  <span
    className={`inline-block mr-[0.28em] opacity-0 translate-y-5 blur-[3px] transition-all duration-[900ms] ease-out group-data-[in='1']:opacity-100 group-data-[in='1']:translate-y-0 group-data-[in='1']:blur-0 ${accent ? 'text-accent' : ''}`}
    style={{ transitionDelay: `${0.5 + i * 0.22}s` }}
  >
    {children}
  </span>
);

export const EntryScene: React.FC = () => {
  const stageRef = useRef<HTMLElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const planRef = useRef<HTMLDivElement>(null);
  const lampRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const floodRef = useRef<HTMLDivElement>(null);
  const hallRef = useRef<HTMLDivElement>(null);
  const calmRef = useRef<HTMLImageElement>(null);
  const lateRef = useRef<HTMLImageElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const hallTextRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const world = worldRef.current;
    const plan = planRef.current;
    if (!stage || !world || !plan) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Lay the plan on the sheet.
    const H = homography(PLAN_W, PLAN_H, SHEET);
    plan.style.transform = `matrix3d(${H[0]},${H[3]},0,${H[6]},${H[1]},${H[4]},0,${H[7]},0,0,1,0,${H[2]},${H[5]},0,${H[8]})`;
    const [fx, fy] = project(H, FOCUS.x * PLAN_W, FOCUS.y * PLAN_H);

    let target = 0;
    let shown = 0;
    let raf = 0;

    const paint = (p: number, now: number) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const k = Math.max(vw / DESK_W, vh / DESK_H); // "cover" scale of the photo

      // --- the desk: push in, then fall into the plan --------------------
      const push = easeInOut(range(p, 0, 0.32));
      const fall = easeInOut(range(p, 0.14, 0.52));
      const z = (vw < vh ? lerp(1, 1.1, push) : lerp(1.22, 1.45, push)) * lerp(1, 7, fall ** 1.5);
      const s = k * z;
      // Where the focus point sits on screen: at rest, wherever the cover crop
      // puts it; during the fall, drawn to the screen centre.
      const restX = (vw - DESK_W * k) / 2 + fx * k;
      const restY = (vh - DESK_H * k) / 2 + fy * k;
      const sx = lerp(restX, vw / 2, fall);
      const sy = lerp(restY, vh / 2, fall);
      // The camera rises: the desk, first seen at a slant, is tilted up to a top-down view of the sheet
      // while we close in. Written as a warp of the photo: the four corners of the sheet go from where
      // the plain push has them to a flat rectangle (the plan's proportions) around the point we fall into.
      const tilt = easeInOut(range(p, 0.05, 0.3));
      if (tilt > 0.0005) {
        const aspect = PLAN_W / PLAN_H;
        const zr = z / (vw < vh ? 1 : 1.22);
        const rw = Math.min(vw * 0.8, vh * 0.72 * aspect) * zr;
        const rh = rw / aspect;
        const left = vw / 2 - FOCUS.x * rw;
        const top = vh / 2 - FOCUS.y * rh;
        const flat = [[left, top], [left + rw, top], [left + rw, top + rh], [left, top + rh]];
        const Q = SHEET.map(([x, y], i): [number, number] => [
          lerp(sx - fx * s + s * x, flat[i][0], tilt),
          lerp(sy - fy * s + s * y, flat[i][1], tilt),
        ]);
        const M = mul3(homography(PLAN_W, PLAN_H, Q), inv3(H));
        const n = M[8];
        world.style.transform = `matrix3d(${M[0] / n},${M[3] / n},0,${M[6] / n},${M[1] / n},${M[4] / n},0,${M[7] / n},0,0,1,0,${M[2] / n},${M[5] / n},0,1)`;
      } else {
        world.style.transform = `translate3d(${sx - fx * s}px, ${sy - fy * s}px, 0) scale(${s})`;
      }
      if (lampRef.current) lampRef.current.style.opacity = String(lerp(1, 0.2, range(p, 0.2, 0.5)));
      if (backRef.current) {
        // the tap on the lamp that leads back to the ship, only on the first frame
        const o = 1 - range(p, 0.01, 0.05);
        backRef.current.style.left = `${sx - fx * s + LAMP.x * s}px`;
        backRef.current.style.top = `${sy - fy * s + LAMP.y * s}px`;
        backRef.current.style.opacity = String(o);
        backRef.current.style.pointerEvents = o > 0.5 ? 'auto' : 'none';
      }

      const tOut = range(p, 0.04, 0.16);
      if (titleRef.current) {
        titleRef.current.style.opacity = String(1 - tOut);
        titleRef.current.style.transform = `translate3d(0, ${-tOut * 6}vh, 0)`;
      }
      if (hintRef.current) hintRef.current.style.opacity = String(1 - range(p, 0.02, 0.08));
      // the words come in once this scene is the one on screen (and again each time we arrive)
      const here = stage.getBoundingClientRect().top < vh * 0.4 ? '1' : '0';
      if (titleRef.current && titleRef.current.dataset.in !== here) titleRef.current.dataset.in = here;
      if (hintRef.current && hintRef.current.dataset.in !== here) hintRef.current.dataset.in = here;

      // --- the plan floods with light, the corridor opens -----------------
      const flood = easeInOut(range(p, 0.38, 0.58)) * (1 - easeInOut(range(p, 0.6, 0.74)));
      if (floodRef.current) floodRef.current.style.opacity = String(flood * 0.92);
      const hall = easeInOut(range(p, 0.5, 0.72));
      const arrive = easeOutCubic(range(p, 0.5, 0.78));
      // walking down the corridor (a slow push toward the vanishing point)
      const walk = easeInOut(range(p, 0.72, 1));
      const hallScale = lerp(1.9, 1, arrive) * lerp(1, 1.4, walk);

      // --- the ship's state turns -----------------------------------------
      const doom = easeInOut(range(p, 0.8, 1));
      const roll = -doom * 9; // degrees: the corridor lists
      if (hallRef.current) {
        hallRef.current.style.opacity = String(hall);
        // the corridor lists (rolls) near the end: scale it up just enough that the turned picture still
        // covers the whole frame, with no bare edges
        const th = (Math.abs(roll) * Math.PI) / 180;
        const aspect = Math.max(vw / vh, vh / vw);
        const cover = Math.cos(th) + aspect * Math.sin(th);
        hallRef.current.style.transform = `scale(${hallScale * cover}) rotate(${roll}deg)`;
      }
      if (lateRef.current) {
        // the lights falter as the ship goes: flicker the late render's opacity only
        const f = Math.sin(now / 80) * Math.sin(now / 310);
        const flick = doom > 0.05 ? 1 - Math.max(0, f) * 0.25 * doom : 1;
        lateRef.current.style.opacity = String(clamp(range(doom, 0.05, 0.9)) * flick);
      }
      if (dimRef.current) dimRef.current.style.opacity = String(doom * 0.35);

      const tIn = easeOutCubic(range(p, 0.76, 0.86));
      const tEnd = range(p, 0.9, 0.98);
      if (hallTextRef.current) hallTextRef.current.style.opacity = String(tIn * (1 - tEnd));
    };

    const tick = () => {
      const rect = stage.getBoundingClientRect();
      target = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight));
      shown = reduced ? target : shown + (target - shown) * 0.12;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      paint(shown, performance.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section ref={stageRef} className="relative bg-dark" style={{ height: '720svh' }} aria-label="Scene 0: the blueprint">
      <div className="sticky top-0 h-[100svh] overflow-hidden" style={{ background: '#060504' }}>
        {/* the desk photo, with the plan laid on the sheet */}
        <div
          ref={worldRef}
          className="absolute left-0 top-0 will-change-transform"
          style={{ width: DESK_W, height: DESK_H, transformOrigin: '0 0' }}
        >
          <img
            src={resolveImageSrc('walk/layers/desk.webp')}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="async"
            draggable={false}
            className="absolute inset-0"
            style={{ width: DESK_W, height: DESK_H, maxWidth: 'none' }}
          />
          <div
            ref={planRef}
            className="absolute left-0 top-0"
            style={{ width: PLAN_W, height: PLAN_H, transformOrigin: '0 0', mixBlendMode: 'multiply', opacity: 0.92 }}
          >
            <img
              src={resolveImageSrc('walk/layers/plan_ink.png')}
              alt="Plan of the ship"
              draggable={false}
              decoding="async"
              className="absolute inset-0"
              style={{ width: PLAN_W, height: PLAN_H, maxWidth: 'none' }}
            />
          </div>
          {/* pencil, ruler and weights lie on top of the sheet, so on top of the ink too */}
          <img
            src={resolveImageSrc('walk/layers/desk_over.webp')}
            alt=""
            aria-hidden="true"
            decoding="async"
            draggable={false}
            className="absolute inset-0 pointer-events-none"
            style={{ width: DESK_W, height: DESK_H, maxWidth: 'none' }}
          />
        </div>

        <div
          ref={lampRef}
          className="absolute inset-0 pointer-events-none"
          style={{ background:
              'linear-gradient(180deg, rgb(6 10 18 / 0.78) 0%, rgb(6 10 18 / 0.35) 28%, transparent 48%), linear-gradient(90deg, rgb(6 10 18 / 0.55) 0%, transparent 55%), radial-gradient(120% 90% at 50% 50%, transparent 45%, rgb(0 0 0 / 0.65) 100%)',
          }}
          aria-hidden="true"
        />

        <div ref={floodRef} className="absolute inset-0 bg-[#f1e6cf] mix-blend-screen pointer-events-none" style={{ opacity: 0 }} aria-hidden="true" />

        {/* the corridor: calm render, with the sinking render cross-fading over it */}
        <div ref={hallRef} className="absolute inset-0 pointer-events-none" style={{ opacity: 0, transformOrigin: VP }}>
          <img
            ref={calmRef}
            src={resolveImageSrc('walk/layers/corridor_calm.webp')}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <img
            ref={lateRef}
            src={resolveImageSrc('walk/layers/corridor_late.webp')}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover"
            style={{ opacity: 0 }}
          />
        </div>
        <div ref={dimRef} className="absolute inset-0 bg-black pointer-events-none" style={{ opacity: 0 }} aria-hidden="true" />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'radial-gradient(90% 80% at 50% 50%, transparent 55%, rgb(0 0 0 / 0.55) 100%)' }}
          aria-hidden="true"
        />

        <div ref={hallTextRef} className="absolute inset-x-0 bottom-[10%] text-center px-5 pointer-events-none" style={{ opacity: 0 }}>
          <span className="slate-label">Scene 01 · The corridor</span>
        </div>

        <div ref={titleRef} className="group absolute left-0 right-0 top-[14%] px-5 sm:px-8 pointer-events-none" data-in="0">
          <div className="max-w-6xl mx-auto">
            <h2 className="max-w-md text-3xl sm:text-5xl font-heading font-semibold uppercase text-bone leading-[1.05] drop-shadow-[0_2px_12px_rgb(0_0_0/0.7)]">
              {['Before', 'the', 'ship,'].map((w, i) => (
                <Word key={w} i={i}>{w}</Word>
              ))}
              {['a', 'drawing'].map((w, i) => (
                <Word key={w} i={i + 3} accent>{w}</Word>
              ))}
            </h2>
          </div>
        </div>

        <div
          ref={hintRef}
          className="group absolute bottom-8 left-0 right-0 text-center timecode text-xs uppercase tracking-[0.2em] text-bone drop-shadow-[0_1px_8px_rgb(0_0_0/0.9)] pointer-events-none"
          data-in="0"
        >
          Scroll to enter the drawing
        </div>

        <LampBack ref={backRef} onTap={() => window.dispatchEvent(new Event('walk:back'))} />
      </div>
    </section>
  );
};

/** The first frame of EntryScene, static. The welcome scene dives into this
    picture, so it must match the frame EntryScene starts with, to the pixel. */
export const DeskRoomFrame: React.FC<{ onBack?: () => void }> = ({ onBack }) => {
  const worldRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const planRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const world = worldRef.current;
    const plan = planRef.current;
    if (!world || !plan) return;
    const H = homography(PLAN_W, PLAN_H, SHEET);
    plan.style.transform = `matrix3d(${H[0]},${H[3]},0,${H[6]},${H[1]},${H[4]},0,${H[7]},0,0,1,0,${H[2]},${H[5]},0,${H[8]})`;
    const [fx, fy] = project(H, FOCUS.x * PLAN_W, FOCUS.y * PLAN_H);
    const place = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const k = Math.max(vw / DESK_W, vh / DESK_H);
      const s = k * (vw < vh ? 1 : 1.22); // the zoom EntryScene starts with
      const restX = (vw - DESK_W * k) / 2 + fx * k;
      const restY = (vh - DESK_H * k) / 2 + fy * k;
      world.style.transform = `translate3d(${restX - fx * s}px, ${restY - fy * s}px, 0) scale(${s})`;
      if (backRef.current) {
        backRef.current.style.left = `${restX - fx * s + LAMP.x * s}px`;
        backRef.current.style.top = `${restY - fy * s + LAMP.y * s}px`;
      }
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: '#060504' }}>
      <div ref={worldRef} className="absolute left-0 top-0" style={{ width: DESK_W, height: DESK_H, transformOrigin: '0 0' }}>
        <img
          src={resolveImageSrc('walk/layers/desk.webp')}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute inset-0"
          style={{ width: DESK_W, height: DESK_H, maxWidth: 'none' }}
        />
        <div
          ref={planRef}
          className="absolute left-0 top-0"
          style={{ width: PLAN_W, height: PLAN_H, transformOrigin: '0 0', mixBlendMode: 'multiply', opacity: 0.92 }}
        >
          <img
            src={resolveImageSrc('walk/layers/plan_ink.png')}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="absolute inset-0"
            style={{ width: PLAN_W, height: PLAN_H, maxWidth: 'none' }}
          />
        </div>
        <img
          src={resolveImageSrc('walk/layers/desk_over.webp')}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute inset-0 pointer-events-none"
          style={{ width: DESK_W, height: DESK_H, maxWidth: 'none' }}
        />
      </div>
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgb(6 10 18 / 0.78) 0%, rgb(6 10 18 / 0.35) 28%, transparent 48%), linear-gradient(90deg, rgb(6 10 18 / 0.55) 0%, transparent 55%), radial-gradient(120% 90% at 50% 50%, transparent 45%, rgb(0 0 0 / 0.65) 100%)',
        }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(90% 80% at 50% 50%, transparent 55%, rgb(0 0 0 / 0.55) 100%)' }}
        aria-hidden="true"
      />
      <LampBack ref={backRef} onTap={onBack} active={!!onBack} />
    </div>
  );
};
