import React, { useEffect, useRef, useState } from 'react';
import { Anchor, ArrowLeft, ArrowRight, Film, Map as MapIcon, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { resolveImageSrc } from '../../utils/publicUrl';

/**
 * The way around the walk.
 *
 * The voyage is one long scroll, which tells a visitor what is happening now
 * but never where they are in the whole, what comes next, or how to get back
 * to something they have passed. Two pieces answer that, and nothing else:
 *
 *  - the route rail along the foot of the screen — every stop as a point on
 *    one line, the current one named, the ones already walked filled in, and
 *    the step before and after it named in words at either end;
 *  - the chapter sheet behind the "Chapters" button, the whole route at once
 *    with a picture, a place and a state for each stop.
 */

export interface Stop {
  key: string;
  kind: 'cover' | 'trailer' | 'ship' | 'episode' | 'crew';
  /** The short name on the rail. */
  label: string;
  /** The full name in the chapter sheet. */
  title: string;
  /** Where and when, under the title. */
  sub?: string;
  episode?: number;
  thumb?: string;
  /** The hour this stop happens at: the route is a night, so it is also a clock. */
  time?: string;
  /** How far the sea has come by then, 0 to 1. */
  flood?: number;
  /** Where this stop sits on the blueprint, in % of it. */
  pin?: { x: number; y: number };
  go: () => void;
}

const StopIcon: React.FC<{ kind: Stop['kind']; className?: string }> = ({ kind, className }) =>
  kind === 'ship' ? (
    <MapIcon className={className} strokeWidth={1.5} />
  ) : kind === 'crew' ? (
    <Anchor className={className} strokeWidth={1.5} />
  ) : (
    <Film className={className} strokeWidth={1.5} />
  );

/**
 * The middle of the rail. The walk is one night, so the line of stops is also
 * a clock: it carries the hour of wherever the visitor stands, and the line
 * strung through the stops fills with the sea as the night goes on — gold at
 * Southampton, cold water by two in the morning.
 *
 * Resting on it opens the ship herself: the same cutaway as the map, every
 * berth on it, the waterline where it stands at this hour. From anywhere in
 * the walk, the ship is the menu.
 */
const RoutePill: React.FC<{
  stops: Stop[];
  at: number;
  seen: Set<string>;
  onChapters: () => void;
}> = ({ stops, at, seen, onChapters }) => {
  const { t } = useLanguage();
  const w = t.walk;
  const [open, setOpen] = useState(false);
  const shut = useRef(0);
  const here = at >= 0 ? stops[at] : undefined;
  const flood = here?.flood ?? 0;
  // how much of the route is behind the visitor, and how cold that water has turned
  const walked = ((at + 1) / stops.length) * 100;
  const sea = `linear-gradient(90deg, rgba(212,164,85,.75) 0%, rgba(212,164,85,${(0.7 - flood * 0.5).toFixed(2)}) ${Math.max(0, 100 - flood * 90).toFixed(0)}%, rgba(86,150,190,.9) 100%)`;

  const hold = () => {
    window.clearTimeout(shut.current);
    setOpen(true);
  };
  const release = () => {
    shut.current = window.setTimeout(() => setOpen(false), 160);
  };

  return (
    <div className="pointer-events-auto relative hidden shrink-0 md:block" onPointerEnter={hold} onPointerLeave={release}>
      {/* the ship, while the pointer rests on the route */}
      <div
        className={`absolute bottom-full left-1/2 w-[34rem] -translate-x-1/2 pb-3 transition duration-200 ${
          open ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'
        }`}
      >
        <div className="rounded-xl border border-bone/10 bg-[#0a1118]/97 p-3 shadow-[0_18px_50px_rgba(0,0,0,.6)] backdrop-blur-sm">
          <div className="relative overflow-hidden rounded-md">
            <img
              src={resolveImageSrc('walk/layers/blueprint.webp')}
              alt={w.mapAria}
              draggable={false}
              className="w-full select-none opacity-90"
            />
            {/* the sea at this hour, on the same reading as the map's own */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 transition-[height] duration-500"
              style={{ height: `${6 + flood * 40}%` }}
            >
              <div className="absolute inset-0 bg-[rgba(8,26,40,.6)]" />
              <div className="absolute inset-x-0 top-0 h-px bg-gold/60" />
            </div>

            {stops.map((s, i) =>
              s.pin ? (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    s.go();
                  }}
                  aria-label={s.label}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 p-2"
                  style={{ left: `${s.pin.x}%`, top: `${s.pin.y}%` }}
                >
                  <span
                    className={`block h-[6px] w-[6px] rounded-full ring-2 ring-[#0a1118] transition ${
                      i === at
                        ? 'bg-gold shadow-[0_0_8px_rgba(212,164,85,.8)]'
                        : seen.has(s.key)
                          ? 'bg-bone/70 group-hover:bg-gold'
                          : 'bg-bone/35 group-hover:bg-gold'
                    }`}
                  />
                  <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 w-max max-w-[11rem] -translate-x-1/2 truncate rounded border border-bone/10 bg-dark/95 px-2 py-1 text-[11px] text-bone/90 opacity-0 transition group-hover:opacity-100">
                    {s.label}
                  </span>
                </button>
              ) : null,
            )}
          </div>
          <p className="mt-2 px-1 text-center text-[10px] uppercase tracking-[0.28em] text-bone/45">{w.pickBerth}</p>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-full border border-bone/10 bg-dark/60 px-4 py-2 backdrop-blur-sm transition hover:border-gold/25">
        <button
          type="button"
          onClick={onChapters}
          className="text-[10px] uppercase tracking-[0.28em] text-bone/45 transition hover:text-gold"
        >
          {w.route}
        </button>

        {/* the stops strung on one line, and the sea coming up it */}
        <span className="relative flex items-center gap-[5px]">
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-bone/15" />
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 top-1/2 h-px -translate-y-1/2 transition-all duration-500"
            style={{ width: `${walked}%`, background: sea }}
          />
          {stops.map((s, i) => {
            const now = i === at;
            const done = seen.has(s.key) && !now;
            const grouped = i > 0 && stops[i - 1].kind !== s.kind && !(stops[i - 1].kind === 'cover' || s.kind === 'ship');
            return (
              <button
                key={s.key}
                type="button"
                onClick={s.go}
                aria-label={s.label}
                aria-current={now ? 'step' : undefined}
                className={`group relative block px-[3px] py-3 ${grouped ? 'ml-2' : ''}`}
              >
                <span
                  className={`block rounded-full ring-2 ring-dark transition-all duration-300 ${
                    now
                      ? 'h-[7px] w-[7px] bg-gold shadow-[0_0_8px_rgba(212,164,85,.7)]'
                      : done
                        ? 'h-[5px] w-[5px] bg-bone/65 group-hover:bg-gold'
                        : 'h-[5px] w-[5px] bg-bone/30 group-hover:bg-gold/80'
                  }`}
                />
                {/* its name and its hour, while the pointer is on it */}
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 w-max max-w-[13rem] -translate-x-1/2 rounded border border-bone/10 bg-dark/95 px-2 py-1 text-left opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  {s.time && <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-gold/80">{s.time}</span>}
                  <span className="block truncate text-[11px] text-bone/90">{s.label}</span>
                </span>
              </button>
            );
          })}
        </span>

        {/* the hour it is here, and whose room this is; it opens the whole list */}
        <button type="button" onClick={onChapters} className="flex min-w-0 items-baseline gap-2 transition hover:text-gold">
          <span className="shrink-0 font-mono text-[10px] tracking-[0.18em] text-bone/40">
            {String(at + 1).padStart(2, '0')}/{stops.length}
          </span>
          {here?.time && (
            <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-[0.18em] text-gold/75 lg:block">{here.time}</span>
          )}
          <span className="max-w-[12rem] truncate text-xs text-bone/85">{here?.label ?? ''}</span>
        </button>
      </div>
    </div>
  );
};

/** The rail: one line with every stop on it, and the step either side of here in words. */
export const RouteRail: React.FC<{
  stops: Stop[];
  at: number;
  seen: Set<string>;
  onChapters: () => void;
}> = ({ stops, at, seen, onChapters }) => {
  const { t } = useLanguage();
  const w = t.walk;
  const prev = at > 0 ? stops[at - 1] : null;
  const next = at >= 0 && at < stops.length - 1 ? stops[at + 1] : null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 animate-[fade-in-soft_700ms_ease-out_both]">
      <div className="h-16 bg-gradient-to-t from-dark/95 via-dark/70 to-transparent" />
      <div className="relative -mt-12 flex items-center gap-4 px-5 pb-3 sm:px-8">
        {/* the step before: named, so going back is never a guess */}
        <div className="flex min-w-0 flex-1 justify-start">
          {prev && (
            <button
              type="button"
              onClick={prev.go}
              className="pointer-events-auto group inline-flex min-w-0 items-center gap-2 py-2 text-left text-xs text-bone/70 transition hover:text-gold"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 transition group-hover:-translate-x-0.5" />
              <span className="truncate">
                <span className="uppercase tracking-[0.2em] text-bone/45 group-hover:text-gold/70">{w.prev}: </span>
                {prev.label}
              </span>
            </button>
          )}
        </div>

        {/* the route itself: a line of stops, a clock, and the ship behind it */}
        <RoutePill stops={stops} at={at} seen={seen} onChapters={onChapters} />

        {/* the step after: the end of a chapter is never a dead end */}
        <div className="flex min-w-0 flex-1 justify-end">
          {next && (
            <button
              type="button"
              onClick={next.go}
              className="pointer-events-auto group inline-flex min-w-0 items-center gap-2 py-2 text-right text-xs text-bone/70 transition hover:text-gold"
            >
              <span className="truncate">
                <span className="uppercase tracking-[0.2em] text-bone/45 group-hover:text-gold/70">{w.next}: </span>
                {next.label}
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * The chapters: the ten people, each with the room they are in, the hour it is
 * there and whether it has been visited. The four places that are not a
 * passenger — the cover, the trailer, the ship and the crew — are the menu in
 * the header, not chapters, and are not listed here.
 */
export const ChapterSheet: React.FC<{
  stops: Stop[];
  at: number;
  seen: Set<string>;
  onClose: () => void;
}> = ({ stops, at, seen, onClose }) => {
  const { t } = useLanguage();
  const w = t.walk;
  const chapters = stops.filter((s) => s.kind === 'episode');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={w.chapters}
      style={{ backgroundColor: 'rgba(5,9,14,.97)' }}
      className="fixed inset-0 z-[70] animate-[fade-in-soft_280ms_ease-out_both] overflow-y-auto backdrop-blur-md"
    >
      <div className="mx-auto max-w-5xl px-6 py-14 sm:px-10">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-[0.42em] text-gold/80">{w.mapTitle}</p>
            <h2 className="mt-2 font-display text-3xl tracking-tight">{w.chapters}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={w.skip}
            className="-mr-2 flex h-11 w-11 items-center justify-center text-bone/60 transition hover:text-gold"
          >
            <X className="h-5 w-5" strokeWidth={1.5} />
          </button>
        </div>

        <ul className="mt-9 grid gap-2 sm:grid-cols-2">
          {chapters.map((s) => {
            const now = stops[at]?.key === s.key;
            const done = seen.has(s.key) && !now;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    s.go();
                  }}
                  className={`group flex w-full items-center gap-4 rounded-lg border px-3 py-3 text-left transition ${
                    now ? 'border-gold/50 bg-gold/[0.07]' : 'border-bone/10 hover:border-gold/35 hover:bg-bone/[0.03]'
                  }`}
                >
                  <span className="relative h-14 w-20 shrink-0 overflow-hidden rounded bg-[#0e1822]">
                    {s.thumb ? (
                      <img
                        src={s.thumb}
                        alt=""
                        aria-hidden
                        draggable={false}
                        className={`h-full w-full object-cover transition duration-500 ${done || now ? 'opacity-90' : 'opacity-45 grayscale group-hover:opacity-80 group-hover:grayscale-0'}`}
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center text-bone/45">
                        <StopIcon kind={s.kind} className="h-5 w-5" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10px] uppercase tracking-[0.28em] text-bone/45">
                      {s.episode ? String(s.episode).padStart(2, '0') : '—'}
                      {s.sub ? <span className="text-bone/35"> · {s.sub}</span> : null}
                    </span>
                    <span className="mt-1 block truncate text-[15px] text-bone/90">{s.title}</span>
                    <span
                      className={`mt-1 block text-[11px] uppercase tracking-[0.2em] ${
                        now ? 'text-gold' : done ? 'text-bone/55' : 'text-bone/35'
                      }`}
                    >
                      {now ? w.youAreHere : done ? w.seen : w.unseen}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* the words are written, the pictures rebuilt: said once, plainly, where the whole route is listed */}
        <p className="mt-10 max-w-2xl text-[12px] leading-relaxed text-bone/55">{w.dramatised}</p>
      </div>
    </div>
  );
};
