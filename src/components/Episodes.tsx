import React, { useEffect, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import { useEpisodes } from '../data/episodes';
import { buildVimeoEmbed } from '../utils/video';
import { splitLastWord } from '../utils/splitAccent';
import { EpisodeCard } from './EpisodeCard';
import { VideoModal } from './VideoModal';
import { AccessCodeDialog } from './AccessCodeDialog';
import { forgetCode, rememberCode, rememberedCode, unlockVideo } from '../utils/lockedVideo';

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
  // Access-code episodes: the one whose code is being asked for, and the
  // links of those already unlocked on this device.
  const [codeFor, setCodeFor] = useState<number | null>(null);
  const [unlocked, setUnlocked] = useState<Record<number, string>>({});

  // A code entered before on this device opens its episode straight away.
  useEffect(() => {
    let cancelled = false;
    for (const ep of episodes) {
      const code = ep.lockedVideo && rememberedCode(ep.number);
      if (!code || unlocked[ep.number]) continue;
      unlockVideo(ep.lockedVideo!, code).then((url) => {
        if (cancelled) return;
        if (url) setUnlocked((u) => ({ ...u, [ep.number]: url }));
        else forgetCode(ep.number); // the episode was re-locked with a new code
      });
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episodes]);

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
                expanded={expanded.has(ep.number)}
                onOpen={() => (embed ? setOpenEpisode(ep.number) : locked && setCodeFor(ep.number))}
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
            rememberCode(asking.number, code);
            setUnlocked((u) => ({ ...u, [asking.number]: url }));
            setCodeFor(null);
            setOpenEpisode(asking.number); // straight into the player
          }}
        />
      )}
    </section>
  );
};
