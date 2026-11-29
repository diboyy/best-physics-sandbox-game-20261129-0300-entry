// levels.js — the three challenges + free play, and their win checks.

import { makePoint, addPoint, makeConstraint, addConstraint } from './physics.js';
import { spawnBeam, spawnCart, spawnWeight, spawnBall } from './parts.js';

export const LEVELS = [
  { id: 'free',   label: 'Free Play',   desc: 'Build anything. No timer, no fail.' },
  { id: 'gap',    label: 'Span the Gap', desc: 'Bridge the 340px gap — hold the cart crossing.' },
  { id: 'tower',  label: 'Hold the Load', desc: 'Build a tower, then survive 3 stacked weights.' },
  { id: 'quake',  label: 'Quake Test',  desc: 'Build tall, then survive a 4-second quake.' },
];

export function makeAnchors(world) {
  // Pinned cliff-edge anchors the player builds from.
  const anchors = [];
  for (const [x, y] of [[470, 620], [810, 620], [120, 620], [1160, 620], [640, 620]]) {
    if (x === 640) continue; // pit floor has no anchor
    anchors.push(addPoint(world, makePoint(x, y, { pin: true, r: 7, kind: 'anchor', color: '#e8a33d' })));
  }
  return anchors;
}

// --- challenge builders (deterministic demo scenes for ?shot= too) ---

export function challengeGap(world) {
  // A triangulated wooden bridge across the gap, cart already rolling on it.
  // Deck ends ARE the cliff anchors (no orphan joints); every panel is
  // X-braced in wood so the truss cannot rack into a parallelogram.
  const anchorL = world.points.find((p) => p.pin && p.x === 470 && p.y === 620);
  const anchorR = world.points.find((p) => p.pin && p.x === 810 && p.y === 620);
  const deck = [anchorL];
  for (let i = 1; i <= 5; i++) {
    const x = 470 + i * (340 / 6);
    deck.push(addPoint(world, makePoint(x, 620, { r: 6, kind: 'joint' })));
  }
  deck.push(anchorR);
  for (let i = 0; i < 6; i++) spawnBeam(world, deck[i].x, deck[i].y, deck[i + 1].x, deck[i + 1].y, 'wood');
  // Bottom chord + verticals + wood X-braces UNDER the deck: the truss
  // that makes it hold, kept clear of the cart's roadway above the deck.
  // Chord points sit mid-gap (x 527..753): at the cliff faces the
  // heightfield ground would shove an under-deck point up onto the cliff.
  const bot = [];
  for (let i = 0; i <= 2; i++) {
    const x = 470 + (i + 1) * (340 / 4);
    bot.push(addPoint(world, makePoint(x, 620 + 64, { r: 6, kind: 'joint' })));
  }
  for (let i = 0; i < 2; i++) spawnBeam(world, bot[i].x, bot[i].y, bot[i + 1].x, bot[i + 1].y, 'wood');
  for (let i = 0; i <= 2; i++) spawnBeam(world, deck[i * 2 + 1].x, deck[i * 2 + 1].y, bot[i].x, bot[i].y, 'wood');
  // X-braces in each bay + end diagonals tying the chord to the anchors.
  spawnBeam(world, deck[1].x, deck[1].y, bot[1].x, bot[1].y, 'wood');
  spawnBeam(world, deck[3].x, deck[3].y, bot[0].x, bot[0].y, 'wood');
  spawnBeam(world, deck[3].x, deck[3].y, bot[2].x, bot[2].y, 'wood');
  spawnBeam(world, deck[5].x, deck[5].y, bot[1].x, bot[1].y, 'wood');
  spawnBeam(world, deck[0].x, deck[0].y, bot[0].x, bot[0].y, 'wood');
  spawnBeam(world, deck[6].x, deck[6].y, bot[2].x, bot[2].y, 'wood');
  const cart = spawnCart(world, 500, 604);
  return { cart };
}

export function challengeTower(world) {
  // A steel-framed tower on the left cliff, weights stacked on top.
  const base = 300, top = 620 - 190;
  const pts = [];
  for (let r = 0; r < 4; r++) {
    const y = 620 - r * 48;
    const a = addPoint(world, makePoint(base - 42, y, { r: 6, kind: 'joint' }));
    const b = addPoint(world, makePoint(base + 42, y, { r: 6, kind: 'joint' }));
    pts.push([a, b]);
    spawnBeam(world, a.x, a.y, b.x, b.y, 'wood');
    if (r > 0) {
      spawnBeam(world, pts[r - 1][0].x, pts[r - 1][0].y, a.x, a.y, 'wood');
      spawnBeam(world, pts[r - 1][1].x, pts[r - 1][1].y, b.x, b.y, 'wood');
      spawnBeam(world, pts[r - 1][0].x, pts[r - 1][0].y, b.x, b.y, 'rope');
      spawnBeam(world, pts[r - 1][1].x, pts[r - 1][1].y, a.x, a.y, 'rope');
    }
  }
  spawnWeight(world, base, top - 24);
  spawnWeight(world, base - 20, top - 52);
  spawnBall(world, base + 90, 500);
  return { towerTop: top };
}

export function challengeQuake(world) {
  // A tall narrow tower on the left cliff, mid-shake, already leaning.
  const x0 = 300;
  const pts = [];
  for (let r = 0; r < 6; r++) {
    const y = 620 - r * 42;
    const a = addPoint(world, makePoint(x0 - 34, y, { r: 6, kind: 'joint' }));
    const b = addPoint(world, makePoint(x0 + 34, y, { r: 6, kind: 'joint' }));
    pts.push([a, b]);
    spawnBeam(world, a.x, a.y, b.x, b.y, 'wood');
    if (r > 0) {
      spawnBeam(world, pts[r - 1][0].x, pts[r - 1][0].y, a.x, a.y, 'wood');
      spawnBeam(world, pts[r - 1][1].x, pts[r - 1][1].y, b.x, b.y, 'wood');
      spawnBeam(world, pts[r - 1][0].x, pts[r - 1][0].y, b.x, b.y, 'rope');
      spawnBeam(world, pts[r - 1][1].x, pts[r - 1][1].y, a.x, a.y, 'rope');
    }
  }
  // Lean it: shove the top sideways so the quake shot reads mid-collapse.
  for (const p of world.points) if (!p.pin) p.x += (620 - p.y) * 0.06;
  spawnWeight(world, x0, 620 - 6 * 42 - 20);
  return { towerTop: 620 - 6 * 42 };
}

// --- goal checks ---

export function checkGoal(state) {
  const { level, world, cart, testTimer } = state;
  if (level === 'gap' && cart) {
    // Cart crossed: both wheels past the far cliff edge.
    if (cart.w2.x > 830 && cart.w2.y < 640) return { won: true, stars: world.breaks === 0 ? 3 : 2, text: 'CART CROSSED! Bridge held!' };
    if (testTimer > 14) return { won: false, stars: 0, text: 'Cart fell — rebuild and try again!' };
  }
  if (level === 'tower') {
    if (testTimer > 6) {
      const standing = world.points.filter((p) => !p.pin && p.y < 560 && p.x > 200 && p.x < 420).length;
      if (world.breaks === 0 && standing >= 4) return { won: true, stars: 3, text: 'TOWER HELD THE LOAD! ★★★' };
      if (standing >= 2) return { won: true, stars: 1, text: 'Tower survived — barely! ★' };
      return { won: false, stars: 0, text: 'Tower collapsed under the load!' };
    }
  }
  if (level === 'quake') {
    if (testTimer > 5) {
      const standing = world.points.filter((p) => !p.pin && p.y < 500).length;
      if (standing >= 6) return { won: true, stars: 3, text: 'QUAKE SURVIVED! ★★★' };
      if (standing >= 3) return { won: true, stars: 1, text: 'Still standing — barely! ★' };
      return { won: false, stars: 0, text: 'The quake flattened it!' };
    }
  }
  return null;
}

export function buildDemoScene(world, shot) {
  makeAnchors(world);
  if (shot === 'collapse') {
    // Tower + wrecking ball impact: break two braces, let it fold.
    const r = challengeTower(world);
    const braces = world.cons.filter((c) => c.kind === 'rope').slice(0, 2);
    for (const c of braces) c.broken = true;
    world.cons = world.cons.filter((c) => !c.broken);
    const ball = spawnBall(world, 180, 380);
    ball.ox = ball.x - 420 * (1 / 60);
    return { demo: 'collapse', ...r };
  }
  if (shot === 'quake') {
    const r = challengeQuake(world);
    world.shake = 0.7;
    return { demo: 'quake', ...r };
  }
  // Default / 'bridge': the gap bridge with the cart on it.
  const r = challengeGap(world);
  return { demo: 'bridge', ...r };
}
