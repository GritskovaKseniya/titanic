import React from 'react';
import { Lock, Play } from 'lucide-react';
import { Episode } from '../data/episodes';
import { Language, TranslationsShape } from '../i18n/translations';
import { resolveImageSrc } from '../utils/publicUrl';
import { useReveal } from '../hooks/useReveal';
import { useVimeoInfo } from '../hooks/useVimeoInfo';

export const EpisodeCard: React.FC<{
  ep: Episode;
  language: Language;
  t: TranslationsShape;
  thumbStyle?: React.CSSProperties;
  /** The episode's video link (its own, or unlocked with a code); empty if none yet. */
  video: string;
  hasEmbed: boolean;
  /** Plays only with an access code, not entered yet on this device. */
  locked: boolean;
  /** Locked, but a code the site already has is being tried: show no badge yet. */
  pending?: boolean;
  expanded: boolean;
  onOpen: () => void;
  onToggleExpanded: () => void;
  delayMs: number;
}> = ({ ep, language, t, thumbStyle, video: videoUrl, hasEmbed, locked, pending, expanded, onOpen, onToggleExpanded, delayMs }) => {
  const [ref, visible] = useReveal<HTMLElement>();
  // Published episodes: length for the badge, and the video's own cover
  // frame when there's no poster yet.
  const video = useVimeoInfo(videoUrl, hasEmbed);
  const videoThumb = ep.posterUrl ? null : video?.thumbnailUrl;
  const minutes = video?.duration ? Math.round(video.duration / 60) : null;

  return (
    <article
      ref={ref}
      id={`episode-${ep.number}`}
      className={`group scroll-mt-24 reveal ${visible ? 'reveal-visible' : ''}`}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
    >
      <button
        onClick={onOpen}
        disabled={!hasEmbed && !locked}
        aria-label={locked ? `${ep.title[language]} — ${t.episodes.locked.title}` : undefined}
        className="episode-thumb relative w-full aspect-video overflow-hidden rounded-2xl border hairline text-left disabled:cursor-default
                   transition-[border-color,box-shadow,transform] duration-200 enabled:group-hover:border-accent enabled:active:scale-[0.99]"
        style={thumbStyle}
      >
        {ep.posterUrl && (
          // Posters are portrait key art: title card, then the
          // sitter's face, then the ship lower down. A 16:9 box only
          // ever shows a slice of one of these — posterFocusY (see
          // Episode type) targets the face and skips the title text
          // (it's repeated as plain text right below anyway).
          <img
            src={resolveImageSrc(ep.posterUrl)}
            alt=""
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            style={{ objectPosition: `50% ${ep.posterFocusY ?? 27}%` }}
          />
        )}
        {!ep.posterUrl && videoThumb && (
          // Already a 16:9 frame, so it fits the box as-is.
          <img
            src={videoThumb}
            alt=""
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <span className="timecode absolute top-2.5 left-3 text-sm text-bone [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">
          {String(ep.number).padStart(2, '0')}
        </span>
        {hasEmbed ? (
          <>
            <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="w-11 h-11 rounded-full bg-accent/90 flex items-center justify-center">
                <Play className="w-4 h-4 text-dark ml-0.5" />
              </span>
            </span>
            {minutes && (
              <span className="badge badge-archival absolute bottom-2.5 right-2.5">
                {minutes} {t.episodes.minutes}
              </span>
            )}
          </>
        ) : pending ? null : locked ? (
          <>
            <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="w-11 h-11 rounded-full bg-accent/90 flex items-center justify-center">
                <Lock className="w-4 h-4 text-dark" />
              </span>
            </span>
            <span className="badge badge-archival absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3" />
              {t.episodes.locked.badge}
            </span>
          </>
        ) : (
          <span className="badge badge-archival absolute bottom-2.5 right-2.5">{t.episodes.comingSoon}</span>
        )}
      </button>

      <div className="mt-3">
        {/* Name and caption open the player too (the picture above is the
            keyboard-focusable control for the same action). */}
        <div onClick={hasEmbed || locked ? onOpen : undefined} className={hasEmbed || locked ? 'cursor-pointer' : undefined}>
          <h3 className={`text-base font-heading font-semibold uppercase text-bone transition-colors ${hasEmbed || locked ? 'group-hover:text-accent' : ''}`}>
            {ep.title[language]}
          </h3>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-goldBright block mt-0.5">
            {ep.role[language]}
          </span>
        </div>
        <p className={`text-sm text-ash mt-1.5 whitespace-pre-line ${expanded ? '' : 'line-clamp-2'}`}>{ep.description[language]}</p>
        <button
          onClick={onToggleExpanded}
          className="font-mono text-[10px] uppercase tracking-[0.08em] text-accent hover:text-bone transition-colors mt-1"
        >
          {expanded ? t.episodes.readLess : t.episodes.readMore}
        </button>
      </div>
    </article>
  );
};
