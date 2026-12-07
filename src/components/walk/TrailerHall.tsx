import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2 } from 'lucide-react';
import { buildVimeoEmbed } from '../../utils/video';

/* The trailer, shown in a projection hall: the visitor swipes up from the bow, the ship scene
   gives way to a dark screening room, and the trailer plays on its screen. The player's own
   button goes full screen. When the film ends, or on a swipe down (Esc too), the hall fades
   and the visitor is back on the welcome page, where they left it.

   The room is drawn in CSS for now (dark wall, a cone of projector light, a lit screen). When
   there is a render of the hall (public/walk/layers/projector_hall.webp), set HALL_IMAGE below
   and the SCREEN rectangle (as a share of the picture) and the window sits on its screen. */

// projector_hall.webp is the empty room (screen 606,256,1540,901); projector_hall_people.webp has an audience
const HALL_IMAGE: string | null = 'walk/layers/projector_hall_people.webp';
// the blank screen in that picture (2752x1536), as shares of the picture; the window fills it, the 16:9 video cropped a little at the sides
const HALL_W = 2752;
const HALL_H = 1536;
const SCREEN = { x: 605 / HALL_W, y: 175 / HALL_H, w: 1541 / HALL_W, h: 878 / HALL_H };
// the hats of the front rows reach up into the bottom of the screen: that strip of the picture (with a
// soft alpha) is laid back over the film, so the audience stays in front of it
const FRONT = { x: 605 / HALL_W, y: 1000 / HALL_H, w: 1541 / HALL_W, h: 62 / HALL_H };
// a looping clip of the same room (beam flicker, dust); the still is the poster
const HALL_LOOP: string | null = 'walk/layers/projector_hall_people_loop.mp4';

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const TrailerHall: React.FC<{ video: string; onClose: () => void; onLeave?: () => void }> = ({ video, onClose, onLeave }) => {
  const [ios] = useState(isIOS);
  const [leaving, setLeaving] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const playingRef = useRef(true);
  const post = (method: string) => iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ method }), 'https://player.vimeo.com');
  // Vimeo's own controls are off (no like / watch-later / bar): a tap on the screen plays or pauses,
  // and one small button goes full screen
  const toggle = () => post(playingRef.current ? 'pause' : 'play');
  const fullscreen = () => void iframeRef.current?.requestFullscreen?.().catch(() => undefined);
  const embed = buildVimeoEmbed(video, ios ? { playsinline: '0' } : { autoplay: '1', controls: '0' });

  const leavingRef = useRef(false);
  const close = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    onLeave?.();
    window.setTimeout(onClose, 1500);
  }, [onClose, onLeave]);
  const closeRef = useRef(close);
  closeRef.current = close;

  // the end of the film brings the visitor back instead of Vimeo's "More from…" screen
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== 'https://player.vimeo.com' || e.source !== iframeRef.current?.contentWindow) return;
      let msg: { event?: string };
      try {
        msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (msg?.event === 'ready') {
        for (const value of ['finish', 'play', 'pause']) {
          iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ method: 'addEventListener', value }), 'https://player.vimeo.com');
        }
      } else if (msg?.event === 'play') {
        playingRef.current = true;
      } else if (msg?.event === 'pause') {
        playingRef.current = false;
      } else if (msg?.event === 'finish' || msg?.event === 'ended') {
        closeRef.current();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Esc, and a swipe down / wheel up on the room (not on the player) walk back out
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    let y0 = 0;
    const onStart = (e: TouchEvent) => {
      y0 = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => e.touches[0].clientY - y0 > 70 && closeRef.current();
    const onWheel = (e: WheelEvent) => e.deltaY < -40 && closeRef.current();
    document.addEventListener('keydown', onKey);
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);

  if (!embed) return null;

  const win = (
    <div className="hall-anim relative aspect-video bg-black overflow-hidden" style={{ animation: leaving ? undefined : 'screenOn 1.6s ease-out 1.6s both', boxShadow: '0 0 90px 10px rgb(255 214 150 / 0.18), 0 0 0 1px rgb(255 255 255 / 0.08)' }}>
      <iframe ref={iframeRef} src={embed} title="Trailer" className="w-full h-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
    </div>
  );

  const overlay = (
    <div
      className="fixed inset-0 z-[100] overflow-hidden bg-[#050407]"
      role="dialog"
      aria-label="Trailer"
      style={{ animation: `${leaving ? 'hallOut 1.5s ease-in-out forwards' : 'hallIn 3s cubic-bezier(0.3,0,0.2,1) both'}` }}
    >
      <style>{`
        @keyframes hallIn { 0% { opacity: 0; transform: scale(1.35); } 45% { opacity: 1; } 100% { opacity: 1; transform: scale(1); } }
        @keyframes screenOn { 0% { opacity: 0; } 30% { opacity: .5; } 38% { opacity: .15; } 55% { opacity: .8; } 100% { opacity: 1; } }
        @keyframes hallOut { from { opacity: 1; transform: scale(1); } to { opacity: 0; transform: scale(1.12); } }
        @keyframes beamFlicker { 0%,100% { opacity: .9 } 20% { opacity: .82 } 47% { opacity: .95 } 63% { opacity: .86 } 81% { opacity: .93 } }
        @keyframes dust { from { transform: translateY(0); } to { transform: translateY(-40px); } }
        @media (prefers-reduced-motion: reduce) { .hall-anim { animation: none !important; } }
      `}</style>

      {HALL_IMAGE ? (
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[max(100vw,calc(100dvh*1.7917))] portrait:w-[165vw]"
          style={{ aspectRatio: `${HALL_W} / ${HALL_H}` }}
        >
          <img src={`${import.meta.env.BASE_URL}${HALL_IMAGE}`} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full" style={{ WebkitMaskImage: 'linear-gradient(transparent, #000 10%, #000 90%, transparent)', maskImage: 'linear-gradient(transparent, #000 10%, #000 90%, transparent)' }} />
          {HALL_LOOP && (
            <video
              src={`${import.meta.env.BASE_URL}${HALL_LOOP}`}
              autoPlay
              loop
              muted
              playsInline
              aria-hidden="true"
              tabIndex={-1}
              className="absolute inset-0 w-full h-full pointer-events-none"
              style={{ WebkitMaskImage: 'linear-gradient(transparent, #000 10%, #000 90%, transparent)', maskImage: 'linear-gradient(transparent, #000 10%, #000 90%, transparent)' }}
            />
          )}
          <div
            className="hall-anim absolute overflow-hidden bg-black"
            style={{
              left: `${SCREEN.x * 100}%`,
              top: `${SCREEN.y * 100}%`,
              width: `${SCREEN.w * 100}%`,
              height: `${SCREEN.h * 100}%`,
              animation: leaving ? undefined : 'screenOn 1.6s ease-out 1.6s both',
            }}
          >
            {/* the film is 16:9 and the screen a little taller: scaled up to fill it, no light bars */}
            <iframe
              ref={iframeRef}
              src={embed}
              title="Trailer"
              className="absolute left-1/2 top-1/2 w-full aspect-video"
              style={{ transform: `translate(-50%, -50%) scale(${Math.max(1, (SCREEN.h * HALL_H) / ((SCREEN.w * HALL_W * 9) / 16)) * 1.004})` }}
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
            {!ios && (
              <>
                {/* over the film, so the page (and the swipe down) still gets the gestures */}
                <div className="absolute inset-0" onClick={toggle} aria-hidden="true" />
                <button
                  type="button"
                  onClick={fullscreen}
                  className="absolute right-3 bottom-3 rounded-full bg-black/45 p-2 text-bone/80 hover:text-accent transition-colors"
                  aria-label="Full screen"
                >
                  <Maximize2 className="w-5 h-5" />
                </button>
              </>
            )}
          </div>
          <img
            src={`${import.meta.env.BASE_URL}walk/layers/hall_people_front.webp`}
            alt=""
            aria-hidden="true"
            className="absolute pointer-events-none"
            style={{ left: `${FRONT.x * 100}%`, top: `${FRONT.y * 100}%`, width: `${FRONT.w * 100}%`, height: `${FRONT.h * 100}%` }}
          />
        </div>
      ) : (
        <>
          {/* the room: dark wall with warm light spilling from the screen */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(70% 55% at 50% 42%, rgb(70 48 30 / 0.55), transparent 70%), radial-gradient(120% 90% at 50% 120%, rgb(20 24 40 / 0.9), transparent 70%), linear-gradient(180deg, #0a0810 0%, #050407 100%)',
            }}
            aria-hidden="true"
          />
          {/* the cone of projector light, from the back of the room to the screen */}
          <div
            className="hall-anim absolute left-1/2 top-0 h-[70%] w-[70%] -translate-x-1/2"
            style={{
              background: 'linear-gradient(180deg, rgb(255 226 170 / 0.26), rgb(255 226 170 / 0.04) 80%)',
              clipPath: 'polygon(47% 0, 53% 0, 88% 100%, 12% 100%)',
              filter: 'blur(14px)',
              animation: 'beamFlicker 3.2s linear infinite',
            }}
            aria-hidden="true"
          />
          {/* rows of seats in silhouette */}
          <div
            className="absolute inset-x-0 bottom-0 h-[18%]"
            style={{ background: 'linear-gradient(0deg, #020104 0%, rgb(2 1 4 / 0.92) 45%, transparent 100%)' }}
            aria-hidden="true"
          />
          <div className="absolute inset-0 flex items-center justify-center px-4 pb-[8vh]">
            <div className="w-full" style={{ maxWidth: 'min(56rem, calc((100dvh - 15rem) * 16 / 9))' }}>
              {win}
            </div>
          </div>
        </>
      )}

      <p className="absolute bottom-5 left-0 right-0 text-center timecode text-[11px] uppercase tracking-[0.2em] text-ash pointer-events-none">
        Swipe down to go back
      </p>
    </div>
  );

  return createPortal(overlay, document.body);
};
