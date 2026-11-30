// parts.js — SPANSMITH v4 spawn helpers: every placeable part is built
// here so tools, presets and scenes all speak the same language.
// Materials for struts: wood (snaps easy, burns), steel (strong),
// rope (pulls only), plank (light wood).

import { makePoint, makeStrut, addPoint, addStrut } from './engine.js';

export const MATS = {
  wood: { limit: 0.22, color: '#b08954', width: 7 },
  steel: { limit: 0.08, color: '#9aa4ad', width: 6 },
  rope: { limit: 0.45, color: '#d8c08a', width: 3 },
  plank: { limit: 0.3, color: '#c89a5e', width: 10 },
};

export function spawnJoint(w, x, y, opts = {}) {
  return addPoint(w, makePoint(x, y, { kind: 'joint', r: 6, ...opts }));
}

export function spawnBeam(w, x1, y1, x2, y2, mat = 'wood') {
  const m = MATS[mat] || MATS.wood;
  const a = spawnJoint(w, x1, y1);
  const b = spawnJoint(w, x2, y2);
  addStrut(w, makeStrut(a, b, {
    kind: mat === 'rope' ? 'rope' : 'beam', mat,
    limit: m.limit, color: m.color, width: m.width,
  }));
  return { a, b };
}

// A framed box (two joints + cross braces) — the workhorse of towers.
export function spawnFrame(w, x, y, size, mat = 'wood') {
  const m = MATS[mat] || MATS.wood;
  const p1 = spawnJoint(w, x, y);
  const p2 = spawnJoint(w, x + size, y);
  const p3 = spawnJoint(w, x, y - size);
  const p4 = spawnJoint(w, x + size, y - size);
  for (const [a, b] of [[p1, p2], [p3, p4], [p1, p3], [p2, p4], [p1, p4], [p2, p3]]) {
    addStrut(w, makeStrut(a, b, {
      kind: 'beam', mat, limit: m.limit, color: m.color, width: m.width,
    }));
  }
  return [p1, p2, p3, p4];
}

export function spawnWheel(w, x, y, motor = false) {
  return addPoint(w, makePoint(x, y, {
    kind: 'wheel', r: 14, mass: 1.4,
    color: motor ? '#e8a33d' : '#5a5a5a', motor,
  }));
}

export function spawnBall(w, x, y) {
  return addPoint(w, makePoint(x, y, { kind: 'ball', r: 12, mass: 1.6, color: '#d84a4a' }));
}

export function spawnWeight(w, x, y) {
  return addPoint(w, makePoint(x, y, { kind: 'weight', r: 16, mass: 4, color: '#3a3a3a' }));
}

export function spawnBomb(w, x, y) {
  return addPoint(w, makePoint(x, y, { kind: 'bomb', r: 11, mass: 1.2, color: '#1c1c1c' }));
}

export function spawnFan(w, x, y) {
  return addPoint(w, makePoint(x, y, { kind: 'fan', r: 12, mass: 2, color: '#3d8fd8' }));
}

export function spawnFlag(w, x, y) {
  return addPoint(w, makePoint(x, y, { kind: 'flag', r: 8, mass: 1, color: '#ffd23d' }));
}
