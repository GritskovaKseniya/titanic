import { useLanguage } from '../../i18n/LanguageContext';
import React, { useEffect, useMemo, useState } from 'react';

/**
 * Subtitles: a line of text that comes up phrase by phrase, each phrase fading in
 * word by word and staying, paced the way a reader takes it in.
 *
 * The whole line is laid out from the start (phrases not shown yet are
 * transparent), so nothing reflows as it fills. It begins `delay` ms after
 * `active` turns on; `cps` is the reading speed in characters a second, which
 * sets how long each phrase holds before the next one comes. `skip` shows it
 * all at once. The full text is always there for screen readers.
 */

/** Cuts a text into subtitle phrases: sentence by sentence, long ones again at a comma or dash. */
export function chunkText(text: string, max = 62): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text];
  const out: string[] = [];
  for (const sentence of sentences) {
    let rest = sentence;
    while (rest.length > max) {
      // the break nearest the middle, at a comma, dash, semicolon or colon
      const mid = rest.length / 2;
      let best = -1;
      for (const m of rest.matchAll(/[,;:—–]\s+|\s[—–]\s/g)) {
        const at = (m.index ?? 0) + m[0].length;
        if (at > 12 && rest.length - at > 12 && (best < 0 || Math.abs(at - mid) < Math.abs(best - mid))) best = at;
      }
      if (best < 0) break;
      out.push(rest.slice(0, best));
      rest = rest.slice(best);
    }
    out.push(rest);
  }
  return out.length ? out : [text];
}

/**
 * The words no longer write themselves out. A visitor who has scrolled to a
 * room wants to read it, not watch it being typed, so every line of a scene
 * arrives together and simply fades up. The subtitle machinery below is kept
 * intact behind this one switch: turning it off brings the typing back.
 */
export const TYPING = false;

/** Gap between one word and the next within a phrase, ms. */
const WORD_STEP = TYPING ? 40 : 0;

/** How long a phrase holds on screen before the next one, in ms. */
const holdMs = (phrase: string, cps: number) => (TYPING ? Math.max(200, (phrase.trim().length / cps) * 1000) : 0);

export const Typed: React.FC<{
  text: string;
  active: boolean;
  /** ms after `active` before the first phrase. */
  delay?: number;
  /** reading speed, characters per second. */
  cps?: number;
  skip?: boolean;
  /** Characters from this index on use `accentClass` (the gold last word of a title). */
  accentFrom?: number;
  accentClass?: string;
  className?: string;
  as?: 'span' | 'p' | 'h1' | 'h2';
  style?: React.CSSProperties;
}> = ({ text, active, delay = 0, cps = 40, skip = false, accentFrom, accentClass = '', className, as = 'span', style }) => {
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phrases = useMemo(() => chunkText(text), [text]);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!active) {
      // leave it up while the block fades out, then clear it for next time
      const reset = window.setTimeout(() => setShown(0), 600);
      return () => window.clearTimeout(reset);
    }
    if (skip || reduced || !TYPING) {
      setShown(phrases.length);
      return;
    }
    const timers: number[] = [];
    let at = delay;
    phrases.forEach((p, i) => {
      timers.push(window.setTimeout(() => setShown(i + 1), at));
      at += holdMs(p, cps);
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [active, skip, reduced, phrases, delay, cps]);

  const Tag = as;
  const a = accentFrom ?? text.length;
  let offset = 0;
  return (
    <Tag className={className} style={style}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {phrases.map((p, i) => {
          const on = i < shown;
          // a phrase comes up word by word: each word fades in a beat after the last
          let w = 0;
          const words = p.match(/\S+\s*|\s+/g) ?? [p];
          return (
            <span key={i}>
              {words.map((word, j) => {
                const start = offset;
                offset += word.length;
                const delay = on && !skip ? w++ * WORD_STEP : 0;
                return (
                  <span
                    key={j}
                    className={`transition-opacity ease-out ${start >= a ? accentClass : ''}`}
                    style={{
                      opacity: on ? 1 : 0,
                      transitionDuration: skip || !TYPING ? '120ms' : '420ms',
                      transitionDelay: `${delay}ms`,
                    }}
                  >
                    {word}
                  </span>
                );
              })}
            </span>
          );
        })}
      </span>
    </Tag>
  );
};

/** Start times (ms) for lines shown one after another, and when the last one is done. */
export function typingPlan(lines: { text: string; cps: number }[], gap = 220, start = 0) {
  // every line of a scene arrives at once
  if (!TYPING) return { starts: lines.map(() => start), end: start };
  let t = start;
  const starts = lines.map((l) => {
    const s = t;
    t += chunkText(l.text).reduce((sum, p) => sum + holdMs(p, l.cps), 0) + gap;
    return Math.round(s);
  });
  return { starts, end: Math.round(t) };
}

/** "Skip" for an animation that is playing: bottom-right of the scene it sits in. */
export const SkipButton: React.FC<{ onClick?: () => void }> = ({ onClick }) => {
  const { t } = useLanguage();
  // nothing is being written out any more, so there is nothing to skip
  if (!TYPING) return null;
  return (
  <button
    type="button"
    onClick={onClick}
    className="absolute bottom-5 right-5 z-30 px-3 py-2 text-[11px] uppercase tracking-[0.3em] text-bone/60 transition [text-shadow:0_1px_8px_rgba(0,0,0,.8)] hover:text-gold sm:bottom-6 sm:right-8"
  >
    {t.walk.skip}
  </button>
  );
};
