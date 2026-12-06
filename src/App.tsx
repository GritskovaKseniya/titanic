import React, { Suspense, lazy, useEffect } from 'react';
import { LanguageProvider } from './i18n/LanguageContext';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Reconstructions } from './components/Reconstructions';
import { Episodes } from './components/Episodes';
import { About } from './components/About';
import { Details } from './components/Details';
import { Footer } from './components/Footer';
import { ApproachScene } from './components/walk/ApproachScene';
import { EntryScene } from './components/walk/EntryScene';
import { IntroScene } from './components/walk/IntroScene';
import { VoyageScene } from './components/walk/VoyageScene';
import { ThemeSwitcher } from './components/ThemeSwitcher';

// Firebase Auth and every admin form live in this chunk — visitors to the
// public site (the vast majority) never fetch it.
const AdminApp = lazy(() => import('./admin/AdminApp').then((m) => ({ default: m.AdminApp })));

// GitHub Pages serves only files that exist on disk (no server-side rewrite),
// so both of these need a matching dist/<route>/index.html — see
// scripts/copy-static-routes.mjs, which copies the built index.html there.
const routePath = typeof window !== 'undefined' ? window.location.pathname.replace(/\/$/, '') : '';
const isAdminRoute = routePath.endsWith('/admin');
const isReconstructionsRoute = routePath.endsWith('/reconstructions');
const isWalkRoute = routePath.endsWith('/walk');

// Arriving at the homepage with a section in the address (/titanic/#details,
// e.g. from the header on /reconstructions): the browser tries to jump there
// on load, before React has rendered the sections, finds nothing and stays at
// the top. So jump once the page is drawn, and again after images and live
// data have settled the layout — unless the visitor has started scrolling.
const useScrollToHashOnArrival = () => {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    let userMoved = false;
    const stop = () => (userMoved = true);
    const go = () => {
      if (!userMoved) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' });
    };
    const events = ['wheel', 'touchstart', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, stop, { once: true, passive: true }));
    const frame = requestAnimationFrame(go);
    const settle = window.setTimeout(go, 800);
    window.addEventListener('load', go, { once: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      window.removeEventListener('load', go);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
  }, []);
};

const Site: React.FC = () => {
  useScrollToHashOnArrival();
  return (
    <LanguageProvider>
      <div className="flex flex-col min-h-screen bg-dark text-bone font-sans overflow-clip">
        <Header />
        <main className="flex-grow">
          <Hero />
          <Episodes />
          <About />
          <Details />
        </main>
        <Footer />
        <ThemeSwitcher />
      </div>
    </LanguageProvider>
  );
};

const ReconstructionsPage: React.FC = () => (
  <LanguageProvider>
    <div className="flex flex-col min-h-screen bg-dark text-bone font-sans overflow-clip">
      <Header />
      {/* pt-20/24 clears the fixed header — on the homepage Hero does this
          itself, but here Reconstructions is the first thing on the page. */}
      <main className="flex-grow pt-20 sm:pt-24">
        <Reconstructions />
      </main>
      <Footer />
      <ThemeSwitcher />
    </div>
  </LanguageProvider>
);

// Prototype of the interactive walk-through (scroll-driven scenes). Lives on
// its own route so the main site is untouched while it is explored.
const WalkPage: React.FC = () => (
  <LanguageProvider>
    <div className="min-h-screen bg-dark text-bone font-sans overflow-clip">
      <Header variant="walk" />
      <main>
        {/* /walk = the blueprint entry; /walk?scene=approach = the earlier ship-approach prototype */}
        {(() => {
          // /walk is the voyage; the earlier prototypes stay reachable by name
          const scene = new URLSearchParams(window.location.search).get('scene');
          if (scene === 'approach') return <ApproachScene />;
          if (scene === 'blueprint') return (
            <>
              <IntroScene />
              <EntryScene />
            </>
          );
          return <VoyageScene />;
        })()}
      </main>
    </div>
  </LanguageProvider>
);

const App: React.FC = () => {
  if (isAdminRoute) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-dark" />}>
        <AdminApp />
      </Suspense>
    );
  }
  if (isReconstructionsRoute) return <ReconstructionsPage />;
  if (isWalkRoute) return <WalkPage />;
  return <Site />;
};

export default App;
