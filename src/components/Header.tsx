import React, { useEffect, useState } from 'react';
import { Anchor, Globe, List, Menu, MessageSquareQuote, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES } from '../i18n/translations';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useVoiceMode } from '../utils/voiceMode';

/** variant "walk": just the anchor (back to the start of the walk-through) and the language switch. */
export const Header: React.FC<{ variant?: 'site' | 'walk' }> = ({ variant = 'site' }) => {
  const { t, language, setLanguage } = useLanguage();
  const [voice, setVoice] = useVoiceMode();
  const [menuOpen, setMenuOpen] = useState(false);
  // where the walk stands, so the menu can mark it (the walk says so as it moves)
  const [at, setAt] = useState('cover');
  useEffect(() => {
    const onAt = (e: Event) => setAt((e as CustomEvent<string>).detail);
    window.addEventListener('walk:at', onAt);
    return () => window.removeEventListener('walk:at', onAt);
  }, []);

  // Absolute (base-prefixed) rather than bare "#episodes" anchors: this header
  // is also rendered on the standalone /reconstructions page, where a bare
  // hash would try to scroll a section that isn't there instead of taking you
  // back to the homepage. On the homepage itself these still resolve to the
  // same document, so clicking one is still just an in-page scroll.
  const base = import.meta.env.BASE_URL;
  const navLinks = [
    { href: `${base}#episodes`, label: t.nav.episodes },
    { href: `${base}#details`, label: t.nav.details },
    { href: `${base}reconstructions`, label: t.nav.reconstructions },
  ];

  if (variant === 'walk') {
    return (
      <header className="fixed top-0 inset-x-0 z-40 pointer-events-none">
        <div className="flex items-center justify-between px-4 sm:px-6 pt-4">
          <a
            href={`${base}walk`}
            aria-label="Back to the start"
            className="pointer-events-auto group flex items-center gap-2.5 pr-3 transition-colors"
          >
            <span className="flex h-11 w-11 items-center justify-center">
              <Anchor className="w-5 h-5 text-accent drop-shadow-[0_1px_6px_rgba(0,0,0,.7)] group-hover:text-goldBright transition-colors" />
            </span>
            {/* the anchor alone says nothing: the series is named beside it */}
            <span className="hidden font-display text-sm tracking-tight text-bone/85 drop-shadow-[0_1px_6px_rgba(0,0,0,.7)] transition-colors group-hover:text-bone sm:block">
              {t.hero.title}
            </span>
          </a>
          <div className="pointer-events-auto flex items-center gap-1">
            {/* the four places on the walk that are not a passenger, each by name */}
            <nav className="hidden items-center md:flex">
              {[
                { key: 'cover', label: t.walk.stops.cover },
                { key: 'trailer', label: t.walk.stops.trailer },
                { key: 'ship', label: t.walk.stops.ship },
                { key: 'crew', label: t.walk.stops.crew },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('walk:go', { detail: item.key }))}
                  aria-current={at === item.key ? 'page' : undefined}
                  className={`flex h-11 items-center px-3 text-[11px] uppercase tracking-[0.2em] drop-shadow-[0_1px_6px_rgba(0,0,0,.7)] transition-colors hover:text-accent ${
                    at === item.key ? 'text-accent' : 'text-bone/70'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            {/* and the ten people, which are the chapters */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('walk:chapters'))}
              title={t.walk.chapters}
              className={`flex h-11 items-center gap-2 px-3 drop-shadow-[0_1px_6px_rgba(0,0,0,.7)] transition-colors hover:text-accent ${
                at.startsWith('ep-') ? 'text-accent' : 'text-bone/70'
              }`}
            >
              <List className="h-5 w-5 shrink-0" strokeWidth={1.75} />
              <span className="hidden text-[11px] uppercase tracking-[0.2em] sm:block">{t.walk.chapters}</span>
            </button>
            {/* the heroes tell their stories themselves, in the first person */}
            <button
              type="button"
              onClick={() => setVoice(!voice)}
              aria-pressed={voice}
              title={t.walk.voice}
              className={`flex h-11 items-center gap-2 px-3 drop-shadow-[0_1px_6px_rgba(0,0,0,.7)] transition-colors ${
                voice ? 'text-accent' : 'text-bone/70 hover:text-bone'
              }`}
            >
              <MessageSquareQuote className="h-5 w-5 shrink-0" strokeWidth={voice ? 2 : 1.75} />
              <span className="hidden text-[11px] uppercase tracking-[0.2em] xl:block">{t.walk.voice}</span>
            </button>
            <LanguageSwitcher language={language} onChange={setLanguage} round />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="fixed top-0 inset-x-0 z-40 bg-dark/35 backdrop-blur-md border-b border-white/5">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex items-center justify-between h-14">
          <a href={`${base}#top`} className="flex items-center gap-2 group">
            <Anchor className="w-5 h-5 text-accent group-hover:text-goldBright transition-colors" />
            <span className="font-heading font-semibold uppercase tracking-[0.06em] text-bone text-sm sm:text-base">
              {t.hero.title}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-ash hover:text-bone transition-colors"
              >
                {link.label}
              </a>
            ))}
            <LanguageSwitcher language={language} onChange={setLanguage} />
          </nav>

          <button
            className="md:hidden text-bone p-2"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t hairline bg-darkSec px-5 py-4 space-y-3">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMenuOpen(false)}
              className="block font-mono text-xs font-semibold uppercase tracking-[0.16em] text-ash hover:text-bone transition-colors"
            >
              {link.label}
            </a>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Globe className="w-4 h-4 text-ash" />
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                onClick={() => setLanguage(l.code)}
                className={`text-xs font-bold uppercase px-3 py-1.5 rounded-full border hairline transition-colors ${
                  language === l.code ? 'text-accent border-accent' : 'text-ash hover:text-bone'
                }`}
              >
                {l.code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
