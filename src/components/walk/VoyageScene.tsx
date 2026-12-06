import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useEpisodes } from '../../data/episodes';
import { useTeam } from '../../data/team';
import { useLanguage } from '../../i18n/LanguageContext';
import { WALK_PLACES, CREW_PLACE } from '../../data/walkPlaces';
import { resolveImageSrc } from '../../utils/publicUrl';
import { buildVimeoEmbed } from '../../utils/video';
import { OPEN_FOR_EVERYONE_WITH_CODE } from '../../config/accessCode';
import { forgetCode, rememberCode, rememberedCode, unlockAll } from '../../utils/lockedVideo';
import { VideoModal } from '../VideoModal';
import { AccessCodeDialog } from '../AccessCodeDialog';
import { OpeningScene } from './OpeningScene';
import { Station } from './Station';
import { ShipMap } from './ShipMap';

/**
 * The voyage: the landing opens it, then one scroll leads to the next person
 * aboard, ten of them in the rooms they belonged to, and after the tenth the
 * people who made the series — on the same ship, at dawn. Any episode's
 * trailer or the episode itself opens fullscreen from its own station.
 */
export const VoyageScene: React.FC = () => {
  const { language, t } = useLanguage();
  const episodes = useEpisodes();
  const team = useTeam();

  // the player, shared by every station
  const [playing, setPlaying] = useState<{ video: string; title: string } | null>(null);
  // access-code episodes: one code opens the whole series
  const [codeFor, setCodeFor] = useState<number | null>(null);
  const [unlocked, setUnlocked] = useState<Record<number, string>>({});
  const [knownCode] = useState(() => OPEN_FOR_EVERYONE_WITH_CODE || rememberedCode());
  const [checking, setChecking] = useState(!!knownCode);

  useEffect(() => {
    if (!knownCode) return;
    let cancelled = false;
    unlockAll(episodes, knownCode).then((links) => {
      if (cancelled) return;
      setUnlocked((u) => ({ ...u, ...links }));
      setChecking(false);
      if (!OPEN_FOR_EVERYONE_WITH_CODE && episodes.some((ep) => ep.lockedVideo) && !Object.keys(links).length) forgetCode();
    });
    return () => {
      cancelled = true;
    };
  }, [episodes, knownCode]);

  // how far through the night we are, for the water line on the map
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const first = document.getElementById('walk-episode-1');
      const last = document.getElementById('walk-episode-10');
      if (!first || !last) return;
      const a = first.getBoundingClientRect().top + window.scrollY;
      const b = last.getBoundingClientRect().bottom + window.scrollY;
      setProgress(Math.min(1, Math.max(0, (window.scrollY - a) / Math.max(1, b - a - window.innerHeight))));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // the "Map" button is a way back: hide it while the map is on screen
  const [onMap, setOnMap] = useState(true);
  useEffect(() => {
    const el = document.getElementById('walk-map');
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnMap(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const goTo = useCallback((episode: number) => {
    document.getElementById(`walk-episode-${episode}`)?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const asking = episodes.find((e) => e.number === codeFor && e.lockedVideo);
  const labels = {
    trailer: t.hero.cta,
    watch: t.episodes.watch,
    soon: t.episodes.comingSoon,
    code: t.episodes.locked.badge,
  };

  return (
    <>
      <OpeningScene />

      <ShipMap
        names={Object.fromEntries(episodes.map((e) => [e.number, e.title[language]]))}
        progress={progress}
        onGo={goTo}
      />

      {WALK_PLACES.map((place) => {
        const ep = episodes.find((e) => e.number === place.episode);
        if (!ep) return null;
        const video = ep.vimeoId || unlocked[ep.number] || '';
        const embed = buildVimeoEmbed(video);
        const locked = !embed && !!ep.lockedVideo && !checking;
        return (
          <Station
            key={ep.number}
            place={place}
            number={ep.number}
            name={ep.title[language]}
            role={ep.role[language]}
            description={ep.description[language]}
            posterUrl={ep.posterUrl}
            video={embed ? video : ''}
            trailer={ep.trailerVimeoId ?? ''}
            locked={locked}
            labels={labels}
            onPlay={(v, title) => setPlaying({ video: v, title })}
            onAskCode={() => setCodeFor(ep.number)}
          />
        );
      })}

      <CrewStation team={team} />

      {/* back to the map from wherever the visitor is */}
      <button
        type="button"
        hidden={onMap}
        onClick={() => document.getElementById('walk-map')?.scrollIntoView({ behavior: 'smooth' })}
        className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full border border-bone/20 bg-dark/80 px-5 py-2 text-[11px] uppercase tracking-[0.3em] text-bone/70 backdrop-blur transition hover:border-gold/60 hover:text-gold"
      >
        Map
      </button>

      {playing && (
        <VideoModal
          key={playing.video}
          video={playing.video}
          title={playing.title}
          onClose={() => setPlaying(null)}
        />
      )}
      {asking && (
        <AccessCodeDialog
          title={asking.title[language]}
          locked={asking.lockedVideo!}
          onClose={() => setCodeFor(null)}
          onUnlock={(url, code) => {
            rememberCode(code);
            setUnlocked((u) => ({ ...u, [asking.number]: url }));
            setCodeFor(null);
            setPlaying({ video: url, title: asking.title[language] });
          }}
        />
      )}
    </>
  );
};

/** After the tenth passenger: the crew that rebuilt them, on the boat deck. */
const CrewStation: React.FC<{ team: ReturnType<typeof useTeam> }> = ({ team }) => {
  const { t } = useLanguage();
  const trackRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const [plateOk, setPlateOk] = useState(true);

  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = 0;
      const track = trackRef.current;
      if (!track || !plateRef.current) return;
      const rect = track.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;
      plateRef.current.style.transform = `translate3d(0, ${-8 * p}%, 0) scale(${1.08 + 0.08 * p})`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };
    draw();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={trackRef} aria-label="The crew" style={{ height: '200vh' }} className="relative">
      <div className="sticky top-0 flex h-screen items-center overflow-hidden bg-dark">
        <div ref={plateRef} className="absolute inset-0 will-change-transform">
          <img
            src={plateOk ? resolveImageSrc(`walk/places/${CREW_PLACE.id}.webp`) : resolveImageSrc('walk/layers/bg.webp')}
            alt=""
            onError={() => setPlateOk(false)}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(180deg, rgba(6,10,16,.55) 0%, rgba(6,10,16,.82) 45%, rgba(6,10,16,.95) 100%)' }}
        />

        <div className="relative mx-auto w-full max-w-6xl px-6 sm:px-10">
          <p className="text-xs uppercase tracking-[0.42em] text-gold/80">{CREW_PLACE.where}</p>
          <h2 className="mt-3 font-display text-3xl leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {t.details.heading}
          </h2>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-bone/70">{t.details.description}</p>

          <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
            {team.map((member) => (
              <li key={member.id} className="flex flex-col items-start gap-3">
                <div className="h-16 w-16 overflow-hidden rounded-full bg-bone/10 ring-1 ring-bone/15">
                  {member.photoUrl && (
                    <img
                      src={resolveImageSrc(member.photoUrl)}
                      alt=""
                      className="h-full w-full object-cover"
                      draggable={false}
                    />
                  )}
                </div>
                <div>
                  <p className="text-sm text-bone">{member.name}</p>
                  <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-bone/45">
                    {t.team.roles[member.roleKey]}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
