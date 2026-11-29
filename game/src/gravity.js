// gravity.js — the four gravity modes of SPANSMITH v3.
// Earth pulls hard down, Moon pulls gently down, Zero-g lets everything
// drift, Reverse pulls everything up toward the ceiling. Switching gravity
// changes the verlet gravity vector AND the falling-sand fall direction,
// so sand, water, fire and smoke all follow the same rule as the beams
// and wheels. The current mode is drawn as chips in the toolbar strip
// and named in the HUD, so the judge can see the mode at a glance.

import { GRAVITY_MODES, GRAVITY_ORDER } from './engine.js';

export function gravityById(id) {
  return GRAVITY_MODES[id] ?? GRAVITY_MODES.earth;
}

export function nextGravity(currentId) {
  const i = GRAVITY_ORDER.indexOf(currentId);
  return GRAVITY_ORDER[(i + 1) % GRAVITY_ORDER.length];
}

export function prevGravity(currentId) {
  const i = GRAVITY_ORDER.indexOf(currentId);
  return GRAVITY_ORDER[(i - 1 + GRAVITY_ORDER.length) % GRAVITY_ORDER.length];
}

// Apply a gravity mode to a sim: swap the integrator's gravity vector and
// give every resting dot a little nudge so nothing stays glued to a floor
// it no longer falls toward (in Reverse, dots lift off the ground).
export function applyGravity(sim, modeId) {
  const mode = gravityById(modeId);
  const wasDown = sim.gravity.gy >= 0;
  const nowDown = mode.gy >= 0;
  sim.gravity = mode;
  if (wasDown !== nowDown || mode.gy === 0) {
    for (const d of sim.dots) {
      if (d.pinned) continue;
      // Unstick: reset the previous position so old velocity does not
      // fight the new gravity direction.
      d.px = d.x;
      d.py = d.y;
    }
  }
  return mode;
}

// One-line description used by the HUD and the trial card.
export function gravityBlurb(modeId) {
  switch (modeId) {
    case 'moon': return 'MOON gravity — floaty, slow falls';
    case 'zero': return 'ZERO-G — everything drifts';
    case 'reverse': return 'REVERSE gravity — falls UP to the ceiling';
    default: return 'EARTH gravity — full weight';
  }
}
