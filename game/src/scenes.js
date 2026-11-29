// scenes.js — the seven scenes of SPANSMITH v3, their terrain, anchors,
// starter builds, trial goals and staged demo scenes for screenshots.
// Every scene is a different physics toy: a gap to drive across, a tower
// to load, a dam to hold back a flood, a castle to burn down, a volcano
// to survive, a chain lab built around triggering a cascade, and a free
// sandbox to make a mess in.

import { makeDot, addDot, makeLink, addLink } from './engine.js';
import { paint as paintSand, M } from './sand.js';
import { spawnBall, spawnWeight, spawnWheel, MATS } from './parts.js';
import { buildMotorCart, buildRover, buildRocket, spawnFlag } from './vehicles.js';
import { presetTower, presetBridge, presetDomino, presetSkyBridge, presetCatapult } from './presets.js';

export const SCENES = [
  { id: 'gap',      label: 'Bridge Gap',   desc: 'Drive the motor cart across your bridge to the flag.', sky: ['#24365e', '#0d1526'] },
  { id: 'tower',    label: 'Tower Siege',  desc: 'Build a tower, then survive 3 dropped weights.',      sky: ['#2a1c3a', '#120a1e'] },
  { id: 'dam',      label: 'Dam & Flood',  desc: 'Hold the flood back — keep the village dry.',         sky: ['#0f2a3a', '#081520'] },
  { id: 'castle',   label: 'Castle Burn',  desc: 'Burn the wooden castle to the ground.',               sky: ['#3a1c12', '#1e0a06'] },
  { id: 'volcano',  label: 'Volcano',      desc: 'Meteor storm incoming — protect the hut!',            sky: ['#33161a', '#160808'] },
  { id: 'chainlab', label: 'Chain Lab',    desc: 'Light one spark — chain fire, oil and powder to x8!', sky: ['#1c2a1e', '#0a140c'] },
  { id: 'free',     label: 'Free Sandbox', desc: 'No goal. Build, pour, burn, explode.',               sky: ['#1c2a3a', '#0a101c'] },
];

export function groundFor(sceneId) {
  if (sceneId === 'gap') {
    return (x) => (x < 470 || x > 810 ? 620 : 716);
  }
  if (sceneId === 'dam') {
    return (x) => (x < 540 ? 664 : x <= 600 ? 600 : 640);
  }
  if (sceneId === 'volcano') {
    return (x) => {
      if (x < 380 || x > 900) return 640;
      return 640 - 280 * (1 - Math.abs(x - 640) / 260);
    };
  }
  if (sceneId === 'free' || sceneId === 'chainlab') {
    return (x) => 640 + 14 * Math.sin(x / 170);
  }
  return () => 640;
}

const ANCHOR_X = {
  gap: [120, 470, 810, 1160],
  tower: [200, 1080],
  dam: [540, 600, 120, 1160],
  castle: [200, 1080],
  volcano: [380, 900],
  chainlab: [120, 640, 1160],
  free: [120, 640, 1160],
};

export function makeAnchors(sim, sceneId) {
  const ground = sim.ground;
  const list = [];
  for (const x of ANCHOR_X[sceneId] ?? ANCHOR_X.free) {
    list.push(addDot(sim, makeDot(x, ground(x), { pinned: true, r: 7, kind: 'anchor', color: '#e8a33d' })));
  }
  return list;
}

// --- starter builds (what a fresh scene opens with) ---

function buildGap(sim) {
  presetBridge(sim, 470, 810, 620);
  const cart = buildMotorCart(sim, 500, 604);
  const flag = spawnFlag(sim, 1150, 500);
  return { vehicle: cart, flag };
}

function buildTowerScene(sim) {
  presetTower(sim, 640, 3);
  return {};
}

function buildCastle(sim, grid) {
  // Wooden castle: two towers drawn as wood cells so fire can really eat
  // them, plus a beam gatehouse the player can knock down. Deliberately
  // NO connecting wall between them: one continuous wood bed turns a
  // single spark into a screen-wide fireball instead of two towers burning.
  for (let x = 300; x < 340; x += 8) {
    for (let y = 500; y < 620; y += 8) paintSand(grid, x, y, M.WOOD, 5);
  }
  for (let x = 940; x < 980; x += 8) {
    for (let y = 500; y < 620; y += 8) paintSand(grid, x, y, M.WOOD, 5);
  }
  for (const bx of [300, 316, 332, 940, 956, 972]) paintSand(grid, bx + 4, 492, M.WOOD, 10);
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
    for (let y = 604; y < 664; y += 8) paintSand(grid, x, y, M.WATER, 5);
  }
  for (let y = 600; y < 664; y += 8) paintSand(grid, 545, y, M.WOOD, 6);
  for (let y = 600; y < 664; y += 8) paintSand(grid, 585, y, M.WOOD, 6);
  // Village house on the right (a little hut of beams).
  const h1 = addDot(sim, makeDot(1120, 640, { r: 6, kind: 'joint' }));
  const h2 = addDot(sim, makeDot(1180, 640, { r: 6, kind: 'joint' }));
  const h3 = addDot(sim, makeDot(1120, 590, { r: 6, kind: 'joint' }));
  const h4 = addDot(sim, makeDot(1180, 590, { r: 6, kind: 'joint' }));
  const h5 = addDot(sim, makeDot(1150, 560, { r: 6, kind: 'joint' }));
  for (const [p, q] of [[h1, h2], [h3, h4], [h1, h3], [h2, h4], [h3, h5], [h4, h5]]) {
    addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'wood', limit: 0.3, color: '#b08954', width: 7 }));
  }
  return {};
}

function buildHut(sim) {
  const h1 = addDot(sim, makeDot(1030, 640, { r: 6, kind: 'joint' }));
  const h2 = addDot(sim, makeDot(1100, 640, { r: 6, kind: 'joint' }));
  const h3 = addDot(sim, makeDot(1030, 580, { r: 6, kind: 'joint' }));
  const h4 = addDot(sim, makeDot(1100, 580, { r: 6, kind: 'joint' }));
  const h5 = addDot(sim, makeDot(1065, 545, { r: 6, kind: 'joint' }));
  for (const [p, q] of [[h1, h2], [h3, h4], [h1, h3], [h2, h4], [h3, h5], [h4, h5], [h1, h4], [h2, h3]]) {
    addLink(sim, makeLink(p, q, { kind: 'beam', mat: 'wood', limit: 0.3, color: '#b08954', width: 7 }));
  }
  return { hutLinks: sim.links.length };
}

// The Chain Lab starter: a domino run, a powder trail, an oil pool and
// two powder kegs — one spark anywhere starts the cascade.
function buildChainLab(sim, grid) {
  presetDomino(sim, 140, 12, 36, 640);
  // Powder trail along the ground, from the dominoes to the oil pool.
  for (let x = 580; x < 760; x += 8) paintSand(grid, x, 630, M.POWDER, 7);
  paintSand(grid, 820, 620, M.OIL, 34);
  paintSand(grid, 820, 620, M.OIL, 34);
  // Two powder kegs (fat powder piles) flanking the oil pool.
  paintSand(grid, 700, 600, M.POWDER, 30);
  paintSand(grid, 940, 600, M.POWDER, 30);
  // A wooden tower to catch fire at the far end.
  presetTower(sim, 1120, 2, 60);
  // A rover parked at the start, ready to drive into the fun.
  const rover = buildRover(sim, 180, 624);
  return { vehicle: rover };
}

// --- scene setup / goals ---

export function setupScene(sim, grid, sceneId) {
  makeAnchors(sim, sceneId);
  if (sceneId === 'gap') return buildGap(sim);
  if (sceneId === 'tower') return buildTowerScene(sim);
  if (sceneId === 'castle') return buildCastle(sim, grid);
  if (sceneId === 'dam') return buildDam(sim, grid);
  if (sceneId === 'volcano') return buildHut(sim);
  if (sceneId === 'chainlab') return buildChainLab(sim, grid);
  // free: a starter pile of sand, a pond and a powder keg to play with.
  paintSand(grid, 300, 580, M.SAND, 60);
  paintSand(grid, 950, 600, M.WATER, 50);
  paintSand(grid, 640, 620, M.POWDER, 26);
  spawnBall(sim, 200, 520);
  spawnWheel(sim, 1080, 520);
  return {};
}

// Trial goals: return { won, stars, text } when the trial ends, else null.
export function checkTrial(state) {
  const { scene, testing, testTime, sim, grid } = state;
  if (!testing) return null;
  if (scene === 'gap') {
    if (state.vehicle && state.flag && state.vehicle.body.x >= state.flag.x - 6) {
      const snaps = sim.snaps - state.snapsAtStart;
      return { won: true, stars: snaps === 0 ? 3 : snaps <= 2 ? 2 : 1, text: snaps === 0 ? 'FLAG REACHED — PERFECT DRIVE! ★★★' : 'Flag reached! Rebuild tighter for 3 stars.' };
    }
    if (testTime > 25) return { won: false, stars: 0, text: 'The cart never reached the flag — bridge it stronger!' };
  }
  if (scene === 'tower') {
    // Fair rule: the tower must still be standing, not that every weight
    // stayed put — a weight can roll off a narrow roof without the tower
    // failing. Fail when the tower has lost 40% of its links or its top
    // has dropped 100px (it collapsed).
    const topY = Math.min(...sim.dots.map((d) => d.y));
    if (sim.links.length < (state.towerLinksAtStart ?? 0) * 0.6 || topY > (state.towerTopY ?? 0) + 100) {
      return { won: false, stars: 0, text: 'TOWER DOWN! It collapsed under the weights.' };
    }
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
  if (scene === 'chainlab') {
    const best = state.chains?.best ?? 0;
    if (best >= 12) return { won: true, stars: 3, text: `CHAIN x${best}! LEGENDARY CASCADE! ★★★` };
    if (best >= 8) return { won: true, stars: 2, text: `CHAIN x${best}! Huge cascade! ★★` };
    if (best >= 5) return { won: true, stars: 1, text: `CHAIN x${best}! The lab went off! ★` };
    if (testTime > 30) return { won: false, stars: 0, text: 'No chain yet — light the powder trail!' };
  }
  return null;
}

// --- staged demo scenes for ?shot= captures ---
// The cover rule: every shot must FILL the frame. Structures are built
// tall, the sky bridge crosses the top, a rocket flies mid-air, and the
// foreground is packed with dominoes, powder, fire and water.

export function buildDemoScene(sim, grid, shot) {
  if (shot === 'cover') {
    // The busy cover: bridge + motor cart, tall tower, burning castle,
    // sky bridge overhead, rocket mid-flight, dominoes in the pit, a
    // powder-and-oil chain going off, pond and sand pile.
    const demo = setupScene(sim, grid, 'gap');
    presetTower(sim, 200, 4, 70); // tall tower on the left cliff
    buildCastle(sim, grid);
    presetSkyBridge(sim, 220, 1060, 210);
    // Domino run in the pit under the bridge.
    presetDomino(sim, 500, 8, 34, 716);
    // Powder + oil chain on the right cliff, clear of the bridge.
    for (let x = 1040; x < 1130; x += 8) paintSand(grid, x, 612, M.POWDER, 7);
    paintSand(grid, 1160, 600, M.OIL, 30);
    paintSand(grid, 1010, 580, M.POWDER, 28);
    // Pond + sand pile on the right cliff.
    paintSand(grid, 880, 600, M.WATER, 40);
    paintSand(grid, 860, 590, M.SAND, 34);
    spawnBall(sim, 240, 400);
    spawnWheel(sim, 1240, 480);
    const rocket = buildRocket(sim, 1180, 610);
    return { ...demo, rocket };
  }
  if (shot === 'collapse') {
    setupScene(sim, grid, 'tower');
    presetTower(sim, 300, 2, 60); // second tower, left
    presetTower(sim, 980, 2, 60); // third tower, right
    spawnWeight(sim, 620, 300);
    spawnWeight(sim, 660, 250);
    spawnWeight(sim, 590, 250);
    spawnBall(sim, 500, 400);
    // A wrecking ball swinging in from the right, already moving toward
    // the right tower (previous position offset = leftward velocity).
    const anchor = addDot(sim, makeDot(1080, 120, { pinned: true, r: 5, kind: 'anchor', color: '#e8a33d' }));
    const ball = addDot(sim, makeDot(1020, 300, { r: 17, mass: 5, kind: 'weight', color: '#232a35' }));
    ball.px = ball.x + 50;
    addLink(sim, makeLink(anchor, ball, { kind: 'rope', mat: 'rope', limit: 0.5, color: MATS.rope.color, width: 3 }));
    return {};
  }
  if (shot === 'chain') {
    // Chain Lab mid-cascade: dominoes toppling, powder trail lit.
    const demo = setupScene(sim, grid, 'chainlab');
    paintSand(grid, 700, 600, M.POWDER, 30);
    paintSand(grid, 940, 600, M.POWDER, 30);
    return demo;
  }
  // challenge: volcano trial mid-eruption.
  setupScene(sim, grid, 'volcano');
  paintSand(grid, 640, 320, M.FIRE, 40);
  paintSand(grid, 640, 340, M.EMBER, 26);
  paintSand(grid, 560, 420, M.FIRE, 20);
  paintSand(grid, 720, 420, M.FIRE, 20);
  spawnBall(sim, 1065, 500);
  return {};
}
