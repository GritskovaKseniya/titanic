import { ArrowLeft, ChevronDown, Map as MapIcon, Play } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEpisodes } from '../../data/episodes';
import { useTeam } from '../../data/team';
import { useSiteSettings } from '../../data/siteSettings';
import { useLanguage } from '../../i18n/LanguageContext';
import { WALK_PLACES, CREW_PLACE, placeName, placeTime } from '../../data/walkPlaces';
import { resolveImageSrc } from '../../utils/publicUrl';
import { movingUp } from '../../utils/walkDirection';
import { buildVimeoEmbed } from '../../utils/video';
import { OPEN_FOR_EVERYONE_WITH_CODE } from '../../config/accessCode';
import { forgetCode, rememberCode, rememberedCode, unlockAll } from '../../utils/lockedVideo';
import { VideoModal } from '../VideoModal';
import { AccessCodeDialog } from '../AccessCodeDialog';
import { OpeningScene } from './OpeningScene';
import { AerialScene } from './AerialScene';
import { Station } from './Station';
import { ShipMap, PINS, TEAM_PIN, jumpToMap, mapScrollTop } from './ShipMap';
import { ChapterSheet, RouteRail, type Stop } from './WalkNav';

const SCENES = ['walk-aerial', 'walk-map', ...WALK_PLACES.map((p) => `walk-episode-${p.episode}`), 'walk-crew'];

/**
 * Where the page should travel to when the visitor leaves a scene at a seam, or null
 * when they are still inside one. Like the opening into the map, each seam is one
 * timed move to where the next scene begins to speak — not a scroll across a join.
 * `ahead` is how early a downward move starts, in screen heights.
 */
function seamTarget(dir: 1 | -1, ahead = 0.08, behind = 0.15): number | null {
  const vh = window.innerHeight;
  const top = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;
  for (let i = 0; i < SCENES.length - 1; i++) {
    const a = document.getElementById(SCENES[i]);
    const b = document.getElementById(SCENES[i + 1]);
    if (!a || !b) continue;
    const seam = a.getBoundingClientRect().bottom;
    if (dir > 0 && seam > vh * 0.01 && seam < vh * (1 + ahead)) {
      return top(b) + (b.id.startsWith('walk-episode') ? 0.08 * (b.offsetHeight - vh) : 0);
    }
    if (dir < 0 && seam < vh && seam > -vh * behind) {
      return a.id === 'walk-map' ? mapScrollTop(0) ?? window.scrollY + seam - vh : top(a) + 0.3 * (a.offsetHeight - vh);
    }
  }
  return null;
}

/** True while a locked glide (the opening's zoom into the map) is playing. */
let gliding = false;
/** After a transition ends, the wheel's own momentum (a long swipe keeps sending events) must not start the next one. */
let coolUntil = 0;
/** Bumped when the walk leaves the page: every move still in flight (frames, timers) sees it and stops. */
let epoch = 0;
const later = (fn: () => void, ms: number) => {
  const e = epoch;
  window.setTimeout(() => {
    if (e === epoch) fn();
  }, ms);
};
function endGlide() {
  gliding = false;
  coolUntil = Math.max(coolUntil, performance.now() + 500);
}

/** Scrolls to `y` over `ms` with an ease in and out; the visitor's own wheel, touch or key takes over. */
/** The dark that a long jump goes through; set from the VoyageScene once it is on the page. */
let veilEl: HTMLDivElement | null = null;
const veil = (opacity: number, ms: number) => {
  if (!veilEl) return;
  veilEl.style.transition = ms ? `opacity ${ms}ms ease-in-out` : 'none';
  veilEl.style.opacity = String(opacity);
};

/** A jump across the walk: the screen goes dark, `move` happens in the dark, and the light comes back on the other side. */
function throughDark(move: () => void) {
  if (gliding) return;
  gliding = true;
  veil(1, 500);
  later(() => {
    move();
    later(() => {
      veil(0, 700);
      later(() => {
        endGlide();
      }, 700);
    }, 120);
  }, 550);
}

/** From the view above into the map: no camera move, just the dark — it comes up, the page is on the map when it lifts. */
function zoomIntoMap() {
  const map = document.getElementById('walk-map');
  if (gliding || !map) return;
  throughDark(() => window.scrollTo({ top: map.getBoundingClientRect().top + window.scrollY, behavior: 'instant' }));
}

/** Scroll distance of the opening's own zoom (its track less one screen); the view from above begins one screen after it. */
const openingSpan = () => {
  const o = document.getElementById('walk-opening');
  return o ? o.offsetHeight - window.innerHeight : 0;
};

/** 1 → 2: the camera closes in on the ship, the screen goes black, and the view from above is there when it lifts. */
function openingToAerial() {
  const aerial = document.getElementById('walk-aerial');
  if (gliding || !aerial) return;
  glideTo(openingSpan(), 2800, true, 'hold', false, () => {
    gliding = true;
    window.scrollTo({ top: aerial.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
    later(() => {
      veil(0, 800);
      later(() => {
        endGlide();
      }, 800);
    }, 120);
  });
}

/** 2 → 1: the screen goes black, and the camera pulls back out of the ship as the light returns. */
function aerialToOpening() {
  if (gliding) return;
  gliding = true;
  veil(1, 600);
  later(() => {
    window.scrollTo({ top: openingSpan(), behavior: 'instant' });
    veil(0, 900);
    glideTo(0, 2800, true);
  }, 650);
}

/** `soft`: leaves at once and slows into place (a nudge of the wheel is answered right away); otherwise it eases in and out. */
function glideTo(y: number, ms: number, lock = false, dim: boolean | 'hold' = false, soft = false, done?: () => void) {
  if (lock) gliding = true;
  const start = window.scrollY;
  const dist = y - start;
  const t0 = performance.now();
  let stop = false;
  const e0 = epoch;
  const events = ['wheel', 'touchstart', 'keydown'] as const;
  const cancel = () => {
    stop = true;
    if (lock) endGlide();
    events.forEach((ev) => window.removeEventListener(ev, cancel));
  };
  // a locked glide is a transition the visitor watches through: their own input waits
  if (!lock) events.forEach((ev) => window.addEventListener(ev, cancel, { passive: true }));
  const step = (now: number) => {
    if (stop) return;
    if (e0 !== epoch) {
      // the walk has been left: let go of everything
      stop = true;
      events.forEach((ev) => window.removeEventListener(ev, cancel));
      return;
    }
    const k = Math.min(1, (now - t0) / ms);
    const e = soft ? 1 - Math.pow(1 - k, 3) : k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    window.scrollTo({ top: start + dist * e, behavior: 'instant' });
    // the screen darkens as the camera closes in, and lifts on arrival
    if (dim) veil(k < 1 ? Math.min(1, Math.max(0, (k - 0.5) / 0.4)) ** 1.6 : dim === 'hold' ? 1 : 0, k < 1 ? 0 : dim === 'hold' ? 0 : 900);
    if (k < 1) requestAnimationFrame(step);
    else {
      cancel();
      done?.();
    }
  };
  requestAnimationFrame(step);
}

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
  // while a player or the code dialog is open the page behind it stays where it is
  const blockRef = useRef(false);
  blockRef.current = !!playing || codeFor !== null;
  const blocked = !!playing || codeFor !== null;
  // (the wheel over the player's own frame never reaches the page's handlers, so the page itself is locked as well)
  useEffect(() => {
    if (!blocked) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = prev;
    };
  }, [blocked]);
  // leaving the walk (the browser's Back, a header link) ends every move that is still playing
  useEffect(
    () => () => {
      epoch++;
      gliding = false;
      coolUntil = 0;
    },
    [],
  );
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

  // which station the visitor is standing in (null: the crew, or none)
  const [current, setCurrent] = useState<number | null>(null);

  // which part of the walk is on screen: the opening, or the map (the map has
  // its own caption, so neither shows the scroll cue; neither needs a way back)
  const [onOpening, setOnOpening] = useState(true);
  const [onMap, setOnMap] = useState(false);
  const [onAerial, setOnAerial] = useState(false);
  // the opening has played (or been skipped): only then does the arrow show there
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // which scene holds the middle of the screen (by position: edge-touching neighbours must not count)
    const holds = (id: string) => {
      const r = document.getElementById(id)?.getBoundingClientRect();
      const mid = window.innerHeight / 2;
      return !!r && r.top <= mid && r.bottom > mid;
    };
    let raf = 0;
    const read = () => {
      raf = 0;
      setOnOpening(holds('walk-opening'));
      setOnAerial(holds('walk-aerial'));
      setOnMap(holds('walk-map'));
    };
    const onMove = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', onMove, { passive: true });
    window.addEventListener('resize', onMove);
    return () => {
      window.removeEventListener('scroll', onMove);
      window.removeEventListener('resize', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  // the crew is the end of the road: nothing further to scroll to
  const onCrew = !onOpening && !onAerial && !onMap && current === null;
  const cueVisible = !onMap && !onCrew && (ready || !onOpening);
  const mapLinkVisible = !onMap && !onOpening && !onAerial;

  // The rooms are big pictures the browser would otherwise decode the first time
  // each scrolls into view — a hitch at every seam. Decode them in the background,
  // one at a time, once the opening has had the screen to itself.
  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('main section img'));
      for (const img of imgs) {
        if (cancelled) return;
        try {
          await img.decode();
        } catch {
          /* a missing plate falls back on its own */
        }
        await new Promise((r) => window.setTimeout(r, 120));
      }
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    const ids = [...WALK_PLACES.map((p) => `walk-episode-${p.episode}`), 'walk-crew'];
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          setCurrent(e.target.id === 'walk-crew' ? null : Number(e.target.id.replace('walk-episode-', '')));
        }),
      { rootMargin: '-50% 0px -50% 0px' }, // whichever crosses the middle of the screen
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // The opening does not scroll with the wheel: the picture stays as it is until the
  // visitor moves on, and then the camera pushes in on the ship all the way to the map
  // as one timed move (and pulls back the same way going up).
  useEffect(() => {
    const mapTop = () => {
      const m = document.getElementById('walk-aerial');
      return m ? m.getBoundingClientRect().top + window.scrollY : 0;
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      // a player or dialog is open: the page behind it stays where it is, neither glided nor scrolled
      if (blockRef.current) {
        e.preventDefault();
        return;
      }
      // a window with its own scroll (a hero's dialogue) keeps the wheel
      if ((e.target as Element | null)?.closest?.('[data-wheel-own]')) return;
      if (gliding || performance.now() < coolUntil) {
        e.preventDefault();
        // the swipe is still going: keep waiting until the wheel has been quiet for a moment
        coolUntil = Math.max(coolUntil, performance.now() + 350);
        return;
      }
      const y = window.scrollY;
      const end = mapTop();
      if (e.deltaY > 0 && y < end - 2) {
        e.preventDefault();
        openingToAerial();
      } else if (e.deltaY < 0 && y > 0 && y <= end + 1) {
        e.preventDefault();
        if (y >= end - 2) aerialToOpening();
        else glideTo(0, 2800, true);
      } else if (e.deltaY > 0 && (document.getElementById('walk-aerial')?.getBoundingClientRect().top ?? 1e9) > -window.innerHeight * 0.3 && (document.getElementById('walk-aerial')?.getBoundingClientRect().top ?? 1e9) < window.innerHeight * 0.3) {
        e.preventDefault();
        zoomIntoMap();
      } else if (e.deltaY !== 0) {
        const t = seamTarget(e.deltaY > 0 ? 1 : -1);
        if (t !== null && Math.abs(t - y) > 4) {
          e.preventDefault();
          // up from the map to the view with the trailer: through the dark, like the way down
          const aerialTop = document.getElementById('walk-aerial');
          if (e.deltaY < 0 && aerialTop && Math.abs(t - (aerialTop.getBoundingClientRect().top + window.scrollY)) < 2) {
            throughDark(() => window.scrollTo({ top: t, behavior: 'instant' }));
          } else glideTo(t, 1400, true, false, true);
        }
      }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // With touch, keys or the scrollbar (the wheel is handled above): if the visitor lets go
  // with two scenes half on screen, the page finishes the move.
  useEffect(() => {
    let timer = 0;
    let last = window.scrollY;
    let dir = 1;
    let busy = false;
    let touching = false;

    const settle = () => {
      if (busy || touching || gliding || blockRef.current) return;
      // touch, keys or the scrollbar left the picture part-way through the opening: finish the move
      const mapEl = document.getElementById('walk-aerial');
      if (mapEl) {
        const end = mapEl.getBoundingClientRect().top + window.scrollY;
        const y = window.scrollY;
        if (y > 4 && y < end - 4) {
          busy = true;
          if (dir > 0) openingToAerial();
          else glideTo(0, 1800);
          window.setTimeout(() => {
            busy = false;
            window.clearTimeout(timer);
            timer = window.setTimeout(settle, 140);
          }, 1900);
          return;
        }
      }
      // touch, keys or the scrollbar left two scenes half on screen: finish the move
      const t = seamTarget(dir > 0 ? 1 : -1, -0.01, 0);
      if (t !== null && Math.abs(t - window.scrollY) > 4) {
        busy = true;
        glideTo(t, 1300, false, false, true);
        window.setTimeout(() => {
          busy = false;
          window.clearTimeout(timer);
          timer = window.setTimeout(settle, 140);
        }, 1400);
      }
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (y !== last) {
        dir = y > last ? 1 : -1;
        last = y;
      }
      if (busy) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, 80);
    };
    const down = () => (touching = true);
    const up = () => {
      touching = false;
      onScroll();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchend', up, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchend', up);
    };
  }, []);

  // from the map straight to a person, standing where their words arrive
  const goTo = useCallback((episode: number) => {
    const el = document.getElementById(`walk-episode-${episode}`);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + 0.3 * (el.offsetHeight - window.innerHeight);
    throughDark(() => window.scrollTo({ top, behavior: 'instant' }));
  }, []);

  // from the map to the people who made it: the screen goes dark, the page is already there when it lifts
  const goToCrew = useCallback(() => {
    const el = document.getElementById('walk-crew');
    if (!el) return;
    throughDark(() => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'instant' }));
  }, []);

  // and back: the map at the hour that person was reached
  const backToMap = useCallback(() => {
    const i = WALK_PLACES.findIndex((p) => p.episode === current);
    throughDark(() => jumpToMap(i >= 0 ? i : current === null ? null : 0));
  }, [current]);

  const names = useMemo(() => Object.fromEntries(episodes.map((e) => [e.number, e.title[language]])), [episodes, language]);

  // The route: every stop on the walk, in order, each one a way straight to it.
  // The rail along the foot names where the visitor stands and what is either
  // side of it; the chapter sheet lays the whole thing out at once.
  const [sheetOpen, setSheetOpen] = useState(false);
  useEffect(() => {
    const open = () => setSheetOpen(true);
    window.addEventListener('walk:chapters', open);
    return () => window.removeEventListener('walk:chapters', open);
  }, []);
  // the player and the sheet never share the screen
  useEffect(() => {
    if (playing || codeFor !== null) setSheetOpen(false);
  }, [playing, codeFor]);

  const stops: Stop[] = useMemo(() => {
    const w = t.walk;
    const nm = names;
    const jump = (id: string) =>
      throughDark(() => {
        const el = document.getElementById(id);
        if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: 'instant' });
      });
    const aerialOnScreen = () => {
      const r = document.getElementById('walk-aerial')?.getBoundingClientRect();
      return !!r && r.top > -window.innerHeight * 0.5 && r.top < window.innerHeight * 0.5;
    };
    return [
      {
        key: 'cover',
        kind: 'cover',
        label: w.stops.cover,
        title: t.hero.title,
        sub: t.hero.subline,
        thumb: resolveImageSrc('walk/layers/ship.webp'),
        time: w.startDate,
        flood: 0,
        go: () => (aerialOnScreen() ? aerialToOpening() : throughDark(() => window.scrollTo({ top: 0, behavior: 'instant' }))),
      },
      {
        key: 'trailer',
        kind: 'trailer',
        label: w.stops.trailer,
        title: w.aerial.trailer,
        sub: w.aerial.eyebrow,
        thumb: resolveImageSrc('walk/layers/ship_f4.webp'),
        time: w.startDate,
        flood: 0,
        go: () => (window.scrollY < openingSpan() - 2 ? openingToAerial() : jump('walk-aerial')),
      },
      {
        key: 'ship',
        kind: 'ship',
        label: w.stops.ship,
        title: w.mapTitle,
        sub: w.chooseWhere,
        thumb: resolveImageSrc('walk/layers/blueprint.webp'),
        time: w.startDate,
        flood: 0,
        go: () => (aerialOnScreen() ? zoomIntoMap() : throughDark(() => jumpToMap(null))),
      },
      ...WALK_PLACES.map(
        (p): Stop => ({
          key: `ep-${p.episode}`,
          kind: 'episode',
          episode: p.episode,
          label: nm[p.episode] ?? placeName(p, w),
          title: nm[p.episode] ?? placeName(p, w),
          sub: `${placeTime(p, w)} · ${placeName(p, w)}`,
          time: placeTime(p, w),
          flood: p.flood,
          pin: PINS[p.id],
          thumb: resolveImageSrc(`walk/places/${p.id}.webp`),
          go: () => goTo(p.episode),
        }),
      ),
      {
        key: 'crew',
        kind: 'crew',
        label: t.details.heading,
        title: t.details.heading,
        sub: w.crewWhere,
        time: w.crewWhere,
        flood: 1,
        pin: TEAM_PIN,
        thumb: resolveImageSrc(`walk/places/${CREW_PLACE.id}.webp`),
        go: goToCrew,
      },
    ];
  }, [t, names, goTo, goToCrew]);

  const atKey = onOpening ? 'cover' : onAerial ? 'trailer' : onMap ? 'ship' : current !== null ? `ep-${current}` : 'crew';
  // where the walk was left last time, so a return offers to pick it up
  const [parked] = useState(() => {
    try {
      return window.localStorage.getItem('walk:at') ?? '';
    } catch {
      return '';
    }
  });
  const at = stops.findIndex((s) => s.key === atKey);

  // The address bar follows the walk: every stop has a link, so one can be sent
  // to somebody, kept in a tab, or returned to after a reload. The stop asked
  // for is read while the page is still being built, before the first stop is
  // written over it.
  const asked = useRef(typeof window === 'undefined' ? '' : window.location.hash.slice(1));
  const landed = useRef(false);
  useEffect(() => {
    if (!landed.current) return;
    const want = `#${atKey}`;
    if (window.location.hash !== want) window.history.replaceState(null, '', want);
  }, [atKey]);
  // a link that arrives with a stop in it opens there, without the walk down to it
  useEffect(() => {
    const key = asked.current;
    const done = () => {
      landed.current = true;
    };
    if (!key || key === 'cover') {
      done();
      return;
    }
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const id =
      key === 'trailer' ? 'walk-aerial' : key === 'ship' ? 'walk-map' : key === 'crew' ? 'walk-crew' : `walk-episode-${key.replace('ep-', '')}`;
    // the rooms arrive with the episodes, which come over the network: keep
    // aiming until the one asked for is there and the page has stopped growing
    let tries = 0;
    let settled = 0;
    const aim = () => {
      const el = document.getElementById(id);
      // the crew is on the page from the first frame, the rooms before it are
      // not: settling before they arrive leaves the aim short by their height
      const whole = WALK_PLACES.every((p) => document.getElementById(`walk-episode-${p.episode}`));
      if (el) {
        const span = Math.max(0, el.offsetHeight - window.innerHeight);
        const into = id.startsWith('walk-episode') ? 0.3 : id === 'walk-map' ? 0.5 : 0;
        const top = Math.round(el.getBoundingClientRect().top + window.scrollY + into * span);
        if (Math.abs(top - window.scrollY) > 2) window.scrollTo({ top, behavior: 'instant' });
        else if (whole) settled++;
      }
      if (++tries > 60 || settled > 3) {
        window.clearInterval(timer);
        done();
      }
    };
    const timer = window.setInterval(aim, 80);
    aim();
    return () => window.clearInterval(timer);
  }, []);

  // the address bar is a way in as well as a record: typing a stop into it, or
  // the browser's own Back, moves the walk there
  const route = useRef({ stops, atKey });
  route.current = { stops, atKey };
  useEffect(() => {
    // the header's menu: the four places that are not a passenger
    const onGo = (e: Event) => {
      const key = (e as CustomEvent<string>).detail;
      route.current.stops.find((s) => s.key === key)?.go();
    };
    window.addEventListener('walk:go', onGo);
    const onHash = () => {
      const key = window.location.hash.slice(1);
      const { stops: st, atKey: now } = route.current;
      if (!key || key === now) return;
      st.find((s) => s.key === key)?.go();
    };
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('walk:go', onGo);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  // the arrow keys walk the route: one stop back, one stop on
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || blockRef.current || sheetOpen) return;
      const el = document.activeElement;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || (el as HTMLElement).isContentEditable)) return;
      const i = stops.findIndex((s) => s.key === atKey);
      if (i < 0) return;
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        stops.find((s) => s.key === 'ship')?.go();
        return;
      }
      if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setSheetOpen(true);
        return;
      }
      if (e.key === 'ArrowRight' && i < stops.length - 1) {
        e.preventDefault();
        stops[i + 1].go();
      } else if (e.key === 'ArrowLeft' && i > 0) {
        e.preventDefault();
        stops[i - 1].go();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stops, atKey, sheetOpen]);
  // which stops have been walked, so the route can show what is still ahead
  const [seen, setSeen] = useState<Set<string>>(() => new Set(['cover']));
  useEffect(() => {
    // the header's menu marks where the walk stands
    window.dispatchEvent(new CustomEvent('walk:at', { detail: atKey }));
    setSeen((s) => (s.has(atKey) ? s : new Set(s).add(atKey)));
    try {
      window.localStorage.setItem('walk:at', atKey);
    } catch {
      /* a browser that keeps nothing simply never offers to resume */
    }
  }, [atKey]);

  // the offer itself: only when the walk was left somewhere other than its start
  const resume = useMemo(() => {
    if (!parked || parked === 'cover' || parked === atKey) return undefined;
    const stop = stops.find((s) => s.key === parked);
    return stop && { label: stop.label, go: stop.go };
    // the offer is made once, from where the walk was parked; it is not re-aimed as the visitor moves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parked, stops]);

  const nextPlate = onOpening || onMap ? WALK_PLACES[0] : current === null ? undefined : WALK_PLACES.find((p) => p.episode === current + 1);
  const warmNext = onOpening
    ? undefined
    : nextPlate
      ? resolveImageSrc(`walk/places/${nextPlate.id}.webp`)
      : current === WALK_PLACES.length
        ? resolveImageSrc(`walk/places/${CREW_PLACE.id}.webp`)
        : undefined;

  const asking = episodes.find((e) => e.number === codeFor && e.lockedVideo);
  const labels = {
    trailer: t.hero.cta,
    watch: t.episodes.watch,
    soon: t.episodes.comingSoon,
    code: t.episodes.locked.badge,
  };

  return (
    <>
      <OpeningScene
        onReady={() => setReady(true)}
        onStart={() => openingToAerial()}
        resume={resume}
      />
      <AerialScene onTrailer={(video, title) => setPlaying({ video, title })} />

      {/* the dark a jump across the whole walk goes through */}
      <div
        ref={(el) => {
          veilEl = el;
        }}
        aria-hidden
        style={{ opacity: 0 }}
        className="pointer-events-none fixed inset-0 z-[90] bg-dark"
      />

      <ShipMap
        names={names}
        onGo={goTo}
        team={{ label: t.details.heading, onGo: goToCrew }}
      />

      {WALK_PLACES.map((place) => {
        const ep = episodes.find((e) => e.number === place.episode);
        if (!ep) return null;
        const video = ep.vimeoId || unlocked[ep.number] || '';
        const embed = buildVimeoEmbed(video);
        const locked = !embed && !!ep.lockedVideo && !checking;
        const after = stops[stops.findIndex((st) => st.key === `ep-${ep.number}`) + 1];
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
            next={after && { label: after.label, go: after.go }}
          />
        );
      })}

      <CrewStation
        team={team}
        onTrailer={(video, title) => setPlaying({ video, title })}
        onStart={() => throughDark(() => window.scrollTo({ top: 0, behavior: 'instant' }))}
      />

      {/* a way on (an arrow; its words appear on hover) and a quiet way back to the blueprint */}
      {cueVisible && (
        <button
          type="button"
          aria-label={t.walk.scroll}
          onClick={() => {
            // from the opening the arrow carries the visitor into the view from above,
            // the ship growing as they go; from there it is a step on to the map
            const aerial = document.getElementById('walk-aerial');
            const map = document.getElementById('walk-map');
            // (by geometry: a section touching the screen's edge counts as "on screen" for the observers)
            const aerialAt = aerial ? aerial.getBoundingClientRect().top : Infinity;
            if (aerial && aerialAt > window.innerHeight * 0.5) openingToAerial();
            else if (aerial && map && aerialAt > -window.innerHeight * 0.5) {
              zoomIntoMap();
            } else {
              // from a station: the same slow move the wheel makes at a seam, to where the next one begins to speak
              const mid = window.innerHeight / 2;
              const here = WALK_PLACES.find((p) => {
                const r = document.getElementById(`walk-episode-${p.episode}`)?.getBoundingClientRect();
                return !!r && r.top <= mid && r.bottom > mid;
              });
              const at = here ? here.episode : current;
              const next = document.getElementById(at === null || at >= WALK_PLACES.length ? 'walk-crew' : `walk-episode-${at + 1}`);
              if (next) {
                const vh = window.innerHeight;
                const top = next.getBoundingClientRect().top + window.scrollY + (next.id.startsWith('walk-episode') ? 0.08 * (next.offsetHeight - vh) : 0);
                if (!gliding) glideTo(top, 1500, true, false, true);
              }
            }
            (document.activeElement as HTMLElement | null)?.blur();
          }}
          className="group fixed bottom-12 left-1/2 z-40 flex outline-none focus:outline-none -translate-x-1/2 animate-[fade-in-soft_900ms_ease-out_both] flex-col items-center gap-2"
        >
          <span className="pointer-events-none whitespace-nowrap text-[11px] uppercase tracking-[0.3em] text-bone/80 opacity-0 transition duration-300 [text-shadow:0_1px_8px_rgba(0,0,0,.8)] group-hover:opacity-100 group-focus-visible:opacity-100">
            {t.walk.scroll}
          </span>
          <ChevronDown
            size={28}
            strokeWidth={1.25}
            style={{ animationDuration: '2.6s' }}
            className="animate-bounce text-bone/70 drop-shadow-[0_1px_6px_rgba(0,0,0,.8)] transition group-hover:text-gold"
          />
        </button>
      )}
      {mapLinkVisible && (
        <button
          type="button"
          onClick={backToMap}
          aria-label={t.walk.backToMap}
          className="group fixed bottom-14 left-6 z-40 inline-flex items-center gap-2 py-2 text-[11px] uppercase tracking-[0.3em] text-bone/70 transition hover:text-gold md:hidden"
        >
          <MapIcon size={15} strokeWidth={1.25} />
          {t.walk.map}
        </button>
      )}

      {/* where the visitor stands on the route, and the stop either side of it */}
      {!blocked && <RouteRail stops={stops} at={at} seen={seen} onChapters={() => setSheetOpen(true)} />}
      {sheetOpen && <ChapterSheet stops={stops} at={at} seen={seen} onClose={() => setSheetOpen(false)} />}

      {/* the next room's picture, drawn invisibly ahead of the visitor, so it is already painted when it scrolls in */}
      {warmNext && (
        <img
          key={warmNext}
          src={warmNext}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none fixed inset-0 z-0 h-screen w-screen object-cover opacity-[0.004]"
        />
      )}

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

/** A staggered arrival: the delay each element waits (see .reveal in index.css). */
const step = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties;

/** One of the people who made the series: a round portrait (their initials on a soft gold ground when there is none yet). */
const Person: React.FC<{ member: ReturnType<typeof useTeam>[number]; role?: string; big?: boolean; delay: number }> = ({ member, role, big, delay }) => {
  const initials = member.name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('');
  return (
    <li className={`reveal flex flex-col items-center gap-3 ${big ? 'w-56' : 'w-36 lg:w-auto lg:min-w-0 lg:flex-1'}`} style={step(delay)}>
      <div className={`relative overflow-hidden rounded-full ring-1 ring-bone/20 ${big ? 'h-24 w-24 sm:h-28 sm:w-28' : 'h-16 w-16 sm:h-[4.5rem] sm:w-[4.5rem]'}`}>
        {member.photoUrl ? (
          <img src={resolveImageSrc(member.photoUrl)} alt="" className="h-full w-full object-cover" draggable={false} />
        ) : (
          <div
            aria-hidden
            className="flex h-full w-full items-center justify-center bg-[#131c26]"
          >
            <span className={`font-display uppercase tracking-[0.08em] text-bone/55 ${big ? 'text-3xl sm:text-4xl' : 'text-xl sm:text-2xl'}`}>{initials}</span>
          </div>
        )}
      </div>
      <div>
        <p className={`${big ? 'text-base' : 'text-sm'} text-bone`}>{member.name}</p>
        {role && <p className="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-bone/65">{role}</p>}
      </div>
    </li>
  );
};

/** After the tenth passenger: the crew that rebuilt them, on the boat deck. */
const CrewStation: React.FC<{
  team: ReturnType<typeof useTeam>;
  onTrailer: (video: string, title: string) => void;
  onStart: () => void;
}> = ({ team, onTrailer, onStart }) => {
  const { t } = useLanguage();
  const { trailerVimeoId } = useSiteSettings();
  const hasTrailer = !!buildVimeoEmbed(trailerVimeoId);
  const trackRef = useRef<HTMLDivElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const hereRef = useRef(false);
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
      // the roll call begins when the scene holds the screen; coming up into it from below, it is already complete
      const mid = window.innerHeight / 2;
      const h = rect.top < mid && rect.bottom > mid;
      const stage = stageRef.current;
      if (stage && hereRef.current !== h) {
        hereRef.current = h;
        if (h) stage.dataset.instant = String(movingUp());
        stage.dataset.here = String(h);
      }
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

  const leaders = team.filter((m) => m.roleKey !== 'aiFilmmaker');
  const crew = team.filter((m) => m.roleKey === 'aiFilmmaker');
  return (
    <section ref={trackRef} id="walk-crew" aria-label="The crew" style={{ height: '100vh' }} className="relative">
      <div ref={stageRef} data-here="false" className="sticky top-0 flex h-screen items-center overflow-hidden bg-dark">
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
          style={{
            background:
              'radial-gradient(70% 60% at 50% 48%, rgba(6,10,16,.5) 0%, rgba(6,10,16,0) 100%), linear-gradient(180deg, rgba(6,10,16,.55) 0%, rgba(6,10,16,.82) 45%, rgba(6,10,16,.95) 100%)',
          }}
        />

        <div className="relative mx-auto flex w-full max-w-7xl flex-col items-center px-6 text-center sm:px-10">
          <p className="reveal text-xs uppercase tracking-[0.42em] text-gold/80" style={step(0)}>
            {t.walk.crewWhere}
          </p>
          <h2 className="reveal mt-3 font-display text-3xl leading-tight tracking-tight sm:text-4xl lg:text-5xl" style={step(250)}>
            {t.details.heading}
          </h2>
          <p className="reveal mt-4 max-w-xl text-[15px] leading-relaxed text-bone/75 [text-shadow:0_1px_10px_rgba(6,10,16,.95),0_0_3px_rgba(6,10,16,.8)]" style={step(500)}>
            {t.details.description}
          </p>

          {/* the roll call: those who lead the series first and larger, then the rest, one by one */}
          <ul className="mt-8 flex flex-wrap justify-center gap-x-10 gap-y-6 sm:gap-x-14">
            {leaders.map((m, i) => (
              <Person key={m.id} member={m} role={t.team.roles[m.roleKey]} big delay={900 + i * 380} />
            ))}
          </ul>
          {/* six people with the same title: the title is said once, over them */}
          {crew.length > 0 && (
            <p
              className="reveal mt-9 text-[11px] uppercase tracking-[0.28em] text-bone/55"
              style={step(900 + leaders.length * 380)}
            >
              {t.team.roles.aiFilmmaker}
            </p>
          )}
          <ul className="mt-5 flex w-full flex-wrap justify-center gap-x-5 gap-y-6 lg:flex-nowrap lg:gap-x-4">
            {crew.map((m, i) => (
              <Person key={m.id} member={m} delay={1000 + leaders.length * 380 + i * 280} />
            ))}
          </ul>

          <p
            className="reveal mt-10 text-xl tracking-wide text-bone/85 sm:text-2xl"
            style={step(900 + leaders.length * 380 + crew.length * 280 + 500)}
          >
            {t.walk.finale}
          </p>

          {/* how the series is made, said plainly where its makers are named */}
          <p
            className="reveal mt-6 max-w-2xl text-[12px] leading-relaxed text-bone/60"
            style={step(900 + leaders.length * 380 + crew.length * 280 + 650)}
          >
            {t.walk.aiNote}
          </p>

          <div
            className="reveal mt-8 flex flex-wrap items-center justify-center gap-3"
            style={step(900 + leaders.length * 380 + crew.length * 280 + 800)}
          >
            {hasTrailer && (
              <button
                type="button"
                onClick={() => onTrailer(trailerVimeoId, t.walk.aerial.trailer)}
                className="inline-flex items-center gap-2 rounded-full border border-gold/50 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-gold transition hover:bg-gold/10"
              >
                <Play className="h-3.5 w-3.5" /> {t.walk.aerial.trailer}
              </button>
            )}
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-2 rounded-full border border-bone/25 px-5 py-2.5 text-xs uppercase tracking-[0.2em] text-bone/75 transition hover:border-bone/50 hover:text-bone"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {t.walk.backToStart}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
