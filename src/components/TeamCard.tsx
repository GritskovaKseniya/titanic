import React from 'react';
import { Instagram } from 'lucide-react';
import { TeamMember } from '../data/team';
import { resolveImageSrc } from '../utils/publicUrl';
import { useReveal } from '../hooks/useReveal';

export const TeamCard: React.FC<{
  member: TeamMember;
  roleLabel: string;
  delayMs: number;
}> = ({ member, roleLabel, delayMs }) => {
  const [ref, visible] = useReveal<HTMLDivElement>();

  return (
    <div
      ref={ref}
      className={`group bg-dark border hairline rounded-2xl overflow-hidden flex flex-col transition-colors hover:border-accent/50 reveal ${
        visible ? 'reveal-visible' : ''
      }`}
      style={{ transitionDelay: visible ? `${delayMs}ms` : '0ms' }}
    >
      {/* Portraits are shot 3:4 and shown whole at that ratio; members
          without one yet get a same-sized dark panel with their initials, so
          every card in a row lines up instead of some collapsing to text. */}
      <div className="relative aspect-[3/4] overflow-hidden border-b hairline">
        {member.photoUrl ? (
          <img
            src={resolveImageSrc(member.photoUrl)}
            alt=""
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{
              background:
                'linear-gradient(150deg, rgb(var(--color-dark-tertiary)) 0%, rgb(var(--color-dark-sec)) 55%, rgb(var(--color-dark)) 100%)',
            }}
            aria-hidden="true"
          >
            <span className="font-heading font-semibold uppercase text-4xl sm:text-5xl tracking-wide text-accent/40">
              {member.name
                .split(/\s+/)
                .map((part) => part[0])
                .slice(0, 2)
                .join('')}
            </span>
          </div>
        )}
      </div>
      <div className="min-w-0 p-4 sm:p-6">
        <span className="block font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.1em] text-ash">{roleLabel}</span>
        <h3 className="text-base sm:text-lg font-heading font-semibold text-bone mt-2 break-words">{member.name}</h3>
        {member.social && (
          <a
            href={member.social.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-accent hover:text-bone transition-colors mt-3"
          >
            <Instagram className="w-3.5 h-3.5" /> {member.social.label}
          </a>
        )}
      </div>
    </div>
  );
};
