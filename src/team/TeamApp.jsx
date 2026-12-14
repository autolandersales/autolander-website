import { StrictMode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { HEADLINE_SEGMENTS, MANAGER_VIEW_VARIANTS, SUBS, TEAM_META } from '../../shared/team-content.js';
import SiteFooter from '../components/SiteFooter.jsx';
import SiteNav from '../components/SiteNav.jsx';
import { track, trackCustom } from '../lib/tags.js';
import {
  Beam, DashboardSection, DemoSection, FaqSection, FeedStrip, FinalCta, FloorCheck, Grad, HowItWorks,
  PricingSection, ProblemSection, ProofSection, TeamHero, TeamMobileCtaBar,
} from './TeamSections.jsx';
import { scrollBehavior } from './scroll.js';
import { teamBootMode, teamVariantFromSearch } from './variant.js';
import StaticIsland from '../components/StaticIsland.jsx';
import { HYDRATE_OPTIONS, islandHtml } from '../lib/boot.js';
import { useLive } from '../lib/use-live.js';
import './team.css';

/**
 * /team landing page for dealer owners, GMs and sales managers (teams of 3+), built for the
 * owner/manager Meta ad set. Not linked from the site, noindex (the shell from
 * scripts/spa-fallback.mjs already carries robots noindex; this component re-asserts it on
 * mount), and not in the sitemap. Same demo form, same tracking contract as the homepage:
 * PageView from Root, ApplicationOpened when the form opens, the form's own events after that.
 *
 * Headline variants, one per ad angle (message match): ?v=a default (hook No. 23, 'won't post / don't have to'),
 * ?v=b V3-10 'you stopped asking who posted', ?v=c V4 / Busy Floor / V3-12 'AutoPilot does the posting',
 * ?v=d V3-02 / V3-11 / Inventory Gap 'how many can a buyer find', and ?v=<hook number> for the team-plan hook
 * list (?v=51 'your best rep just quit', ?v=22 'your laziest rep can't mess it up', ...). The full list, with
 * each hook's sub, is HEADLINE_SEGMENTS / SUBS in shared/team-content.js.
 */

// Same lazy module as App.jsx, so the demo form is one shared chunk.
let demoApplicationPromise = null;
const loadDemoApplication = () => {
  if (!demoApplicationPromise) demoApplicationPromise = import('../components/DemoApplication.jsx');
  return demoApplicationPromise;
};
const DemoApplication = lazy(loadDemoApplication);

const renderHeadline = (variant) => HEADLINE_SEGMENTS[variant].map((part, index) => (
  part.accent ? <Grad key={`${variant}-${index}`}>{part.text}</Grad> : <span key={`${variant}-${index}`}>{part.text}</span>
));

function headlineVariant() {
  if (typeof window === 'undefined') return 'a';
  return teamVariantFromSearch(window.location.search);
}

const DemoApplicationFallback = ({ onClose }) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 px-4 py-8 backdrop-blur-md" onClick={onClose}>
    <div className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-[#0a0a0f]/95 p-8 text-center shadow-2xl shadow-black/60" onClick={(event) => event.stopPropagation()}>
      <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-blue-500" />
      <p className="text-xs font-black uppercase italic tracking-widest text-slate-400">Opening demo form...</p>
    </div>
  </div>
);

/**
 * `prerendered` is the build-time/hydration mode (scripts/prerender.mjs, main.jsx): the nav and hero are React's,
 * everything below the hero is the static mirror (`restHtml`) until the page goes live after hydration. `variant`
 * pins the headline (the build renders 'a'; the boot passes the one on screen); with no props (dev, Root's lazy
 * route) it reads ?v= as before.
 */
export default function TeamApp({ prerendered = false, restHtml = '', variant: pinnedVariant } = {}) {
  const [variant] = useState(() => pinnedVariant ?? headlineVariant());
  const [live, ensureLive] = useLive(prerendered);
  const [isApplicationOpen, setIsApplicationOpen] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const [autopilotOn, setAutopilotOn] = useState(false);
  const applicationOpenedAtRef = useRef(0);
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);
  const openedByKeyRef = useRef(false);

  useEffect(() => {
    document.title = TEAM_META.title;
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', 'noindex, follow');
  }, []);

  // ViewContent for the landing view, with the ad's ?v= hook (Issues Tracker #252): browser Pixel and server, one
  // event id. A task later, so the page's PageView (main.jsx, or Root when it mounts this app) always goes first.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      track('ViewContent', { content_name: 'team_page', content_category: 'team', page_variant: variant });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [variant]);

  const warmDemoApplication = useCallback(() => {
    loadDemoApplication().catch(() => {});
  }, []);

  // Mirrors App.jsx openDemoBooking: pointerdown opens, one ApplicationOpened per session.
  const openDemoBooking = useCallback((event) => {
    if (event?.type === 'pointerdown') {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault?.();
    }
    applicationOpenedAtRef.current = Date.now();
    // The button to return focus to, and whether a key opened it (a key press fires click with detail 0).
    returnFocusRef.current = event?.currentTarget || document.activeElement;
    openedByKeyRef.current = event?.type === 'click' && event.detail === 0;
    warmDemoApplication();
    setIsApplicationOpen(true);
    try {
      if (window.sessionStorage.getItem('al_application_opened') === '1') return;
      window.sessionStorage.setItem('al_application_opened', '1');
    } catch { /* sessionStorage unavailable, so fall through and fire once */ }
    trackCustom('ApplicationOpened', { content_name: 'demo_application', content_category: 'demo' });
  }, [warmDemoApplication]);

  const closeDemoApplication = useCallback(() => {
    if (Date.now() - applicationOpenedAtRef.current < 450) return;
    setIsApplicationOpen(false);
  }, []);

  // The shared demo form as a modal dialog (audit F2): the page behind is inert, focus moves into the form (its
  // first field when a key opened it; the dialog itself for a tap or click, so no phone keyboard pops up),
  // Escape closes it, and focus goes back to the button that opened it.
  useEffect(() => {
    if (!isApplicationOpen) return undefined;
    const dialog = dialogRef.current;
    const firstField = () => dialog?.querySelector('input, select, textarea');
    let observer = null;
    if (openedByKeyRef.current && firstField()) firstField().focus();
    else {
      dialog?.focus({ preventScroll: true });
      if (openedByKeyRef.current && dialog && typeof MutationObserver !== 'undefined') {
        // the form's chunk may still be loading: move in as soon as its first field exists
        observer = new MutationObserver(() => {
          if (!firstField()) return;
          firstField().focus();
          observer.disconnect();
        });
        observer.observe(dialog, { childList: true, subtree: true });
      }
    }
    const onKey = (event) => {
      if (event.key === 'Escape') closeDemoApplication();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      observer?.disconnect();
      document.removeEventListener('keydown', onKey);
      const back = returnFocusRef.current;
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [isApplicationOpen, closeDemoApplication]);

  // A tap that landed on a demo button before hydration (recorded by the shell's inline script) opens the form now.
  useEffect(() => {
    window.__alHydrated = true;
    if (!window.__alPendingDemo) return undefined;
    // Cleared when it fires, not before: a cancelled run (StrictMode, a re-render) leaves it for the next one.
    const id = window.setTimeout(() => {
      window.__alPendingDemo = false;
      openDemoBooking();
    }, 0);
    return () => window.clearTimeout(id);
  }, [openDemoBooking]);

  const watchManagerView = useCallback(() => {
    ensureLive();
    document.getElementById('dashboard')?.scrollIntoView({ behavior: scrollBehavior() });
    window.setTimeout(() => setVideoOn(true), 500);
  }, [ensureLive]);

  // The 'who posted' hooks (MANAGER_VIEW_VARIANTS) keep the manager view on the hero button; the rest show AutoPilot running.
  const watchAutopilot = useCallback(() => {
    ensureLive();
    document.getElementById('autopilot')?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
    window.setTimeout(() => setAutopilotOn(true), 500);
  }, [ensureLive]);

  return (
    <div className="min-h-dvh bg-[#050505] font-sans text-slate-50 selection:bg-blue-500/30 selection:text-blue-200" data-headline-variant={variant}>
      {/* Everything but the form: inert while the form is open (audit F2). */}
      <div inert={isApplicationOpen}>
        <SiteNav
          page="team"
          isMobileNavVisible
          onPrimaryAction={openDemoBooking}
          onPrimaryWarm={warmDemoApplication}
        />
        <main id="main-content">
          <TeamHero
            headline={renderHeadline(variant)}
            sub={SUBS[variant]}
            onBook={openDemoBooking}
            onWarm={warmDemoApplication}
            onWatch={MANAGER_VIEW_VARIANTS.includes(variant) ? watchManagerView : watchAutopilot}
            watch={MANAGER_VIEW_VARIANTS.includes(variant) ? 'manager' : 'autopilot'}
          />
          {live ? (
            <>
              <FeedStrip />
              <FloorCheck onBook={openDemoBooking} onWarm={warmDemoApplication} />
              <ProblemSection />
              <Beam />
              <HowItWorks autopilotOn={autopilotOn} onPlayAutopilot={() => setAutopilotOn(true)} />
              <DashboardSection videoOn={videoOn} onPlay={() => setVideoOn(true)} />
              <ProofSection />
              <DemoSection onBook={openDemoBooking} onWarm={warmDemoApplication} />
              <PricingSection onBook={openDemoBooking} onWarm={warmDemoApplication} />
              <FaqSection />
              <FinalCta onBook={openDemoBooking} onWarm={warmDemoApplication} />
            </>
          ) : <StaticIsland name="team-rest" html={restHtml} />}
        </main>
        {live && <SiteFooter mobileCtaPadding />}
        {live && <TeamMobileCtaBar onBookDemo={openDemoBooking} onWarmDemo={warmDemoApplication} />}
      </div>
      {isApplicationOpen && (
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Book your free demo" tabIndex={-1} className="outline-none">
          <Suspense fallback={<DemoApplicationFallback onClose={closeDemoApplication} />}>
            <DemoApplication onClose={closeDemoApplication} formContext="team" pageVariant={variant} />
          </Suspense>
        </div>
      )}
    </div>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- boot helpers live with the page they boot
export const teamElement = (props) => (
  <StrictMode>
    <TeamApp {...props} />
  </StrictMode>
);

// main.jsx: adopt the nav + hero the page already shows, and the static island. That hero is variant a as the build
// prerendered it, or the ad variant (b / c / d and the hook numbers) the shell's inline script swapped in before the
// first paint (scripts/team-variant-swap.mjs): React's own markup for that variant, so it hydrates like the default.
// If the swap did not run, the variant renders on the client, so its headline is still its own.
// eslint-disable-next-line react-refresh/only-export-components
export function bootTeam(container) {
  const variant = teamVariantFromSearch(window.location.search);
  const painted = container.firstElementChild?.getAttribute('data-headline-variant');
  if (teamBootMode(painted, variant) === 'hydrate') {
    return hydrateRoot(container, teamElement({ prerendered: true, variant, restHtml: islandHtml(container, 'team-rest') }), HYDRATE_OPTIONS);
  }
  const root = createRoot(container);
  root.render(teamElement({ variant }));
  return root;
}
