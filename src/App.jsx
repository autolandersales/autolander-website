import { useCallback, useEffect, useRef, useState, lazy, Suspense } from 'react';
import { newEventId, track, trackCustom } from './lib/tags.js';
import { openSignupHandoff } from './lib/signup-handoff.js';
import Hero from './sections/Hero.jsx';
import TrustStrip from './sections/TrustStrip.jsx';
import ExecutionGap from './sections/ExecutionGap.jsx';
import ComparisonSection from './sections/ComparisonSection.jsx';
import HomeDetails from './sections/HomeDetails.jsx';
import MobileCtaBar from './sections/MobileCtaBar.jsx';
import SiteNav from './components/SiteNav.jsx';
import { Gift, Download, Copy } from 'lucide-react';
const ChatAssistant = lazy(() => import('./components/ChatAssistant.jsx'));
let demoApplicationPromise = null;
const loadDemoApplication = () => {
  if (!demoApplicationPromise) {
    demoApplicationPromise = import('./components/DemoApplication.jsx');
  }
  return demoApplicationPromise;
};
const preloadDemoApplication = () => {
  loadDemoApplication().catch(() => {});
};
const DemoApplication = lazy(loadDemoApplication);
let deferredLandingSectionsPromise = null;
const loadDeferredLandingSections = () => {
  if (!deferredLandingSectionsPromise) {
    deferredLandingSectionsPromise = import('./sections/DeferredLandingSections.jsx');
  }
  return deferredLandingSectionsPromise;
};

const DeferredLandingSections = lazy(loadDeferredLandingSections);
const SiteFooter = lazy(() => import('./components/SiteFooter.jsx'));

const RELEASE_BASE_URL = "https://github.com/mgarbs/autolander-releases/releases/latest/download";
const DOWNLOADS = {
  windows: `${RELEASE_BASE_URL}/AutoLander-Setup.exe`,
  mac: `${RELEASE_BASE_URL}/AutoLander-Mac.dmg`,
  linux: `${RELEASE_BASE_URL}/AutoLander-Linux.AppImage`,
};
const REFERRAL_CODE_PATTERN = /^[a-z0-9]{4,64}$/;
const STALE_APP_HASH_ROUTES = new Set([
  '#/login',
  '#/sign-in',
  '#/signin',
  '#/auth',
  '#/signup',
]);

function isDemoApplicationTriggerEvent(event) {
  const target = event?.target;
  return Boolean(target?.closest?.('[data-demo-application-trigger="true"]'));
}

function normalizeReferralCode(value) {
  const code = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return REFERRAL_CODE_PATTERN.test(code) ? code : '';
}

function getReferralCodeFromPath() {
  const match = window.location.pathname.match(/^\/ref\/([^/?#]+)/i);
  return normalizeReferralCode(match?.[1]);
}

function getDownload() {
  const ua = navigator.userAgent;
  if (/Mac/i.test(ua)) return { url: DOWNLOADS.mac, label: 'Download for Mac', os: 'mac' };
  if (/Linux/i.test(ua)) return { url: DOWNLOADS.linux, label: 'Download for Linux', os: 'linux' };
  return { url: DOWNLOADS.windows, label: 'Download for Windows', os: 'windows' };
}

function isMobileUserAgent() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const iPadDesktopMode = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  return mobileUa || iPadDesktopMode;
}

function canShowDownloadButtons() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(min-width: 768px)').matches && !isMobileUserAgent();
}

const FadeIn = ({ children }) => <div>{children}</div>;

const DemoApplicationFallback = ({ onClose }) => (
  <div
    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 px-4 py-8 backdrop-blur-md"
    onClick={onClose}
  >
    <div
      className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-[#0a0a0f]/95 p-8 text-center shadow-2xl shadow-black/60"
      onClick={(event) => event.stopPropagation()}
    >
      <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-blue-500" />
      <p className="text-xs font-black uppercase italic tracking-widest text-slate-400">Opening demo form...</p>
    </div>
  </div>
);

export default function App() {
  const [isAnnual, setIsAnnual] = useState(false);
  const [studioView, setStudioView] = useState('after');
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [showDownloadButtons, setShowDownloadButtons] = useState(() => canShowDownloadButtons());
  const [isMobileNavVisible, setIsMobileNavVisible] = useState(true);
  const [shouldMountChat, setShouldMountChat] = useState(false);
  const [shouldMountDeferredSections, setShouldMountDeferredSections] = useState(false);
  const [pendingDeferredSection, setPendingDeferredSection] = useState('');
  const lastNavScrollYRef = useRef(0);
  const isMonthlyBilling = !isAnnual;

  // ViewContent for the home page's landing view (Issues Tracker #252): browser Pixel and server, one event id. Only
  // on '/' (App also renders unknown paths), and a task later so Root's PageView goes first.
  useEffect(() => {
    if (window.location.pathname !== '/') return undefined;
    const timer = window.setTimeout(() => {
      track('ViewContent', { content_name: 'home_page', content_category: 'home' });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const hash = window.location.hash.toLowerCase();
    if (STALE_APP_HASH_ROUTES.has(hash)) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const updateDownloadVisibility = () => setShowDownloadButtons(canShowDownloadButtons());
    updateDownloadVisibility();
    mediaQuery.addEventListener('change', updateDownloadVisibility);
    return () => mediaQuery.removeEventListener('change', updateDownloadVisibility);
  }, []);

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    let frameId = 0;

    const updateNavVisibility = () => {
      const currentScrollY = Math.max(window.scrollY, 0);
      const scrollDelta = currentScrollY - lastNavScrollYRef.current;

      if (!mobileQuery.matches || currentScrollY <= 96) {
        setIsMobileNavVisible(true);
      } else if (scrollDelta > 10) {
        setIsMobileNavVisible(false);
      } else if (scrollDelta < -6) {
        setIsMobileNavVisible(true);
      }

      lastNavScrollYRef.current = currentScrollY;
      frameId = 0;
    };

    const onScroll = () => {
      if (!frameId) frameId = window.requestAnimationFrame(updateNavVisibility);
    };

    const onViewportChange = () => {
      lastNavScrollYRef.current = Math.max(window.scrollY, 0);
      setIsMobileNavVisible(true);
    };

    lastNavScrollYRef.current = Math.max(window.scrollY, 0);
    window.addEventListener('scroll', onScroll, { passive: true });
    mobileQuery.addEventListener('change', onViewportChange);

    return () => {
      window.removeEventListener('scroll', onScroll);
      mobileQuery.removeEventListener('change', onViewportChange);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  useEffect(() => {
    let mounted = shouldMountDeferredSections;
    let timerId = null;

    const cleanupIntentListeners = () => {
      window.removeEventListener('pointerdown', mountDeferredSections);
      window.removeEventListener('pointermove', mountDeferredSections);
      window.removeEventListener('keydown', mountDeferredSections);
      window.removeEventListener('scroll', mountDeferredSections);
      window.removeEventListener('touchstart', mountDeferredSections);
      window.removeEventListener('wheel', mountDeferredSections);
    };

    function mountDeferredSections(event) {
      if (isDemoApplicationTriggerEvent(event)) return;
      if (mounted) return;
      mounted = true;
      if (timerId) window.clearTimeout(timerId);
      cleanupIntentListeners();
      loadDeferredLandingSections().catch(() => {});
      setShouldMountDeferredSections(true);
    }

    if (mounted) return cleanupIntentListeners;

    if (['#how-it-works', '#features', '#pricing', '#studio'].includes(window.location.hash)) {
      mountDeferredSections();
      return cleanupIntentListeners;
    }

    const scheduleDeferredMount = () => {
      timerId = window.setTimeout(mountDeferredSections, 14000);
    };

    window.addEventListener('pointerdown', mountDeferredSections, { once: true, passive: true });
    window.addEventListener('pointermove', mountDeferredSections, { once: true, passive: true });
    window.addEventListener('keydown', mountDeferredSections, { once: true });
    window.addEventListener('scroll', mountDeferredSections, { once: true, passive: true });
    window.addEventListener('touchstart', mountDeferredSections, { once: true, passive: true });
    window.addEventListener('wheel', mountDeferredSections, { once: true, passive: true });

    if (document.readyState === 'complete') {
      scheduleDeferredMount();
    } else {
      window.addEventListener('load', scheduleDeferredMount, { once: true });
    }

    return () => {
      mounted = true;
      if (timerId) window.clearTimeout(timerId);
      window.removeEventListener('load', scheduleDeferredMount);
      cleanupIntentListeners();
    };
  }, [shouldMountDeferredSections]);

  useEffect(() => {
    if (!shouldMountDeferredSections || !pendingDeferredSection) return undefined;

    let attempts = 0;
    let timerId = null;
    const scrollWhenReady = () => {
      const target = document.getElementById(pendingDeferredSection);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setPendingDeferredSection('');
        return;
      }
      if (attempts < 40) {
        attempts += 1;
        timerId = window.setTimeout(scrollWhenReady, 50);
      }
    };

    scrollWhenReady();
    return () => {
      if (timerId) window.clearTimeout(timerId);
    };
  }, [pendingDeferredSection, shouldMountDeferredSections]);

  useEffect(() => {
    let mounted = false;
    let timerId = null;

    const cleanupIntentListeners = () => {
      window.removeEventListener('pointerdown', mountChat);
      window.removeEventListener('pointermove', mountChat);
      window.removeEventListener('keydown', mountChat);
      window.removeEventListener('scroll', mountChat);
      window.removeEventListener('touchstart', mountChat);
    };

    function mountChat(event) {
      if (isDemoApplicationTriggerEvent(event)) return;
      if (mounted) return;
      mounted = true;
      if (timerId) window.clearTimeout(timerId);
      cleanupIntentListeners();
      setShouldMountChat(true);
    }

    const scheduleChatMount = () => {
      timerId = window.setTimeout(mountChat, 16000);
    };

    window.addEventListener('pointerdown', mountChat, { once: true, passive: true });
    window.addEventListener('pointermove', mountChat, { once: true, passive: true });
    window.addEventListener('keydown', mountChat, { once: true });
    window.addEventListener('scroll', mountChat, { once: true, passive: true });
    window.addEventListener('touchstart', mountChat, { once: true, passive: true });

    if (document.readyState === 'complete') {
      scheduleChatMount();
    } else {
      window.addEventListener('load', scheduleChatMount, { once: true });
    }

    return () => {
      mounted = true;
      if (timerId) window.clearTimeout(timerId);
      window.removeEventListener('load', scheduleChatMount);
      cleanupIntentListeners();
    };
  }, []);

  const openDeferredSection = useCallback((sectionId) => (event) => {
    event.preventDefault();
    setPendingDeferredSection(sectionId);
    setShouldMountDeferredSections(true);
  }, []);


  const [isApplicationOpen, setIsApplicationOpen] = useState(false);
  const applicationOpenedAtRef = useRef(0);
  const warmDemoApplication = useCallback(() => {
    preloadDemoApplication();
  }, []);

  const openDemoBooking = useCallback((event) => {
    if (event?.type === 'pointerdown') {
      if (event.button !== undefined && event.button !== 0) return;
      event.preventDefault?.();
    }
    applicationOpenedAtRef.current = Date.now();
    warmDemoApplication();
    setIsApplicationOpen(true);
    // Funnel signal: visitor opened the application form. Standard Lead is
    // reserved for a verified submission that reached GHL.
    try {
      if (window.sessionStorage.getItem('al_application_opened') === '1') return;
      window.sessionStorage.setItem('al_application_opened', '1');
    } catch { /* sessionStorage unavailable — fall through and fire once */ }
    trackCustom('ApplicationOpened', { content_name: 'demo_application', content_category: 'demo' });
  }, [warmDemoApplication]);

  // A tap on the static shell's Book Demo button before the app was up (remembered by the shell's boot
  // loader, scripts/spa-shell.mjs) opens the form now.
  useEffect(() => {
    window.__alHydrated = true;
    // /?demo=1 opens the demo form on arrival (the AEO and GEO scan form sends salespeople here). The
    // parameter is removed so a reload or a shared link does not reopen it.
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('demo') === '1') {
        params.delete('demo');
        const query = params.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
        window.__alPendingDemo = true;
      }
    } catch { /* no URL API: the Book Demo buttons still work */ }
    if (!window.__alPendingDemo) return undefined;
    // Cleared when it fires, not before: a cancelled run (StrictMode, a re-render) leaves it for the next one.
    const id = window.setTimeout(() => {
      window.__alPendingDemo = false;
      openDemoBooking();
    }, 0);
    return () => window.clearTimeout(id);
  }, [openDemoBooking]);

  const closeDemoApplication = useCallback(() => {
    if (Date.now() - applicationOpenedAtRef.current < 450) return;
    setIsApplicationOpen(false);
  }, []);

  const referralCode = getReferralCodeFromPath();
  const hasReferral = Boolean(referralCode);
  const download = getDownload();

  const copyReferralCode = async () => {
    if (!hasReferral) return;
    await navigator.clipboard?.writeText(referralCode).catch(() => {});
  };

  const openDownload = async ({ contentName = download.label } = {}) => {
    if (!showDownloadButtons) return;
    const eventId = newEventId();
    void copyReferralCode();
    trackCustom('OutboundClick', {
      content_name: 'download',
      content_label: contentName,
      content_category: 'desktop_app',
      action: 'download_installer',
      destination: 'github_release',
      os: download.os,
    }, { eventId });
    openSignupHandoff({ os: download.os, referralCode, eventId });
  };

  const openSpecificDownload = async (os, contentName = 'referral_download') => {
    if (!showDownloadButtons) return;
    const eventId = newEventId();
    void copyReferralCode();
    trackCustom('OutboundClick', {
      content_name: 'download',
      content_label: contentName,
      content_category: 'desktop_app',
      action: 'download_installer',
      destination: 'github_release',
      os,
    }, { eventId });
    openSignupHandoff({ os, referralCode, eventId });
  };

  const openInstalledApp = async () => {
    const eventId = newEventId();
    void copyReferralCode();
    trackCustom('OutboundClick', {
      content_name: 'download',
      content_label: 'installed_app_signup',
      content_category: 'desktop_app',
      action: 'open_installed_app',
      destination: 'autolander_protocol',
    }, { eventId });
    openSignupHandoff({ os: download.os, referralCode, eventId, openApp: true });
  };

  const trackChatOpen = () => {
    trackCustom('ChatOpened', {
      content_name: 'chat_assistant',
      content_category: 'landing',
    });
  };




  return (
    <div className="min-h-dvh bg-[#050505] text-slate-50 font-sans selection:bg-blue-500/30 selection:text-blue-200">
      {/* Background Orbs — hidden on mobile (large blur filters tank GPU on mobile) */}
      <div className="hidden md:block fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[120px]" />
      </div>

      <SiteNav
        page="home"
        isMobileNavVisible={isMobileNavVisible}
        onSectionNavigate={openDeferredSection}
        showDownloadButtons={showDownloadButtons}
        onDownload={() => openDownload({ contentName: 'nav_download' })}
        onPrimaryAction={openDemoBooking}
        onPrimaryWarm={warmDemoApplication}
      />

      <main id="main-content">
      {/* Hero Section */}
      <section className={`relative z-10 overflow-hidden ${hasReferral ? 'pt-32 lg:pt-52 pb-20 lg:pb-40' : 'pt-28 lg:pt-36 pb-16 lg:pb-24'}`}>
        {hasReferral ? (
          <div className="max-w-4xl mx-auto px-6 text-center">
            <FadeIn>
              <div className="inline-flex items-center space-x-2 px-4 py-1.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 mb-8 backdrop-blur-sm">
                <Gift className="w-4 h-4" />
                <span className="text-xs font-black uppercase tracking-widest">
                  Private Invite - Limited Time
                </span>
              </div>
            </FadeIn>

            <FadeIn delay={0.1}>
              <h1 className="font-display text-5xl lg:text-8xl font-black tracking-tighter mb-8 leading-[0.85] text-white">
                GET 25% OFF<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-b from-blue-400 to-indigo-600">
                  YOUR FIRST MONTH.
                </span>
              </h1>
            </FadeIn>

            <FadeIn delay={0.2}>
              <p className="text-lg lg:text-xl text-slate-400 mb-10 max-w-xl mx-auto leading-relaxed font-medium italic">
                Your private referral invite is ready. Subscribe to any monthly AutoLander plan and get 25% off your first month. Your referrer gets a credit worth half their monthly bill after your first payment succeeds.
              </p>
            </FadeIn>

              <FadeIn delay={0.25}>
                <div className="max-w-2xl mx-auto mb-10 rounded-[2rem] border border-amber-400/25 bg-gradient-to-br from-amber-400/15 via-white/[0.04] to-blue-500/10 p-5 text-left shadow-2xl shadow-amber-500/10">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.22em] text-amber-300">Private Referral Code</p>
                      <p className="mt-1 font-mono text-lg font-black text-white">{referralCode}</p>
                    </div>
                    <button
                      onClick={copyReferralCode}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:bg-white/15"
                    >
                      <Copy className="h-4 w-4" />
                      Copy Code
                    </button>
                  </div>
                  <div className="mt-5 grid gap-3 text-sm font-bold text-slate-300 sm:grid-cols-3">
                    <div className="rounded-2xl bg-black/25 p-4">1. Download AutoLander</div>
                    <div className="rounded-2xl bg-black/25 p-4">2. Create your account</div>
                    <div className="rounded-2xl bg-black/25 p-4">3. Choose a monthly plan</div>
                  </div>
                  {showDownloadButtons && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" onClick={() => openSpecificDownload('windows')} className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white">Windows</button>
                      <button type="button" onClick={() => openSpecificDownload('mac')} className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white">Mac</button>
                      <button type="button" onClick={() => openSpecificDownload('linux')} className="rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-slate-300 hover:text-white">Linux</button>
                    </div>
                  )}
                </div>
              </FadeIn>

            <FadeIn delay={0.3}>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
                {showDownloadButtons && (
                  <button
                    onClick={() => openDownload({ contentName: 'referral_offer' })}
                    className="w-full sm:w-auto px-10 py-5 rounded-2xl bg-blue-600 text-white font-black text-lg transition-all flex items-center justify-center space-x-3 uppercase italic hover:bg-blue-500 active:scale-95"
                  >
                    <span>Download + Claim Offer</span>
                    <Download className="w-6 h-6" />
                  </button>
                )}
                <button
                  onClick={openInstalledApp}
                  className="w-full sm:w-auto px-8 py-5 rounded-2xl bg-white/5 text-white font-bold text-lg hover:bg-white/10 border border-white/10 transition-all uppercase italic"
                >
                  Already Installed? Apply Code
                </button>
              </div>
            </FadeIn>
          </div>
        ) : (
          <Hero openDemoBooking={openDemoBooking} onWarmDemo={warmDemoApplication} />
        )}
      </section>

      <TrustStrip />
      <ExecutionGap />
      <ComparisonSection />
      {/* Collapsed product detail + FAQ + full resource map. Eager (not lazy) on purpose: it is the
          hydrated twin of the crawlable block in index.html, so it must be in the DOM on mount. */}
      <HomeDetails openDemoBooking={openDemoBooking} onWarmDemo={warmDemoApplication} />

      {shouldMountDeferredSections && (
        <Suspense fallback={null}>
          <DeferredLandingSections
            isAnnual={isAnnual}
            setIsAnnual={setIsAnnual}
            studioView={studioView}
            setStudioView={setStudioView}
            videoLoaded={videoLoaded}
            setVideoLoaded={setVideoLoaded}
            hasReferral={hasReferral}
            isMonthlyBilling={isMonthlyBilling}
            referralCode={referralCode}
            showDownloadButtons={showDownloadButtons}
            openDownload={openDownload}
            openDemoBooking={openDemoBooking}
            onWarmDemo={warmDemoApplication}
          />
        </Suspense>
      )}
      </main>

      {shouldMountDeferredSections && (
        <Suspense fallback={null}>
          <SiteFooter />
        </Suspense>
      )}
      <MobileCtaBar onBookDemo={openDemoBooking} onWarmDemo={warmDemoApplication} />
      {shouldMountChat && (
        <Suspense fallback={null}>
          <ChatAssistant supportEmail="sales@autolander.ai" onOpen={trackChatOpen} onBookDemo={openDemoBooking} onWarmDemo={warmDemoApplication} />
        </Suspense>
      )}
      {isApplicationOpen && (
        <Suspense fallback={<DemoApplicationFallback onClose={closeDemoApplication} />}>
          <DemoApplication onClose={closeDemoApplication} />
        </Suspense>
      )}
    </div>
  );
}
