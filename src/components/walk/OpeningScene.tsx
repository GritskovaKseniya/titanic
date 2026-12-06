import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveImageSrc } from '../../utils/publicUrl';
import { splitLastWord } from '../../utils/splitAccent';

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
  sky: { depth: 0.10, zoom: 0.10, x: 0 },
  ship: { depth: 0.55, zoom: 0.42, x: 0 },
};

/** How long the scene holds the viewport, in screen heights. */
const TRACK = 3;

const easeOut = (t: number) => 1 - Math.pow(1 - t, 2);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const OpeningScene: React.FC = () => {
  const { t } = useLanguage();
  const [titleLead, titleLast] = splitLastWord(t.hero.title);
  const trackRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const shipRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // progress 0..1 through the scene, and the pointer's offset from the centre
    let p = 0;
    let mx = 0;
    let my = 0;
    let raf = 0;

    const read = () => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      p = span > 0 ? clamp01(-rect.top / span) : 0;
    };

    const draw = () => {
      raf = 0;
      const e = easeOut(p);
      const put = (el: HTMLDivElement | null, l: Layer, mouse: number) => {
        if (!el) return;
        // the camera pushes in: deeper plates grow and slide less than near ones
        // the camera pushes IN: the near plate grows faster and drifts toward
        // the centre of frame, the far one barely moves — that difference is
        // what the eye reads as depth
        const scale = 1 + l.zoom * e;
        const ty = -l.depth * 5 * e;
        const tx = l.x - l.depth * 7 * e + mx * mouse;
        el.style.transform =
          `translate3d(${tx}%, ${ty + my * mouse * 0.4}%, 0) scale(${scale})`;
      };
      put(skyRef.current, PLATES.sky, reduced ? 0 : 0.5);
      put(shipRef.current, PLATES.ship, reduced ? 0 : 1.3);

      if (textRef.current) {
        // the text is the nearest plane of all: it leaves first
        const out = clamp01((p - 0.28) / 0.34);
        textRef.current.style.opacity = String(1 - out);
        textRef.current.style.transform =
          `translate3d(${-out * 14}%, ${-out * 6}vh, 0) scale(${1 - out * 0.06})`;
      }
      if (hintRef.current) hintRef.current.style.opacity = String(clamp01(1 - p * 6));
    };

    const onScroll = () => {
      read();
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const onMouse = (ev: PointerEvent) => {
      if (reduced) return;
      mx = (ev.clientX / window.innerWidth - 0.5) * 2;
      my = (ev.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(draw);
    };

    read();
    draw();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('pointermove', onMouse, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onMouse);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const plate = 'absolute inset-0 h-full w-full will-change-transform';

  return (
    <section
      ref={trackRef}
      aria-label="Opening: the Titanic at dusk"
      style={{ height: `${TRACK * 100}vh` }}
      className="relative"
    >
      <div className="sticky top-0 h-screen overflow-hidden bg-dark">
        {/* the frame itself — three plates at three depths */}
        <div className="absolute inset-0" style={{ perspective: '1200px' }}>
          <div ref={skyRef} className={plate}>
            <img
              src={resolveImageSrc('walk/layers/bg.webp')}
              alt=""
              className="h-full w-full object-cover"
              draggable={false}
            />
          </div>
          <div ref={shipRef} className={plate}>
            <img
              src={resolveImageSrc('walk/layers/ship.webp')}
              alt="The Titanic at dusk"
              className="h-full w-full object-cover"
              draggable={false}
            />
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

        {/* the text column, the nearest plane */}
        <div className="absolute inset-0 flex items-center">
          <div
            ref={textRef}
            className="w-full max-w-[34rem] px-8 will-change-transform sm:px-14 lg:px-20"
          >
            <p className="mb-4 text-xs uppercase tracking-[0.42em] text-gold/80">
              {t.hero.subline}
            </p>
            <h1 className="font-display text-4xl leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl">
              {titleLead} <span className="text-gold">{titleLast}</span>
            </h1>
            <p className="mt-6 max-w-md whitespace-pre-line text-base leading-relaxed text-bone/75 [text-wrap:pretty]">
              {t.hero.pitch}
            </p>
          </div>
        </div>

        <div
          ref={hintRef}
          className="pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 text-[11px] uppercase tracking-[0.4em] text-bone/45"
        >
          Scroll
        </div>
      </div>
    </section>
  );
};
