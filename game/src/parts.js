// parts.js — spawners for every buildable piece in SPANSMITH v3.
// Each spawner adds verlet dots + links to the sim and returns what it
// made. Drag endpoints snap to a nearby joint or anchor so structures
// connect instead of floating as orphan sticks. Materials: wood beams,
// steel bars, wide planks (two bars + cross struts so they cannot hinge),
// ropes (pull only), plus movers — wheels, motor wheels, balls, weights,
// wrecking balls and bombs.

import { makeDot, makeLink, addDot, addLink, blast } from './engine.js';
import { spawnMotorWheel } from './vehicles.js';

export const MATS = {
  wood:  { color: '#b08954', dark: '#7d5a2e', limit: 0.22, stiff: 1.0, width: 7 },
  steel: { color: '#7e93a8', dark: '#4c5e70', limit: 0.12, stiff: 1.0, width: 5 },
  rope:  { color: '#d8c49a', dark: '#a68f5e', limit: 0.38, stiff: 0.9, width: 3 },
  plank: { color: '#c9a35f', dark: '#8a6f3c', limit: 0.26, stiff: 1.0, width: 12 },
};

// Nearest usable dot within reach (movers are never joints).
function nearDot(sim, x, y, reach = 26) {
  let best = null, bd = reach;
  for (const d of sim.dots) {
    if (d.kind === 'ball' || d.kind === 'weight' || d.kind === 'wheel' || d.kind === 'bomb') continue;
    const dist = Math.hypot(d.x - x, d.y - y);
    if (dist < bd) { bd = dist; best = d; }
  }
  return best;
}

function joint(sim, x, y) {
  return nearDot(sim, x, y) ?? addDot(sim, makeDot(x, y, { r: 6, kind: 'joint' }));
}

// A beam / plank / rope / steel bar between two drag endpoints.
export function spawnBar(sim, x1, y1, x2, y2, mat = 'wood') {
  const m = MATS[mat] ?? MATS.wood;
  const a = joint(sim, x1, y1);
  const b = joint(sim, x2, y2);
  if (a === b) return null;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 18) return null;
  const kind = mat === 'rope' ? 'rope' : 'beam';
  const link = makeLink(a, b, {
    kind, mat, limit: m.limit, stiff: m.stiff, color: m.color, width: m.width,
  });
  addLink(sim, link);
  return link;
}

// A plank is a bar plus a parallel sister bar, so it reads as a wide
// board and resists twisting where a single beam would hinge.
export function spawnPlank(sim, x1, y1, x2, y2) {
  const first = spawnBar(sim, x1, y1, x2, y2, 'plank');
  if (!first) return null;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * 6, ny = (dx / len) * 6;
  const second = spawnBar(sim, x1 + nx, y1 + ny, x2 + nx, y2 + ny, 'plank');
  if (second) {
    addLink(sim, makeLink(first.a, second.b, { kind: 'strut', mat: 'plank', limit: 0.3, color: MATS.plank.dark, width: 3 }));
    addLink(sim, makeLink(first.b, second.a, { kind: 'strut', mat: 'plank', limit: 0.3, color: MATS.plank.dark, width: 3 }));
  }
  return first;
}

export function spawnWheel(sim, x, y) {
  return addDot(sim, makeDot(x, y, { r: 13, mass: 1.2, kind: 'wheel', color: '#2e3440' }));
}

export function spawnBall(sim, x, y) {
  return addDot(sim, makeDot(x, y, { r: 11, mass: 0.8, kind: 'ball', color: '#e05252' }));
}

export function spawnWeight(sim, x, y) {
  return addDot(sim, makeDot(x, y, { r: 15, mass: 4, kind: 'weight', color: '#3d4a5c' }));
}

// Wrecking ball: heavy ball on a rope from the click point, swinging.
export function spawnWrecker(sim, x, y) {
  const anchor = addDot(sim, makeDot(x, Math.max(100, y - 130), { pinned: true, r: 5, kind: 'anchor', color: '#e8a33d' }));
  const ball = addDot(sim, makeDot(x, y, { r: 17, mass: 5, kind: 'weight', color: '#232a35' }));
  addLink(sim, makeLink(anchor, ball, { kind: 'rope', mat: 'rope', limit: 0.5, color: MATS.rope.color, width: 3 }));
  return { anchor, ball };
}

// A bomb: a heavy ball that detonates on its first hard impact with the
// ground or a bar.
export function spawnBomb(sim, x, y) {
  const b = addDot(sim, makeDot(x, y, { r: 12, mass: 2, kind: 'bomb', color: '#1c1c22' }));
  b.fuse = 0;
  return b;
}

// A motor wheel the player drops: it spins itself whenever the player
// holds throttle (W/S), so even a wheel alone is a tiny vehicle.
export function spawnMotor(sim, x, y) {
  return spawnMotorWheel(sim, x, y);
}

// Remove every non-pinned dot and link within radius (eraser).
export function eraseAt(sim, x, y, radius = 34) {
  const dead = new Set();
  for (const d of sim.dots) {
    if (!d.pinned && Math.hypot(d.x - x, d.y - y) < radius) dead.add(d);
  }
  sim.dots = sim.dots.filter((d) => !dead.has(d));
  sim.links = sim.links.filter((c) => !dead.has(c.a) && !dead.has(c.b));
  return dead.size;
}

// Drop everything the player placed, keeping scene anchors and terrain.
export function clearPlayer(sim) {
  sim.dots = sim.dots.filter((d) => d.pinned);
  sim.links = [];
  sim.sparks = [];
}

export { blast };
