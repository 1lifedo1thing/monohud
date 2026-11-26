import { HOLOGRAM_TURN_MS } from '@monohud/hologram';

export const initialAngle = 135;
const cameraOffset = .7 * 180 / Math.PI;
export const frameFor = angle => (angle - cameraOffset) / 360 * HOLOGRAM_TURN_MS;
const listeners = new Set();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let time = frameFor(initialAngle);
let playing = !reduced.matches;
let previous;
let frame;

function publish() {
  for (const listener of listeners) listener();
}

function tick(now) {
  if (previous !== undefined) time += now - previous;
  previous = now;
  publish();
  if (listeners.size && playing && !document.hidden) frame = requestAnimationFrame(tick);
}

function restart() {
  cancelAnimationFrame(frame);
  previous = undefined;
  if (listeners.size && playing && !document.hidden) frame = requestAnimationFrame(tick);
  publish();
}

export function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) restart();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) restart();
  };
}

export const readTime = () => time;
export const isPlaying = () => playing;
export const readAngle = () => {
  const degrees = time / HOLOGRAM_TURN_MS * 360 + cameraOffset;
  // Let a manual move reach the far end of the range.
  return !playing && degrees >= 359.999999 && degrees <= 360.000001
    ? 360 : Math.round(((degrees % 360) + 360) % 360);
};

export function scrub(angle) {
  playing = false;
  time = frameFor(angle);
  restart();
}

export function togglePlayback() {
  playing = !playing;
  restart();
}

reduced.addEventListener('change', () => { playing = !reduced.matches; restart(); });
document.addEventListener('visibilitychange', restart);
restart();
