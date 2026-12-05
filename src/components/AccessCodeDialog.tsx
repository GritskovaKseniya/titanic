import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lock, X } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { unlockVideo } from '../utils/lockedVideo';

/**
 * Asks for an episode's access code and, if it opens the locked link, hands
 * the link back. Rendered into <body> like the video player, so nothing on
 * the page (the fixed header) can cover it.
 */
export const AccessCodeDialog: React.FC<{
  title: string;
  locked: string;
  onUnlock: (videoUrl: string, code: string) => void;
  onClose: () => void;
}> = ({ title, locked, onUnlock, onClose }) => {
  const { t } = useLanguage();
  const [code, setCode] = useState('');
  const [state, setState] = useState<'idle' | 'checking' | 'wrong'>('idle');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || state === 'checking') return;
    setState('checking');
    const url = await unlockVideo(locked, code);
    if (url) onUnlock(url, code);
    else {
      setState('wrong');
      inputRef.current?.select();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/85 p-5 flex items-center justify-center" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-2xl border hairline bg-darkSec p-6 sm:p-7"
        aria-label={t.episodes.locked.title}
      >
        <button type="button" onClick={onClose} className="absolute top-3 right-3 p-1.5 text-ash hover:text-accent transition-colors" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        <Lock className="w-6 h-6 text-accent" />
        <h2 className="mt-3 font-heading font-semibold uppercase text-bone text-xl leading-tight">{title}</h2>
        <p className="mt-1 text-sm text-ash">{t.episodes.locked.title}</p>
        <input
          ref={inputRef}
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (state === 'wrong') setState('idle');
          }}
          placeholder={t.episodes.locked.placeholder}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={state === 'wrong'}
          className={`mt-5 w-full rounded-lg bg-dark border px-4 py-3 timecode text-base tracking-[0.12em] text-bone placeholder:text-ash/60 placeholder:tracking-normal outline-none transition-colors focus:border-accent ${
            state === 'wrong' ? 'border-red-400/70' : 'border-white/10'
          }`}
        />
        <p className="mt-2 min-h-[1.25rem] text-sm text-red-300" role="alert">
          {state === 'wrong' ? t.episodes.locked.wrong : ''}
        </p>
        <button type="submit" disabled={!code.trim() || state === 'checking'} className="btn btn-cta mt-2 w-full inline-flex items-center justify-center py-3 disabled:opacity-60">
          {t.episodes.locked.submit}
        </button>
      </form>
    </div>,
    document.body,
  );
};
