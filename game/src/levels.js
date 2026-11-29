// levels.js — the six scenes of SPANSMITH v2, their terrain, anchors,
// starter builds, trial goals and staged demo scenes for screenshots.
// Every scene is a different physics toy: a gap to span, a tower to load,
// a dam to hold back a flood, a castle to burn down, a volcano to survive,
// and a free sandbox to make a mess in.

import { makeDot, addDot, makeLink, addLink, paint, M } from './physics.js';
import { spawnBar, spawnPlank, spawnCart, spawnWeight, spawnBall, spawnWheel, MATS } from './parts.js';

export const SCENES = [
  { id: 'gap',     label: 'Bridge Gap',    desc: 'Span the 340px gap — hold the cart crossing.',        sky: ['#1c2a4a', '#0d1526'] },
  { id: 'tower',   label: 'Tower Siege',   desc: 'Build a tower, then survive 3 dropped weights.',     sky: ['#2a1c3a', '#120a1e'] },
  { id: 'dam',     label: 'Dam & Flood',   desc: 'Hold the flood back — keep the village dry.',        sky: ['#0f2a3a', '#081520'] },
  { id: 'castle',  label: 'Castle Burn',   desc: 'Burn the wooden castle to the ground.',              sky: ['#3a1c12', '#1e0a06'] },
  { id: 'volcano', label: 'Volcano',       desc: 'Meteor storm incoming — protect the hut!',           sky: ['#33161a', '#160808'] },
  { id: 'free',    label: 'Free Sandbox',  desc: 'No goal. Build, pour, burn, explode.',              sky: ['#1c2a1e', '#0a140c'] },
];

export function groundFor(sceneId) {
  if (sceneId === 'gap') {
    return (x) => (x < 470 || x > 810 ? 620 : 712);
  }
  if (sceneId === 'dam') {
    return (x) => (x < 540 ? 660 : x <= 600 ? 598 : 620);
  }
  if (sceneId === 'volcano') {
    return (x) => {
      if (x < 380 || x > 900) return 620;
      return 620 - 280 * (1 - Math.abs(x - 640) / 260);
    };
  }
  if (sceneId === 'free') {
    return (x) => 620 + 18 * Math.sin(x / 160);
  }
  return () => 620;
}

const ANCHOR_X = {
  gap: [120, 470, 810, 1160],
  tower: [200, 1080],
  dam: [540, 600, 120, 1160],
  castle: [200, 1080],
  volcano: [380, 900],
  free: [120, 640, 1160],
};

export function makeAnchors(sim, sceneId) {
  const ground = sim.ground;
  const list = [];
  for (const x of ANCHOR_X[sceneId] ?? ANCHOR_X.free) {
    list.push(addDot(sim, makeDot(x, ground(x), { pin: true, r: 7, kind: 'anchor', color: '#e8a33d' })));
  }
  return list;
}

// --- starter builds (what a fresh scene opens with) ---

function buildGapBridge(sim) {
  // Deck of 7 joints across the gap, under-deck chord with X-bracing in
  // every bay: triangles cannot rack into parallelograms, so the truss
  // holds its shape under the cart instead of folding flat.
  const anchors = sim.dots.filter((d) => d.fixed);
  const left = anchors.find((d) => d.x === 470);
  const right = anchors.find((d) => d.x === 810);
  const deck = [left];
  for (let i = 1; i <= 5; i++) {
    deck.push(addDot(sim, makeDot(470 + (i * 340) / 6, 620, { r: 6, kind: 'joint' })));
  }
  deck.push(right);
  for (let i = 0; i < 6; i++) spawnBar(sim, deck[i].x, deck[i].y, deck[i + 1].x, deck[i + 1].y, 'wood');
  const chord = [];
  for (let i = 0; i < 3; i++) {
    chord.push(addDot(sim, makeDot(555 + i * 85, 684, { r: 6, kind: 'joint' })));
  }
  spawnBar(sim, chord[0].x, chord[0].y, chord[1].x, chord[1].y, 'wood');
  spawnBar(sim, chord[1].x, chord[1].y, chord[2].x, chord[2].y, 'wood');
  // Verticals + both diagonals of each bay (the X that stops racking).
  const pairs = [[1, 0], [3, 1], [5, 2], [1, 1], [3, 0], [3, 2], [5, 1]];
  for (const [di, ci] of pairs) spawnBar(sim, deck[di].x, deck[di].y, chord[ci].x, chord[ci].y, 'wood');
  spawnBar(sim, deck[0].x, deck[0].y, chord[0].x, chord[0].y, 'wood');
  spawnBar(sim, deck[6].x, deck[6].y, chord[2].x, chord[2].y, 'wood');
  return { cart: spawnCart(sim, 500, 604) };
}

function buildTower(sim, cx = 640) {
  // Three X-braced boxes stacked, SHARING their corner joints between
  // levels: links are made directly between the dot objects (never by
  // coordinate lookup, which would silently spawn a second dot 12px away
  // and leave the boxes merely piled up, free to concertina flat).
  const half = 80;
  let bl = addDot(sim, makeDot(cx - half, 620, { r: 6, kind: 'joint' }));
  let br = addDot(sim, makeDot(cx + half, 620, { r: 6, kind: 'joint' }));
  for (let level = 0; level < 3; level++) {
    const yTop = 620 - (level + 1) * 80;
    const inset = (level + 1) * 12;
    const tl = addDot(sim, makeDot(cx - half + inset, yTop, { r: 6, kind: 'joint' }));
    const tr = addDot(sim, makeDot(cx + half - inset, yTop, { r: 6, kind: 'joint' }));
    const wood = (p, q) => addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'wood', limit: 0.22, color: MATS.wood.color, width: 7 }));
    const steel = (p, q) => addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'steel', limit: 0.12, color: MATS.steel.color, width: 5 }));
    wood(bl, br); wood(tl, tr); wood(bl, tl); wood(br, tr);
    steel(bl, tr); steel(br, tl); // the X that stops the box racking
    bl = tl; br = tr;
  }
  return {};
}

function buildCastle(sim, grid) {
  // Wooden castle: two towers and a wall, drawn as wood cells so fire can
  // really eat it, plus a beam gatehouse the player can knock down.
  // Two towers and a beam gatehouse. Deliberately NO connecting wall
  // between them: one continuous wood bed turns a single spark into a
  // screen-wide fireball (seen in the first cover captures) instead of
  // two towers burning. The trial lights both towers separately.
  for (let x = 300; x < 340; x += 8) {
    for (let y = 500; y < 620; y += 8) paint(grid, x, y, M.WOOD, 5);
  }
  for (let x = 940; x < 980; x += 8) {
    for (let y = 500; y < 620; y += 8) paint(grid, x, y, M.WOOD, 5);
  }
  // Battlements, only above the two towers.
  for (const bx of [300, 316, 332, 940, 956, 972]) paint(grid, bx + 4, 492, M.WOOD, 10);
  // Beam gatehouse in the middle of the wall.
  const g1 = addDot(sim, makeDot(620, 560, { r: 6, kind: 'joint' }));
  const g2 = addDot(sim, makeDot(660, 560, { r: 6, kind: 'joint' }));
  const g3 = addDot(sim, makeDot(620, 500, { r: 6, kind: 'joint' }));
  const g4 = addDot(sim, makeDot(660, 500, { r: 6, kind: 'joint' }));
  for (const [p, q] of [[g1, g2], [g3, g4], [g1, g3], [g2, g4], [g1, g4], [g2, g3]]) {
    addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'wood', limit: 0.22, color: '#b08954', width: 7 }));
  }
  return {};
}

function buildDam(sim, grid) {
  // Reservoir on the left, pre-filled with water; the dam wall is the
  // player's to reinforce (starter: a thin wood wall).
  for (let x = 60; x < 530; x += 8) {
    for (let y = 600; y < 660; y += 8) paint(grid, x, y, M.WATER, 5);
  }
  for (let y = 598; y < 660; y += 8) paint(grid, 545, y, M.WOOD, 6);
  for (let y = 598; y < 660; y += 8) paint(grid, 585, y, M.WOOD, 6);
  // Village flag on the right (a little house of beams).
  const h1 = addDot(sim, makeDot(1120, 620, { r: 6, kind: 'joint' }));
  const h2 = addDot(sim, makeDot(1180, 620, { r: 6, kind: 'joint' }));
  const h3 = addDot(sim, makeDot(1120, 570, { r: 6, kind: 'joint' }));
  const h4 = addDot(sim, makeDot(1180, 570, { r: 6, kind: 'joint' }));
  const h5 = addDot(sim, makeDot(1150, 540, { r: 6, kind: 'joint' }));
  for (const [p, q] of [[h1, h2], [h3, h4], [h1, h3], [h2, h4], [h3, h5], [h4, h5]]) {
    addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'wood', limit: 0.3, color: '#b08954', width: 7 }));
  }
  return {};
}

function buildHut(sim) {
  // The hut the volcano trial protects, on the right plain.
  const h1 = addDot(sim, makeDot(1030, 620, { r: 6, kind: 'joint' }));
  const h2 = addDot(sim, makeDot(1100, 620, { r: 6, kind: 'joint' }));
  const h3 = addDot(sim, makeDot(1030, 560, { r: 6, kind: 'joint' }));
  const h4 = addDot(sim, makeDot(1100, 560, { r: 6, kind: 'joint' }));
  const h5 = addDot(sim, makeDot(1065, 525, { r: 6, kind: 'joint' }));
  for (const [p, q] of [[h1, h2], [h3, h4], [h1, h3], [h2, h4], [h3, h5], [h4, h5], [h1, h4], [h2, h3]]) {
    addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'wood', limit: 0.3, color: '#b08954', width: 7 }));
  }
  return { hutLinks: sim.links.length };
}

// --- scene setup / goals ---

export function setupScene(sim, grid, sceneId) {
  makeAnchors(sim, sceneId);
  if (sceneId === 'gap') return buildGapBridge(sim);
  if (sceneId === 'tower') return buildTower(sim);
  if (sceneId === 'castle') return buildCastle(sim, grid);
  if (sceneId === 'dam') return buildDam(sim, grid);
  if (sceneId === 'volcano') return buildHut(sim);
  // free: a starter pile of sand, a pond and a powder keg to play with.
  paint(grid, 300, 560, M.SAND, 60);
  paint(grid, 950, 580, M.WATER, 50);
  paint(grid, 640, 600, M.POWDER, 26);
  spawnBall(sim, 200, 500);
  spawnWheel(sim, 1080, 500);
  return {};
}

// Trial goals: return { won, stars, text } when the trial ends, else null.
export function checkTrial(state) {
  const { scene, testing, testTime, sim, grid } = state;
  if (!testing) return null;
  if (scene === 'gap') {
    const cart = state.cart;
    if (cart && cart.w1.x > 800) {
      const snaps = sim.snaps - state.snapsAtStart;
      return { won: true, stars: snaps === 0 ? 3 : snaps <= 2 ? 2 : 1, text: snaps === 0 ? 'PERFECT CROSSING! ★★★' : 'Cart across! Rebuild tighter for 3 stars.' };
    }
    if (testTime > 20) return { won: false, stars: 0, text: 'Cart never made it — bridge it stronger!' };
  }
  if (scene === 'tower') {
    const fallen = state.weights?.some((w) => w.y + w.r >= sim.ground(w.x) - 2);
    if (fallen) return { won: false, stars: 0, text: 'TOWER DOWN! The weights hit the ground.' };
    if (testTime > 8) {
      const snaps = sim.snaps - state.snapsAtStart;
      return { won: true, stars: snaps === 0 ? 3 : snaps <= 3 ? 2 : 1, text: 'Tower held the siege! ★' };
    }
  }
  if (scene === 'dam') {
    let leaked = 0;
    for (let y = 0; y < 90; y++) for (let x = 125; x < 160; x++) if (grid.type[y * 160 + x] === M.WATER) leaked++;
    if (testTime > 10) {
      return leaked < 30
        ? { won: true, stars: leaked === 0 ? 3 : 2, text: 'Village stayed dry! The dam held!' }
        : { won: false, stars: 0, text: 'FLOODED! The village got soaked.' };
    }
  }
  if (scene === 'castle') {
    const wood = state.woodLeft ?? 0;
    const start = state.woodStart || 1;
    if (wood < start * 0.12) {
      return { won: true, stars: testTime < 25 ? 3 : testTime < 45 ? 2 : 1, text: 'CASTLE BURNED DOWN! ★★★' };
    }
    if (testTime > 90) return { won: false, stars: 0, text: 'The castle still stands — bring more fire!' };
  }
  if (scene === 'volcano') {
    const hutLinks = sim.links.length;
    if (hutLinks < (state.hutLinksAtStart ?? 0) * 0.4) {
      return { won: false, stars: 0, text: 'The hut was smashed by meteors!' };
    }
    if (testTime > 12) {
      return { won: true, stars: hutLinks === state.hutLinksAtStart ? 3 : 2, text: 'Hut survived the eruption! ★' };
    }
  }
  return null;
}

// --- staged demo scenes for ?shot= captures ---

export function buildDemoScene(sim, grid, shot) {
  if (shot === 'cover') {
    // The busy cover: bridge + cart, tower, castle wall burning, sand pile,
    // pond, powder keg and a wrecking ball — everything at once.
    const demo = setupScene(sim, grid, 'gap');
    buildTower(sim, 200); // left cliff, clear of the bridge and castle wall
    buildCastle(sim, grid);
    paint(grid, 180, 580, M.SAND, 55);
    paint(grid, 1000, 590, M.WATER, 46);
    // Powder keg on the left cliff, clear of the bridge truss: the last
    // cover put it in the pit right under the chord, and its blast broke
    // the truss and sagged the deck. Ember above it so it still blows.
    paint(grid, 420, 595, M.POWDER, 30);
    // No fire painted here: the walls would burn away during the long
    // staging step. stageShot lights them after stepping, so the cover
    // shows the castle visibly burning instead of already gone.
    paint(grid, 420, 450, M.EMBER, 12);
    spawnBall(sim, 240, 420);
    spawnWheel(sim, 1120, 480);
    return demo;
  }
  if (shot === 'collapse') {
    setupScene(sim, grid, 'tower');
    spawnWeight(sim, 620, 300);
    spawnWeight(sim, 660, 250);
    spawnWeight(sim, 590, 250);
    spawnBall(sim, 500, 400);
    return {};
  }
  // challenge: volcano trial mid-eruption. Fire must sit ABOVE the
  // mountain surface (peak y=340 at x=640, slopes ~426 at x=560/720):
  // cells painted inside the terrain are cleared on the next step.
  setupScene(sim, grid, 'volcano');
  paint(grid, 640, 300, M.FIRE, 40);
  paint(grid, 640, 320, M.EMBER, 26);
  paint(grid, 560, 400, M.FIRE, 20);
  paint(grid, 720, 400, M.FIRE, 20);
  spawnBall(sim, 1065, 480);
  return {};
}
