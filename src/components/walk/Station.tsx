import React, { useEffect, useRef, useState } from 'react';
import { Play, Lock } from 'lucide-react';
import { resolveImageSrc } from '../../utils/publicUrl';
import { WalkPlace } from '../../data/walkPlaces';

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
}

export const Station: React.FC<StationProps> = ({
  place, number, name, role, description, posterUrl, video, trailer, locked, labels, onPlay, onAskCode,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const figureRef = useRef<HTMLDivElement>(null);
  const waterRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [roomOk, setRoomOk] = useState(true);
  const [figureOk, setFigureOk] = useState(true);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;

    const draw = () => {
      raf = 0;
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      const p = span > 0 ? clamp01(-rect.top / span) : 0;
      const a = arrival(p);

      if (roomRef.current) {
        roomRef.current.style.transform = `translate3d(0, ${-6 * p}%, 0) scale(${1.06 + 0.1 * p})`;
      }
      // the person separates from the wall behind them
      if (figureRef.current) {
        const dir = place.side === 'left' ? 1 : -1;
        figureRef.current.style.transform =
          `translate3d(${dir * (3 - 7 * p)}%, ${-14 * p}%, 0) scale(${1 + 0.18 * p})`;
        figureRef.current.style.opacity = String(reduced ? 1 : 0.3 + 0.7 * a);
      }
      // the deck lists further as the night goes on — a few degrees at the
      // end; any more reads as a gimmick rather than a ship
      if (frameRef.current && !reduced) {
        const list = place.flood * 3.2 * (0.5 + 0.5 * a);
        frameRef.current.style.transform = `rotate(${(place.side === 'left' ? -1 : 1) * list}deg) scale(1.1)`;
      }
      // the flood breathes instead of sitting still
      if (waterRef.current && !reduced) {
        waterRef.current.style.transform = `translate3d(0, ${Math.sin(Date.now() / 1600) * 0.7}%, 0)`;
      }
      if (textRef.current) {
        const dir = place.side === 'left' ? -1 : 1;
        textRef.current.style.transform = `translate3d(${dir * (1 - a) * 7}%, 0, 0)`;
        textRef.current.style.opacity = String(reduced ? 1 : a);
      }
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    // keep the swell alive once there is water to move
    const tick = place.flood > 0.12 ? window.setInterval(onScroll, 100) : 0;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (tick) window.clearInterval(tick);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [place.side, place.flood]);

  const room = roomOk
    ? resolveImageSrc(`walk/places/${place.id}.webp`)
    : resolveImageSrc('walk/layers/corridor_calm.webp');
  const figure = figureOk ? resolveImageSrc(`walk/figures/${place.id}.webp`) : resolveImageSrc(posterUrl);
  const textLeft = place.side === 'left';
  const waterHeight = 4 + place.flood * 46;

  return (
    <section
      ref={trackRef}
      id={`walk-episode-${number}`}
      aria-label={`Episode ${number}: ${name}`}
      style={{ height: '220vh' }}
      className="relative"
    >
      <div className="sticky top-0 h-screen overflow-hidden bg-dark">
        {/* everything the ship is made of lists together */}
        <div ref={frameRef} className="absolute inset-0 will-change-transform">
          <div ref={roomRef} className="absolute inset-0 will-change-transform">
            <img
              src={room}
              alt=""
              onError={() => setRoomOk(false)}
              className="h-full w-full object-cover"
              draggable={false}
            />
          </div>

          <div
            ref={figureRef}
            className={`absolute inset-y-0 ${textLeft ? 'right-0' : 'left-0'} w-[56%] will-change-transform`}
          >
            {figure && (
              <img
                src={figure}
                alt={name}
                onError={() => setFigureOk(false)}
                className="h-full w-full object-cover object-top"
                style={{
                  maskImage: `linear-gradient(${textLeft ? 90 : 270}deg, transparent 0%, #000 24%, #000 100%)`,
                  WebkitMaskImage: `linear-gradient(${textLeft ? 90 : 270}deg, transparent 0%, #000 24%, #000 100%)`,
                }}
                draggable={false}
              />
            )}
          </div>

          {/* the water she is taking on */}
          {place.flood > 0.12 && (
            <div
              ref={waterRef}
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 will-change-transform"
              style={{ height: `${waterHeight}%` }}
            >
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(10,22,28,0) 0%, rgba(8,18,24,.55) 20%, rgba(5,12,17,.88) 62%, rgba(3,8,12,.97) 100%)',
                }}
              />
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
            background: `linear-gradient(180deg, rgba(18,42,58,${place.flood * 0.3}) 0%, rgba(6,16,26,${place.flood * 0.45}) 100%)`,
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
          style={{ background: 'radial-gradient(130% 100% at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,.5) 100%)' }}
        />

        <div className={`absolute inset-0 flex items-center ${textLeft ? 'justify-start' : 'justify-end'}`}>
          <div ref={textRef} className="w-full max-w-[32rem] px-8 will-change-transform sm:px-14 lg:px-20">
            <p className="text-xs uppercase tracking-[0.42em] text-gold/80">
              {String(number).padStart(2, '0')} · {place.where}
            </p>
            <p className="mt-1 text-[11px] uppercase tracking-[0.3em] text-bone/40">{place.time}</p>
            <h2 className="mt-3 font-display text-3xl leading-[1.02] tracking-tight sm:text-4xl lg:text-5xl">
              {name}
            </h2>
            <p className="mt-2 text-sm uppercase tracking-[0.28em] text-bone/55">{role}</p>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-bone/75 [text-wrap:pretty]">
              {description}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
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
                <span className="text-xs uppercase tracking-[0.2em] text-bone/40">{labels.soon}</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
