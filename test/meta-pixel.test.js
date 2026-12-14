import assert from 'node:assert/strict';
import test from 'node:test';
import { BROWSER_PIXEL_EVENTS, browserPixelMethod, canonicalMetaExternalId } from '../shared/meta-signal.js';
import { AI_VISIBILITY_PATH } from '../shared/ai-visibility-route.js';
import { PAID_ADS_PATH } from '../shared/paid-ads-route.js';
import { WEBSITE_PATH } from '../shared/dealer-websites-route.js';
import { isAllowedEvent, isCustomEvent, isInjectionProtectedEvent } from '../worker/src/capi/validators.js';
import { hashLowercase } from '../worker/src/capi/hash.js';

// The browser Meta Pixel beside the Worker's server events (src/lib/meta-pixel.js, Issues Tracker #252). Each test
// gets a fresh copy of the module, because the Pixel starts once per page.
const freshPixel = () => import(`../src/lib/meta-pixel.js?t=${crypto.randomUUID()}`);
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

function fakePage(pathname = '/team/') {
  const scripts = [];
  const idle = [];
  const win = {
    location: new URL(`https://autolander.ai${pathname}`),
    requestIdleCallback: (fn, options) => idle.push({ fn, options }),
    setTimeout: (fn) => idle.push({ fn }),
  };
  const doc = { createElement: () => ({}), head: { appendChild: (el) => scripts.push(el) } };
  return { win, doc, scripts, idle };
}

const queued = (win) => win.fbq.queue.map((args) => [...args]);

test('the browser fires only page and engagement events, never a conversion, and the Worker accepts each one', () => {
  assert.deepEqual(Object.keys(BROWSER_PIXEL_EVENTS).sort(), ['ApplicationOpened', 'EngagedVisit', 'PageView', 'VideoProgress', 'ViewContent']);
  for (const [event, method] of Object.entries(BROWSER_PIXEL_EVENTS)) {
    assert.equal(isInjectionProtectedEvent(event), false, event);
    assert.equal(isAllowedEvent(event), true, `${event}: the Worker sends the server copy`);
    assert.equal(method, isCustomEvent(event) ? 'trackCustom' : 'track', `${event}: standard events use track, custom ones trackCustom`);
  }
  for (const event of ['Lead', 'Schedule', 'Purchase', 'CompleteRegistration', 'Subscribe', 'AddPaymentInfo', 'Contact', 'OutboundClick', 'ChatOpened', 'constructor', '__proto__']) {
    assert.equal(browserPixelMethod(event), '', event);
  }
});

test('the Pixel loads only on the marketing pages, never where the address can carry a token', async () => {
  const { isPixelPath } = await freshPixel();
  for (const path of ['/', '/team', '/team/', AI_VISIBILITY_PATH, PAID_ADS_PATH, WEBSITE_PATH, WEBSITE_PATH.slice(0, -1)]) {
    assert.equal(isPixelPath(path), true, path);
  }
  for (const path of ['/pay/tok_abc123', '/pay/', '/admin', '/admin/', '/thank-you', '/blog/', '/compare/', '/guide/x/', '/teams/', '/team/x', '/missing-page']) {
    assert.equal(isPixelPath(path), false, path);
  }
  const page = fakePage('/pay/tok_abc123');
  const { startPixel, pixelEvent } = await freshPixel();
  assert.equal(startPixel({ pixelId: '2087440198847151', visitorId: 'v_abcdefghijklmnopqrstuv', ...page }), false);
  assert.equal(page.win.fbq, undefined, 'no Pixel stub on a checkout link');
  assert.equal(page.scripts.length, 0);
  assert.equal(pixelEvent('PageView', {}, 'evt_123456', page.win), false, 'so the event stays server-only');
});

test('startPixel: stub at once, init with the same hashed external_id the Worker sends, fbevents.js when idle', async () => {
  const page = fakePage('/team/');
  const { startPixel, pixelEvent, FBEVENTS_SRC } = await freshPixel();
  const visitorId = 'v_AbcdefghijklmnopqrstuV';
  assert.equal(startPixel({ pixelId: '2087440198847151', visitorId, ...page }), true);
  assert.equal(typeof page.win.fbq, 'function');
  assert.equal(page.win.fbq.disablePushState, true, 'no automatic PageView on history changes');
  assert.equal(page.scripts.length, 0, 'fbevents.js waits for an idle moment');
  assert.equal(page.idle.length, 1);
  assert.equal(page.idle[0].options.timeout, 3000);
  page.idle[0].fn();
  assert.equal(page.scripts.length, 1);
  assert.equal(page.scripts[0].src, FBEVENTS_SRC);
  assert.equal(page.scripts[0].async, true);

  assert.equal(pixelEvent('PageView', {}, 'evt_pageview_1', page.win), true);
  assert.equal(pixelEvent('Lead', {}, 'evt_lead_1', page.win), false, 'never a browser Lead');
  assert.equal(pixelEvent('OutboundClick', {}, 'evt_click_1', page.win), false);
  await settle();
  const calls = queued(page.win);
  const serverExternalId = await hashLowercase(canonicalMetaExternalId('2087440198847151', visitorId));
  assert.deepEqual(calls, [
    ['init', '2087440198847151', { external_id: serverExternalId }],
    ['track', 'PageView', {}, { eventID: 'evt_pageview_1' }],
  ]);
  assert.equal(startPixel({ pixelId: '2087440198847151', visitorId, ...page }), true, 'a second start is a no-op');
  await settle();
  assert.equal(queued(page.win).filter(([method]) => method === 'init').length, 1);
});

test('custom events go through trackCustom with their event id; a visitor without an id still gets a plain init', async () => {
  const page = fakePage('/team');
  const { startPixel, pixelEvent } = await freshPixel();
  startPixel({ pixelId: '2087440198847151', visitorId: '', ...page });
  pixelEvent('VideoProgress', { percent: 50, video_name: 'autopilot_run' }, 'evt_video_50', page.win);
  pixelEvent('ViewContent', { content_name: 'team_page', page_variant: '51' }, 'evt_view_1', page.win);
  await settle();
  assert.deepEqual(queued(page.win), [
    ['init', '2087440198847151', {}],
    ['trackCustom', 'VideoProgress', { percent: 50, video_name: 'autopilot_run' }, { eventID: 'evt_video_50' }],
    ['track', 'ViewContent', { content_name: 'team_page', page_variant: '51' }, { eventID: 'evt_view_1' }],
  ]);
});

test('a Pixel already on the page is reused: no second stub and no second fbevents.js', async () => {
  const page = fakePage('/');
  const calls = [];
  page.win.fbq = (...args) => calls.push(args);
  const { startPixel, pixelEvent } = await freshPixel();
  assert.equal(startPixel({ pixelId: '2087440198847151', visitorId: '', ...page }), true);
  assert.equal(page.idle.length, 0);
  assert.equal(page.scripts.length, 0);
  pixelEvent('PageView', {}, 'evt_existing_1', page.win);
  await settle();
  assert.deepEqual(calls, [['init', '2087440198847151', {}], ['track', 'PageView', {}, { eventID: 'evt_existing_1' }]]);
});

test('no Pixel without a Pixel ID, and no event without an event id', async () => {
  const page = fakePage('/');
  const { startPixel, pixelEvent } = await freshPixel();
  assert.equal(startPixel({ pixelId: '', visitorId: '', ...page }), false);
  assert.equal(page.win.fbq, undefined);
  const other = fakePage('/');
  const second = await freshPixel();
  second.startPixel({ pixelId: '2087440198847151', visitorId: '', ...other });
  assert.equal(second.pixelEvent('PageView', {}, '', other.win), false);
  assert.equal(pixelEvent('PageView', {}, 'evt_123456', page.win), false);
});
