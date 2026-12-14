import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers';

// VideoProgress for the /team/ clips (src/lib/youtube-progress.js): 25 / 50 / 75 / 100 percent of the clip's own
// start..end segment, each once, from the YouTube iframe API attached to the iframe already on the page.
const fresh = () => import(`../src/lib/youtube-progress.js?t=${crypto.randomUUID()}`);
const AUTOPILOT = 'https://www.youtube-nocookie.com/embed/i5uUB5OxIhk?start=139&end=200&autoplay=1&mute=1&rel=0&playsinline=1';

test('the clip segment comes from the embed address, and milestones count within it', async () => {
  const { clipSegment, newMilestones } = await fresh();
  const segment = clipSegment(AUTOPILOT);
  assert.deepEqual(segment, { start: 139, end: 200 });
  assert.deepEqual(clipSegment('https://www.youtube-nocookie.com/embed/x?start=10'), { start: 10, end: 0 });
  const reported = new Set();
  assert.deepEqual(newMilestones(139, segment, reported), []);
  assert.deepEqual(newMilestones(139 + 61 * 0.25, segment, reported), [25]);
  assert.deepEqual(newMilestones(139 + 61 * 0.8, segment, reported), [25, 50, 75], 'a seek past several reports each');
  reported.add(25).add(50).add(75);
  assert.deepEqual(newMilestones(139 + 61 * 0.96, segment, reported), []);
  assert.deepEqual(newMilestones(139 + 61 * 0.97, segment, reported), [100], 'the last second counts as the end');
  assert.deepEqual(newMilestones(Number.NaN, segment, new Set()), []);
  assert.deepEqual(newMilestones(500, { start: 10, end: 0 }, new Set()), [], 'no end, no percentages');
});

test('the embed gets enablejsapi and the page origin, and keeps its own segment and playback options', async () => {
  const { trackableEmbed } = await fresh();
  const url = new URL(trackableEmbed(AUTOPILOT, 'https://autolander.ai'));
  assert.equal(url.origin + url.pathname, 'https://www.youtube-nocookie.com/embed/i5uUB5OxIhk');
  for (const [key, value] of Object.entries({ start: '139', end: '200', autoplay: '1', mute: '1', rel: '0', playsinline: '1', enablejsapi: '1', origin: 'https://autolander.ai' })) {
    assert.equal(url.searchParams.get(key), value, key);
  }
  assert.equal(new URL(trackableEmbed(AUTOPILOT)).searchParams.has('origin'), false);
});

function fakeYouTube() {
  const players = [];
  const YT = {
    PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 },
    Player: class {
      constructor(iframe, options) { this.iframe = iframe; this.options = options; this.time = 0; players.push(this); }
      getCurrentTime() { return this.time; }
      state(data) { this.options.events.onStateChange({ data }); }
    },
  };
  const intervals = new Map();
  let nextId = 1;
  const scripts = [];
  const win = {
    setInterval: (fn, ms) => { const id = nextId++; intervals.set(id, { fn, ms }); return id; },
    clearInterval: (id) => intervals.delete(id),
  };
  const doc = { createElement: () => ({}), head: { appendChild: (el) => { scripts.push(el); } } };
  const ready = () => { win.YT = YT; win.onYouTubeIframeAPIReady(); };
  return { win, doc, players, intervals, scripts, ready, tick: () => [...intervals.values()].forEach(({ fn }) => fn()) };
}

test('watchClip: loads the API once, polls while playing, reports each milestone once and the end on ENDED', async () => {
  const { watchClip, clipSegment } = await fresh();
  const yt = fakeYouTube();
  const seen = [];
  const iframe = { id: 'autopilot-frame' };
  const stop = watchClip(iframe, clipSegment(AUTOPILOT), (percent) => seen.push(percent), { win: yt.win, doc: yt.doc });
  assert.equal(yt.scripts.length, 1);
  assert.equal(yt.scripts[0].src, 'https://www.youtube.com/iframe_api');
  yt.ready();
  await new Promise((resolve) => setImmediate(resolve));
  const [player] = yt.players;
  assert.equal(player.iframe, iframe, 'attaches to the iframe already on the page');

  player.state(1);
  assert.deepEqual([...yt.intervals.values()].map(({ ms }) => ms), [1000]);
  player.time = 139 + 20;
  yt.tick();
  assert.deepEqual(seen, [25]);
  yt.tick();
  assert.deepEqual(seen, [25], 'once each');
  player.time = 139 + 31;
  player.state(2);
  assert.deepEqual(seen, [25, 50], 'checked on pause too');
  assert.equal(yt.intervals.size, 0, 'no polling while paused');
  player.state(0);
  assert.deepEqual(seen, [25, 50, 75, 100], 'the end reports what is left');
  player.state(0);
  assert.deepEqual(seen, [25, 50, 75, 100]);

  const second = watchClip({ id: 'manager-frame' }, clipSegment(AUTOPILOT), () => {}, { win: yt.win, doc: yt.doc });
  assert.equal(yt.scripts.length, 1, 'the API script loads once per page');
  stop();
  second();
});

test('watchClip: stopping before the API arrives attaches nothing, and stopping later ends the polling', async () => {
  const { watchClip, clipSegment } = await fresh();
  const yt = fakeYouTube();
  const stop = watchClip({}, clipSegment(AUTOPILOT), () => assert.fail('no report after stop'), { win: yt.win, doc: yt.doc });
  stop();
  yt.ready();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(yt.players.length, 0);

  const later = fakeYouTube();
  const seen = [];
  const { watchClip: watch2 } = await fresh();
  const stop2 = watch2({}, clipSegment(AUTOPILOT), (p) => seen.push(p), { win: later.win, doc: later.doc });
  later.ready();
  await new Promise((resolve) => setImmediate(resolve));
  later.players[0].state(1);
  stop2();
  assert.equal(later.intervals.size, 0);
  later.players[0].time = 200;
  later.players[0].state(0);
  assert.deepEqual(seen, [], 'nothing after stop');
});

test('a failed API load is not fatal and can be retried', async () => {
  const { watchClip, clipSegment } = await fresh();
  const yt = fakeYouTube();
  watchClip({}, clipSegment(AUTOPILOT), () => {}, { win: yt.win, doc: yt.doc });
  yt.scripts[0].onerror();
  await new Promise((resolve) => setImmediate(resolve));
  watchClip({}, clipSegment(AUTOPILOT), () => {}, { win: yt.win, doc: yt.doc });
  assert.equal(yt.scripts.length, 2, 'the next Play tries again');
});
