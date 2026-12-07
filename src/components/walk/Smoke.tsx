import React, { useEffect, useRef } from 'react';

/**
 * Smoke for the opening: puffs rising from the funnel mouths and bending down-wind over the
 * still, whose own smoke is frozen, so the plume keeps moving. Same plumes as the earlier
 * intro (IntroScene), drawn in the picture's own pixels (2400 x 1339, covering the box it fills)
 * and placed inside the plate, so it follows every camera move.
 */
const IMG_W = 2400;
const IMG_H = 1339;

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


export const Smoke: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const soot = [11, 23, 37, 51].map((seed) => makeSprite('30,27,31', seed));
    // only a faint warmth at the mouth: the sprites are mostly grey
    const haze = [13, 29].map((seed) => makeSprite('112,72,68', seed));
    const lit = [7, 19].map((seed) => makeSprite('104,84,76', seed));
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const puffs: Puff[] = [];
    const acc = MOUTHS.map(() => 0);
    const size = () => {
      w = c.clientWidth;
      h = c.clientHeight;
      // drawn at the screen's own pixel density, so it is sharp on retina and phones
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(c);
    // nothing to draw while the opening is off screen
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) {
        // nothing to draw: stop the loop altogether until it is back on screen
        puffs.length = 0;
        ctx.clearRect(0, 0, w, h);
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(c);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || !w) return;
      ctx.clearRect(0, 0, w, h);
      const s = Math.max(w / IMG_W, h / IMG_H);
      const ox = (w - IMG_W * s) / 2;
      const oy = (h - IMG_H * s) / 2;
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
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
};
