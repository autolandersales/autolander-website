import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { setImmediate } from 'node:timers';
import test from 'node:test';
import vm from 'node:vm';
import { handleBooking } from '../worker/src/booking/router.js';
import { handleCapi } from '../worker/src/capi/router.js';
import { verifyAttributionToken } from '../worker/src/attribution/router.js';
import { sha256Hex } from '../worker/src/capi/hash.js';

function browser(t, { url = 'https://autolander.ai/', cookies = {}, organic = null, referrer = '' } = {}) {
  const descriptors = Object.fromEntries(['window', 'document', 'navigator'].map((key) => (
    [key, Object.getOwnPropertyDescriptor(globalThis, key)]
  )));
  t.after(() => {
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const jar = new Map(Object.entries(cookies));
  const local = new Map(organic ? [['al_attrib', JSON.stringify(organic)]] : []);
  const storage = (values) => ({
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, String(value)),
  });
  const pixel = [];
  const listeners = [];
  const timers = [];
  const document = { referrer, title: 'AutoLander', documentElement: {} };
  Object.defineProperty(document, 'cookie', {
    get: () => [...jar].map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('; '),
    set: (serialized) => {
      const [pair] = serialized.split(';');
      const separator = pair.indexOf('=');
      jar.set(pair.slice(0, separator), decodeURIComponent(pair.slice(separator + 1)));
    },
  });
  const window = {
    location: new URL(url), localStorage: storage(local), sessionStorage: storage(new Map()),
    fbq: (...args) => pixel.push({ args, fbp: jar.get('_fbp') }),
    addEventListener: (...args) => listeners.push(args),
    setTimeout: (...args) => timers.push(args),
    innerWidth: 1440, innerHeight: 900, screen: {},
  };
  Object.defineProperties(globalThis, {
    window: { configurable: true, value: window },
    document: { configurable: true, value: document },
    navigator: { configurable: true, value: { userAgent: 'Mozilla/5.0 tracking regression test' } },
  });
  return { jar, pixel, listeners, timers, local };
}

async function trackerModule() {
  // Use the browser module with the same build-time environment substitutions
  // Vite makes. Identity and the actual tracker implementation stay intact.
  const identityUrl = new URL(`../src/lib/identity.js?tracking=${crypto.randomUUID()}`, import.meta.url).href;
  const sharedUrl = new URL('../shared/meta-signal.js', import.meta.url).href;
  const source = (await readFile(new URL('../src/lib/tracker.js', import.meta.url), 'utf8'))
    .replace("'./identity.js'", JSON.stringify(identityUrl))
    .replace("'../../shared/meta-signal.js'", JSON.stringify(sharedUrl))
    .replace("'../../shared/tracking-scope.js'", JSON.stringify(new URL('../shared/tracking-scope.js', import.meta.url).href))
    .replace("'./tracking-qa.js'", JSON.stringify(new URL('../src/lib/tracking-qa.js', import.meta.url).href))
    // A fresh Pixel module per test: the Pixel starts once per page.
    .replace("'./meta-pixel.js'", JSON.stringify(new URL(`../src/lib/meta-pixel.js?tracking=${crypto.randomUUID()}`, import.meta.url).href))
    .replaceAll('import.meta.env', JSON.stringify({
      MODE: 'production', VITE_META_PIXEL_ID: '123456789', VITE_CAPI_URL: 'https://autolander.ai',
    }));
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

test('first PageView seeds _fbp, then the Pixel and the server send it under one event id', async (t) => {
  const harness = browser(t);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url, body: JSON.parse(init.body), init });
    return Response.json({ ok: true });
  });
  const { pageView } = await trackerModule();
  pageView();

  assert.match(harness.jar.get('_fbp'), /^fb\.1\.\d{13}\.\d+$/);
  assert.equal(requests.length, 1, 'server delivery starts synchronously without a timer');
  assert.equal(requests[0].body.event, 'PageView');
  assert.equal(requests[0].body.fbp, harness.jar.get('_fbp'));
  assert.equal(requests[0].body.channel, 'browser_and_server');
  assert.equal(requests[0].init.keepalive, true);
  assert.equal(requests[0].init.priority, 'low');
  assert.equal(harness.listeners.some(([event]) => event === 'scroll'), false);
  assert.deepEqual(harness.timers.map(([, delay]) => delay), [15000]);

  // The Pixel (already on this page, so no second loader) gets init, then the same PageView under the same id, with
  // the same _fbp the server copy carries.
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(harness.pixel.map(({ args }) => args[0]), ['init', 'track']);
  assert.equal(harness.pixel[0].args[1], '123456789');
  assert.match(harness.pixel[0].args[2].external_id, /^[a-f0-9]{64}$/);
  assert.deepEqual(harness.pixel[1].args.slice(1), ['PageView', {}, { eventID: requests[0].body.eventId }]);
  assert.equal(harness.pixel[1].fbp, requests[0].body.fbp);
});

test('a page without the Pixel (a checkout link) and events the browser never sends stay server-only', async (t) => {
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url, body: JSON.parse(init.body) });
    return Response.json({ ok: true });
  });
  const pay = browser(t, { url: 'https://autolander.ai/pay/tok_abcdefghijklmnop' });
  const onPay = await trackerModule();
  onPay.pageView();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(pay.pixel.length, 0, 'the Pixel would send the token in the address');
  assert.equal(requests[0].body.channel, 'server_only');

  const team = browser(t, { url: 'https://autolander.ai/team/?v=51' });
  const onTeam = await trackerModule();
  onTeam.trackCustom('OutboundClick', { content_name: 'download' });
  onTeam.track('Lead', {});
  onTeam.trackCustom('ApplicationOpened', { content_name: 'demo_application' });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(requests.slice(1).map(({ body }) => [body.event, body.channel]), [
    ['OutboundClick', 'server_only'],
    ['Lead', 'server_only'],
    ['ApplicationOpened', 'browser_and_server'],
  ]);
  assert.deepEqual(team.pixel.map(({ args }) => [args[0], args[1]]), [['init', '123456789'], ['trackCustom', 'ApplicationOpened']]);
  assert.equal(team.pixel[1].args[3].eventID, requests[3].body.eventId);
});

test('CAPI response bodies are drained', async (t) => {
  browser(t);
  const response = Response.json({ ok: true });
  t.mock.method(globalThis, 'fetch', async () => response);
  const { pageView } = await trackerModule();
  pageView();
  await new Promise(setImmediate);
  assert.equal(response.bodyUsed, true);
});

test('OutboundClick carries the exact stored fbc through browser payload and Worker CAPI', async (t) => {
  const fbc = 'fb.1.1700000000000.MiXeD_Click-ID';
  const fbp = 'fb.1.1700000000000.123456789';
  const harness = browser(t, { cookies: { _fbc: fbc, _fbp: fbp } });
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(init.body) });
    return Response.json({ ok: true, events_received: 1 });
  });
  const { trackCustom } = await trackerModule();
  const customData = {
    content_name: 'download', content_label: 'Download for Windows',
    content_category: 'desktop_app', action: 'download_installer', destination: 'github_release',
  };
  const eventId = trackCustom('OutboundClick', customData);
  const payload = requests[0].body;
  assert.equal(payload.fbc, fbc);
  assert.equal(payload.fbp, fbp);
  assert.deepEqual(payload.customData, customData);
  assert.equal(payload.eventId, eventId);

  const trackingValues = new Map();
  const response = await handleCapi(new Request('https://autolander.ai/capi/track', {
    method: 'POST', headers: {
      Origin: 'https://autolander.ai', 'Content-Type': 'application/json',
      'User-Agent': navigator.userAgent,
    }, body: JSON.stringify(payload),
  }), {
    DISABLE_RATE_LIMITS: 'true', META_PIXEL_ID: '123456789', META_CAPI_ACCESS_TOKEN: 'test-token',
    TRACKING: {
      get: async (key, type) => {
        const value = trackingValues.get(key);
        return value === undefined ? null : type === 'json' ? JSON.parse(value) : value;
      },
      put: async (key, value) => trackingValues.set(key, value),
    },
  }, {});
  assert.equal(response.status, 200);
  const event = requests.find(({ url }) => url.includes('graph.facebook.com')).body.data[0];
  assert.equal(event.event_id, payload.eventId);
  assert.equal(event.user_data.fbc, fbc);
  assert.equal(event.custom_data.content_name, 'download');
  assert.equal(event.custom_data.content_label, 'Download for Windows');
});

test('OutboundClick request.cf diagnostic records presence flags only', async (t) => {
  const requests = [];
  const logs = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(init.body) });
    return Response.json({ events_received: 1 });
  });
  t.mock.method(console, 'info', (...args) => logs.push(args));
  const trackingValues = new Map();
  const env = {
    DISABLE_RATE_LIMITS: 'true', META_PIXEL_ID: '123456789', META_CAPI_ACCESS_TOKEN: 'test-token',
    TRACKING: {
      get: async (key, type) => {
        const value = trackingValues.get(key);
        return value === undefined ? null : type === 'json' ? JSON.parse(value) : value;
      },
      put: async (key, value) => trackingValues.set(key, value),
    },
  };
  const body = {
    event: 'OutboundClick',
    sourceUrl: 'https://autolander.ai/',
    customData: { content_name: 'download' },
  };
  const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36';
  const requestWithCf = new Request('https://autolander.ai/capi/track', {
    method: 'POST',
    headers: { Origin: 'https://autolander.ai', 'Content-Type': 'application/json', 'User-Agent': userAgent },
    body: JSON.stringify({ ...body, eventId: 'evt_outbound_cf_present' }),
  });
  Object.defineProperty(requestWithCf, 'cf', { value: {
    country: 'US', region: 'Florida', regionCode: 'FL', city: 'Tampa', postalCode: '33615',
  } });
  const requestWithoutCf = new Request('https://autolander.ai/capi/track', {
    method: 'POST',
    headers: { Origin: 'https://autolander.ai', 'Content-Type': 'application/json', 'User-Agent': userAgent },
    body: JSON.stringify({ ...body, eventId: 'evt_outbound_cf_absent' }),
  });

  assert.equal((await handleCapi(requestWithCf, env, {})).status, 200);
  assert.equal((await handleCapi(requestWithoutCf, env, {})).status, 200);
  assert.deepEqual(logs, [
    ['[capi/track] OutboundClick request.cf presence', {
      requestCfPresent: true,
      countryPresent: true,
      regionPresent: true,
      regionCodePresent: true,
      cityPresent: true,
      postalCodePresent: true,
    }],
    ['[capi/track] OutboundClick request.cf presence', {
      requestCfPresent: false,
      countryPresent: false,
      regionPresent: false,
      regionCodePresent: false,
      cityPresent: false,
      postalCodePresent: false,
    }],
  ]);
  const metaEvents = requests.filter(({ url }) => url.includes('graph.facebook.com')).map(({ body: metaBody }) => metaBody.data[0]);
  assert.equal(metaEvents[0].user_data.country, await sha256Hex('us'));
  assert.equal(metaEvents[0].user_data.st, await sha256Hex('fl'));
  assert.equal(metaEvents[0].user_data.ct, await sha256Hex('tampa'));
  assert.equal(metaEvents[0].user_data.zp, await sha256Hex('33615'));
  for (const key of ['country', 'st', 'ct', 'zp']) {
    assert.equal(Object.hasOwn(metaEvents[1].user_data, key), false);
  }
});

test('the build never injects fbevents.js and preserves preview gating', async () => {
  const source = await readFile(new URL('../vite.config.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /fbevents|connect\.facebook\.net|fbq/);
  const factory = source.match(/function htmlTransformPlugin[\s\S]*?(?=export default)/)[0];
  const context = {};
  vm.runInNewContext(factory + ';this.plugin = htmlTransformPlugin;', context);
  const html = '<html><head><link href="https://autolander.ai/">  </head></html>';
  assert.equal(context.plugin(false).transformIndexHtml(html), html);
  const preview = context.plugin(true).transformIndexHtml(html);
  assert.match(preview, /autolander-preview.pages.dev/);
  assert.match(preview, /noindex, nofollow/);
});

test('thank-you sends one PageView from the Pixel and the server under one id, and never a Lead', async (t) => {
  const harness = browser(t, {
    url: `https://autolander.ai/thank-you?bt=${'a'.repeat(32)}&keep=1#done`,
    cookies: { al_vid: 'v_abcdefghijklmnopqrstuv', al_attr: JSON.stringify({
      utm_source: 'meta', utm_medium: 'paid_social', landing_page: 'https://autolander.ai/first',
    }) },
  });
  const html = await readFile(new URL('../public/thank-you.html', import.meta.url), 'utf8');
  const scrub = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.ok(html.indexOf('<meta charset') < html.indexOf('<script>'));
  assert.ok(html.indexOf('<meta charset') < 1024);
  const script = html.match(/<!-- Meta CAPI PageView -->\s*<script>([\s\S]*?)<\/script>/)[1];
  const requests = [];
  const context = {
    ...window, document, crypto, URLSearchParams, Uint32Array, Uint8Array, TextEncoder, Promise,
    history: { state: { keep: 1 }, replaceState: (state, title, url) => {
      assert.deepEqual(state, { keep: 1 });
      context.location = new URL(url, context.location);
    } },
    fetch: async (url, init) => { requests.push({ url, body: JSON.parse(init.body) }); return Response.json({ ok: true }); },
  };
  context.window = context;
  vm.runInNewContext(scrub, context);
  assert.equal(context.location.href, 'https://autolander.ai/thank-you?keep=1#done');
  vm.runInNewContext(script, context);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(requests.length, 1);
  assert.ok(requests[0].url.endsWith('/capi/track'));
  const serverPageView = requests[0].body;
  assert.equal(serverPageView.event, 'PageView');
  assert.equal(serverPageView.fbp, harness.jar.get('_fbp'));
  assert.match(serverPageView.fbp, /^fb\.1\.\d{13}\.\d+$/);
  assert.equal(serverPageView.utms.utm_source, 'meta');
  assert.equal(serverPageView.firstTouch.utm_medium, 'paid_social');
  assert.equal(serverPageView.page.landing_page, 'https://autolander.ai/first');
  assert.equal(serverPageView.channel, 'browser_and_server');
  assert.doesNotMatch(serverPageView.sourceUrl, /bt=/);
  // The Pixel copy: init with the same hashed external_id the Worker derives from al_vid, then PageView only.
  // (The page script runs in its own realm, so its objects are compared by value.)
  const plain = (value) => JSON.parse(JSON.stringify(value));
  assert.deepEqual(harness.pixel.map(({ args }) => args[0]), ['init', 'track']);
  assert.deepEqual(plain(harness.pixel[0].args.slice(0, 2)), ['init', '2087440198847151']);
  assert.equal(
    harness.pixel[0].args[2].external_id,
    await sha256Hex('2087440198847151:v_abcdefghijklmnopqrstuv'),
  );
  assert.deepEqual(plain(harness.pixel[1].args.slice(1)), ['PageView', {}, { eventID: serverPageView.eventId }]);
  assert.doesNotMatch(html, /\/capi\/confirm|'Lead'|facebook\.com\/tr/);
  assert.equal((html.match(/fbq\('track'/g) || []).length, 1, 'PageView is the only event this page fires');
});

test('thank-you still sends the server PageView when the Pixel block fails', async (t) => {
  browser(t, { url: 'https://autolander.ai/thank-you' });
  const html = await readFile(new URL('../public/thank-you.html', import.meta.url), 'utf8');
  const script = html.match(/<!-- Meta CAPI PageView -->\s*<script>([\s\S]*?)<\/script>/)[1];
  const requests = [];
  const context = {
    ...window, document, crypto, URLSearchParams, Uint32Array, Uint8Array, Promise,
    fbq: () => { throw new Error('a broken Pixel'); },
    fetch: async (url, init) => { requests.push(JSON.parse(init.body)); return Response.json({ ok: true }); },
  };
  context.window = context;
  vm.runInNewContext(script, context);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].event, 'PageView');
});

const leadBody = {
  fullName: 'Jamie Dealer', email: 'jamie@example.com', phone: '(212) 555-0123', role: 'Owner',
  inventoryUrl: 'https://example.com/inventory', vehicleCount: '1-50',
  consentTimestamp: '2026-09-08T12:00:00.000Z', submissionId: 'sub_attribution_fallback_123',
};
const fieldIds = {
  utm_source: 'mZYHmNxMRcoKnxgnDDls', utm_medium: 'TBJbLH9MmAae7oFCGVYJ',
  landing_page: 'xuD9mpOm4dhav7USCLQK', referrer_url: 'QC7uBSRjA73HVXZ1B1q6',
};

test('accepted demo signs actual CRM identity and normalized applicant hashes into signup token', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => (
    String(url).endsWith('/contacts/upsert')
      ? Response.json({ contact: { id: 'contact_accepted_demo' } }) : Response.json({ ok: true })
  ));
  const env = {
    ATTRIBUTION_SIGNING_SECRET: 'unit-test-only-secret-at-least-32-characters',
    DISABLE_RATE_LIMITS: 'true', GHL_PRIVATE_INTEGRATION_TOKEN: 'test-token',
    GHL_LOCATION_ID: 'test-location', GHL_WORKFLOW_ID: 'test-workflow',
  };
  const response = await handleBooking(new Request('https://preview.autolander.ai/api/apply', {
    method: 'POST', headers: {
      Origin: 'https://preview.autolander.ai', 'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 accepted demo attribution test',
    }, body: JSON.stringify({
      ...leadBody, email: 'Jamie@Example.com',
      attribution: { ghl_contact_id: 'forged', fbc: 'fb.1.1700000000000.MiXeD_Click-ID' },
      organic_attribution: { utm_source: 'google', utm_medium: 'organic', landing_page: '/guide/first/' },
      current_page: 'https://autolander.ai/submit',
    }),
  }), env, {}, {});
  assert.equal(response.status, 200);
  const payload = await response.json();
  const verified = await verifyAttributionToken(env, payload.attribution_token);
  assert.equal(verified.attribution.ghl_contact_id, 'contact_accepted_demo');
  assert.equal(verified.attribution.ghl_email_sha256, await sha256Hex('jamie@example.com'));
  assert.equal(verified.attribution.ghl_phone_sha256, await sha256Hex('12125550123'));
  assert.equal(verified.attribution.fbc, 'fb.1.1700000000000.MiXeD_Click-ID');
  assert.equal(verified.attribution.landing_url, 'https://autolander.ai/guide/first/');
  assert.equal(verified.attribution.utm_source, 'google');
  assert.equal(payload.eventId, `lead_${(await sha256Hex(`lead:${leadBody.submissionId}`)).slice(0, 32)}`);
});

for (const scenario of [
  {
    name: 'organic first touch wins for landing and referrer while paid UTMs retain priority',
    body: {
      organic_attribution: { utm_source: 'google', utm_medium: 'organic', landing_page: '/guide/first/', referrer_url: 'https://google.com/' },
      attribution: { utms: { utm_source: 'facebook', utm_medium: 'paid_social' }, firstTouch: { landing_page: 'https://autolander.ai/paid', referrer: 'https://facebook.com/' } },
      current_page: 'https://autolander.ai/submit', current_referrer: 'https://autolander.ai/other',
    },
    expected: ['facebook', 'paid_social', '/guide/first/', 'https://google.com/'],
  },
  {
    name: 'paid cookie is used when organic storage is absent',
    body: {
      attribution: { firstTouch: { utm_source: 'facebook', utm_medium: 'paid_social', landing_page: 'https://autolander.ai/paid', referrer: 'https://facebook.com/' } },
      current_page: 'https://autolander.ai/submit', current_referrer: 'https://autolander.ai/other',
    },
    expected: ['facebook', 'paid_social', 'https://autolander.ai/paid', 'https://facebook.com/'],
  },
  {
    name: 'submit-time browser values cover missing first-touch storage',
    body: { current_page: 'https://autolander.ai/submit', current_referrer: 'https://partner.example/' },
    expected: ['direct', 'none', 'https://autolander.ai/submit', 'https://partner.example/'],
  },
  {
    name: 'legacy clients fall back to the Referer header',
    body: {}, header: 'https://autolander.ai/legacy',
    expected: ['direct', 'none', 'https://autolander.ai/legacy', 'https://autolander.ai/legacy'],
  },
]) {
  test(`application CRM fallback: ${scenario.name}`, async (t) => {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
      requests.push({ url: String(url), init });
      if (String(url).endsWith('/contacts/upsert')) return Response.json({ contact: { id: 'contact_123' } });
      return Response.json({ ok: true });
    });
    const response = await handleBooking(new Request('https://preview.autolander.ai/api/apply', {
      method: 'POST', headers: {
        Origin: 'https://preview.autolander.ai', 'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 CRM fallback regression test', ...(scenario.header ? { Referer: scenario.header } : {}),
      }, body: JSON.stringify({ ...leadBody, ...scenario.body }),
    }), {
      DISABLE_RATE_LIMITS: 'true', GHL_PRIVATE_INTEGRATION_TOKEN: 'test-token', GHL_LOCATION_ID: 'test-location',
      GHL_WORKFLOW_ID: 'test-workflow', GHL_CUSTOM_FIELD_MAP: JSON.stringify(fieldIds),
    }, {}, {});
    assert.equal(response.status, 200);
    const updated = JSON.parse(requests.find(({ init }) => init.method === 'PUT').init.body).customFields;
    const fields = Object.fromEntries(updated.map(({ id, field_value }) => [id, field_value]));
    assert.deepEqual(Object.values(fieldIds).map((id) => fields[id]), scenario.expected);
    const upsert = JSON.parse(requests.find(({ url }) => url.endsWith('/contacts/upsert')).init.body);
    assert.equal(upsert.source, 'AutoLander website application');
    assert.ok(requests.some(({ url }) => url.endsWith('/workflow/test-workflow')));
  });
}

for (const withPaidCookie of [true, false]) {
  test(`browser submits current context and ${withPaidCookie ? 'paid' : 'current'} landing/referrer fallback`, async (t) => {
    const paid = { landing_page: 'https://autolander.ai/paid', referrer: 'https://facebook.com/', utm_source: 'facebook' };
    browser(t, {
      url: 'https://autolander.ai/submit', referrer: 'https://partner.example/',
      cookies: withPaidCookie ? { al_attr: JSON.stringify(paid) } : {},
    });
    let submitted;
    t.mock.method(globalThis, 'fetch', async (_url, init) => {
      submitted = JSON.parse(init.body);
      return Response.json({ ok: true, attribution_token: 'signed-demo-token' });
    });
    const { submitApplication } = await import(`../src/lib/demo-application.js?fallback=${crypto.randomUUID()}`);
    await submitApplication(leadBody);
    assert.equal(submitted.current_page, 'https://autolander.ai/submit');
    assert.equal(submitted.current_referrer, 'https://partner.example/');
    assert.equal(submitted.landing_page, withPaidCookie ? paid.landing_page : submitted.current_page);
    assert.equal(submitted.referrer_url, withPaidCookie ? paid.referrer : submitted.current_referrer);
    assert.equal(window.localStorage.getItem('al_signup_attribution_token'), 'signed-demo-token');
  });
}
