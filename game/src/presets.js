// presets.js — one-click preset builds for SPANSMITH v3.
// A preset drops a whole finished structure at once, so a scene is
// instantly full and dramatic: a tower, a bridge truss, a catapult, a
// rocket, a domino run, or a high sky bridge. Presets are how the staged
// screenshots get dense, and how a player starts a scene that already
// looks built instead of dumped. Every preset is built from the same
// spawners the player uses, so anything a preset makes the player could
// have built by hand.

import { makeDot, makeLink, addDot, addLink } from './engine.js';
import { MATS, spawnBar, spawnPlank } from './parts.js';
import { buildRocket, buildMotorCart, buildRover } from './vehicles.js';
import { paint, M } from './sand.js';

export const PRESETS = [
  { id: 'tower',    label: 'Tower',    key: 'F1', hint: 'X-braced tower' },
  { id: 'bridge',   label: 'Bridge',   key: 'F2', hint: 'Truss bridge' },
  { id: 'catapult', label: 'Catapult', key: 'F3', hint: 'Lever + counterweight' },
  { id: 'rocket',   label: 'Rocket',   key: 'F4', hint: 'Thruster rocket' },
  { id: 'domino',   label: 'Domino',   key: 'F5', hint: 'Toppling domino run' },
  { id: 'skybridge', label: 'Sky Bridge', key: 'F6', hint: 'High rope bridge' },
];

function wood(sim, p, q) {
  return addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'wood', limit: 0.22, color: MATS.wood.color, width: 7 }));
}
function steel(sim, p, q) {
  return addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'steel', limit: 0.12, color: MATS.steel.color, width: 5 }));
}

// A tower of X-braced boxes, levels sharing corner joints so the boxes
// cannot concertina flat. `levels` tall, centred on cx, base on the ground.
export function presetTower(sim, cx, levels = 3, half = 80) {
  const groundY = sim.ground(cx);
  let bl = addDot(sim, makeDot(cx - half, groundY, { r: 6, kind: 'joint' }));
  let br = addDot(sim, makeDot(cx + half, groundY, { r: 6, kind: 'joint' }));
  for (let level = 0; level < levels; level++) {
    const yTop = groundY - (level + 1) * 80;
    const inset = (level + 1) * 12;
    const tl = addDot(sim, makeDot(cx - half + inset, yTop, { r: 6, kind: 'joint' }));
    const tr = addDot(sim, makeDot(cx + half - inset, yTop, { r: 6, kind: 'joint' }));
    wood(sim, bl, br); wood(sim, tl, tr); wood(sim, bl, tl); wood(sim, br, tr);
    steel(sim, bl, tr); steel(sim, br, tl); // the X that stops racking
    bl = tl; br = tr;
  }
  return { top: bl };
}

// A truss bridge between two x positions at deck height: deck joints,
// an under-deck chord and both diagonals of every bay.
export function presetBridge(sim, x1, x2, deckY = 620) {
  const span = x2 - x1;
  const bays = 6;
  const deck = [];
  for (let i = 0; i <= bays; i++) {
    const x = x1 + (span * i) / bays;
    const onEdge = i === 0 || i === bays;
    deck.push(addDot(sim, makeDot(x, deckY, {
      r: 6, kind: 'joint', pinned: onEdge,
      color: onEdge ? '#e8a33d' : '#8a6b46',
    })));
  }
  for (let i = 0; i < bays; i++) wood(sim, deck[i], deck[i + 1]);
  const chord = [];
  for (let i = 0; i < 3; i++) {
    chord.push(addDot(sim, makeDot(x1 + span * (0.25 + i * 0.25), deckY + 64, { r: 6, kind: 'joint' })));
  }
  wood(sim, chord[0], chord[1]); wood(sim, chord[1], chord[2]);
  const pairs = [[1, 0], [3, 1], [5, 2], [1, 1], [3, 0], [3, 2], [5, 1]];
  for (const [di, ci] of pairs) wood(sim, deck[di], chord[ci]);
  wood(sim, deck[0], chord[0]); wood(sim, deck[6], chord[2]);
  return { deck };
}

// A catapult: a fulcrum post, a long lever arm pivoted on it, a heavy
// counterweight on the short end and a ball in the cup. Pull the arm
// back (or drop a weight on it) and the ball flies.
export function presetCatapult(sim, cx, groundY = 640) {
  const base1 = addDot(sim, makeDot(cx - 30, groundY, { r: 6, kind: 'joint' }));
  const base2 = addDot(sim, makeDot(cx + 30, groundY, { r: 6, kind: 'joint' }));
  const post = addDot(sim, makeDot(cx, groundY - 70, { r: 6, kind: 'joint' }));
  wood(sim, base1, post); wood(sim, base2, post); wood(sim, base1, base2);
  // The pivot is a PINNED joint: the arm is one rigid bar (armA–armB)
  // that can only rotate around it, like a real catapult.
  const pivot = addDot(sim, makeDot(cx, groundY - 70, { r: 6, kind: 'joint', pinned: true, color: '#e8a33d' }));
  const armA = addDot(sim, makeDot(cx - 90, groundY - 50, { r: 7, mass: 2, kind: 'joint', color: '#c9a35f' }));
  const armB = addDot(sim, makeDot(cx + 110, groundY - 96, { r: 7, mass: 1, kind: 'joint', color: '#c9a35f' }));
  addLink(sim, makeLink(armA, armB, { kind: 'beam', mat: 'wood', limit: 0.4, color: MATS.wood.color, width: 8 }));
  addLink(sim, makeLink(armA, pivot, { kind: 'beam', mat: 'wood', limit: 0.4, color: MATS.wood.color, width: 8 }));
  addLink(sim, makeLink(armB, pivot, { kind: 'beam', mat: 'wood', limit: 0.4, color: MATS.wood.color, width: 8 }));
  // Counterweight hanging off the short end.
  const cw = addDot(sim, makeDot(cx - 90, groundY - 20, { r: 15, mass: 5, kind: 'weight', color: '#3d4a5c' }));
  addLink(sim, makeLink(armA, cw, { kind: 'rope', mat: 'rope', limit: 0.5, color: MATS.rope.color, width: 3 }));
  // The ball in the cup.
  const ball = addDot(sim, makeDot(cx + 104, groundY - 112, { r: 11, mass: 0.8, kind: 'ball', color: '#e05252' }));
  return { armA, armB, ball, counterweight: cw };
}

// A domino run: a row of thin planks standing on the ground, each one
// leaning on the next. Tip the first and the whole run falls.
export function presetDomino(sim, x0, count = 12, gap = 34, groundY = 640) {
  const tops = [];
  for (let i = 0; i < count; i++) {
    const x = x0 + i * gap;
    const b = addDot(sim, makeDot(x, groundY, { r: 5, kind: 'joint' }));
    const t = addDot(sim, makeDot(x + 3, groundY - 46, { r: 5, kind: 'joint' }));
    addLink(sim, makeLink(b, t, { kind: 'beam', mat: 'wood', limit: 0.5, color: MATS.plank.color, width: 10 }));
    tops.push(t);
  }
  return { tops };
}

// A high rope bridge: two sagging ropes strung between two tall posts,
// with plank treads hung from them. It fills the upper half of the frame
// and sways when anything crosses it.
export function presetSkyBridge(sim, x1, x2, y = 210) {
  const postTop = (x) => addDot(sim, makeDot(x, y, { r: 6, kind: 'joint', pinned: true, color: '#e8a33d' }));
  const left = postTop(x1);
  const right = postTop(x2);
  const n = 9;
  const ropeDots = [];
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x2 - x1) * i) / n;
    // Gentle sag only, and every third dot is pinned to a support post:
    // a rope chain whose rest length equals its span can only hold its
    // height with infinite tension, so an unpinned rope bridge sags
    // until its ropes are stretched near snapping — the first version
    // draped all the way to the ground. Pinned supports keep it high
    // while the spans between them still sway.
    const sag = 12 * Math.sin((Math.PI * i) / n);
    const d = addDot(sim, makeDot(x, y + sag, {
      r: 5, kind: 'joint',
      pinned: i % 3 === 0,
      color: i % 3 === 0 ? '#e8a33d' : '#8a6b46',
    }));
    ropeDots.push(d);
  }
  for (let i = 0; i < n; i++) {
    addLink(sim, makeLink(ropeDots[i], ropeDots[i + 1], { kind: 'rope', mat: 'rope', limit: 0.5, color: MATS.rope.color, width: 3 }));
  }
  // Plank treads hanging below every second rope dot.
  for (let i = 1; i < n; i += 2) {
    const d = ropeDots[i];
    const tread = addDot(sim, makeDot(d.x, d.y + 26, { r: 5, kind: 'joint' }));
    addLink(sim, makeLink(d, tread, { kind: 'rope', mat: 'rope', limit: 0.5, color: MATS.rope.color, width: 3 }));
  }
  return { left, right, ropeDots };
}

// Build one preset at a sensible spot for the current scene. Returns a
// short description for the HUD, or null for an unknown preset id.
export function buildPreset(sim, grid, id, sceneId) {
  const gy = (x) => sim.ground(x);
  switch (id) {
    case 'tower': presetTower(sim, 640, 3); return 'Tower built — X-braced and ready to load!';
    case 'bridge': presetBridge(sim, 470, 810, 620); return 'Truss bridge built across the gap!';
    case 'catapult': presetCatapult(sim, 300, gy(300)); return 'Catapult built — drop a weight on the arm!';
    case 'rocket': buildRocket(sim, 640, gy(640) - 60); return 'Rocket built — hold W to fire the thrusters!';
    case 'domino': presetDomino(sim, 120, 14, 34, gy(200)); return 'Domino run built — tip the first one!';
    case 'skybridge': presetSkyBridge(sim, 220, 1060, 210); return 'Sky bridge strung — mind the sway!';
    default: return null;
  }
}

// One-click vehicles for the toolbar's vehicle buttons.
export function buildPresetVehicle(sim, id, x, y) {
  if (id === 'cart') return buildMotorCart(sim, x, y);
  if (id === 'rover') return buildRover(sim, x, y);
  if (id === 'rocket') return buildRocket(sim, x, y);
  return null;
}
