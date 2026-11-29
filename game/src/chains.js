// chains.js — the chain-reaction combo tracker of SPANSMITH v3.
// A chain reaction is a run of linked events: fire lights powder,
// powder explodes, the blast lights oil, oil fire lights the next keg.
// Every explosion / ignition the sand layer reports is fed here with its
// position and time; events close together in time (1.5 s) and space
// (320 px) extend the same chain, and each step pays more points than
// the last (25 × step). The tracker keeps the live popup list the
// renderer draws — a big "CHAIN x6! +150" banner over the blast — so a
// cascade is legible in a screenshot, not just in the score.

export function createChainTracker() {
  return {
    chain: 0,          // current chain length
    best: 0,           // best chain this scene
    lastAt: -10,       // sim time of the last counted event
    lastX: 0, lastY: 0,
    score: 0,          // points earned from chains
    popups: [],        // { text, sub, x, y, life, big }
  };
}

// Register one cascade event. Events arriving within 0.05 s of the
// previous one are the same blast wave, not a new chain step — a powder
// keg is dozens of cells, and counting each one would read "CHAIN x118".
// Returns the chain length after the event.
export function chainEvent(tracker, kind, x, y, now) {
  if (tracker.chain > 0 && now - tracker.lastAt < 0.05) return tracker.chain;
  const near = Math.hypot(x - tracker.lastX, y - tracker.lastY) < 320;
  const soon = now - tracker.lastAt < 1.5;
  if (near && soon && tracker.chain > 0) {
    tracker.chain += 1;
  } else {
    tracker.chain = 1;
  }
  tracker.lastAt = now;
  tracker.lastX = x; tracker.lastY = y;
  const pts = 25 * tracker.chain;
  tracker.score += pts;
  tracker.best = Math.max(tracker.best, tracker.chain);
  const label = kind === 'explode' ? 'BOOM' : kind === 'ignite' ? 'IGNITE' : 'CHAIN';
  tracker.popups.push({
    text: tracker.chain > 1 ? `CHAIN x${tracker.chain}!` : `${label}!`,
    sub: `+${pts} pts`,
    x, y: Math.max(150, y - 30),
    life: 1.4,
    big: tracker.chain >= 3,
  });
  if (tracker.popups.length > 6) tracker.popups.shift();
  return tracker.chain;
}

// A snap (beam breaking) can extend a chain too, at a smaller reward.
export function chainSnap(tracker, x, y, now) {
  if (now - tracker.lastAt < 1.5 && Math.hypot(x - tracker.lastX, y - tracker.lastY) < 320 && tracker.chain > 0) {
    tracker.chain += 1;
    tracker.lastAt = now;
    tracker.lastX = x; tracker.lastY = y;
    const pts = 10 * tracker.chain;
    tracker.score += pts;
    tracker.best = Math.max(tracker.best, tracker.chain);
    tracker.popups.push({ text: `CHAIN x${tracker.chain}!`, sub: `+${pts} pts`, x, y: Math.max(150, y - 30), life: 1.2, big: tracker.chain >= 3 });
    if (tracker.popups.length > 6) tracker.popups.shift();
  }
  return tracker.chain;
}

export function stepChains(tracker, dt = 1 / 60) {
  for (const p of tracker.popups) {
    p.life -= dt;
    p.y -= 18 * dt;
  }
  tracker.popups = tracker.popups.filter((p) => p.life > 0);
  // A chain goes cold after 1.5 s without an event.
  if (tracker.chain > 0 && tracker.lastAt >= 0 && tracker.popups.length === 0) {
    // kept simple: the chain resets on the next distant event
  }
}

export function resetChains(tracker) {
  tracker.chain = 0;
  tracker.lastAt = -10;
  tracker.popups = [];
}
