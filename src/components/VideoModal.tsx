import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { buildVimeoEmbed } from '../utils/video';

// iPhone/iPad (incl. iPadOS posing as a Mac). WebKit only lets an embedded
// player autoplay muted, so there we wait for a tap on play (with sound) and
// hand the video to the system player, which rotates with the phone.
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/**
 * Vimeo player overlay shared by the trailer button and episode cards. Mount
 * it from the click that opens it: fullscreen is only allowed shortly after a
 * user gesture.
 *
 * Phones/tablets ("touch"):
 * - iPhone/iPad: a black screen with the player; tapping play opens the
 *   video in iOS's own fullscreen player (playsinline=0). Closing that
 *   player (Done / swipe down) closes this overlay as well.
 * - Everywhere: when the video ends, the player closes by itself.
 * - Android: the page goes fullscreen and locks landscape; leaving
 *   fullscreen closes the player. If the browser refuses the lock and the
 *   phone is held upright, the player is laid out sideways (rotated 90°).
 * - The page underneath is frozen while it's open and restored to the same
 *   scroll position on close.
 * Desktop: a centered overlay; Esc, the ✕ or a click outside closes it.
 */
export const VideoModal: React.FC<{ video: string; title: string; onClose: () => void }> = ({ video, title, onClose }) => {
  const [touch] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [ios] = useState(isIOS);
  const modalRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const enteredFullscreen = useRef(false);
  // only play, volume, settings and fullscreen stay on the player (some switches are Vimeo Pro features)
  const bare = { like: '0', watchlater: '0', share: '0', speed: '0', pip: '0', transcript: '0', vimeo_logo: '0', chromecast: '0', airplay: '0' };
  const embed = buildVimeoEmbed(video, { ...bare, ...(ios ? { playsinline: '0' } : { autoplay: '1' }) });

  // desktop: the player's own buttons stay away until the mouse moves (a cursor resting on the
  // player from the click that opened it would keep them up); a still film starts clean
  const [mouseWoke, setMouseWoke] = useState(false);
  // the ✕ shows with the player's own buttons: on movement, gone again after a still moment
  const [uiOn, setUiOn] = useState(false);
  const uiTimer = useRef(0);
  const wake = () => {
    setUiOn(true);
    window.clearTimeout(uiTimer.current);
    uiTimer.current = window.setTimeout(() => setUiOn(false), 2500);
  };
  const closeTimer = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(uiTimer.current);
      window.clearTimeout(closeTimer.current);
    },
    [],
  );
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);

  const close = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (enteredFullscreen.current) {
      enteredFullscreen.current = false;
      screen.orientation?.unlock?.();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    // the lights come back up before the player goes: the way in, backwards
    setClosing(true);
    closeTimer.current = window.setTimeout(onClose, 550);
  };

  useEffect(() => {
    const el = modalRef.current;
    if (!touch || ios || !el?.requestFullscreen) return;
    el.requestFullscreen()
      .then(() => {
        enteredFullscreen.current = true;
        // Not in lib.dom's types yet; Android Chrome supports it in fullscreen.
        (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {});
      })
      .catch(() => {});
  }, [touch, ios]);

  // Listen to the Vimeo player (its postMessage API): when the video ends,
  // close and return to the page instead of showing Vimeo's "More from…"
  // end screen; on iOS also when the system player is dismissed (Done /
  // swipe down) rather than leaving a paused player. If the messages never
  // arrive, the ✕ still closes it.
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    let wasFullscreen = false;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== 'https://player.vimeo.com' || e.source !== iframeRef.current?.contentWindow) return;
      let msg: { event?: string; data?: { fullscreen?: boolean } };
      try {
        msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (msg?.event === 'ready') {
        // Over postMessage the end of the video is called "finish" (the SDK
        // renames it "ended"); subscribing to either gets "finish" events.
        for (const value of ios ? ['finish', 'fullscreenchange'] : ['finish']) {
          iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ method: 'addEventListener', value }), 'https://player.vimeo.com');
        }
      } else if (msg?.event === 'finish' || msg?.event === 'ended') {
        closeRef.current();
      } else if (msg?.event === 'fullscreenchange') {
        if (msg.data?.fullscreen) wasFullscreen = true;
        else if (wasFullscreen) closeRef.current();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [ios]);

  // Freeze the page behind the player (position:fixed is the variant iOS
  // Safari respects) and put it back exactly where it was.
  useEffect(() => {
    if (!touch) return;
    const y = window.scrollY;
    const body = document.body.style;
    const prev = { position: body.position, top: body.top, width: body.width, overflow: body.overflow };
    Object.assign(body, { position: 'fixed', top: `-${y}px`, width: '100%', overflow: 'hidden' });
    return () => {
      Object.assign(body, prev);
      window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }); // the page has smooth scrolling
    };
  }, [touch]);

  // Leaving fullscreen (back gesture, system button) closes the player too,
  // instead of dropping the visitor into a half-screen overlay; Esc on desktop.
  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && enteredFullscreen.current) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('keydown', onKey);
    };
  });

  if (!embed) return null;

  const player = (
    <div className="aspect-video bg-black border hairline overflow-hidden">
      <iframe ref={iframeRef} src={embed} title={title} className="w-full h-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
    </div>
  );
  const closeButton = (className: string) => (
    <button onClick={close} className={`text-bone hover:text-accent transition-colors ${className}`} aria-label="Close">
      <X className="w-6 h-6" />
    </button>
  );

  let overlay: React.ReactElement;
  if (touch && ios) {
    overlay = (
      <div ref={modalRef} className={`fixed inset-0 z-[100] bg-black overscroll-contain flex items-center justify-center ${closing ? 'animate-[cinema-out_550ms_ease-in_both]' : 'animate-[cinema-in_700ms_ease-out_both]'}`}>
        {closeButton('absolute top-3 right-3 z-10 rounded-full bg-black/60 p-2')}
        <div className="w-full max-w-[calc(100dvh*16/9)]">{player}</div>
      </div>
    );
  } else if (touch) {
    overlay = (
      <div ref={modalRef} className={`fixed inset-0 z-[100] bg-black overscroll-contain ${closing ? 'animate-[cinema-out_550ms_ease-in_both]' : 'animate-[cinema-in_700ms_ease-out_both]'}`}>
        {/* The "stage" fills the screen; held upright it's swapped to
            screen-height × screen-width and turned 90°, so the video and the
            ✕ read as landscape. The video is the largest 16:9 that fits. */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-screen h-dvh flex items-center justify-center
                     portrait:w-[100dvh] portrait:h-[100vw] portrait:rotate-90"
        >
          {closeButton('absolute top-3 right-3 z-10 rounded-full bg-black/60 p-2')}
          <div className="w-full max-w-[calc(100dvh*16/9)] portrait:max-w-[calc(100vw*16/9)]">{player}</div>
        </div>
      </div>
    );
  } else {
    // Desktop: the house lights go down. A dark room with a faint warm pool of light
    // behind the screen, and the picture itself a little larger, rising into place.
    overlay = (
      <div
        ref={modalRef}
        className={`fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-8 ${closing ? 'animate-[cinema-out_550ms_ease-in_both]' : 'animate-[cinema-in_700ms_ease-out_both]'}`}
        style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 46%, rgba(34,24,14,.96) 0%, rgba(4,3,2,.99) 62%, #000 100%)' }}
        onClick={close}
        onMouseMove={wake}
      >
        {/* Width also capped by height (16:9), leaving room for the ✕ above. */}
        <div
          className={`relative w-full max-w-[min(88rem,calc((100dvh-5rem)*16/9))] ${closing ? 'animate-[screen-out_450ms_ease-in_both]' : 'animate-[screen-in_900ms_cubic-bezier(.2,.7,.2,1)_150ms_both]'}`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* light from the screen spilling onto the dark room */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-10 -z-10 rounded-[3rem] opacity-70 blur-3xl"
            style={{ background: 'radial-gradient(ellipse at center, rgba(226,194,136,.22), rgba(226,194,136,0) 70%)' }}
          />
          {closeButton(`absolute -top-10 right-0 transition-opacity duration-500 focus-visible:opacity-100 ${uiOn ? 'opacity-70 hover:opacity-100' : 'opacity-0'}`)}
          <div className="relative [&>div]:border-0 [&>div]:shadow-[0_30px_120px_rgba(0,0,0,.95),0_0_0_1px_rgba(255,255,255,.04)]">{player}
            {!mouseWoke && (
              <div
                aria-hidden
                className="absolute inset-0 z-10"
                onMouseMove={() => setMouseWoke(true)}
                onMouseDown={() => setMouseWoke(true)}
                onWheel={() => setMouseWoke(true)}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // Rendered straight into <body>, not where it's used: a section that forms
  // its own stacking context (the episodes are `relative z-10`, to sit over
  // the hero photo) would otherwise trap the overlay under the fixed site
  // header, which then hides the ✕.
  return createPortal(overlay, document.body);
};
