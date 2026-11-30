// presets.js — SPANSMITH v4 one-click structures, from scratch.
// A preset drops a whole finished build at once so every scene starts
// looking built: towers, bridges, catapults, rockets, domino runs, a
// sky bridge across the top of the frame, and (NEW in v4) a sky dock
// for the hovercraft and a crane that hangs a wrecking ball.

import { makePoint, makeStrut, addPoint, addStrut } from './engine.js';
import { paint, M } from './sand.js';
import { spawnFrame, spawnBall } from './parts.js';
import { buildRocket, buildHovercraft, buildMotorCart } from './vehicles.js';

export const PRESETS = [
  { id: 'tower', label: 'TOWER' },
  { id: 'bridge', label: 'BRIDGE' },
  { id: 'catapult', label: 'CATAPULT' },
  { id: 'rocket', label: 'ROCKET' },
  { id: 'domino', label: 'DOMINO' },
  { id: 'skybridge', label: 'SKY BRIDGE' },
  { id: 'skydock', label: 'SKY DOCK' },
  { id: 'crane', label: 'CRANE' },
];

export function presetTower(w, cx, levels = 3, baseY = 640) {
  for (let i = 0; i < levels; i++) {
    spawnFrame(w, cx - 30, baseY - i * 60, 60, i === 0 ? 'steel' : 'wood');
  }
}

export function presetBridge(w, x1, x2, y) {
  const n = 6;
  const step = (x2 - x1) / n;
  let prev = addPoint(w, makePoint(x1, y, { pinned: true, kind: 'anchor', r: 7, color: '#e8a33d' }));
  for (let i = 1; i < n; i++) {
    const p = addPoint(w, makePoint(x1 + step * i, y, { kind: 'joint', r: 6 }));
    addStrut(w, makeStrut(prev, p, { kind: 'beam', mat: 'wood', limit: 0.22, color: '#b08954', width: 7 }));
    prev = p;
  }
  const end = addPoint(w, makePoint(x2, y, { pinned: true, kind: 'anchor', r: 7, color: '#e8a33d' }));
  addStrut(w, makeStrut(prev, end, { kind: 'beam', mat: 'wood', limit: 0.22, color: '#b08954', width: 7 }));
  // Triangulate: a rope truss above the deck so it actually holds a cart.
  // The truss peak is pinned to the sky — an unpinned peak gets dragged
  // down by the deck and the whole bridge sags into a hammock.
  const top = addPoint(w, makePoint((x1 + x2) / 2, y - 70, { pinned: true, kind: 'anchor', r: 6, color: '#e8a33d' }));
  const deck = w.points.filter((p) => !p.pinned && p.kind === 'joint' && Math.abs(p.y - y) < 2 && p.x > x1 && p.x < x2);
  for (const p of deck) {
    addStrut(w, makeStrut(top, p, { kind: 'rope', mat: 'rope', limit: 0.45, color: '#d8c08a', width: 3 }));
  }
}

export function presetDomino(w, grid, x0 = 140, groundY = 640) {
  let x = x0;
  for (let i = 0; i < 8; i++) {
    const a = addPoint(w, makePoint(x, groundY, { kind: 'joint', r: 5 }));
    const b = addPoint(w, makePoint(x, groundY - 44, { kind: 'joint', r: 5 }));
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'plank', limit: 0.3, color: '#c89a5e', width: 9 }));
    x += 46;
  }
  // Powder trail after the dominoes, then an oil pool and two kegs,
  // all painted just above the ground line so they are visible.
  for (let x2 = 560; x2 < 700; x2 += 4) paint(grid, x2, groundY - 4, M.POWDER, 3, 90);
  for (let x2 = 740; x2 < 840; x2 += 4) paint(grid, x2, groundY - 4, M.OIL, 4, 90);
  const k1 = spawnBall(w, 900, 620); k1.r = 14; k1.color = '#6b4a8a';
  const k2 = spawnBall(w, 950, 620); k2.r = 14; k2.color = '#6b4a8a';
  return { kegs: [k1, k2] };
}

export function presetSkyBridge(w) {
  // Pinned at both ends AND the middle, so the span stays up in the sky
  // instead of collapsing into a diagonal rope.
  const xs = [120, 240, 355, 470, 585, 700, 815, 930, 1045, 1160];
  let prev = null;
  for (let i = 0; i < xs.length; i++) {
    const pinned = i === 0 || i === 4 || i === xs.length - 1;
    const p = addPoint(w, makePoint(xs[i], 220, pinned
      ? { pinned: true, kind: 'anchor', r: 7, color: '#e8a33d' }
      : { kind: 'joint', r: 6 }));
    if (prev) addStrut(w, makeStrut(prev, p, { kind: 'beam', mat: 'steel', limit: 0.08, color: '#9aa4ad', width: 6 }));
    prev = p;
  }
}

export function presetCatapult(w, x = 300) {
  const base1 = addPoint(w, makePoint(x, 640, { kind: 'joint', r: 6 }));
  const base2 = addPoint(w, makePoint(x + 90, 640, { kind: 'joint', r: 6 }));
  const arm = addPoint(w, makePoint(x + 45, 520, { kind: 'joint', r: 6 }));
  const tip = addPoint(w, makePoint(x + 130, 480, { kind: 'joint', r: 6 }));
  for (const [a, b] of [[base1, base2], [base1, arm], [base2, arm], [arm, tip]]) {
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'wood', limit: 0.22, color: '#b08954', width: 7 }));
  }
  const ball = spawnBall(w, x + 130, 460);
  return { ball };
}

export function presetSkyDock(w) {
  // Two floating dock pads held by ropes from the top of the frame,
  // with a hovercraft waiting on the ground below. Wind rocks them.
  const pads = [];
  for (const cx of [420, 860]) {
    const a = addPoint(w, makePoint(cx - 60, 300, { kind: 'joint', r: 6 }));
    const b = addPoint(w, makePoint(cx + 60, 300, { kind: 'joint', r: 6 }));
    const anchor = addPoint(w, makePoint(cx, 100, { pinned: true, kind: 'anchor', r: 7, color: '#e8a33d' }));
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'steel', limit: 0.08, color: '#9aa4ad', width: 8 }));
    addStrut(w, makeStrut(anchor, a, { kind: 'rope', mat: 'rope', limit: 0.45, color: '#d8c08a', width: 3 }));
    addStrut(w, makeStrut(anchor, b, { kind: 'rope', mat: 'rope', limit: 0.45, color: '#d8c08a', width: 3 }));
    pads.push({ a, b, cx });
  }
  return { pads };
}

export function presetCrane(w, x = 640) {
  const base = addPoint(w, makePoint(x, 640, { pinned: true, kind: 'anchor', r: 8, color: '#e8a33d' }));
  const top = addPoint(w, makePoint(x, 380, { kind: 'joint', r: 6 }));
  const jib = addPoint(w, makePoint(x + 170, 400, { kind: 'joint', r: 6 }));
  addStrut(w, makeStrut(base, top, { kind: 'beam', mat: 'steel', limit: 0.08, color: '#9aa4ad', width: 8 }));
  addStrut(w, makeStrut(top, jib, { kind: 'beam', mat: 'steel', limit: 0.08, color: '#9aa4ad', width: 6 }));
  const ball = spawnBall(w, x + 170, 520);
  ball.r = 18; ball.mass = 3;
  addStrut(w, makeStrut(jib, ball, { kind: 'rope', mat: 'rope', limit: 0.45, color: '#d8c08a', width: 3 }));
  return { ball };
}

export function buildPreset(w, grid, id, sceneId) {
  switch (id) {
    case 'tower': presetTower(w, 640, 3); return 'Tower dropped — reinforce it!';
    case 'bridge': presetBridge(w, 470, 810, 620); return 'Bridge dropped — drive across!';
    case 'catapult': presetCatapult(w, 300); return 'Catapult ready — fling it!';
    case 'rocket': buildRocket(w, 640, 500); return 'Rocket on the pad — throttle up!';
    case 'domino': presetDomino(w, grid); return 'Domino run set — tip the first one!';
    case 'skybridge': presetSkyBridge(w); return 'Sky bridge spans the frame!';
    case 'skydock': presetSkyDock(w); buildHovercraft(w, 640, 600); return 'Sky dock rigged — land the hovercraft!';
    case 'crane': presetCrane(w, 640); return 'Crane up — swing the wrecker!';
    default: return '';
  }
}
