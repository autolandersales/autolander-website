// The Meta Pixel in the browser, beside the Conversions API events the Worker already sends (Issues Tracker #252).
//
// Every browser event here is also reported to /capi/track with the SAME event id (tracker.js), and the Worker
// forwards it to Meta under that event_id, so Meta keeps one of the two (event name + event ID deduplication, within
// 48 hours, whichever copy arrives first). Only the events in BROWSER_PIXEL_EVENTS ever reach the Pixel; conversions
// (Lead, Schedule, Purchase...) never do.
//
// The Pixel sends the full page address to Meta, unredacted, so it loads only on the marketing pages in PIXEL_PATHS.
// A checkout link (/pay/<token>) and every other page keep sending server events only, as before.
import { AI_VISIBILITY_PATH } from '../../shared/ai-visibility-route.js';
import { WEBSITE_PATH } from '../../shared/dealer-websites-route.js';
import { browserPixelMethod, canonicalMetaExternalId } from '../../shared/meta-signal.js';
import { PAID_ADS_PATH } from '../../shared/paid-ads-route.js';

export const FBEVENTS_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
const PIXEL_PATHS = ['/', '/team/', AI_VISIBILITY_PATH, PAID_ADS_PATH, WEBSITE_PATH];

let ready = null;

export function isPixelPath(pathname) {
  const path = String(pathname || '/');
  return PIXEL_PATHS.includes(path.endsWith('/') ? path : `${path}/`);
}

// Meta's standard loader stub: fbq queues every call until fbevents.js arrives. Returns false when a Pixel was
// already on the page (then that copy's loader is left alone).
function installStub(win) {
  if (win.fbq) return false;
  const fbq = function () {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
    else fbq.queue.push(arguments);
  };
  if (!win._fbq) win._fbq = fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  win.fbq = fbq;
  return true;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// fbevents.js is ~100 KB: it loads when the page is idle, never on the first paint's critical path. Events fired
// before then wait in the stub's queue.
function loadWhenIdle(win, doc) {
  const load = () => {
    try {
      const script = doc.createElement('script');
      script.async = true;
      script.src = FBEVENTS_SRC;
      doc.head.appendChild(script);
    } catch { /* tracking must never break the page */ }
  };
  if (typeof win.requestIdleCallback === 'function') win.requestIdleCallback(load, { timeout: 3000 });
  else win.setTimeout(load, 1);
}

/**
 * Starts the Pixel once per page: the stub at once, `init` with the same hashed external_id the Worker sends
 * (canonicalMetaExternalId, SHA-256 of the lower-case value), and fbevents.js when idle. Returns whether it is on.
 */
export function startPixel({ pixelId, visitorId, win = window, doc = document }) {
  if (ready) return true;
  if (!pixelId || !isPixelPath(win.location?.pathname)) return false;
  const installed = installStub(win);
  // A single-page app: no automatic PageView on history changes. Ours carry the shared event id.
  win.fbq.disablePushState = true;
  const externalId = canonicalMetaExternalId(pixelId, visitorId);
  ready = (externalId ? sha256Hex(externalId).catch(() => '') : Promise.resolve(''))
    .then((hashed) => { win.fbq('init', pixelId, hashed ? { external_id: hashed } : {}); });
  if (installed) loadWhenIdle(win, doc);
  return true;
}

/**
 * Fires a browser event under the given event id, once `init` has run. Returns false (the server copy alone, as
 * before) when the Pixel is off on this page or the event is not one the browser sends.
 */
export function pixelEvent(event, params, eventId, win = window) {
  const method = browserPixelMethod(event);
  if (!method || !ready || !eventId) return false;
  ready.then(() => win.fbq(method, event, params || {}, { eventID: eventId })).catch(() => {});
  return true;
}
