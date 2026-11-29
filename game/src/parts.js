// parts.js — spawners for every buildable part in SPANSMITH.
// Each spawner adds verlet points + constraints to the world and returns them.

import { makePoint, makeConstraint, addPoint, addConstraint } from './physics.js';

export const MATERIALS = {
  wood:  { color: '#b08954', dark: '#7d5a2e', maxStrain: 0.22, stiff: 1.0, width: 7 },
  steel: { color: '#7e93a8', dark: '#4c5e70', maxStrain: 0.12, stiff: 1.0, width: 5 },
  rope:  { color: '#d8c49a', dark: '#a68f5e', maxStrain: 0.38, stiff: 0.9, width: 3 },
};

function nearPoint(world, x, y, radius = 26) {
  let best = null, bd = radius;
  for (const p of world.points) {
    if (p.kind === 'ball' || p.kind === 'weight' || p.kind === 'wheel') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function joint(world, x, y) {
  return nearPoint(world, x, y) ?? addPoint(world, makePoint(x, y, { r: 6, kind: 'joint' }));
}

// A beam / plank / rope between two drag endpoints. Snaps to nearby joints.
export function spawnBeam(world, x1, y1, x2, y2, mat = 'wood') {
  const m = MATERIALS[mat] ?? MATERIALS.wood;
  const a = joint(world, x1, y1);
  const b = joint(world, x2, y2);
  if (a === b) return null;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 18) return null;
  const kind = mat === 'rope' ? 'rope' : 'beam';
  const c = makeConstraint(a, b, {
    kind, mat, maxStrain: m.maxStrain, stiff: m.stiff,
    color: m.color, width: m.width,
  });
  addConstraint(world, c);
  return c;
}

export function spawnPlank(world, x1, y1, x2, y2) {
  // Plank: lighter, wider, snaps sooner — cheap spanning, risky under load.
  const a = joint(world, x1, y1);
  const b = joint(world, x2, y2);
  if (a === b) return null;
  if (Math.hypot(b.x - a.x, b.y - a.y) < 18) return null;
  const c = makeConstraint(a, b, {
    kind: 'plank', mat: 'wood', maxStrain: 0.16, stiff: 0.9,
    color: '#c9a35f', width: 10,
  });
  addConstraint(world, c);
  return c;
}

export function spawnRope(world, x1, y1, x2, y2) {
  return spawnBeam(world, x1, y1, x2, y2, 'rope');
}

// A wheel: one heavy point with a big radius that rolls on the ground.
export function spawnWheel(world, x, y) {
  const p = addPoint(world, makePoint(x, y, { r: 16, mass: 1.4, kind: 'wheel', color: '#2e3440' }));
  return p;
}

// A bouncy ball, for knocking things over.
export function spawnBall(world, x, y) {
  const p = addPoint(world, makePoint(x, y, { r: 12, mass: 0.9, kind: 'ball', color: '#e05252' }));
  return p;
}

// A dead weight: heavy, small, the tower test's worst enemy.
export function spawnWeight(world, x, y) {
  const p = addPoint(world, makePoint(x, y, { r: 14, mass: 4.5, kind: 'weight', color: '#3d4a5c' }));
  return p;
}

// Wrecking ball: heavy ball hanging from a rope pinned to a sky anchor.
export function spawnWreckingBall(world, x, y) {
  const anchor = addPoint(world, makePoint(x, Math.max(60, y - 170), { pin: true, r: 5, kind: 'anchor' }));
  const ball = addPoint(world, makePoint(x, y, { r: 20, mass: 6, kind: 'weight', color: '#232a35' }));
  const rope = makeConstraint(anchor, ball, {
    kind: 'rope', mat: 'rope', maxStrain: 0.5, stiff: 1,
    color: '#d8c49a', width: 3,
  });
  addConstraint(world, rope);
  // Give it a swing so it arrives with momentum.
  ball.ox = ball.x - 260 * (1 / 60);
  return { anchor, ball, rope };
}

// The test cart: two wheels + a body, driven right while testing.
export function spawnCart(world, x, y) {
  const w1 = addPoint(world, makePoint(x, y, { r: 15, mass: 1.6, kind: 'wheel', color: '#2e3440' }));
  const w2 = addPoint(world, makePoint(x + 64, y, { r: 15, mass: 1.6, kind: 'wheel', color: '#2e3440' }));
  const body = addPoint(world, makePoint(x + 32, y - 26, { r: 9, mass: 1.2, kind: 'joint', color: '#e8a33d' }));
  for (const [a, b] of [[w1, w2], [w1, body], [w2, body]]) {
    addConstraint(world, makeConstraint(a, b, {
      kind: 'strut', mat: 'steel', maxStrain: 0.3, stiff: 1, color: '#e8a33d', width: 5,
    }));
  }
  return { w1, w2, body, motor: true };
}

export function eraseAt(world, x, y, radius = 30) {
  let removed = 0;
  world.cons = world.cons.filter((c) => {
    const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
    const hit = Math.hypot(mx - x, my - y) < radius;
    if (hit) removed++;
    return !hit;
  });
  // Drop orphan joints (not pinned, no constraints left) near the cursor.
  const used = new Set();
  for (const c of world.cons) { used.add(c.a); used.add(c.b); }
  world.points = world.points.filter((p) => {
    if (p.pin || used.has(p) || p.kind === 'ball' || p.kind === 'weight' || p.kind === 'wheel') return true;
    if (Math.hypot(p.x - x, p.y - y) < radius) { removed++; return false; }
    return true;
  });
  // Erase loose balls / weights / wheels under the cursor.
  world.points = world.points.filter((p) => {
    if ((p.kind === 'ball' || p.kind === 'weight' || p.kind === 'wheel') &&
        Math.hypot(p.x - x, p.y - y) < radius + p.r) { removed++; return false; }
    return true;
  });
  return removed;
}

export function clearDynamic(world) {
  world.points = world.points.filter((p) => p.pin);
  world.cons = [];
  world.particles = [];
  world.breaks = 0;
}
