import React, { useEffect, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useEpisodes } from '../data/episodes';
import { buildVimeoEmbed } from '../utils/video';
import { splitLastWord } from '../utils/splitAccent';
import { EpisodeCard } from './EpisodeCard';
import { VideoModal } from './VideoModal';
import { AccessCodeDialog } from './AccessCodeDialog';
import { forgetCode, rememberCode, rememberedCode, unlockAll } from '../utils/lockedVideo';
import { OPEN_FOR_EVERYONE_WITH_CODE } from '../config/accessCode';

// Stand-in until an episode has a picture (and while a video's cover frame
// loads): a quiet dark panel in the theme's own shades, not a colored fill.
const PLACEHOLDER = {
  background: 'linear-gradient(150deg, rgb(var(--color-dark-tertiary)) 0%, rgb(var(--color-dark-sec)) 55%, rgb(var(--color-dark)) 100%)',
};

export const Episodes: React.FC = () => {
  const { t, language } = useLanguage();
  const episodes = useEpisodes();
  const [headingLead, headingLast] = splitLastWord(t.episodes.heading);
  const [openEpisode, setOpenEpisode] = useState<number | null>(null);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  // Access-code episodes (one code for the whole series): the episode whose
  // card asked for the code, and the links unlocked so far.
  const [codeFor, setCodeFor] = useState<number | null>(null);
  const [unlocked, setUnlocked] = useState<Record<number, string>>({});
  // The code the site already has — switched off for everyone (config), or
  // entered before on this device. While it's being tried, locked cards show
  // neither "Access code" nor a length, instead of flashing the lock.
  const [knownCode] = useState(() => OPEN_FOR_EVERYONE_WITH_CODE || rememberedCode());
  const [checking, setChecking] = useState(!!knownCode);

  useEffect(() => {
    if (!knownCode) return;
    let cancelled = false;
    unlockAll(episodes, knownCode).then((links) => {
      if (cancelled) return;
      setUnlocked((u) => ({ ...u, ...links }));
      setChecking(false);
      // A remembered code that opens nothing: the series was re-locked with
      // a new code, so stop trying the old one.
      if (!OPEN_FOR_EVERYONE_WITH_CODE && episodes.some((ep) => ep.lockedVideo) && !Object.keys(links).length) forgetCode();
    });
    return () => {
      cancelled = true;
    };
  }, [episodes, knownCode]);

  const videoOf = (ep: (typeof episodes)[number]) => ep.vimeoId || unlocked[ep.number] || '';

  const toggleExpanded = (number: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(number) ? next.delete(number) : next.add(number);
      return next;
    });

  const active = episodes.find((e) => e.number === openEpisode);
  const asking = episodes.find((e) => e.number === codeFor && e.lockedVideo);

  return (
    <section id="episodes" className="relative z-10 pt-6 sm:pt-8 pb-12 sm:pb-16 lg:pb-20">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="grid md:grid-cols-12 gap-6 mb-12">
          <div className="md:col-span-7">
            <span className="slate-label">{t.episodes.season}</span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-heading font-semibold uppercase text-bone leading-[1.05]">
              {headingLead} <span className="text-accent">{headingLast}</span>
            </h2>
          </div>
          <p className="md:col-span-5 text-ash self-end md:justify-self-end max-w-md">{t.episodes.description}</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 lg:gap-8">
          {episodes.map((ep, i) => {
            const video = videoOf(ep);
            const embed = buildVimeoEmbed(video);
            const locked = !embed && !!ep.lockedVideo;
            const pending = locked && checking;
            const thumb = ep.posterUrl ? undefined : PLACEHOLDER;
            return (
              <EpisodeCard
                key={ep.number}
                ep={ep}
                language={language}
                t={t}
                thumbStyle={thumb}
                video={video}
                hasEmbed={!!embed}
                locked={locked}
                pending={pending}
                expanded={expanded.has(ep.number)}
                onOpen={() => (embed ? setOpenEpisode(ep.number) : locked && !pending && setCodeFor(ep.number))}
                onToggleExpanded={() => toggleExpanded(ep.number)}
                delayMs={(i % 2) * 90}
              />
            );
          })}
        </div>
      </div>

      {active && (
        <VideoModal key={active.number} video={videoOf(active)} title={active.title[language]} onClose={() => setOpenEpisode(null)} />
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
            setOpenEpisode(asking.number); // straight into the player
            // The same code opens the rest of the series too.
            unlockAll(episodes, code).then((links) => setUnlocked((u) => ({ ...u, ...links })));
          }}
        />
      )}
    </section>
  );
};
