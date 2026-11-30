// scenes.js — the eight scenes of SPANSMITH v4, their terrain, starter
// builds, trial goals and medals. Every scene is a different physics
// toy: a gap to drive across, a tower to load, a dam to hold back a
// flood, a castle to burn, a volcano to survive, a chain lab built
// around one spark, a SKY DOCK (new: land the hovercraft on a floating
// dock while the wind gusts) and a free sandbox. Trials award medals:
// gold / silver / bronze by how fast or how big the result is.

import { makePoint, addPoint, makeStrut, addStrut } from './engine.js';
import { paint as paintSand, M, countType } from './sand.js';
import { spawnBall, spawnWeight, spawnWheel } from './parts.js';
import { buildMotorCart, buildHovercraft, buildRocket, spawnFlag } from './vehicles.js';
import { presetTower, presetBridge, presetDomino, presetSkyBridge, presetCatapult, presetSkyDock } from './presets.js';

export const SCENES = [
  { id: 'gap', label: 'Bridge Gap', desc: 'Drive the motor cart across your bridge to the flag.', sky: ['#24365e', '#0d1526'] },
  { id: 'tower', label: 'Tower Siege', desc: 'Build a tower, then survive 3 dropped weights.', sky: ['#2a1c3a', '#120a1e'] },
  { id: 'dam', label: 'Dam & Flood', desc: 'Hold the flood back — keep the village dry.', sky: ['#0f2a3a', '#081520'] },
  { id: 'castle', label: 'Castle Burn', desc: 'Burn the wooden castle to the ground.', sky: ['#3a1c12', '#1e0a06'] },
  { id: 'volcano', label: 'Volcano', desc: 'Meteor storm incoming — protect the hut!', sky: ['#33161a', '#160808'] },
  { id: 'chainlab', label: 'Chain Lab', desc: 'Light one spark — chain fire, oil and powder to x8!', sky: ['#1c2a1e', '#0a140c'] },
  { id: 'skydock', label: 'Sky Dock', desc: 'Wind gusts rock the docks — land the hovercraft on one!', sky: ['#1c2a4a', '#0a1020'] },
  { id: 'free', label: 'Free Sandbox', desc: 'No goal. Build, pour, burn, explode.', sky: ['#1c2a3a', '#0a101c'] },
];

export function groundFor(sceneId) {
  if (sceneId === 'gap') return (x) => (x < 470 || x > 810 ? 620 : 716);
  if (sceneId === 'dam') return (x) => (x < 540 ? 664 : x <= 600 ? 600 : 640);
  if (sceneId === 'volcano') return (x) => {
    if (x < 380 || x > 900) return 640;
    return 640 - 280 * (1 - Math.abs(x - 640) / 260);
  };
  if (sceneId === 'skydock') return (x) => 660;
  if (sceneId === 'free' || sceneId === 'chainlab') return (x) => 640 + 14 * Math.sin(x / 170);
  return () => 640;
}

const ANCHOR_X = {
  gap: [120, 470, 810, 1160],
  tower: [200, 1080],
  dam: [540, 600, 120, 1160],
  castle: [200, 1080],
  volcano: [380, 900],
  chainlab: [120, 640, 1160],
  skydock: [120, 640, 1160],
  free: [120, 640, 1160],
};

export function makeAnchors(w, sceneId) {
  const list = [];
  for (const x of ANCHOR_X[sceneId] ?? ANCHOR_X.free) {
    list.push(addPoint(w, makePoint(x, w.ground(x), { pinned: true, r: 7, kind: 'anchor', color: '#e8a33d' })));
  }
  return list;
}

function buildHut(w, x0, y0) {
  const p1 = addPoint(w, makePoint(x0, y0, { kind: 'joint', r: 6 }));
  const p2 = addPoint(w, makePoint(x0 + 70, y0, { kind: 'joint', r: 6 }));
  const p3 = addPoint(w, makePoint(x0, y0 - 50, { kind: 'joint', r: 6 }));
  const p4 = addPoint(w, makePoint(x0 + 70, y0 - 50, { kind: 'joint', r: 6 }));
  const p5 = addPoint(w, makePoint(x0 + 35, y0 - 80, { kind: 'joint', r: 6 }));
  for (const [a, b] of [[p1, p2], [p3, p4], [p1, p3], [p2, p4], [p3, p5], [p4, p5]]) {
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'wood', limit: 0.3, color: '#b08954', width: 7 }));
  }
  return [p1, p2, p3, p4, p5];
}

function buildCastle(w, grid) {
  for (let x = 300; x < 340; x += 8) {
    for (let y = 500; y < 620; y += 8) paintSand(grid, x, y, M.WOOD, 5);
  }
  for (let x = 940; x < 980; x += 8) {
    for (let y = 500; y < 620; y += 8) paintSand(grid, x, y, M.WOOD, 5);
  }
  for (const bx of [300, 316, 332, 940, 956, 972]) paintSand(grid, bx + 4, 492, M.WOOD, 10);
  const g1 = addPoint(w, makePoint(620, 560, { kind: 'joint', r: 6 }));
  const g2 = addPoint(w, makePoint(660, 560, { kind: 'joint', r: 6 }));
  const g3 = addPoint(w, makePoint(620, 500, { kind: 'joint', r: 6 }));
  const g4 = addPoint(w, makePoint(660, 500, { kind: 'joint', r: 6 }));
  for (const [a, b] of [[g1, g2], [g3, g4], [g1, g3], [g2, g4], [g1, g4], [g2, g3]]) {
    addStrut(w, makeStrut(a, b, { kind: 'beam', mat: 'wood', limit: 0.22, color: '#b08954', width: 7 }));
  }
  return {};
}

function buildDam(w, grid) {
  for (let x = 60; x < 530; x += 8) {
    for (let y = 604; y < 664; y += 8) paintSand(grid, x, y, M.WATER, 5);
  }
  for (let y = 600; y < 664; y += 8) paintSand(grid, 545, y, M.WOOD, 6);
  for (let y = 600; y < 664; y += 8) paintSand(grid, 585, y, M.WOOD, 6);
  buildHut(w, 1120, 640);
  return {};
}

// The starter build for a scene. Returns vehicles / flags the game loop
// needs to drive.
export function setupScene(w, grid, sceneId) {
  makeAnchors(w, sceneId);
  if (sceneId === 'gap') {
    presetBridge(w, 470, 810, 620);
    const vehicle = buildMotorCart(w, 500, 604);
    const flag = spawnFlag(w, 1150, 500);
    return { vehicle, flag };
  }
  if (sceneId === 'tower') { presetTower(w, 640, 3); return {}; }
  if (sceneId === 'dam') { buildDam(w, grid); return {}; }
  if (sceneId === 'castle') { buildCastle(w, grid); return {}; }
  if (sceneId === 'volcano') { buildHut(w, 1030, 640); return {}; }
  if (sceneId === 'chainlab') { presetDomino(w, grid); return {}; }
  if (sceneId === 'skydock') {
    const dock = presetSkyDock(w);
    const hover = buildHovercraft(w, 640, 620);
    const flag = spawnFlag(w, 860, 280);
    return { hover, flag, dockPads: dock.pads };
  }
  // free
  presetTower(w, 300, 2);
  presetCatapult(w, 900);
  return {};
}

// Medals: gold is fast / big, silver is solid, bronze is done.
export function medalFor(sceneId, value) {
  if (sceneId === 'gap') return value < 8 ? 'gold' : value < 14 ? 'silver' : 'bronze';
  if (sceneId === 'chainlab') return value >= 8 ? 'gold' : value >= 5 ? 'silver' : 'bronze';
  if (sceneId === 'skydock') return value < 12 ? 'gold' : value < 20 ? 'silver' : 'bronze';
  if (sceneId === 'castle') return value < 12 ? 'gold' : value < 20 ? 'silver' : 'bronze';
  return value ? 'gold' : 'bronze';
}

// Called every tick while a trial runs. Returns null (still running) or
// { won, stars, medal, text }.
export function checkTrial(state) {
  const t = state.testTime;
  if (state.scene === 'gap') {
    if (state.vehicle && state.vehicle.body.x > 1100) {
      const medal = medalFor('gap', t);
      return { won: true, stars: medal === 'gold' ? 3 : medal === 'silver' ? 2 : 1, medal, text: `FLAG! ${t.toFixed(1)}s — ${medal.toUpperCase()} medal!` };
    }
    if (t > 30) return { won: false, stars: 0, medal: null, text: 'Out of time — the cart never reached the flag.' };
    return null;
  }
  if (state.scene === 'tower') {
    if (t > 12) {
      const kept = state.sim.struts.length / Math.max(1, state.towerLinksAtStart);
      if (kept >= 0.8) return { won: true, stars: 3, medal: 'gold', text: 'TOWER HELD! Gold — barely a scratch!' };
      if (kept >= 0.5) return { won: true, stars: 2, medal: 'silver', text: 'Tower survived — silver!' };
      return { won: false, stars: 0, medal: null, text: 'The tower crumbled under the weights.' };
    }
    return null;
  }
  if (state.scene === 'dam') {
    if (t > 12) {
      let leaked = 0;
      for (let cx = 150; cx < 320; cx++) {
        for (let cy = 150; cy < 180; cy++) if (state.grid.cells[cy * 320 + cx] === M.WATER) leaked++;
      }
      if (leaked < 40) return { won: true, stars: 3, medal: 'gold', text: 'VILLAGE DRY! Gold — the dam held!' };
      if (leaked < 200) return { won: true, stars: 1, medal: 'bronze', text: 'Village mostly dry — bronze.' };
      return { won: false, stars: 0, medal: null, text: 'The village flooded!' };
    }
    return null;
  }
  if (state.scene === 'castle') {
    const left = countType(state.grid, M.WOOD);
    if (state.woodStart > 0 && left < state.woodStart * 0.15) {
      const medal = medalFor('castle', t);
      return { won: true, stars: medal === 'gold' ? 3 : 2, medal, text: `CASTLE ASH! ${medal.toUpperCase()} medal!` };
    }
    if (t > 30) return { won: false, stars: 0, medal: null, text: 'The castle still stands.' };
    return null;
  }
  if (state.scene === 'volcano') {
    if (t > 15) {
      const kept = state.sim.struts.length / Math.max(1, state.hutLinksAtStart);
      if (kept >= 0.9) return { won: true, stars: 3, medal: 'gold', text: 'HUT SAFE! Gold — not a scratch!' };
      if (kept >= 0.5) return { won: true, stars: 2, medal: 'silver', text: 'Hut survived — silver!' };
      return { won: false, stars: 0, medal: null, text: 'The hut was smashed by meteors.' };
    }
    return null;
  }
  if (state.scene === 'chainlab') {
    if (state.chains.best >= 8) return { won: true, stars: 3, medal: 'gold', text: 'CHAIN x8! GOLD medal — the whole lab went up!' };
    if (t > 20) {
      if (state.chains.best >= 5) return { won: true, stars: 2, medal: 'silver', text: `Chain x${state.chains.best} — silver!` };
      if (state.chains.best >= 3) return { won: true, stars: 1, medal: 'bronze', text: `Chain x${state.chains.best} — bronze.` };
      return { won: false, stars: 0, medal: null, text: 'The chain fizzled out.' };
    }
    return null;
  }
  if (state.scene === 'skydock') {
    if (state.hover) {
      const b = state.hover.body;
      for (const pad of state.dockPads || []) {
        if (Math.abs(b.x - pad.cx) < 90 && Math.abs(b.y - 300) < 40) {
          const medal = medalFor('skydock', t);
          return { won: true, stars: medal === 'gold' ? 3 : medal === 'silver' ? 2 : 1, medal, text: `DOCKED! ${t.toFixed(1)}s — ${medal.toUpperCase()} medal!` };
        }
      }
    }
    if (t > 25) return { won: false, stars: 0, medal: null, text: 'Out of time — the hovercraft never docked.' };
    return null;
  }
  return null;
}

// Staged demo scenes for the ?shot= screenshots: a dense, built world
// with vehicles mid-flight and materials mid-reaction.
export function buildDemoScene(w, grid, shot) {
  // The demo world sits on the scene's own ground line: the gap scene's
  // deck is y=620, the sky dock's is y=660 — a tower built 20 px under
  // its ground collapses before the capture.
  const deckY = shot === 'stress' ? 660 : 620;
  if (shot === 'cover' || shot === 'stress') {
    presetBridge(w, 470, 810, deckY);
    presetTower(w, 300, 3, deckY);
    presetSkyBridge(w);
    presetSkyDock(w);
    const vehicle = buildMotorCart(w, 560, deckY - 16);
    const hover = buildHovercraft(w, 640, deckY - 40);
    const rocket = buildRocket(w, 880, deckY - 60);
    const flag = spawnFlag(w, 1150, 500);
    presetDomino(w, grid, 140, deckY);
    return { vehicle, hover, rocket, flag };
  }
  if (shot === 'collapse') {
    presetTower(w, 640, 4);
    presetTower(w, 300, 2);
    presetBridge(w, 470, 810, 620);
    return {};
  }
  if (shot === 'chain') {
    presetDomino(w, grid, 140);
    presetTower(w, 1050, 2);
    return {};
  }
  presetBridge(w, 470, 810, 620);
  return { vehicle: buildMotorCart(w, 500, 604), flag: spawnFlag(w, 1150, 500) };
}
