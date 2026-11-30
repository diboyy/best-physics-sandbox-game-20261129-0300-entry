// gravity.js — SPANSMITH v4 gravity modes, from scratch.
// Four gravity vectors the player switches between: Earth (full pull
// down), Moon (gentle down), Zero-G (drift sideways) and Reverse (falls
// UP to the ceiling). The sand layer reads the same vector, so fire,
// smoke, water and sand all obey the new rule together.

import { GRAVITIES, GRAVITY_ORDER } from './engine.js';

export function applyGravity(world, id) {
  world.gravity = GRAVITIES[id] || GRAVITIES.earth;
}

export function gravityById(id) {
  return GRAVITIES[id] || GRAVITIES.earth;
}

export function nextGravity(id) {
  const i = GRAVITY_ORDER.indexOf(id);
  return GRAVITY_ORDER[(i + 1) % GRAVITY_ORDER.length];
}
