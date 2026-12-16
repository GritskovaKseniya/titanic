import { Play } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useSiteSettings } from '../../data/siteSettings';
import { resolveImageSrc } from '../../utils/publicUrl';
import { buildVimeoEmbed } from '../../utils/video';
import { movingUp } from '../../utils/walkDirection';
import { SkipButton, Typed, typingPlan } from './Typed';

/**
 * Scene 00b — the view from above.
 *
 * The opening's zoom lands here: the bow seen from straight above, the deck
 * lit by the last of the sun. A few lines say whom the series follows, and a
 * ring of turning words sits on the deck — touch it and the trailer plays.
 *
 * The ring leans toward the pointer as it comes near, and while the pointer is
 * on it the words step back and the picture closes in a little, like the lights
 * going down before a film.
 */

const CPS = { eyebrow: 95, title: 44, lead: 90, body: 100 };

export const AerialScene: React.FC<{ onTrailer: (video: string, title: string) => void }> = ({ onTrailer }) => {
  const { t } = useLanguage();
  const a = t.walk.aerial;
  const { trailerVimeoId } = useSiteSettings();
  const hasTrailer = !!buildVimeoEmbed(trailerVimeoId);

  const sectionRef = useRef<HTMLElement>(null);
  const orbRef = useRef<HTMLButtonElement>(null);
  const [here, setHere] = useState(false);
  const [lit, setLit] = useState(false); // pointer on the button: the lights go down
  const [done, setDone] = useState(false); // the words have all come up: the button and the date follow
  const [skipped, setSkipped] = useState(false);
  // the words come up once the view is on screen, and clear when it leaves
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setHere(e.isIntersecting && e.intersectionRatio > 0.55), { threshold: [0, 0.55, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // the ring leans toward the pointer when it comes near
  useEffect(() => {
    const el = orbRef.current;
    if (!el || window.matchMedia('(pointer: coarse)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy);
        const k = d < 220 ? 0.22 : 0;
        el.style.transform = `translate3d(${dx * k}px, ${dy * k}px, 0)`;
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  const plan = typingPlan(
    [
      { text: a.eyebrow, cps: CPS.eyebrow },
      { text: `${a.title} ${a.accent}`, cps: CPS.title },
      { text: a.lead, cps: CPS.lead },
      { text: a.body, cps: CPS.body },
    ],
    240,
    300,
  );

  // when the view is on screen the words type themselves; "Skip" (or arriving again) shows everything at once
  useEffect(() => {
    if (!here) {
      const reset = window.setTimeout(() => {
        setDone(false);
        setSkipped(false);
      }, 700);
      return () => window.clearTimeout(reset);
    }
    // coming up into the view from the map: it is already complete
    if (!skipped && movingUp()) {
      setSkipped(true);
      return;
    }
    if (skipped) {
      setDone(true);
      return;
    }
    const timer = window.setTimeout(() => setDone(true), plan.end + 500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, skipped]);
  const shown = done || skipped;

  return (
    <section ref={sectionRef} id="walk-aerial" aria-label={a.eyebrow} className="relative h-screen overflow-hidden bg-dark">
      {/* the picture: the bow from above, drifting slowly; closes in while the ring is touched */}
      <div className="absolute inset-0 transition-transform duration-[1400ms] ease-out" style={{ transform: lit ? 'scale(1.05)' : 'scale(1)' }}>
        <img
          src={resolveImageSrc('walk/layers/ship_f4.webp')}
          alt=""
          draggable={false}
          decoding="async"
          className="aerial-drift h-full w-full object-cover"
          style={{ animation: 'aerial-drift 26s ease-in-out infinite alternate' }}
        />
      </div>

      {/* the left third stays readable; the lights go down when the ring is touched */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(90deg, rgba(6,10,16,.88) 0%, rgba(6,10,16,.6) 26%, rgba(6,10,16,.1) 50%, rgba(6,10,16,0) 64%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 transition-opacity duration-[900ms]"
        style={{ opacity: lit ? 1 : 0, background: 'radial-gradient(60% 70% at 52% 50%, rgba(0,0,0,0) 0%, rgba(0,0,0,.62) 100%)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(125% 95% at 58% 48%, rgba(0,0,0,0) 50%, rgba(0,0,0,.45) 100%)' }}
      />

      {/* the words */}
      <div className={`absolute inset-0 flex items-start pt-24 transition-opacity duration-700 sm:items-center sm:pt-0 ${lit ? 'opacity-30' : 'opacity-100'}`}>
        <div className="w-full max-w-[34rem] px-8 sm:px-14 lg:px-20">
          <Typed as="p" active={here} skip={skipped} delay={plan.starts[0]} cps={CPS.eyebrow} text={a.eyebrow} className="mb-4 block text-xs uppercase tracking-[0.42em] text-gold/80" />
          <Typed
            as="h2"
            active={here}
            skip={skipped}
            delay={plan.starts[1]}
            cps={CPS.title}
            text={`${a.title} ${a.accent}`}
            accentFrom={a.title.length + 1}
            accentClass="text-gold"
            className="block font-display text-4xl leading-[0.98] tracking-tight sm:text-5xl lg:text-6xl"
          />
          <Typed as="p" active={here} skip={skipped} delay={plan.starts[2]} cps={CPS.lead} text={a.lead} className="mt-6 block max-w-md text-base leading-relaxed text-bone/90 [text-wrap:pretty]" />
          <Typed as="p" active={here} skip={skipped} delay={plan.starts[3]} cps={CPS.body} text={a.body} className="mt-4 hidden max-w-md text-sm leading-relaxed text-bone/80 [text-wrap:pretty] sm:block" />
        </div>
      </div>

      {/* the button on the deck: it pulses, and says what it is when it is touched */}
      {hasTrailer && (
        <div
          className="absolute left-1/2 top-[70%] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700 sm:left-[56%] sm:top-1/2"
          style={{ opacity: shown ? 1 : 0, pointerEvents: shown ? 'auto' : 'none' }}
        >
          <button
            ref={orbRef}
            type="button"
            aria-label={a.trailer}
            onClick={() => onTrailer(trailerVimeoId, a.trailer)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setLit(true)}
            onPointerLeave={(e) => {
              setLit(false);
              if (orbRef.current && e.pointerType === 'mouse') orbRef.current.style.transform = '';
            }}
            onFocus={() => setLit(true)}
            onBlur={() => setLit(false)}
            style={{ transition: 'transform 380ms cubic-bezier(.2,.7,.2,1)' }}
            className="group relative flex h-24 w-24 items-center justify-center outline-none focus:outline-none"
          >
            <span className="absolute inset-3 animate-ping rounded-full border border-gold/60 [animation-duration:2.4s] motion-reduce:animate-none" />
            <span className="absolute inset-3 animate-ping rounded-full border border-bone/40 [animation-delay:1.2s] [animation-duration:2.4s] motion-reduce:animate-none" />
            <span className="relative flex h-[4.5rem] w-[4.5rem] animate-[orb-pulse_2.4s_ease-in-out_infinite] items-center justify-center rounded-full border-2 border-gold/90 bg-dark/70 shadow-[0_0_28px_rgba(212,164,85,.35)] backdrop-blur-sm transition duration-500 group-hover:scale-110 group-hover:border-gold group-hover:bg-gold/20 group-focus-visible:scale-110 group-focus-visible:border-gold motion-reduce:animate-none">
              <Play size={26} strokeWidth={1.5} className="ml-0.5 fill-gold text-gold transition duration-500 group-hover:fill-gold" />
            </span>
            {/* a button on a dark sea has to say what it is without being touched first */}
            <span className="pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap text-[11px] uppercase tracking-[0.3em] text-bone/85 transition duration-300 [text-shadow:0_1px_8px_rgba(0,0,0,.9)] group-hover:text-gold group-focus-visible:text-gold">
              {a.trailer}
            </span>
          </button>
        </div>
      )}

      {/* the day the Titanic sailed */}
      <div
        className="pointer-events-none absolute bottom-8 right-6 text-right transition-opacity duration-1000 sm:right-10"
        style={{ opacity: shown && !lit ? 1 : 0 }}
      >
        <p className="text-[11px] uppercase tracking-[0.3em] text-bone/70 [text-shadow:0_1px_8px_rgba(0,0,0,.9)]">{t.walk.startPlace}</p>
        <p className="mt-1 font-display text-2xl text-bone [text-shadow:0_1px_10px_rgba(0,0,0,.9)] sm:text-3xl">{t.walk.startDate}</p>
      </div>

      {here && !shown && <SkipButton onClick={() => setSkipped(true)} />}
    </section>
  );
};
