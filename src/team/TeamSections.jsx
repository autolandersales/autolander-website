import ResponsiveImage from '../components/ResponsiveImage.jsx';
import { TEAM_IMAGES } from '../../shared/page-images.js';
import { IMAGE_CLASS, IMAGE_SIZES } from '../../shared/responsive-images.js';
import { useEffect, useRef, useState } from 'react';
import { trackableEmbed } from '../lib/youtube-progress.js';
import { useClipProgress } from './use-clip-progress.js';
import {
  CHIPS,
  DEMO_LINE,
  HERO_APPLY_NOTE,
  EYEBROW,
  FAQ,
  FINAL_CTA,
  PLAN_LINES,
  PRICING,
  TIERS,
} from '../../shared/team-content.js';

/**
 * Presentational sections for /team (dealer owners, GMs and sales managers).
 * Logic-free apart from the seat calculator's own inputs; the demo form, tracking
 * and routing live in TeamApp.jsx. Copy rules: every product line here is the
 * site's own claim (pricing card, FAQ, feature copy) or a sourced support answer.
 */

// Inline icons (no icon-library import), so this lazy chunk shares nothing new with the homepage chunks.
const ArrowRight = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
);
const Play = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
);
const Zap = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9z" /></svg>
);
const ShieldCheck = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></svg>
);

// The AutoLander demo video, chapter 07:05-07:35 "Give managers a view of the team".
const MANAGER_VIEW_EMBED = 'https://www.youtube-nocookie.com/embed/i5uUB5OxIhk?start=425&end=455&autoplay=1&mute=1&rel=0&playsinline=1';
// The demo's chapter 02:19 'Let AutoPilot handle the ongoing routine' (to 03:20); the poster is its 03:08 frame.
const AUTOPILOT_EMBED = 'https://www.youtube-nocookie.com/embed/i5uUB5OxIhk?start=139&end=200&autoplay=1&mute=1&rel=0&playsinline=1';
// The iframes mount only after Play, in the browser, so the page's own origin is always there for the iframe API.
const embedSrc = (embed) => trackableEmbed(embed, typeof window === 'undefined' ? '' : window.location.origin);

// Plain-text feed names, exactly as the homepage trust strip lists them (no third-party logos).
const FEEDS = ['CarGurus', 'Cars.com', 'vAuto', 'DealerCenter', 'DealerTrack', 'VINCue', 'Tekion', 'CDK'];

// Verbatim from scripts/seo/data-testimonials.mjs, same attribution. Only customers who are active today (support's
// health check 09-27: Jim / Cox Chevrolet cancels 10-12 and Jullian / Lexus of Montgomery churned 8-13, so both are
// out; an endorsement is used only while the endorser still holds the view). Store names: Romeo's call, 09-27.
const QUOTES = [
  { text: 'I’ve sold 3 in a week from AutoLander. It’s doing great. I had 15 people message me yesterday.', who: 'Zac', role: 'Sales rep, Westgate' },
  { text: 'Very happy with the service so far. Thanks to you guys for getting me up and running so quickly. I would refer, but I don’t need the competition, lol.', who: 'David', role: 'Pine Belt Chevrolet' },
  { text: 'It’s working great, thanks for your diligence!', who: 'Sergio', role: 'Franks Irvine Subaru' },
];
const QUOTE_NOTE = 'Quotes are from customer messages to the AutoLander team, September 2026, reproduced word for '
  + 'word with first names and dealerships only. Results are what those customers reported, not a promise.';

// Same classes as SectionHeading in sections/StaticUi.jsx. A local copy on purpose: /team imports
// nothing from the homepage modules, so the homepage chunks build byte-for-byte as before.
const SectionHeading = ({ children, className = '', as: Tag = 'h2' }) => (
  <Tag
    className={`font-display text-[clamp(2rem,9vw,2.25rem)] font-extrabold uppercase italic leading-[0.92] tracking-[-0.01em] text-white sm:text-5xl lg:text-6xl ${className}`}
  >
    {children}
  </Tag>
);

export const Grad = ({ children, tone = 'blue' }) => (
  <span
    className={tone === 'green'
      ? 'inline box-decoration-clone bg-gradient-to-b from-emerald-300 to-emerald-600 bg-clip-text pr-[0.14em] text-transparent'
      : 'inline box-decoration-clone bg-gradient-to-b from-blue-300 to-blue-600 bg-clip-text pr-[0.14em] text-transparent'}
  >
    {children}
  </span>
);

const Eyebrow = ({ children, tone = 'blue' }) => (
  <span
    className={`flex max-w-full items-start gap-2.5 font-mono text-[11px] font-semibold uppercase leading-relaxed tracking-[0.28em] ${tone === 'green' ? 'text-emerald-300/90' : 'text-blue-300/90'}`}
  >
    <span
      className={`mt-[0.45em] h-1.5 w-1.5 shrink-0 rounded-[2px] ${tone === 'green'
        ? 'bg-emerald-400 shadow-[0_0_12px_2px_rgba(52,211,153,0.6)]'
        : 'bg-blue-400 shadow-[0_0_12px_2px_rgba(96,165,250,0.65)]'}`}
    />
    <span className="min-w-0">{children}</span>
  </span>
);

// Every demo button carries the homepage's trigger contract (pointerdown opens, focus/hover warms).
const DemoButton = ({ onBook, onWarm, className, children }) => (
  <button
    type="button"
    data-demo-application-trigger="true"
    onPointerEnter={onWarm}
    onPointerDown={onBook}
    onFocus={onWarm}
    onTouchStart={onWarm}
    onClick={onBook}
    className={className}
  >
    {children}
  </button>
);

const PRIMARY_CTA = 'group flex w-full items-center justify-center gap-3 whitespace-nowrap rounded-2xl bg-blue-600 px-6 py-5 font-display text-base font-extrabold uppercase italic tracking-tight text-white shadow-lg shadow-blue-600/30 transition-colors hover:bg-blue-500 active:scale-95 sm:w-auto sm:px-8 sm:text-lg';

export function TeamHero({ headline, sub, onBook, onWarm, onWatch, watch = 'autopilot' }) {
  return (
    <section className="relative overflow-hidden pb-14 pt-28 sm:pt-32 lg:pb-24 lg:pt-36">
      <div className="pointer-events-none absolute left-1/2 top-0 hidden h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-blue-600/15 blur-[120px] md:block" aria-hidden="true" />
      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
        <div className="min-w-0 max-w-2xl">
          <Eyebrow>{EYEBROW}</Eyebrow>
          {/* data-team-slot: the three places a headline variant changes. The shell's inline script swaps them to the
              ?v= variant before the first paint (scripts/team-variant-swap.mjs); the build fails if a variant changes anything else. */}
          <h1 data-team-slot="headline" className="mt-5 font-display text-[clamp(2rem,8.6vw,2.6rem)] font-extrabold uppercase italic leading-[0.92] tracking-[-0.01em] text-white sm:text-6xl lg:text-[3.5rem]">
            {headline}
          </h1>
          <p data-team-slot="sub" className="mt-5 max-w-xl text-lg font-medium leading-relaxed text-slate-300 lg:text-xl">{sub}</p>
          <p className="mt-4 max-w-xl text-base font-bold leading-snug text-white sm:text-lg">{DEMO_LINE}</p>
          <div className="mt-6 flex flex-col items-stretch gap-3 sm:items-start">
            <DemoButton onBook={onBook} onWarm={onWarm} className={PRIMARY_CTA}>
              {FINAL_CTA.button}
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </DemoButton>
            <button
              type="button"
              data-team-slot="watch"
              onClick={onWatch}
              className="flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-white/10 px-5 py-3.5 text-sm font-bold text-slate-200 transition hover:border-blue-400/40 hover:bg-white/5 sm:justify-start sm:border-transparent sm:px-1 sm:py-1"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10">
                <Play className="ml-0.5 h-3 w-3" />
              </span>
              {watch === 'manager'
                ? <>Watch the manager view <span className="text-slate-400">(30 sec)</span></>
                : <>Watch AutoPilot run <span className="text-slate-400">(60 sec)</span></>}
            </button>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">{HERO_APPLY_NOTE}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] uppercase tracking-wider text-slate-400">
            {CHIPS.map((chip, index) => (
              <span key={chip} className={`flex items-center gap-1.5 ${index === 0 ? 'text-slate-200' : ''} ${index === CHIPS.length - 1 ? 'text-emerald-400' : ''}`}>
                {index === 1 && <Zap className="h-3.5 w-3.5 text-blue-400" />}
                {index === 2 && <ShieldCheck className="h-3.5 w-3.5 text-blue-400" />}
                {chip}
              </span>
            ))}
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-blue-600/20 blur-[80px]" aria-hidden="true" />
          <ResponsiveImage image={TEAM_IMAGES.hero} sizes={IMAGE_SIZES.teamHero} eager />
          <div className="absolute -bottom-5 -left-6 rounded-2xl border border-emerald-400/20 bg-[#0b0d12] px-4 py-3 shadow-xl">
            <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-300">Managers are free</p>
            <p className="mt-0.5 text-sm font-bold text-white">Only salespeople who post take a seat</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FeedStrip() {
  return (
    <section className="border-y border-white/5 bg-[#080808] py-8" aria-label="Inventory sources">
      <div className="mx-auto max-w-7xl px-6 text-center">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400">Syncs from your inventory feed &amp; DMS</p>
        <p className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 font-display text-sm font-extrabold uppercase italic tracking-tight text-slate-400 sm:text-base">
          {FEEDS.map((name) => <span key={name}>{name}</span>)}
        </p>
        <p className="mt-3 text-xs text-slate-400">CarGurus and Cars.com connect directly. Other systems connect through a dealer-authorized export; we confirm the format with you before you buy.</p>
      </div>
    </section>
  );
}

export function FloorCheck({ onBook, onWarm }) {
  const [stock, setStock] = useState('80');
  const [live, setLive] = useState('10');
  const s = Math.max(0, Number.parseInt(stock, 10) || 0);
  const l = Math.max(0, Number.parseInt(live, 10) || 0);
  const gap = Math.max(0, s - l);

  return (
    <section id="floor-check" className="py-20 lg:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 lg:grid-cols-2">
        <div>
          <Eyebrow>The 60-second floor check</Eyebrow>
          <SectionHeading className="mt-5">The biggest car lot in your town isn’t a dealership. <Grad>It’s Facebook.</Grad></SectionHeading>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">How much of your lot is on it? Put in your best guess. If you’ve already searched your store on Marketplace, use the real count.</p>
          <p className="mt-4 max-w-xl text-base font-bold leading-snug text-white sm:text-lg">The store down the street posted eighty cars this week. How many did you post?</p>
        </div>
        <div className="rounded-[2rem] border border-white/10 bg-[#0b0d12] p-6 sm:p-8">
          <div className="grid grid-cols-2 items-end gap-3">
            <label className="block">
              <span className="text-sm font-bold text-slate-200">Cars on your lot</span>
              <input type="number" inputMode="numeric" min="0" value={stock} onChange={(e) => setStock(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/40 px-3 font-display text-2xl font-extrabold italic text-white" />
            </label>
            <label className="block">
              <span className="text-sm font-bold text-slate-200">Live on Marketplace</span>
              <input type="number" inputMode="numeric" min="0" value={live} onChange={(e) => setLive(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/40 px-3 font-display text-2xl font-extrabold italic text-white" />
            </label>
          </div>
          <div className="mt-5 rounded-2xl border border-blue-400/25 bg-blue-500/[0.07] p-5" aria-live="polite">
            {gap > 0 ? (
              <>
                <p className="font-display text-5xl font-extrabold italic text-white">{gap} <span className="text-2xl">cars</span></p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">of your {s} that a Marketplace shopper can’t find from your store tonight.</p>
              </>
            ) : (
              <>
                <p className="font-display text-3xl font-extrabold italic text-white">Every car is up.</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">Now check the prices against the window sticker, and whether the sold ones came down.</p>
              </>
            )}
          </div>
          <DemoButton
            onBook={onBook}
            onWarm={onWarm}
            className="mt-5 flex w-full items-center justify-center gap-3 whitespace-nowrap rounded-2xl bg-blue-600 px-4 py-4 font-display text-base font-extrabold uppercase italic tracking-tight text-white shadow-lg shadow-blue-600/30 transition-colors hover:bg-blue-500 active:scale-95 sm:text-lg"
          >
            Get 5 of them live, free
          </DemoButton>
          <p className="mt-3 text-xs leading-relaxed text-slate-400">Your numbers, your lot.</p>
        </div>
      </div>
    </section>
  );
}

// One card per hook family in the team-plan ad set, so whichever ad brought the visitor, their pain is on the page.
const PROBLEMS = [
  { tag: '01 · Effort', title: 'Your salespeople won’t post.', body: 'Month one, everyone posts. Month three, it’s six cars a week. A daily chore always loses to the customer standing in front of them, and nobody got into car sales to type listings.' },
  { tag: '02 · Visibility', title: 'You can’t manage what you can’t see.', body: 'Who actually posted today? Your rep says forty cars. Can he prove it? And when that Silverado sells off Marketplace, whose listing sold it? If you don’t know, you’re guessing.' },
  { tag: '03 · Accuracy', title: 'Sold Saturday. Still on Facebook Wednesday.', body: '“Is this still available?” “No.” Twenty times a day. Meanwhile the price you dropped three times never reached the listing, so nobody saw the drop.' },
  { tag: '04 · Turnover', title: 'Your best rep just quit. His listings left with him.', body: 'Free Marketplace vehicle listings live on personal profiles. When a salesperson goes, their listings go with them, and your next hire starts from zero. You’ve rebuilt this sales floor before. You shouldn’t have to rebuild Marketplace every time.' },
  { tag: '05 · Aged units', title: 'Seventy-four days on your lot. Nobody’s seen it.', body: 'Every night that truck sits, it costs you money. Then it goes to auction, and the auction doesn’t care what you’ve got in it. You’re about to wholesale a car no Marketplace shopper ever saw.' },
  { tag: '06 · Control', title: 'Do you know what your reps are posting?', body: 'Your cars are on Facebook right now, posted from memory: last week’s price, the wrong trim, a blurry photo in the rain. It’s your car and your store’s reputation on that listing either way.' },
];

export function ProblemSection() {
  return (
    <section className="relative py-20 lg:py-32">
      <div className="mx-auto max-w-7xl px-6">
        <Eyebrow>The real problem</Eyebrow>
        <SectionHeading className="mt-5 max-w-4xl">Right now your Marketplace plan is <Grad>whoever felt like posting.</Grad></SectionHeading>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">It’s 9 PM. The showroom’s dark, and your buyers are on the couch scrolling Marketplace. Whether they find your cars tonight comes down to which rep had a spare minute today, and the buyer looking for exactly that truck is messaging the store down the road. Keeping a whole lot posted, priced right and cleaned up is a job that rebuilds itself every night. Right now it’s nobody’s job.</p>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROBLEMS.map((p) => (
            <div key={p.tag} className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-blue-300">{p.tag}</p>
              <h3 className="mt-3 font-display text-xl font-extrabold uppercase italic leading-tight text-white">{p.title}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-slate-400">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks({ autopilotOn = false, onPlayAutopilot }) {
  const frameRef = useRef(null);
  useClipProgress(frameRef, autopilotOn, { embed: AUTOPILOT_EMBED, videoName: 'autopilot_run', contentName: 'team_page' });
  // After Play the button is gone: focus moves into the video instead of dropping to the page (audit F6).
  useEffect(() => {
    if (autopilotOn) frameRef.current?.focus({ preventScroll: true });
  }, [autopilotOn]);
  return (
    <section className="py-20 lg:py-32">
      <div className="mx-auto max-w-7xl px-6">
        <Eyebrow>How it works</Eyebrow>
        <SectionHeading className="mt-5 max-w-4xl">Your reps have one job now: <Grad>don’t turn the computer off.</Grad></SectionHeading>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">Training a rep on Marketplace takes weeks. This takes a login and one switch. A system that runs on its own beats a reminder in the sales meeting: with AutoPilot, month three looks like month one.</p>
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          <div className="rounded-3xl border border-white/10 bg-[#0b0d12] p-7">
            <p className="font-display text-5xl font-extrabold italic text-blue-500/80">01</p>
            <h3 className="mt-4 font-display text-2xl font-extrabold uppercase italic text-white">Connect your inventory once</h3>
            <p className="mt-3 leading-relaxed text-slate-400">Your cars load from your feed or listing site: VIN, price, trim, specs and photos, mapped from the source. Nobody types a listing, so nobody types one wrong.</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-[#0b0d12] p-7">
            <p className="font-display text-5xl font-extrabold italic text-blue-500/80">02</p>
            <h3 className="mt-4 font-display text-2xl font-extrabold uppercase italic text-white">Flip on AutoPilot</h3>
            <p className="mt-3 leading-relaxed text-slate-400">One switch per salesperson. AutoPilot posts from your feed through their own Facebook profile, spread across the hours you choose. It keeps the computer awake and keeps working day and night, even when they’re off the lot. Nothing to type, nothing to remember. We made it so easy your laziest rep can’t mess it up.</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-[#0b0d12] p-7">
            <p className="font-display text-5xl font-extrabold italic text-blue-500/80">03</p>
            <h3 className="mt-4 font-display text-2xl font-extrabold uppercase italic text-white">It keeps itself current</h3>
            <p className="mt-3 leading-relaxed text-slate-400">Fresh trade hits your feed, and it’s already in the posting queue. Drop a price and the listing follows. Sell the car and the listing comes down, so nobody answers “is this still available?” on a unit that left Saturday.</p>
          </div>
          <div className="rounded-3xl border border-emerald-400/20 bg-[#0b0d12] p-7">
            <p className="font-display text-5xl font-extrabold italic text-emerald-400/80">04</p>
            <h3 className="mt-4 font-display text-2xl font-extrabold uppercase italic text-white">You see all of it</h3>
            <p className="mt-3 leading-relaxed text-slate-400">Posts, live listings, sold units and who’s online, rep by rep, in the Manager Dashboard. Sold units show up as alerts, so nothing slips.</p>
          </div>
        </div>
        <div id="autopilot" className="mx-auto mt-6 max-w-4xl scroll-mt-6 overflow-hidden rounded-3xl border border-white/10 bg-[#0b0d12] shadow-2xl shadow-black/60">
          <div className="relative aspect-video w-full">
            {autopilotOn ? (
              <iframe
                ref={frameRef}
                className="absolute inset-0 h-full w-full"
                src={embedSrc(AUTOPILOT_EMBED)}
                title="AutoLander demo: AutoPilot"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <button
                type="button"
                onClick={onPlayAutopilot}
                className="group absolute inset-0 h-full w-full"
              >
                <ResponsiveImage image={TEAM_IMAGES.autopilot} sizes={IMAGE_SIZES.teamAutopilot} className="block h-full w-full object-cover object-top opacity-80 transition group-hover:opacity-100" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-blue-600 shadow-2xl shadow-blue-600/40 transition group-hover:scale-105">
                  <Play className="ml-1 h-8 w-8 text-white" />
                </span>
                <span className="absolute bottom-4 left-4 right-4 text-left font-mono text-[11px] uppercase tracking-wider text-slate-200">Watch AutoPilot run <span aria-hidden="true">·</span> 60 sec <span aria-hidden="true">·</span> from the AutoLander demo</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

const DASH_POINTS = [
  ['Posts', 'Your rep says he posted forty cars? Here’s the count: today, this week, this month, and the average per rep.'],
  ['Active listings', 'What’s live across your whole team right now.'],
  ['Sold on AutoLander', 'Whose post sold that Silverado: cars sold from AutoLander posts, rep by rep, from post attribution.'],
  ['Team presence & live feed', 'Who’s online, plus a live feed of posts and sold units.'],
];

export function DashboardSection({ videoOn, onPlay }) {
  const frameRef = useRef(null);
  useClipProgress(frameRef, videoOn, { embed: MANAGER_VIEW_EMBED, videoName: 'manager_view', contentName: 'team_page' });
  useEffect(() => {
    if (videoOn) frameRef.current?.focus({ preventScroll: true });
  }, [videoOn]);
  return (
    <section id="dashboard" className="border-y border-white/5 bg-[#080808] py-20 lg:py-32">
      <div className="mx-auto max-w-7xl px-6">
        <Eyebrow tone="green">The Manager Dashboard</Eyebrow>
        <SectionHeading className="mt-5 max-w-4xl">Stop asking. <Grad tone="green">Start seeing.</Grad></SectionHeading>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">You can’t manage what you can’t see. Open one screen and you see today, this week or this month: every rep’s posts, what’s live across the team, what sold on AutoLander, and who’s online right now. Accountability without the nagging.</p>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0b0d12] shadow-2xl shadow-black/60">
            <div className="relative aspect-video w-full">
              {videoOn ? (
                <iframe
                  ref={frameRef}
                  className="absolute inset-0 h-full w-full"
                  src={embedSrc(MANAGER_VIEW_EMBED)}
                  title="AutoLander demo: the manager view"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  onClick={onPlay}
                  className="group absolute inset-0 h-full w-full"
                >
                  <ResponsiveImage image={TEAM_IMAGES.dashboard} sizes={IMAGE_SIZES.teamDashboard} className="block h-full w-full object-cover object-top opacity-80 transition group-hover:opacity-100" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                  <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-blue-600 shadow-2xl shadow-blue-600/40 transition group-hover:scale-105">
                    <Play className="ml-1 h-8 w-8 text-white" />
                  </span>
                  <span className="absolute bottom-4 left-4 right-4 text-left font-mono text-[11px] uppercase tracking-wider text-slate-200">Watch the manager view <span aria-hidden="true">·</span> 30 sec <span aria-hidden="true">·</span> from the AutoLander demo</span>
                </button>
              )}
            </div>
          </div>
          <ul className="m-0 grid list-none gap-3 p-0">
            {DASH_POINTS.map(([t, d]) => (
              <li key={t} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">{t}</p>
                <p className="mt-1 text-sm text-slate-300">{d}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 grid items-start gap-6 rounded-3xl border border-emerald-400/15 bg-[#0b0d12] p-5 sm:p-7 lg:grid-cols-[0.64fr_0.36fr]">
          <div className="relative self-start">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-blue-600/20 blur-[55px]" aria-hidden="true" />
            <ResponsiveImage image={TEAM_IMAGES.access} sizes={IMAGE_SIZES.teamAccess} className={IMAGE_CLASS} />
          </div>
          <div className="self-start">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">Team access</p>
            <h3 className="mt-3 font-display text-3xl font-extrabold uppercase italic leading-tight text-white">Salespeople turn over. <Grad tone="green">Your process stays.</Grad></h3>
            <p className="mt-3 leading-relaxed text-slate-400">When a salesperson leaves, the listings on their personal profile leave with them. That’s how free Marketplace listings work. What stays with your store is everything that puts cars back up: the inventory feed, the posting seat and AutoPilot. Remove them, and the seat opens the same day for your next hire, who flips on AutoPilot and posts from the same feed.</p>
            <p className="mt-3 leading-relaxed text-slate-400">Posting seats and Manager Dashboard access are set separately, so your GM, sales manager or desk can watch the dashboard without taking a seat.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

const DEMO_STEPS = [
  { n: '1', title: 'We pull up your inventory', body: 'From your feed or listing site, so the demo runs on your own units.' },
  { n: '2', title: '5 free posts in your demo', body: 'Your own cars, live on Marketplace from the Facebook profile of whoever is at the computer. Bring a salesperson if you’d rather it’s theirs. No credit card.' },
  { n: '3', title: 'AutoPilot and the Manager Dashboard', body: 'How AutoPilot would run each salesperson’s posting hours, and the screen where you’d see every rep’s posts, live listings and sold units.', green: true },
  { n: '4', title: 'Your team’s price, seat by seat', body: '$39 per sales rep. Month to month, no contract.' },
];

export function DemoSection({ onBook, onWarm }) {
  return (
    <section className="border-y border-white/5 bg-[#080808] py-20 lg:py-32">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 lg:grid-cols-2">
        <div>
          <Eyebrow>Your free demo</Eyebrow>
          <SectionHeading className="mt-5">Five free posts. <Grad>If one of them sells,</Grad> you’re already ahead.</SectionHeading>
          <p className="mt-6 text-lg leading-relaxed text-slate-300">15 minutes, no slides. We look at your inventory link before the call, so the demo runs on your own cars, live on Marketplace while you watch. Bring whoever else signs off: your GM, a partner or your sales manager.</p>
          <div className="mt-8 hidden lg:block">
            <DemoButton onBook={onBook} onWarm={onWarm} className={PRIMARY_CTA}>Book your free demo</DemoButton>
          </div>
        </div>
        <ol className="m-0 grid list-none gap-3 p-0">
          {DEMO_STEPS.map((s) => (
            <li key={s.n} className={`flex gap-4 rounded-2xl border bg-white/[0.03] p-5 ${s.green ? 'border-emerald-400/20' : 'border-white/10'}`}>
              <span className={`font-display text-3xl font-extrabold italic ${s.green ? 'text-emerald-400/80' : 'text-blue-500/80'}`}>{s.n}</span>
              <div>
                <p className="font-bold text-white">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-400">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function money(n) {
  return `$${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

function SeatCalculator() {
  const [reps, setReps] = useState(5);
  const [tierIndex, setTierIndex] = useState(0);
  const [gross, setGross] = useState('1500');
  const seats = Math.max(3, Math.min(60, Number.parseInt(reps, 10) || 3));
  const tier = TIERS[tierIndex];
  const month = seats * tier.price;
  const grossValue = Math.max(0, Number.parseFloat(gross) || 0);
  const setSeats = (n) => setReps(Math.max(3, Math.min(60, n)));

  return (
    <div className="rounded-[2rem] border border-white/10 bg-[#0b0d12] p-5 sm:p-9">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-blue-300">Your math</p>
      <h3 className="mt-3 font-display text-2xl font-extrabold uppercase italic text-white">What your floor would cost</h3>
      <div className="mt-6">
        <label htmlFor="tm-reps" className="text-sm font-bold text-slate-200">Salespeople who’ll post</label>
        <div className="mt-2 flex items-center gap-3">
          <button type="button" onClick={() => setSeats(seats - 1)} className="h-11 w-11 rounded-xl border border-white/10 text-xl font-bold text-white hover:bg-white/5" aria-label="One fewer salesperson">−</button>
          <input
            id="tm-reps"
            type="number"
            inputMode="numeric"
            min="3"
            max="60"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            onBlur={() => setSeats(seats)}
            className="h-11 w-20 rounded-xl border border-white/10 bg-black/40 text-center font-display text-2xl font-extrabold italic text-white"
          />
          <button type="button" onClick={() => setSeats(seats + 1)} className="h-11 w-11 rounded-xl border border-white/10 text-xl font-bold text-white hover:bg-white/5" aria-label="One more salesperson">+</button>
          <span className="text-xs text-slate-400">minimum 3</span>
        </div>
      </div>
      <fieldset className="mt-6 border-0 p-0">
        <legend className="text-sm font-bold text-slate-200">Plan per salesperson</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {TIERS.map((t, i) => (
            <label key={t.name} className="cursor-pointer">
              <input type="radio" name="tm-tier" className="peer sr-only" checked={tierIndex === i} onChange={() => setTierIndex(i)} />
              <span className="block rounded-xl border border-white/10 p-3 text-center peer-checked:border-blue-400 peer-checked:bg-blue-500/10 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400">
                <span className="block font-bold text-white">{t.name}</span>
                <span className="block text-xs text-slate-400">${t.price} · {t.posts}/day</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-6">
        <label htmlFor="tm-gross" className="text-sm font-bold text-slate-200">Your average gross per car <span className="font-normal text-slate-400">(your number)</span></label>
        <div className="mt-2 flex items-center rounded-xl border border-white/10 bg-black/40 px-3 focus-within:ring-2 focus-within:ring-blue-400">
          <span className="text-slate-400">$</span>
          <input id="tm-gross" type="number" inputMode="numeric" min="0" step="50" value={gross} onChange={(e) => setGross(e.target.value)} className="h-11 w-full bg-transparent px-2 font-bold text-white outline-none" />
        </div>
      </div>
      <div className="mt-7 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-slate-400">Per month</p>
          <p className="mt-1 font-display text-2xl font-extrabold italic text-white sm:text-3xl">{money(month)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-slate-400">Whole team / day</p>
          <p className="mt-1 font-display text-2xl font-extrabold italic text-white sm:text-3xl">${(month / 30).toFixed(2)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-slate-400">Per rep / day</p>
          <p className="mt-1 font-display text-2xl font-extrabold italic text-white sm:text-3xl">${(tier.price / 30).toFixed(2)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-slate-400">Team posts / day, max</p>
          <p className="mt-1 font-display text-2xl font-extrabold italic text-white sm:text-3xl">{seats * tier.posts}</p>
        </div>
        <div className="col-span-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.06] p-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-300">One extra car sold covers</p>
          <p className="mt-1 font-display text-2xl font-extrabold italic text-white sm:text-3xl">{grossValue > 0 ? `${(grossValue / month).toFixed(1)} months` : 'enter gross'}</p>
        </div>
      </div>
      <p className="mt-4 text-sm font-bold leading-snug text-slate-200">What does one car cost you to sit on your lot for a day?</p>
      <p className="mt-2 text-xs leading-relaxed text-slate-400">Your own numbers, not a promise of results. Prices plus any applicable tax. Managers don’t take a seat.</p>
    </div>
  );
}

export function PricingSection({ onBook, onWarm }) {
  return (
    <section id="team-pricing" className="py-20 lg:py-32">
      <div id="pricing" className="mx-auto max-w-7xl px-6">
        <Eyebrow tone="green">{PRICING.eyebrow}</Eyebrow>
        <SectionHeading className="mt-5 max-w-4xl">{PRICING.headingLead} <Grad tone="green">{PRICING.headingAccent}</Grad></SectionHeading>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">{PRICING.lead}</p>

        <div className="mt-12 grid items-start gap-6 lg:grid-cols-2">
          <div className="relative rounded-[2rem] border border-emerald-400/30 bg-[#06100c] p-7 shadow-[0_0_60px_-20px_rgba(16,185,129,0.45)] sm:p-9">
            <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-500 px-4 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-black">{PRICING.badge}</span>
            <p className="font-display text-3xl font-extrabold uppercase italic text-white">{PRICING.planName}</p>
            <p className="mt-3 flex items-baseline gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">{PRICING.from}</span>
              <span className="font-display text-6xl font-extrabold italic text-white">{PRICING.monthly}</span>
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">{PRICING.perMonth}</span>
            </p>
            <p className="mt-3 font-bold italic text-emerald-400">{PRICING.builder}</p>
            <p className="mt-2 text-sm italic text-slate-400">{PRICING.summary}</p>
            <ul className="m-0 mt-6 grid list-none gap-3 p-0 text-[15px] font-medium text-slate-200">
              {PLAN_LINES.map((line) => (
                <li key={line} className="flex gap-3"><span className="text-emerald-400" aria-hidden="true">✓</span>{line}</li>
              ))}
            </ul>
            <p className="mt-6 rounded-xl border border-white/10 bg-black/30 p-3 text-xs leading-relaxed text-slate-400">
              Each salesperson’s plan sets their posts a day: <span className="text-slate-200">Starter 5 · Growth 10 · Pro 15.</span> AutoPilot posts them for you, paced across the hours you choose.
            </p>
            <DemoButton
              onBook={onBook}
              onWarm={onWarm}
              className="mt-6 flex w-full items-center justify-center gap-3 whitespace-nowrap rounded-2xl bg-blue-600 px-4 py-5 font-display text-base font-extrabold uppercase italic tracking-tight text-white shadow-lg shadow-blue-600/30 transition-colors hover:bg-blue-500 active:scale-95 sm:px-8 sm:text-lg"
            >
              Book your free demo
            </DemoButton>
          </div>
          <SeatCalculator />
        </div>
      </div>
    </section>
  );
}

export function ProofSection() {
  return (
    <section className="py-20 lg:py-32">
      <div className="mx-auto max-w-7xl px-6">
        <Eyebrow>What dealers say</Eyebrow>
        <SectionHeading className="mt-5 max-w-4xl">Ask your floor who’s selling off Marketplace. <Grad>Then ask them how.</Grad></SectionHeading>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">Salespeople buy AutoLander for themselves, out of their own pocket. More than 200 dealerships are on it today. Here’s what salespeople and dealers told us.</p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {QUOTES.map((quote) => (
            <figure key={quote.who} className="m-0 rounded-3xl border border-white/10 bg-white/[0.03] p-7">
              <blockquote className="m-0 text-lg leading-relaxed text-slate-100">“{quote.text}”</blockquote>
              <figcaption className="mt-4 font-mono text-[11px] uppercase tracking-wider text-slate-400">{quote.who} · {quote.role}</figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-5 text-[13px] text-slate-400">{QUOTE_NOTE}</p>
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section id="faq" className="border-y border-white/5 bg-[#080808] py-20 lg:py-32">
      <div className="mx-auto max-w-4xl px-6">
        <h2 className="font-display text-3xl font-extrabold uppercase italic text-white">FAQ</h2>
        <Eyebrow>Owner questions</Eyebrow>
        <SectionHeading className="mt-5">Straight answers.</SectionHeading>
        <div className="mt-10 divide-y divide-white/10 rounded-3xl border border-white/10 bg-[#0b0d12]">
          {FAQ.map((item, i) => (
            <details key={item.q} className="group p-6" open={i === 0} {...(item.allow ? { 'data-claims-allow': '' } : {})}>
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 font-bold text-white [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="mt-1 text-xl leading-none text-blue-400 transition group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-3 leading-relaxed text-slate-400">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCta({ onBook, onWarm }) {
  return (
    <section className="relative overflow-hidden py-20 text-center lg:py-32">
      <div className="pointer-events-none absolute left-1/2 top-1/2 hidden h-[420px] w-[820px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600/15 blur-[120px] md:block" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-6">
        <SectionHeading>{FINAL_CTA.headingLead} <Grad>{FINAL_CTA.headingAccent}</Grad></SectionHeading>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-slate-300">{FINAL_CTA.body}</p>
        <div className="mt-9 flex justify-center">
          <DemoButton
            onBook={onBook}
            onWarm={onWarm}
            className="flex w-full items-center justify-center gap-3 whitespace-nowrap rounded-2xl bg-blue-600 px-6 py-6 font-display text-base font-extrabold uppercase italic tracking-tight text-white shadow-2xl shadow-blue-600/30 transition-colors hover:bg-blue-500 active:scale-95 sm:w-auto sm:px-10 sm:text-xl"
          >
            {FINAL_CTA.button}
          </DemoButton>
        </div>
        <p className="mt-4 text-xs leading-relaxed text-slate-400">{FINAL_CTA.formNote}</p>
        <p className="mt-3 font-mono text-[11px] uppercase tracking-wider text-slate-400">{FINAL_CTA.chips}</p>
      </div>
    </section>
  );
}

// Same markup and behaviour as sections/MobileCtaBar.jsx (local copy for the same isolation reason).
export function TeamMobileCtaBar({ onBookDemo, onWarmDemo }) {
  const [show, setShow] = useState(false);
  const warmedRef = useRef(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 560);
    const first = window.requestAnimationFrame(onScroll); // first read a frame later: no forced reflow on mount
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(first);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!show || warmedRef.current) return;
    warmedRef.current = true;
    onWarmDemo?.();
  }, [onWarmDemo, show]);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-black/90 px-4 pt-3 backdrop-blur-xl transition-transform duration-300 md:hidden ${show ? 'translate-y-0' : 'translate-y-full'}`}
      style={{ paddingBottom: 'max(0.7rem, env(safe-area-inset-bottom))' }}
      inert={!show}
    >
      <DemoButton
        onBook={onBookDemo}
        onWarm={onWarmDemo}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3.5 font-display text-base font-extrabold uppercase italic tracking-tight text-white shadow-lg shadow-blue-600/30 active:scale-[0.99]"
      >
        Book your free demo
        <ArrowRight className="h-4 w-4" />
      </DemoButton>
      <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
        5 free posts · no credit card · month to month
      </p>
    </div>
  );
}

export function Beam() {
  return <div className="tm-beam mx-auto max-w-5xl" aria-hidden="true" />;
}
