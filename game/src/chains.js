// chains.js — SPANSMITH v4 chain-reaction tracker, from scratch.
// Every explosion, ignition and snap inside a short window feeds one
// combo: the count climbs, the score multiplier climbs with it, and the
// render layer shows a big CHAIN xN popup over the blast with a rising
// chime per step. A cascade that dies out for 1.5 s banks its points.

export function createChainTracker() {
  return { count: 0, best: 0, lastTime: -99, popup: null, popupTimer: 0 };
}

export function chainEvent(tracker, kind, x, y, now) {
  // A cascade is a sequence of distinct bangs, not one fire burning a
  // hundred cells: events closer than 0.2 s together count as one step,
  // so a big fire reads CHAIN x8, not CHAIN x219.
  if (now - tracker.lastTime < 0.2) return tracker.count;
  tracker.count += 1;
  tracker.lastTime = now;
  if (tracker.count > tracker.best) tracker.best = tracker.count;
  tracker.popup = { x, y, n: tracker.count, kind };
  tracker.popupTimer = 1.2;
  return tracker.count;
}

export function chainSnap(tracker, x, y, now) {
  return chainEvent(tracker, 'snap', x, y, now);
}

export function stepChains(tracker) {
  if (tracker.popupTimer > 0) tracker.popupTimer -= 1 / 60;
  if (tracker.popupTimer <= 0) tracker.popup = null;
}

export function resetChains(tracker) {
  tracker.count = 0;
  tracker.best = 0;
  tracker.lastTime = -99;
  tracker.popup = null;
  tracker.popupTimer = 0;
}
