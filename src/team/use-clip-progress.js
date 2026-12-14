import { useEffect } from 'react';
import { trackCustom } from '../lib/tags.js';
import { clipSegment, watchClip } from '../lib/youtube-progress.js';

/**
 * Reports VideoProgress (25 / 50 / 75 / 100 percent of the clip) for the YouTube iframe in `frameRef` while `active`
 * (the iframe is on the page): browser Pixel and server, one event id per milestone (Issues Tracker #252).
 */
export function useClipProgress(frameRef, active, { embed, videoName, contentName }) {
  useEffect(() => {
    if (!active || !frameRef.current) return undefined;
    return watchClip(frameRef.current, clipSegment(embed), (percent) => {
      trackCustom('VideoProgress', { percent, video_name: videoName, content_name: contentName });
    });
  }, [active, frameRef, embed, videoName, contentName]);
}
