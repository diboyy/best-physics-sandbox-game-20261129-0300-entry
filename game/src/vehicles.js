// vehicles.js — SPANSMITH v4 vehicles, from scratch.
// Three drivable machines, all built from the same verlet points:
// the Motor Cart (two motor wheels + a chassis, throttle drives it),
// the Hovercraft (NEW in v4: lift pads hover it over gaps, a rear fan
// pushes it, wind shoves it around — it floats, it never falls in),
// and the Rocket (thruster points lift it, with a flame trail).
// driveVehicle spins motor wheels, fires thrusters and lifts hover pads.

import { makePoint, makeStrut, addPoint, addStrut, puffFlame, strutContact } from './engine.js';
import { spawnWheel, spawnFlag } from './parts.js';

export { spawnFlag };

// Two motor wheels joined to a chassis bar. `throttle` -1..1.
export function buildMotorCart(w, x, y) {
  const w1 = spawnWheel(w, x, y, true);
  const w2 = spawnWheel(w, x + 64, y, true);
  const b1 = addPoint(w, makePoint(x + 8, y - 26, { kind: 'joint', r: 6, color: '#e8a33d' }));
  const b2 = addPoint(w, makePoint(x + 56, y - 26, { kind: 'joint', r: 6, color: '#e8a33d' }));
  for (const [a, b] of [[w1, b1], [w2, b2], [b1, b2], [w1, w2], [w1, b2], [w2, b1]]) {
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'steel', limit: 0.12, color: '#9aa4ad', width: 5 }));
  }
  return { kind: 'cart', wheels: [w1, w2], body: b1, thrusters: [], liftPads: [] };
}

// A bigger 4-wheel rover for long crossings.
export function buildRover(w, x, y) {
  const cart = buildMotorCart(w, x, y);
  const w3 = spawnWheel(w, x + 96, y, true);
  const b3 = addPoint(w, makePoint(x + 88, y - 26, { kind: 'joint', r: 6, color: '#e8a33d' }));
  addStrut(w, makeStrut(cart.wheels[1], w3, { kind: 'beam', mat: 'steel', limit: 0.12, color: '#9aa4ad', width: 5 }));
  addStrut(w, makeStrut(cart.body, b3, { kind: 'beam', mat: 'steel', limit: 0.12, color: '#9aa4ad', width: 5 }));
  addStrut(w, makeStrut(w3, b3, { kind: 'beam', mat: 'steel', limit: 0.12, color: '#9aa4ad', width: 5 }));
  cart.wheels.push(w3);
  cart.kind = 'rover';
  return cart;
}

// Hovercraft: a flat hull with two lift pads underneath. The pads push
// the hull up whenever they are near a surface, so it skims over gaps
// and water instead of falling in; the rear fan drives it forward.
// Wind is its enemy: a strong gust can shove it off course.
export function buildHovercraft(w, x, y) {
  const hull1 = addPoint(w, makePoint(x, y, { kind: 'joint', r: 7, color: '#3d8fd8' }));
  const hull2 = addPoint(w, makePoint(x + 72, y, { kind: 'joint', r: 7, color: '#3d8fd8' }));
  const pad1 = addPoint(w, makePoint(x + 10, y + 16, { kind: 'wheel', r: 11, mass: 0.8, color: '#7ec8f0', lift: 1 }));
  const pad2 = addPoint(w, makePoint(x + 62, y + 16, { kind: 'wheel', r: 11, mass: 0.8, color: '#7ec8f0', lift: 1 }));
  const fan = addPoint(w, makePoint(x + 76, y - 10, { kind: 'fan', r: 9, mass: 0.6, color: '#ffd23d' }));
  for (const [a, b] of [[hull1, hull2], [hull1, pad1], [hull2, pad2], [pad1, pad2], [hull2, fan], [hull1, fan]]) {
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'steel', limit: 0.14, color: '#7ec8f0', width: 5 }));
  }
  return { kind: 'hover', wheels: [], body: hull1, thrusters: [fan], liftPads: [pad1, pad2], fan };
}

// A rocket: body bar + two thruster points at the base.
export function buildRocket(w, x, y) {
  const top = addPoint(w, makePoint(x, y - 34, { kind: 'joint', r: 7, color: '#e05252' }));
  const mid = addPoint(w, makePoint(x, y, { kind: 'joint', r: 7, color: '#e05252' }));
  const t1 = addPoint(w, makePoint(x - 10, y + 12, { kind: 'thruster', r: 8, mass: 0.9, color: '#ff7a2d', thrust: 1 }));
  const t2 = addPoint(w, makePoint(x + 10, y + 12, { kind: 'thruster', r: 8, mass: 0.9, color: '#ff7a2d', thrust: 1 }));
  for (const [a, b] of [[top, mid], [mid, t1], [mid, t2], [t1, t2], [top, t1], [top, t2]]) {
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'steel', limit: 0.16, color: '#e05252', width: 5 }));
  }
  return { kind: 'rocket', wheels: [], body: mid, thrusters: [t1, t2], liftPads: [] };
}

// Drive any vehicle. Motor wheels roll along whatever they touch;
// thrusters push up; hover pads lift the hull off the ground.
export function driveVehicle(w, vehicle, throttle) {
  if (!vehicle || throttle === 0) return;
  const dir = throttle > 0 ? 1 : -1;
  for (const wheel of vehicle.wheels || []) {
    if (!wheel.motor) continue;
    const touching = strutContact(w, wheel) || wheel.y + wheel.r >= w.ground(wheel.x) - 2;
    if (!touching) continue;
    // Roll: push the wheel's previous position back so verlet moves it on.
    wheel.px -= dir * 2.4;
    wheel.py -= 0.4;
  }
  for (const t of vehicle.thrusters || []) {
    // Thrusters fire upward (against gravity) and push forward a little.
    const up = w.gravity.gy >= 0 ? -1 : 1;
    t.py -= up * 3.2 * Math.abs(throttle);
    t.px -= dir * 1.2 * Math.abs(throttle);
    puffFlame(w, t.x, t.y - up * 10, -dir * 0.4, -up, true);
  }
  for (const pad of vehicle.liftPads || []) {
    // Lift: hover a fixed height above the ground or a deck.
    const floorY = w.ground(pad.x);
    const gap = floorY - (pad.y + pad.r);
    if (gap > 0 && gap < 46) {
      const lift = (1 - gap / 46) * 3.4;
      pad.py += lift * (w.gravity.gy >= 0 ? 1 : -1);
      if (Math.random() < 0.3) puffFlame(w, pad.x, pad.y + 8, 0, 1, false);
    }
    // The fan pushes the whole craft forward.
    pad.px -= dir * 1.6;
  }
}
