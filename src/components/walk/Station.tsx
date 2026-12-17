import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Play, Lock } from 'lucide-react';
import { resolveImageSrc } from '../../utils/publicUrl';
import { movingUp } from '../../utils/walkDirection';
import { WalkPlace, placeName, placeTime } from '../../data/walkPlaces';
import { useLanguage } from '../../i18n/LanguageContext';
import { WALK_VOICES } from '../../data/walkVoices';
import { useVoiceMode } from '../../utils/voiceMode';
import { createSmoother } from '../../utils/smoothScroll';
import { SkipButton, Typed, typingPlan } from './Typed';

/**
 * One stop of the walk: a room, the person who belonged in it, and the two
 * ways in — the episode's trailer, or the episode itself.
 *
 * The room is built from plates at different depths, driven by how far the
 * station has travelled through the viewport, so arriving at a person feels
 * like walking up to them rather than scrolling past a card.
 *
 * The walk is also the night. Every station carries a `flood` value: the water
 * line rises, the deck lists a little further, and the light goes colder from
 * one person to the next, so the ship is visibly going down around the
 * visitor by the time they reach the last cabin.
 *
 * Plates that have not been made yet fall back to a neutral interior and the
 * episode poster, so the structure can be walked before the art is finished.
 */

/**
 * A choppy swell: several sines of different length laid over each other, so no two crests are
 * alike. Every harmonic divides 600 evenly, so the 1200-wide path joins itself at its half and
 * can slide without a seam. The path runs from the crest down to the bottom edge.
 */
function swell(base: number, parts: [harmonic: number, amp: number, phase: number][]) {
  const pts: string[] = [];
  for (let x = 0; x <= 1200; x += 10) {
    let y = base;
    for (const [k, amp, ph] of parts) y += amp * Math.sin(((2 * Math.PI * k) / 600) * x + ph);
    pts.push(`${x} ${y.toFixed(1)}`);
  }
  const line = `M${pts.join(' L')}`;
  return { line, area: `${line} V100 H0 Z` };
}

type Rgb = [number, number, number];
/** The room's own colour at the waterline, from the bottom of its plate (a dark neutral until it is read). */
const NEUTRAL: Rgb = [30, 38, 44];
/** A wave layer's colour: the room's colour brightened by `k`, pulled `t` of the way toward `toward`. */
const tinted = (room: Rgb, [k, toward, t]: [number, Rgb, number]) =>
  room.map((v, i) => Math.round(Math.min(255, v * k) * (1 - t) + toward[i] * t)).join(',');

/**
 * Layers of different colours, each very see-through: where they overlap the water takes on a
 * depth no single tint has. `rgb` is the layer's colour, `top` its strength in the body of the wave (it
 * thins out toward the crest), `s` the seconds one drift takes, `bob` the rise and fall.
 */
/** The questions already asked in each room (by episode), kept until the page is reloaded. */
const SAVED_DIALOGUES: Record<number, number[]> = {};

/** Rooms where the ship's lights have begun to fail, each with its own slow, soft rhythm (see index.css). Never a hard flash. */
const FLICKER: Record<string, string> = {
  'third-class-berth': 'flk-a',
  'grand-staircase': 'flk-d',
  'second-class-cabin': 'flk-b',
  'smoking-room': 'flk-c',
  'first-class-cabin': 'flk-e',
};

const WAVES: { d: ReturnType<typeof swell>; tint: [number, Rgb, number]; top: number; s: number; bob: number; back: boolean }[] = [
  { d: swell(16, [[3, 7, 0.4], [5, 5, 2.1], [8, 3, 4.2], [13, 1.5, 1.1]]), tint: [0.8, [24, 70, 92], 0.3], top: 0.21, s: 11, bob: 3.4, back: false },
  { d: swell(24, [[4, 6, 1.7], [7, 4, 0.3], [11, 2.2, 5.0]]), tint: [0.5, [14, 36, 70], 0.3], top: 0.19, s: 8, bob: 2.8, back: true },
  { d: swell(30, [[2, 6, 3.1], [6, 4.5, 1.2], [9, 2.6, 2.6], [14, 1.2, 0.5]]), tint: [1.0, [40, 52, 60], 0.15], top: 0.14, s: 14, bob: 4.2, back: false },
  { d: swell(20, [[5, 4, 0.9], [8, 3, 3.8], [12, 1.8, 2.2]]), tint: [1.5, [120, 90, 60], 0.2], top: 0.08, s: 17, bob: 3.8, back: true },
];

/** Reading speeds, characters a second. */
const CPS = { line: 95, name: 46, body: 105 };
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** 0 at the edges of the station, 1 while it holds the frame. */
const arrival = (p: number) => clamp01(p / 0.3) * clamp01((1 - p) / 0.25);

export interface StationProps {
  place: WalkPlace;
  number: number;
  name: string;
  role: string;
  description: string;
  posterUrl?: string;
  /** Empty when the episode has no playable video yet. */
  video: string;
  trailer: string;
  locked: boolean;
  labels: { trailer: string; watch: string; soon: string; code: string };
  onPlay: (video: string, title: string) => void;
  onAskCode: () => void;
  /** The stop after this one, named: the end of a room is a door, not a wall. */
  next?: { label: string; go: () => void };
}

export const Station: React.FC<StationProps> = ({
  place, number, name, role, description, posterUrl, video, trailer, locked, labels, onPlay, onAskCode, next,
}) => {
  const { t, language } = useLanguage();
  const [voiceOn] = useVoiceMode();
  // in "their own words" mode a hero who has a conversation greets the visitor, then answers the
  // questions they pick; one without keeps the usual text
  const voice = voiceOn ? WALK_VOICES[number] : undefined;
  // the questions asked so far, in order: the conversation stays on screen, the newest answer being typed
  const [history, setHistory] = useState<number[]>(() => SAVED_DIALOGUES[number] ?? []);
  // the conversation is kept for the rest of the visit: leaving the room, or switching the mode or the language, does not clear it
  useEffect(() => {
    SAVED_DIALOGUES[number] = history;
  }, [number, history]);
  const asked = history.length ? history[history.length - 1] : null;
  const earlier = history.slice(0, -1);
  const question = voice && asked !== null ? voice.asks[asked]?.q[language] : undefined;
  const spoken = voice ? (asked !== null ? voice.asks[asked]?.a[language] : voice.greeting[language]) : undefined;
  // while the conversation is running, the greeting is only the first line of it; the plan is made from it
  const body = voice ? voice.greeting[language] : description;
  // the newest line stays in view as the conversation grows and as the answer is typed
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialogInnerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = dialogRef.current;
    const inner = dialogInnerRef.current;
    if (!box || !inner || !voice) return;
    const stick = () => {
      // follow the end unless the visitor has scrolled back up to read
      if (box.scrollHeight - box.scrollTop - box.clientHeight < 90) box.scrollTop = box.scrollHeight;
    };
    const ro = new ResizeObserver(stick);
    ro.observe(inner);
    box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
    return () => ro.disconnect();
  }, [voice, history.length]);

  const where = placeName(place, t.walk);
  const when = placeTime(place, t.walk);
  const trackRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [roomOk, setRoomOk] = useState(true);
  // the words come up like subtitles while the station holds the frame (a click finishes them)
  const [here, setHere] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const hereRef = useRef(false);
  const [typedDone, setTypedDone] = useState(false);
  const [actionsOn, setActionsOn] = useState(false);
  const [waterTone, setWaterTone] = useState<Rgb>(NEUTRAL);
  // the waterline names itself while the words are being written; it cannot be skipped and plays at every arrival
  const [tide, setTide] = useState(0);
  const skippedRef = useRef(false);
  skippedRef.current = skipped;
  // the cursor is on the person: the room leans in a little
  const [look, setLook] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    // what moves with the scroll glides toward it instead of stepping
    const smooth = createSmoother((p) => {
      const a = arrival(p);
      // the deck lists further as the night goes on — a few degrees at the
      // end; any more reads as a gimmick rather than a ship
      if (frameRef.current && !reduced) {
        const list = place.flood * 3.2 * (0.5 + 0.5 * a);
        frameRef.current.style.transform = `rotate(${(place.side === 'left' ? -1 : 1) * list}deg) scale(1.1)`;
      }
    });
    let first = true;

    const draw = () => {
      raf = 0;
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      const p = span > 0 ? clamp01(-rect.top / span) : 0;
      if (first) {
        smooth.snap(p);
        first = false;
      } else {
        smooth.set(p);
      }
      // the flood breathes instead of sitting still
      if (waterRef.current && !reduced) {
        waterRef.current.style.transform = `translate3d(0, ${Math.sin(Date.now() / 1600) * 0.7}%, 0)`;
      }
      // the words begin when the station holds the frame — timed, not tied to
      // how far the visitor has scrolled, so jumping straight here plays them too
      // as soon as the station holds the middle of the screen — wherever in it the visitor stops
      const mid = window.innerHeight / 2;
      const h = reduced || (rect.top < mid && rect.bottom > mid);
      if (hereRef.current !== h) {
        hereRef.current = h;
        // coming up into a station from the one below: it is already complete, nothing plays
        // (and so is a room with a conversation already in it: it is shown as it was left)
        if (h && (movingUp() || (SAVED_DIALOGUES[number]?.length ?? 0) > 0)) setSkipped(true);
        setHere(h);
        if (!h) setSkipped(false);
      }
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    // keep the swell alive once there is water to move
    // (only while the room is near the screen: nine rooms out of sight need no layout reads)
    let near = true;
    const io = new IntersectionObserver(([e]) => (near = e.isIntersecting), { rootMargin: '60% 0px' });
    if (trackRef.current) io.observe(trackRef.current);
    const tick = place.flood > 0.12 ? window.setInterval(() => near && onScroll(), 100) : 0;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (tick) window.clearInterval(tick);
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
      smooth.stop();
    };
  }, [place.side, place.flood]);

  // the plate is the whole shot: the room and the person who belonged in it
  const room = roomOk
    ? resolveImageSrc(`walk/places/${place.id}.webp`)
    : resolveImageSrc(posterUrl) ?? resolveImageSrc('walk/layers/corridor_calm.webp');
  const eyebrow = `${String(number).padStart(2, '0')} · ${where}`;
  const plan = typingPlan(
    [eyebrow, when, name, role, body].map((text, i) => ({ text, cps: i === 2 ? CPS.name : i === 4 ? CPS.body : CPS.line })),
    200,
  );
  // the water takes its colour from the room it rises in: the average of the bottom of the plate
  useEffect(() => {
    if (place.flood <= 0.12 || !room) return;
    const img = new Image();
    img.onload = () => {
      try {
        const cw = 32;
        const ch = 18;
        const c = document.createElement('canvas');
        c.width = cw;
        c.height = ch;
        const g = c.getContext('2d');
        if (!g) return;
        g.drawImage(img, 0, 0, cw, ch);
        const rows = Math.round(ch * 0.3);
        const d = g.getImageData(0, ch - rows, cw, rows).data;
        let r = 0;
        let gr = 0;
        let b = 0;
        for (let i = 0; i < d.length; i += 4) {
          r += d[i];
          gr += d[i + 1];
          b += d[i + 2];
        }
        const n = d.length / 4;
        setWaterTone([r / n, gr / n, b / n].map((v) => Math.round(v)) as Rgb);
      } catch {
        /* keep the neutral tone */
      }
    };
    img.src = room;
  }, [room, place.flood]);

  // "Skip" shows only while the words are still coming up
  useEffect(() => {
    if (!here) {
      setTypedDone(false);
      return;
    }
    const t = window.setTimeout(() => setTypedDone(true), plan.end + 300);
    return () => window.clearTimeout(t);
  }, [here, plan.end]);

  // the buttons come after the words — on their own timer, so a skip of the words
  // brings them in a moment later with their own fade instead of cutting it
  useEffect(() => {
    if (!here) {
      setActionsOn(false);
      return;
    }
    const t = window.setTimeout(() => setActionsOn(true), skipped ? 0 : plan.end);
    return () => window.clearTimeout(t);
  }, [here, skipped, plan.end]);

  const nameDone = plan.starts[3];
  useEffect(() => {
    if (!here || place.flood <= 0.12) {
      setTide(0);
      return;
    }
    // the spark runs while the words are still being written, as soon as the name is on the screen
    // once per arrival: the timer depends only on numbers, so a re-render cannot start it again
    const wait = skippedRef.current ? 600 : nameDone + 150;
    const timer = window.setTimeout(() => setTide(1), wait);
    return () => window.clearTimeout(timer);
  }, [here, nameDone, place.flood]);

  // a long description scrolls in its own window: while it is being written the window follows the end of the written text
  const bodyStart = plan.starts[4];
  useEffect(() => {
    const box = dialogRef.current;
    const inner = dialogInnerRef.current;
    if (!box || !inner || voice) return;
    if (!here) {
      box.scrollTop = 0;
      return;
    }
    if (skipped) return;
    box.scrollTop = 0;
    const t0 = performance.now();
    let raf = 0;
    let stopped = false;
    const step = () => {
      if (stopped) return;
      const now = performance.now() - t0;
      const max = box.scrollHeight - box.clientHeight;
      if (max > 2) {
        const f = clamp01((now - bodyStart) / Math.max(1, plan.end - bodyStart - 200));
        box.scrollTop = Math.min(max, Math.max(0, f * inner.scrollHeight - box.clientHeight + 36));
      }
      if (now < plan.end + 300) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    // the moment the visitor takes the scroll themselves, it is theirs
    const halt = () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
    box.addEventListener('wheel', halt, { passive: true });
    box.addEventListener('touchstart', halt, { passive: true });
    box.addEventListener('pointerdown', halt);
    return () => {
      halt();
      box.removeEventListener('wheel', halt);
      box.removeEventListener('touchstart', halt);
      box.removeEventListener('pointerdown', halt);
    };
  }, [here, skipped, voice, bodyStart, plan.end]);

  const textLeft = place.side === 'left';
  const hour = /(\d\d:\d\d)/.exec(place.time)?.[1];
  const tideText = t.walk.tide[place.flood < 0.35 ? 0 : place.flood < 0.6 ? 1 : place.flood < 0.85 ? 2 : 3];
  const waterHeight = 3 + place.flood * 16;

  return (
    <section
      ref={trackRef}
      id={`walk-episode-${number}`}
      aria-label={`Episode ${number}: ${name}`}
      style={{ height: '170vh' }}
      className="relative"
    >
      <div className="sticky top-0 h-screen overflow-hidden bg-dark">
        {/* everything the ship is made of lists together */}
        <div ref={frameRef} className="absolute inset-0">
          <div
            ref={roomRef}
            className="absolute inset-0"
            style={{
              transform: look ? 'scale(1.05)' : 'scale(1)',
              transformOrigin: textLeft ? '72% 45%' : '28% 45%',
              transition: 'transform 900ms cubic-bezier(.2,.7,.2,1)',
            }}
          >
            <img
              src={room}
              alt=""
              onError={() => setRoomOk(false)}
              className={`h-full w-full object-cover ${here ? FLICKER[place.id] ?? '' : ''}`}
              draggable={false}
            />
          </div>

          {/* the water she is taking on */}
          {place.flood > 0.12 && (
            <div
              ref={waterRef}
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 will-change-transform"
              style={{ height: `${waterHeight}%` }}
            >
              {/* the body of the water: see-through, darker and colder toward the bottom */}
              <div
                className="absolute inset-x-0 bottom-0 top-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(24,34,40,0) 0%, rgba(18,28,34,.14) 30%, rgba(9,16,21,.26) 65%, rgba(4,9,13,.38) 100%)',
                }}
              />
              {/* see-through swells from the line to the bottom of the screen */}
              {WAVES.map((w, i) => (
                <div
                  key={i}
                  aria-hidden
                  className="absolute inset-0 animate-[water-bob_ease-in-out_infinite]"
                  style={{ animationDuration: `${w.bob}s`, animationDelay: `${-i * 1.1}s` }}
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 1200 100"
                    preserveAspectRatio="none"
                    className="absolute bottom-0 left-0 top-0 h-full w-[200%] animate-[water-drift_linear_infinite]"
                    style={{ animationDuration: `${w.s}s`, animationDirection: w.back ? 'reverse' : 'normal' }}
                  >
                    <defs>
                      <linearGradient id={`wave-${i}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor={`rgb(${tinted(waterTone, w.tint)})`} stopOpacity="0" />
                        <stop offset="0.4" stopColor={`rgb(${tinted(waterTone, w.tint)})`} stopOpacity={w.top} />
                        <stop offset="1" stopColor={`rgb(${tinted(waterTone, w.tint)})`} stopOpacity={w.top} />
                      </linearGradient>
                    </defs>
                    <path d={w.d.area} fill={`url(#wave-${i})`} />
                  </svg>
                </div>
              ))}
              {tide > 0 && (
                <div key={tide} aria-hidden className="pointer-events-none absolute inset-x-0 top-0">
                  <div className="tide-spark absolute left-0 top-0 h-px w-[1.6%] animate-[tide-run_3.8s_cubic-bezier(.4,.05,.4,1)_both]"
                    style={{ background: 'linear-gradient(90deg, transparent, rgba(255,226,160,.95), rgba(255,255,255,.95))', boxShadow: '0 0 10px 1px rgba(255,214,130,.5)', borderRadius: 1 }} />
                  <p
                    className={`absolute bottom-4 max-w-[78%] text-[13px] font-light tracking-[0.04em] text-[#f4ede0] [text-shadow:0_0_14px_rgba(0,0,0,.95),0_1px_3px_rgba(0,0,0,.9)] ${textLeft ? 'right-[12%]' : 'left-[12%]'}`}
                  >
                    {/* a soft dark plate under the words, so they read over a bright room */}
                    <span
                      aria-hidden
                      className="absolute -inset-x-20 -inset-y-8"
                      style={{ background: 'radial-gradient(closest-side, rgba(3,7,11,.66), rgba(3,7,11,.32) 55%, rgba(3,7,11,0))', animation: 'tide-plate 17s linear 1s both' }}
                    />
                    {/* it comes in the way it goes: the hour first, then the words one after another */}
                    <span className="relative flex flex-wrap items-center gap-x-3">
                      {hour && (
                        <>
                          <span className="tabular-nums tracking-[0.12em] text-gold" style={{ animation: 'tide-in 2s ease-out 1s both, tide-out 2.2s ease-in 8.6s forwards' }}>{hour}</span>
                          <span className="h-3 w-px bg-gold/60" style={{ animation: 'tide-in 2s ease-out 1s both, tide-out 2.2s ease-in 8.6s forwards' }} />
                        </>
                      )}
                      <span className="flex flex-wrap gap-x-[0.35em]">
                        {tideText.split(' ').map((word, k) => (
                          <span key={k} className="inline-block" style={{ animation: `tide-in 2s ease-out ${1.7 + k * 0.4}s both, tide-out 2.4s ease-in ${9.8 + k * 0.45}s forwards` }}>{word}</span>
                        ))}
                      </span>
                    </span>
                  </p>
                </div>
              )}
              {/* the line where the water meets the room, lit by whatever lamp is left */}
              <div
                className="absolute inset-x-0 top-0 h-px"
                style={{
                  background:
                    'linear-gradient(90deg, transparent, rgba(226,194,136,.4), rgba(226,194,136,.14), transparent)',
                }}
              />
            </div>
          )}
        </div>

        {/* the lamps go colder and the air dirtier as she floods */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(18,42,58,${place.flood * 0.1}) 0%, rgba(6,16,26,${place.flood * 0.16}) 100%)`,
          }}
        />
        {/* keeps the words readable without flattening the room */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: textLeft
              ? 'linear-gradient(90deg, rgba(6,10,16,.9) 0%, rgba(6,10,16,.6) 30%, rgba(6,10,16,.05) 55%, rgba(6,10,16,0) 70%)'
              : 'linear-gradient(270deg, rgba(6,10,16,.9) 0%, rgba(6,10,16,.6) 30%, rgba(6,10,16,.05) 55%, rgba(6,10,16,0) 70%)',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(130% 100% at 50% 45%, rgba(0,0,0,0) 50%, rgba(0,0,0,.38) 100%)' }}
        />

        {here && !skipped && !typedDone && <SkipButton onClick={() => setSkipped(true)} />}

        <div className={`absolute inset-0 flex items-center ${textLeft ? 'justify-start' : 'justify-end'}`}>
          <div
            ref={textRef}
            onClick={() => setSkipped(true)}
            style={{ opacity: here ? 1 : 0, transition: `opacity ${here ? 300 : 500}ms ease` }}
            className="w-full max-w-[32rem] px-8 sm:px-14 lg:px-20"
          >
            <Typed as="p" active={here} skip={skipped} delay={plan.starts[0]} cps={CPS.line} text={eyebrow} className="block text-xs uppercase tracking-[0.42em] text-gold/80" />
            <Typed as="p" active={here} skip={skipped} delay={plan.starts[1]} cps={CPS.line} text={when} className="mt-1 block text-[11px] uppercase tracking-[0.3em] text-bone/60" />
            <Typed as="h2" active={here} skip={skipped} delay={plan.starts[2]} cps={CPS.name} text={name} className="mt-3 block font-display text-3xl leading-[1.02] tracking-tight sm:text-4xl lg:text-5xl" />
            <Typed as="p" active={here} skip={skipped} delay={plan.starts[3]} cps={CPS.line} text={role} className="mt-2 block text-sm uppercase tracking-[0.28em] text-bone/75" />
            {/* the conversation scrolls inside its own window, so a long one never pushes the page out of the frame */}
            <div
              ref={dialogRef}
              data-wheel-own=""
              className={
                voice
                  ? 'max-h-[50vh] overflow-y-auto overscroll-contain pr-2 [scrollbar-color:rgba(255,255,255,.22)_transparent] [scrollbar-width:thin] [mask-image:linear-gradient(to_bottom,transparent,black_22px)]'
                  : // a long description (some languages run longer) scrolls inside its own window instead of leaving the frame; once it has reached its end the page moves on
                    `max-h-[calc(100vh-26rem)] min-h-[7rem] overflow-y-auto pr-2 [scrollbar-color:rgba(255,255,255,.22)_transparent] ${typedDone || skipped ? '[scrollbar-width:thin]' : '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'}`
              }
            >
              <div ref={dialogInnerRef}>
            {/* once the conversation is under way the greeting and each earlier answer stay, quieter */}
            {voice && history.length > 0 && (
              <p className="mt-5 max-w-md text-[13px] leading-snug text-bone/60 [text-wrap:pretty]">{voice.greeting[language]}</p>
            )}
            {voice &&
              earlier.map((i) => (
                <div key={i} className="mt-3 max-w-md">
                  <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-bone/[0.07] px-4 py-2 text-[13px] text-bone/55">
                    {voice.asks[i]?.q[language]}
                  </p>
                  <p className="mt-2 text-[13px] leading-snug text-bone/70 [text-wrap:pretty]">{voice.asks[i]?.a[language]}</p>
                </div>
              ))}
            {/* the visitor's question, in gold, above the hero's answer */}
            {question && (
              <div key={`q${asked}`} className="mt-3 max-w-md animate-[fade-in-soft_400ms_ease-out_both]">
                <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm border border-gold/50 bg-gold/10 px-4 py-2 text-[13px] text-gold">
                  {question}
                </p>
              </div>
            )}
            <Typed
              key={spoken ? `voice-${asked ?? 'hello'}` : 'text'}
              as="p"
              active={here}
              skip={skipped}
              delay={asked === null ? plan.starts[4] : 0}
              cps={CPS.body}
              text={spoken ?? description}
              className={`${question ? 'mt-2' : history.length ? 'mt-3' : 'mt-5'} block max-w-md text-[15px] leading-relaxed text-bone/90 [text-wrap:pretty]`}
            />
              </div>
            </div>

            <div data-here={String(actionsOn)} data-skip={String(skipped)} className="mt-7">
              {voice && history.length < voice.asks.length && (
                <div className="reveal mb-5 max-w-md">
                  <p className="mb-2 text-right text-[10px] uppercase tracking-[0.28em] text-bone/50">{t.walk.ask}</p>
                  <div className="flex flex-wrap justify-end gap-2">
                  {voice.asks.map((ask, i) => history.includes(i) ? null : (
                    <button
                      key={i}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSkipped(false);
                        setHistory((h) => (h.includes(i) ? h : [...h, i]));
                      }}
                      className="rounded-full border border-bone/25 px-4 py-2 text-xs text-bone/75 transition hover:border-gold/60 hover:text-gold"
                    >
                      {ask.q[language]}
                    </button>
                  ))}
                  </div>
                </div>
              )}
              {/* the conversation has an end, and the end is a way on */}
              {voice && history.length >= voice.asks.length && (
                <p className="reveal mb-5 max-w-md text-right text-[12px] text-bone/60">{t.walk.talkDone}</p>
              )}
              <div className="reveal flex flex-wrap items-center gap-3">
              {trailer && (
                <button
                  type="button"
                  onClick={() => onPlay(trailer, `${name} — ${labels.trailer}`)}
                  className="inline-flex items-center gap-2 rounded-full border border-gold/50 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-gold transition hover:bg-gold/10"
                >
                  <Play className="h-3.5 w-3.5" /> {labels.trailer}
                </button>
              )}
              {video ? (
                <button
                  type="button"
                  onClick={() => onPlay(video, name)}
                  className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-dark transition hover:bg-gold/90"
                >
                  <Play className="h-3.5 w-3.5" /> {labels.watch}
                </button>
              ) : locked ? (
                <button
                  type="button"
                  onClick={onAskCode}
                  className="inline-flex items-center gap-2 rounded-full border border-bone/25 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-bone/70 transition hover:border-bone/50"
                >
                  <Lock className="h-3.5 w-3.5" /> {labels.code}
                </button>
              ) : (
                <span className="text-xs uppercase tracking-[0.2em] text-bone/55">{labels.soon}</span>
              )}
              {next && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    next.go();
                  }}
                  className="group inline-flex min-w-0 items-center gap-2 py-2 pl-1 text-xs text-bone/70 transition hover:text-gold"
                >
                  <span className="truncate">
                    <span className="uppercase tracking-[0.2em] text-bone/50 group-hover:text-gold/70">{t.walk.next}: </span>
                    {next.label}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" />
                </button>
              )}
              </div>
              {/* said in every room, where the words are: they are written, not recorded */}
              <p className="reveal mt-5 max-w-md text-[11px] leading-snug text-bone/45">{t.walk.dramatised}</p>
            </div>
          </div>
        </div>
        {/* the person's half of the frame: hovering it brings the room closer */}
        <div
          aria-hidden
          onMouseEnter={() => setLook(true)}
          onMouseLeave={() => setLook(false)}
          className={`absolute inset-y-0 w-1/2 ${textLeft ? 'right-0' : 'left-0'}`}
        />
      </div>
    </section>
  );
};
