import React from 'react';
import { Anchor, AtSign, Instagram, Mail, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useSiteSettings } from '../data/siteSettings';

const SOCIAL_ICON: Record<string, React.ElementType> = {
  instagram: Instagram,
  x: X,
  threads: AtSign,
};

// The studio behind the series, and its other sites — same strip as at the
// foot of One Two Film's own pages.
const STUDIO_URL = 'https://onetwofilm.online/en';
const STUDIO_LINKS = [
  { label: 'CutPilot', url: 'https://onetwofilm.online/en/cutpilot' },
  { label: 'Blog', url: 'https://onetwofilm.online/en/blog' },
];

export const Footer: React.FC = () => {
  const { t } = useLanguage();
  const { contactEmail, socialLinks } = useSiteSettings();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-darkSec border-t hairline py-12">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="flex items-start gap-2">
            <Anchor className="w-5 h-5 text-accent shrink-0 mt-0.5" />
            <div>
              <p className="font-heading font-semibold uppercase text-bone tracking-[0.04em]">{t.hero.title}</p>
              <p className="text-sm text-ash mt-1 max-w-sm">{t.footer.tagline}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {socialLinks.map((link) => {
              const Icon = SOCIAL_ICON[link.id] ?? Instagram;
              return (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  title={link.label}
                  className="text-ash hover:text-accent transition-colors"
                >
                  <Icon className="w-5 h-5" />
                </a>
              );
            })}
            {contactEmail && (
              <a href={`mailto:${contactEmail}`} title={t.footer.contact} className="text-ash hover:text-accent transition-colors">
                <Mail className="w-5 h-5" />
              </a>
            )}
          </div>
        </div>
        {/* The studio behind the series: "Produced by" + wordmark with its
            own sites beside it (one group), and the copyright on the same
            line at the right, as a single closing bar. */}
        <div className="border-t hairline mt-8 pt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-ash">{t.footer.producedBy}</span>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-6 gap-y-2">
              <a
                href={STUDIO_URL}
                target="_blank"
                rel="noopener"
                className="font-heading font-semibold uppercase text-bone text-base tracking-[0.3em] hover:text-accent transition-colors"
              >
                One Two Film
              </a>
              <nav className="flex gap-x-5 text-sm" aria-label="One Two Film">
                {STUDIO_LINKS.map((link) => (
                  <a key={link.url} href={link.url} target="_blank" rel="noopener" className="text-ash hover:text-accent transition-colors">
                    {link.label}
                  </a>
                ))}
              </nav>
            </div>
          </div>
          <p className="text-xs text-ash">© {year} One Two Film LLC</p>
        </div>
      </div>
    </footer>
  );
};
