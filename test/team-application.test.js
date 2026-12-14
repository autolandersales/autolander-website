import assert from 'node:assert/strict';
import test from 'node:test';
import { handleBooking } from '../worker/src/booking/router.js';
import { sha256Hex } from '../worker/src/capi/hash.js';
import { readCounter } from '../worker/src/capi/storage.js';

// Same as the Worker's own day key (booking/router.js isoDay).
const isoDay = (date) => date.toISOString().slice(0, 10);

// The /team page's demo form (DemoApplication formContext="team") and the /api/apply Worker: a team lead is
// tagged, noted and marked in the Lead custom_data, while the homepage form and the Lead's name stay exactly
// as they were. Also: the Lead send is retried once when the failure is transient, and the Lead is claimed before
// it is counted or sent, so a second run for the same submission neither counts nor sends it again.

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36';

class MemoryKv {
  constructor() {
    this.values = new Map();
  }

  async get(key, type) {
    const value = this.values.get(key);
    if (value === undefined) return null;
    return type === 'json' ? JSON.parse(value) : value;
  }

  async put(key, value) {
    this.values.set(key, String(value));
  }

  async delete(key) {
    this.values.delete(key);
  }
}

function applyEnv(tracking = new MemoryKv()) {
  return {
    DISABLE_RATE_LIMITS: 'true',
    GHL_PRIVATE_INTEGRATION_TOKEN: 'test-ghl-token',
    GHL_LOCATION_ID: 'test-location',
    GHL_WORKFLOW_ID: 'test-workflow',
    META_CAPI_ACCESS_TOKEN: 'test-meta-token',
    META_PIXEL_ID: '123456789',
    TRACKING: tracking,
  };
}

function applyRequest(submissionId, extra = {}) {
  return new Request('https://autolander.ai/api/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://autolander.ai', 'User-Agent': BROWSER_UA },
    body: JSON.stringify({
      fullName: 'Test Applicant',
      email: 'applicant@example.com',
      phone: '(212) 555-0123',
      role: 'Manager',
      inventoryUrl: 'https://example.com/inventory',
      vehicleCount: '51-150',
      consentTimestamp: '2026-12-12T12:00:00.000Z',
      submissionId,
      ...extra,
    }),
  });
}

// GHL answers every call; Meta answers with the statuses given, in order, then 200.
function installNetworkMock(t, metaStatuses = []) {
  const requests = [];
  const statuses = [...metaStatuses];
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const href = String(url);
    requests.push({ href, init });
    if (href.includes('graph.facebook.com')) {
      const status = statuses.length ? statuses.shift() : 200;
      return status === 200
        ? Response.json({ events_received: 1 })
        : Response.json({ error: { message: 'temporary' } }, { status });
    }
    if (href.includes('/contacts/upsert')) return Response.json({ contact: { id: 'contact_team_123' } });
    if (href.includes('/notes')) return Response.json({ note: { id: 'note_team_123' } });
    return Response.json({ ok: true });
  });
  return requests;
}

const graphCalls = (requests) => requests.filter(({ href }) => href.includes('graph.facebook.com'));
const tagCalls = (requests) => requests.filter(({ href }) => href.endsWith('/contacts/contact_team_123/tags'));
const noteBody = (requests) => JSON.parse(requests.find(({ href }) => href.endsWith('/notes')).init.body).body;
const leadEventId = async (submissionId) => `lead_${(await sha256Hex(`lead:${submissionId}`)).slice(0, 32)}`;

test('team form: team-demo-request tag, note line and Lead form_context; Lead name unchanged', async (t) => {
  const requests = installNetworkMock(t);
  const response = await handleBooking(
    applyRequest('sub_team_form_context_123', { form_context: 'team', page_variant: '49' }),
    applyEnv(),
    {},
    {},
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ok, true);

  const tags = tagCalls(requests);
  assert.equal(tags.length, 1);
  assert.deepEqual(JSON.parse(tags[0].init.body), { tags: ['team-demo-request'] });
  // The tag goes on before the workflow enrolment.
  const tagIndex = requests.indexOf(tags[0]);
  const workflowIndex = requests.findIndex(({ href }) => href.endsWith('/workflow/test-workflow'));
  assert.ok(workflowIndex > tagIndex);

  assert.match(noteBody(requests), /^AutoLander demo application received\nTeam page application \(v=49\)\n/);

  const [graph] = graphCalls(requests);
  const event = JSON.parse(graph.init.body).data[0];
  assert.equal(event.event_name, 'Lead');
  assert.equal(event.event_id, await leadEventId('sub_team_form_context_123'));
  assert.equal(event.custom_data.content_name, 'demo_application_submitted');
  assert.equal(event.custom_data.content_category, 'demo');
  assert.equal(event.custom_data.lead_type, 'website_application');
  assert.equal(event.custom_data.role, 'Manager');
  assert.equal(event.custom_data.form_context, 'team');
});

test('homepage form (no form_context): no tag call, no team note line, no form_context in the Lead', async (t) => {
  const requests = installNetworkMock(t);
  const response = await handleBooking(applyRequest('sub_home_form_context_123'), applyEnv(), {}, {});
  assert.equal(response.status, 200);
  assert.equal(tagCalls(requests).length, 0);
  assert.equal(noteBody(requests).includes('Team page application'), false);
  const event = JSON.parse(graphCalls(requests)[0].init.body).data[0];
  assert.equal(event.custom_data.content_name, 'demo_application_submitted');
  assert.equal('form_context' in event.custom_data, false);
});

test('an unknown form_context is ignored like the homepage form', async (t) => {
  const requests = installNetworkMock(t);
  await handleBooking(applyRequest('sub_other_form_context_1', { form_context: 'other', page_variant: '49' }), applyEnv(), {}, {});
  assert.equal(tagCalls(requests).length, 0);
  assert.equal(noteBody(requests).includes('Team page application'), false);
});

test('a page_variant outside [a-z0-9]{1,8} never reaches the note, and is not passed off as the default hook', async (t) => {
  const requests = installNetworkMock(t);
  await handleBooking(applyRequest('sub_bad_page_variant_12', { form_context: 'team', page_variant: '<b>' }), applyEnv(), {}, {});
  assert.match(noteBody(requests), /\nTeam page application \(v=unknown\)\n/);
});

test('Lead send: a Meta server error is retried once with the same event_id', async (t) => {
  const tracking = new MemoryKv();
  const requests = installNetworkMock(t, [500]);
  const submissionId = 'sub_lead_retry_once_123';
  await handleBooking(applyRequest(submissionId), applyEnv(tracking), {}, {});
  const calls = graphCalls(requests);
  assert.equal(calls.length, 2);
  const ids = calls.map(({ init }) => JSON.parse(init.body).data[0].event_id);
  assert.deepEqual(ids, [await leadEventId(submissionId), await leadEventId(submissionId)]);
  assert.equal(await tracking.get(`evt:${await leadEventId(submissionId)}`), '1');
});

test('Lead send: a 4xx rejection is not retried (a second try would fail the same way)', async (t) => {
  const requests = installNetworkMock(t, [400]);
  await handleBooking(applyRequest('sub_lead_rejected_400_12'), applyEnv(), {}, {});
  assert.equal(graphCalls(requests).length, 1);
});

test('Lead send: a 429 or a network error is retried once', async (t) => {
  const limited = installNetworkMock(t, [429]);
  await handleBooking(applyRequest('sub_lead_rate_limited_12'), applyEnv(), {}, {});
  assert.equal(graphCalls(limited).length, 2);
  t.mock.restoreAll();

  const requests = [];
  let failed = false;
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const href = String(url);
    requests.push({ href, init });
    if (href.includes('graph.facebook.com')) {
      if (!failed) {
        failed = true;
        throw new TypeError('network down');
      }
      return Response.json({ events_received: 1 });
    }
    if (href.includes('/contacts/upsert')) return Response.json({ contact: { id: 'contact_team_123' } });
    return Response.json({ ok: true });
  });
  await handleBooking(applyRequest('sub_lead_network_error_1'), applyEnv(), {}, {});
  assert.equal(graphCalls(requests).length, 2);
});

test('Lead send: when both sends fail, a second run for the same submission neither counts nor sends it again', async (t) => {
  const tracking = new MemoryKv();
  const requests = installNetworkMock(t, [500, 503]);
  const submissionId = 'sub_lead_retry_fails_123';
  const env = applyEnv(tracking);
  await handleBooking(applyRequest(submissionId), env, {}, {});
  assert.equal(graphCalls(requests).length, 2);
  assert.equal(await tracking.get(`evt:${await leadEventId(submissionId)}`), '1', 'claimed before the send');
  const today = isoDay(new Date());
  assert.equal(await readCounter(env, today, 'event', 'Lead'), 1);

  // The stored response normally answers a repeat submit; a run that gets past it (two requests at once, a lost
  // write) must still not count or send the Lead twice.
  await tracking.delete(`apply:submission:${submissionId}`);
  await handleBooking(applyRequest(submissionId), env, {}, {});
  assert.equal(graphCalls(requests).length, 2, 'no third send');
  assert.equal(await readCounter(env, today, 'event', 'Lead'), 1, 'counted once');
});

test('Lead send: missing Meta credentials send nothing and do not retry', async (t) => {
  const tracking = new MemoryKv();
  const requests = installNetworkMock(t);
  const { META_CAPI_ACCESS_TOKEN, ...env } = applyEnv(tracking);
  assert.ok(META_CAPI_ACCESS_TOKEN);
  const response = await handleBooking(applyRequest('sub_lead_no_credentials_1'), env, {}, {});
  assert.equal(response.status, 200);
  assert.equal(graphCalls(requests).length, 0);
});

test('Lead send: SEND_WORKER_LEAD_CAPI false counts the Lead once and sends nothing', async (t) => {
  const tracking = new MemoryKv();
  const requests = installNetworkMock(t);
  const submissionId = 'sub_lead_capi_switched_off';
  const env = { ...applyEnv(tracking), SEND_WORKER_LEAD_CAPI: 'false' };
  await handleBooking(applyRequest(submissionId), env, {}, {});
  assert.equal(graphCalls(requests).length, 0);
  assert.equal(await tracking.get(`evt:${await leadEventId(submissionId)}`), '1');
  assert.equal(await readCounter(env, isoDay(new Date()), 'event', 'Lead'), 1);
});

test('Lead send: one send when Meta accepts it the first time, and the marker is written', async (t) => {
  const tracking = new MemoryKv();
  const requests = installNetworkMock(t);
  const submissionId = 'sub_lead_first_try_ok_12';
  await handleBooking(applyRequest(submissionId), applyEnv(tracking), {}, {});
  assert.equal(graphCalls(requests).length, 1);
  assert.equal(await tracking.get(`evt:${await leadEventId(submissionId)}`), '1');
});

test('browser: the team form sends form_context and page_variant, the homepage form sends neither', async (t) => {
  const descriptors = Object.fromEntries(['window', 'document', 'navigator'].map((key) => (
    [key, Object.getOwnPropertyDescriptor(globalThis, key)]
  )));
  t.after(() => {
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  const storage = () => {
    const values = new Map();
    return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
  };
  Object.defineProperties(globalThis, {
    window: {
      configurable: true,
      value: {
        location: new URL('https://autolander.ai/team/?v=49'), localStorage: storage(), sessionStorage: storage(),
        addEventListener: () => {}, setTimeout: () => {}, innerWidth: 1440, innerHeight: 900, screen: {},
      },
    },
    document: { configurable: true, value: { referrer: '', cookie: '', title: 'AutoLander', documentElement: {} } },
    navigator: { configurable: true, value: { userAgent: 'Mozilla/5.0 team form test' } },
  });
  const bodies = [];
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return Response.json({ ok: true });
  });
  const { submitApplication } = await import(`../src/lib/demo-application.js?team=${crypto.randomUUID()}`);
  const lead = {
    fullName: 'Test Applicant', email: 'applicant@example.com', phone: '(212) 555-0123', role: 'Owner',
    inventoryUrl: 'https://example.com/inventory', vehicleCount: '1-50',
    consentTimestamp: '2026-12-12T12:00:00.000Z', submissionId: 'sub_team_browser_payload_1',
  };
  await submitApplication({ ...lead, formContext: 'team', pageVariant: '49' });
  await submitApplication(lead);
  assert.equal(bodies[0].form_context, 'team');
  assert.equal(bodies[0].page_variant, '49');
  assert.equal(bodies[0].role, 'Owner');
  assert.equal('form_context' in bodies[1], false);
  assert.equal('page_variant' in bodies[1], false);
});
