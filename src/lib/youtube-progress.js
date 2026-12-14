// VideoProgress (Issues Tracker #252): how far a visitor watched one of the /team/ page's YouTube clips, reported at
// 25, 50, 75 and 100 percent of the clip itself (the embed's own start..end segment), each once per page load.
// Meta has no standard event for this, so it is a custom event, sent by the browser Pixel and the server under one
// event id like every other paired event (tracker.js).
//
// The clips are youtube-nocookie embeds that mount only after the visitor presses Play. The YouTube iframe API is
// loaded then, never before, and attaches to the iframe already on the page (enablejsapi=1 in its address). The
// React hook that reports it is src/team/use-clip-progress.js; this module has no tracking of its own.

const IFRAME_API = 'https://www.youtube.com/iframe_api';
export const VIDEO_MILESTONES = [25, 50, 75, 100];

let apiPromise = null;

/** The clip's own segment, in seconds, from an embed address's start and end parameters. */
export function clipSegment(embedUrl) {
  const url = new URL(embedUrl);
  const start = Number(url.searchParams.get('start')) || 0;
  const end = Number(url.searchParams.get('end')) || 0;
  return { start, end: end > start ? end : 0 };
}

/** The milestones newly reached `seconds` into the video, given those already reported. 100 counts from 97%. */
export function newMilestones(seconds, { start, end }, reported) {
  if (!end || !Number.isFinite(seconds)) return [];
  const percent = ((seconds - start) / (end - start)) * 100;
  return VIDEO_MILESTONES.filter((milestone) => !reported.has(milestone) && percent >= (milestone === 100 ? 97 : milestone));
}

/** The embed address with what the YouTube iframe API needs to attach to it. */
export function trackableEmbed(embedUrl, origin = '') {
  const url = new URL(embedUrl);
  url.searchParams.set('enablejsapi', '1');
  if (origin) url.searchParams.set('origin', origin);
  return url.toString();
}

function loadIframeApi(win, doc) {
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const previous = win.onYouTubeIframeAPIReady;
      win.onYouTubeIframeAPIReady = () => {
        if (typeof previous === 'function') previous();
        resolve(win.YT);
      };
      const script = doc.createElement('script');
      script.async = true;
      script.src = IFRAME_API;
      script.onerror = () => {
        apiPromise = null;
        reject(new Error('YouTube iframe API did not load'));
      };
      doc.head.appendChild(script);
    });
  }
  return apiPromise;
}

/**
 * Watches the player in `iframe` and calls onMilestone(percent) once per milestone: polled every second while it
 * plays, and checked on every pause, seek and end. Returns a function that stops watching.
 */
export function watchClip(iframe, segment, onMilestone, { win = window, doc = document } = {}) {
  const reported = new Set();
  let timer = 0;
  let stopped = false;
  let player = null;
  const report = (seconds) => {
    for (const milestone of newMilestones(seconds, segment, reported)) {
      reported.add(milestone);
      onMilestone(milestone);
    }
  };
  const poll = () => {
    try { report(player.getCurrentTime()); } catch { /* the player is gone */ }
  };
  loadIframeApi(win, doc).then((YT) => {
    if (stopped) return;
    player = new YT.Player(iframe, {
      events: {
        onStateChange: (event) => {
          win.clearInterval(timer);
          if (stopped) return;
          if (event.data === YT.PlayerState.PLAYING) timer = win.setInterval(poll, 1000);
          else if (event.data === YT.PlayerState.ENDED) report(segment.end);
          else poll();
        },
      },
    });
  }).catch(() => {});
  return () => {
    stopped = true;
    win.clearInterval(timer);
  };
}
