// main.js — SPANSMITH v4 game loop, input, modes and ?shot= staging.
// Modes: Free Play, Trials (one goal per scene, medals), Chaos (quakes,
// floods, meteor showers and gusts every few seconds). Eight scenes,
// twenty tools, four gravities, motor carts, hovercraft and rockets, a
// stress heatmap, wind, 0.25x slow-mo, and a chain-reaction tracker.
// Two physics layers (verlet structures + falling-sand materials).

import { createWorld, stepWorld, blast, DT, GRAVITY_ORDER } from './engine.js';
import { createGrid, stepGrid, paint, countType, M } from './sand.js';
import { buildToolbar, selectTool, toolForKey, placeDrag, clickTool, brushAt, isDragTool, selectedTool } from './tools.js';
import { SCENES, groundFor, setupScene, checkTrial, buildDemoScene } from './scenes.js';
import { drawWorld, drawToolbar, drawToolbarStrip, drawSidePanel, drawHud, VIEW_W, VIEW_H, TOOLBAR_H } from './render.js';
import { playThunk, playSnap, playCrash, playWin, playPop, playBoom, playSplash, playSizzle, playGust, playChain, playEngine, ensureAudio } from './audio.js';
import { spawnWeight, spawnBomb } from './parts.js';
import { buildMotorCart, buildHovercraft, driveVehicle, spawnFlag } from './vehicles.js';
import { applyGravity, nextGravity, gravityById } from './gravity.js';
import { createChainTracker, chainEvent, chainSnap, stepChains, resetChains } from './chains.js';
import { buildPreset } from './presets.js';
import { nextWind } from './wind.js';
import { peakStrain } from './engine.js';

// Any uncaught error is recorded where headless verification can see it.
window.__spansmithErrors = [];
window.addEventListener('error', (e) => window.__spansmithErrors.push(String(e.message || e.error)));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot') || '';

const MODES = ['free', 'trials', 'chaos'];

const state = {
  sim: null,
  grid: null,
  toolbar: buildToolbar(),
  toolZones: null,
  stripZones: null,
  panelZones: null,
  scene: 'gap',
  sceneIndex: 0,
  mode: 'trials',
  gravityId: 'earth',
  wind: 0,
  stressOn: true,
  slowMo: false,
  chains: createChainTracker(),
  score: 0,
  stars: 0,
  medals: {},
  message: '',
  messageTimer: 0,
  testing: false,
  testTime: 0,
  vehicle: null,
  hover: null,
  rocket: null,
  flag: null,
  dockPads: null,
  paused: false,
  drag: null,
  brushing: false,
  mouse: { x: 0, y: 0 },
  keys: { up: false, down: false },
  undoStack: [],
  snapsAtStart: 0,
  towerLinksAtStart: 0,
  woodStart: 0,
  hutLinksAtStart: 0,
  chaosTimer: 0,
  chaosEvent: '',
  chaosEventTimer: 0,
};

function snapshot() {
  state.undoStack.push(JSON.stringify({
    dots: state.sim.points.filter((d) => !d.pinned).map((d) => ({
      x: d.x, y: d.y, r: d.r, mass: d.mass, kind: d.kind, color: d.color,
      motor: d.motor, thrust: d.thrust, lift: d.lift,
    })),
    struts: state.sim.struts.map((c) => ({
      a: state.sim.points.indexOf(c.a), b: state.sim.points.indexOf(c.b),
      kind: c.kind, mat: c.mat, limit: c.limit, stiff: c.stiff, color: c.color, width: c.width,
    })),
  }));
  if (state.undoStack.length > 30) state.undoStack.shift();
}

function restoreSnapshot(json) {
  try {
    const data = JSON.parse(json);
    const w = state.sim;
    const pins = w.points.filter((d) => d.pinned);
    w.points = [...pins];
    w.struts = [];
    const map = data.dots.map((q) => {
      const d = { x: q.x, y: q.y, px: q.x, py: q.y, pinned: false, r: q.r, mass: q.mass, kind: q.kind, color: q.color, motor: q.motor, thrust: q.thrust, lift: q.lift };
      w.points.push(d);
      return d;
    });
    for (const c of data.struts) {
      const a = w.points[c.a], b = w.points[c.b];
      if (!a || !b) continue;
      w.struts.push({
        a, b, rest: Math.hypot(b.x - a.x, b.y - a.y), kind: c.kind, mat: c.mat,
        limit: c.limit, stiff: c.stiff, broken: false, strain: 0, color: c.color, width: c.width,
      });
    }
    state.vehicle = null;
    state.hover = null;
    state.rocket = null;
  } catch { /* a bad undo is ignored */ }
}

export function setScene(id) {
  const idx = SCENES.findIndex((s) => s.id === id);
  state.sceneIndex = idx >= 0 ? idx : 0;
  state.scene = SCENES[state.sceneIndex].id;
  state.sim = createWorld(groundFor(state.scene));
  state.grid = createGrid();
  state.sim.wind = state.wind;
  state.vehicle = null;
  state.hover = null;
  state.rocket = null;
  state.flag = null;
  state.dockPads = null;
  state.testing = false;
  state.testTime = 0;
  state.message = '';
  state.undoStack = [];
  state.chaosTimer = 5;
  state.chaosEvent = '';
  resetChains(state.chains);
  applyGravity(state.sim, state.gravityId);
  const demo = setupScene(state.sim, state.grid, state.scene);
  state.vehicle = demo.vehicle ?? null;
  state.hover = demo.hover ?? null;
  state.flag = demo.flag ?? null;
  state.dockPads = demo.dockPads ?? null;
}

function gridEvents() {
  return {
    explode: (x, y, r) => {
      blast(state.sim, x, y, r, 12);
      paint(state.grid, x, y, M.EMPTY, r);
      paint(state.grid, x, y, M.FIRE, r * 0.7);
      paint(state.grid, x, y, M.SMOKE, r * 0.9);
      state.sim.shake = Math.max(state.sim.shake, 0.8);
      const step = chainEvent(state.chains, 'explode', x, y, state.sim.time);
      state.score += 25 * step;
      playBoom();
      playChain(step);
    },
    ignite: (x, y) => {
      const step = chainEvent(state.chains, 'ignite', x, y, state.sim.time);
      state.score += 25 * step;
      playChain(step);
    },
    sizzle: () => playSizzle(),
    splash: () => playSplash(),
  };
}

export function startTrial() {
  if (state.testing) return;
  state.testing = true;
  state.testTime = 0;
  state.message = '';
  state.snapsAtStart = state.sim.snaps;
  ensureAudio();
  if (state.scene === 'gap') {
    if (!state.vehicle) state.vehicle = buildMotorCart(state.sim, 500, 604);
    if (!state.flag) state.flag = spawnFlag(state.sim, 1150, 520);
  } else if (state.scene === 'tower') {
    state.towerLinksAtStart = state.sim.struts.length;
    state.weights = [spawnWeight(state.sim, 620, 300), spawnWeight(state.sim, 640, 220), spawnWeight(state.sim, 665, 280)];
  } else if (state.scene === 'dam') {
    paint(state.grid, 300, 600, M.WATER, 130);
    paint(state.grid, 300, 600, M.WATER, 130);
    playSplash();
  } else if (state.scene === 'castle') {
    state.woodStart = countType(state.grid, M.WOOD);
    paint(state.grid, 320, 620, M.FIRE, 30);
    paint(state.grid, 960, 620, M.FIRE, 30);
    paint(state.grid, 640, 620, M.FIRE, 26);
  } else if (state.scene === 'volcano') {
    state.hutLinksAtStart = state.sim.struts.length;
    state.chaosTimer = 1.5;
  } else if (state.scene === 'chainlab') {
    resetChains(state.chains);
    paint(state.grid, 590, 636, M.EMBER, 14); // ON the powder trail, not above it
  } else if (state.scene === 'skydock') {
    if (!state.hover) state.hover = buildHovercraft(state.sim, 640, 620);
    state.sim.wind = 0.6;
    state.wind = 0.6;
  }
  state.message = `TRIAL: ${SCENES[state.sceneIndex].label} — go!`;
  state.messageTimer = 2;
  playPop();
}

function endTrial(result) {
  state.testing = false;
  state.testTime = 0;
  if (result.won) {
    state.stars += result.stars;
    state.score += result.stars * 100;
    if (result.medal) {
      const rank = { bronze: 1, silver: 2, gold: 3 };
      const prev = state.medals[state.scene];
      if (!prev || rank[result.medal] > rank[prev]) state.medals[state.scene] = result.medal;
    }
    state.message = result.text;
    playWin();
  } else {
    state.message = result.text;
    playCrash();
  }
  state.messageTimer = 4;
  if (statusEl) statusEl.textContent = state.message;
}

function chaosTick() {
  state.chaosTimer -= 1 / 60;
  if (state.chaosTimer > 0) return;
  state.chaosTimer = 6 + Math.random() * 4;
  const roll = Math.random();
  if (roll < 0.3) {
    state.sim.shake = 1;
    state.chaosEvent = 'EARTHQUAKE!';
    playCrash();
  } else if (roll < 0.55) {
    paint(state.grid, 200 + Math.random() * 200, 140, M.WATER, 90);
    state.chaosEvent = 'FLASH FLOOD!';
    playSplash();
  } else if (roll < 0.8) {
    for (let i = 0; i < 3; i++) spawnBomb(state.sim, 200 + Math.random() * 880, 110 + Math.random() * 60);
    paint(state.grid, 640, 220, M.EMBER, 40);
    state.chaosEvent = 'METEOR SHOWER!';
    playBoom();
  } else {
    state.sim.gust = (Math.random() < 0.5 ? -1 : 1) * 900;
    state.sim.wind = (Math.random() < 0.5 ? -1 : 1) * 0.6;
    state.wind = state.sim.wind;
    state.chaosEvent = 'HURRICANE GUST!';
    playGust();
  }
  state.chaosEventTimer = 3;
}

function checkBombs() {
  const w = state.sim;
  for (const b of [...w.points]) {
    if (b.kind !== 'bomb') continue;
    let hit = b.y + b.r >= w.ground(b.x) - 2;
    if (!hit) {
      for (const s of w.struts) {
        if (s.kind === 'rope') continue;
        const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y;
        const len2 = dx * dx + dy * dy;
        if (!len2) continue;
        let t = ((b.x - s.a.x) * dx + (b.y - s.a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = s.a.x + dx * t, cy = s.a.y + dy * t;
        if (Math.hypot(b.x - cx, b.y - cy) < b.r + s.width / 2) { hit = true; break; }
      }
    }
    if (!hit) continue;
    w.points = w.points.filter((d) => d !== b);
    gridEvents().explode(b.x, b.y, 90);
  }
}

function currentThrottle() {
  if (state.keys.up) return 1;
  if (state.keys.down) return -1;
  if (state.testing && (state.scene === 'gap' || state.scene === 'chainlab' || state.scene === 'skydock')) return 1;
  return 0;
}

function driveAll(throttle) {
  if (state.vehicle) driveVehicle(state.sim, state.vehicle, throttle);
  if (state.hover) driveVehicle(state.sim, state.hover, throttle);
  if (state.rocket) driveVehicle(state.sim, state.rocket, throttle);
  const inVehicle = new Set();
  for (const v of [state.vehicle, state.hover, state.rocket]) {
    if (v) for (const wh of v.wheels || []) inVehicle.add(wh);
    if (v) for (const p of v.liftPads || []) inVehicle.add(p);
  }
  const loose = state.sim.points.filter((d) => d.motor && !inVehicle.has(d));
  if (loose.length > 0) {
    driveVehicle(state.sim, { kind: 'loose', wheels: loose, body: loose[0], thrusters: [], liftPads: [] }, throttle);
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  canvas.style.width = '100vw';
  canvas.style.height = '100vh';
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
}

function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) / r.width * VIEW_W,
    y: (e.clientY - r.top) / r.height * VIEW_H,
  };
}

function handleMouse(e) {
  const p = toWorld(e);
  state.mouse = p;
  if (e.type === 'mousedown') {
    ensureAudio();
    if (p.y < 56 && state.toolZones) {
      for (const z of state.toolZones) {
        if (p.x >= z.x && p.x <= z.x + z.w) { selectTool(state.toolbar, z.id); playPop(); return; }
      }
    }
    if (p.y >= 56 && p.y < TOOLBAR_H && state.stripZones) {
      for (const z of state.stripZones.presets) {
        if (p.x >= z.x && p.x <= z.x + z.w) {
          snapshot();
          const msg = buildPreset(state.sim, state.grid, z.id, state.scene);
          if (msg) { state.message = msg; state.messageTimer = 2; }
          playSnap();
          return;
        }
      }
      for (const z of state.stripZones.gravity) {
        if (p.x >= z.x && p.x <= z.x + z.w) {
          state.gravityId = z.id;
          applyGravity(state.sim, z.id);
          state.message = `Gravity: ${gravityById(z.id).label}!`;
          state.messageTimer = 2;
          playPop();
          return;
        }
      }
    }
    if (state.panelZones) {
      for (const [key, z] of Object.entries(state.panelZones)) {
        if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) {
          if (key === 'windMinus' || key === 'windPlus') {
            state.wind = nextWind(state.wind, key === 'windPlus' ? 1 : -1);
            state.sim.wind = state.wind;
            state.message = `Wind: ${state.wind > 0 ? '▶' : state.wind < 0 ? '◀' : '—'} ${state.wind}`;
            state.messageTimer = 2;
          } else if (key === 'stress') {
            state.stressOn = !state.stressOn;
            state.message = state.stressOn ? 'Stress heatmap ON — red beams are about to snap!' : 'Stress heatmap off.';
            state.messageTimer = 2;
          } else if (key === 'slowmo') {
            state.slowMo = !state.slowMo;
            state.message = state.slowMo ? 'Slow-mo 0.25x — watch the collapse frame by frame!' : 'Full speed!';
            state.messageTimer = 2;
          } else if (key === 'mode') {
            state.mode = MODES[(MODES.indexOf(state.mode) + 1) % MODES.length];
            state.message = `Mode: ${state.mode.toUpperCase()}`;
            state.messageTimer = 2;
          }
          playPop();
          return;
        }
      }
    }
    if (p.y < TOOLBAR_H + 4) return;
    const t = selectedTool(state.toolbar);
    if (t.mode === 'brush') {
      state.brushing = true;
      snapshot();
      brushAt(state.sim, state.grid, state.toolbar, p.x, p.y);
    } else if (t.mode === 'gust') {
      state.drag = { x1: p.x, y1: p.y, x2: p.x, y2: p.y, gust: true };
    } else if (isDragTool(state.toolbar)) {
      state.drag = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    } else {
      snapshot();
      const made = clickTool(state.sim, state.grid, state.toolbar, p.x, p.y);
      if (made && made.thrusters && made.kind === 'rocket') state.rocket = made;
      if (made && made.kind === 'hover') state.hover = made;
      playThunk();
    }
  } else if (e.type === 'mousemove') {
    if (state.drag) { state.drag.x2 = p.x; state.drag.y2 = p.y; }
    if (state.brushing) brushAt(state.sim, state.grid, state.toolbar, p.x, p.y);
  } else if (e.type === 'mouseup') {
    state.brushing = false;
    if (!state.drag) return;
    const d = state.drag;
    state.drag = null;
    if (d.gust) {
      state.sim.gust = (d.x2 - d.x1) * 12;
      playGust();
      return;
    }
    if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 14) {
      snapshot();
      const made = placeDrag(state.sim, state.grid, state.toolbar, d.x1, d.y1, d.x2, d.y2);
      if (made) playSnap();
    }
  }
}

export function handleKeys(e) {
  const k = e.key.toLowerCase();
  if (k === 'arrowup') { state.keys.up = true; e.preventDefault(); return; }
  if (k === 'arrowdown') { state.keys.down = true; e.preventDefault(); return; }
  if (k === ' ') { state.paused = !state.paused; e.preventDefault(); return; }
  if (k === 't') { startTrial(); return; }
  if (k === 'c') { setScene(state.scene); state.message = 'Cleared — build again!'; state.messageTimer = 2; return; }
  if (k === 'u') {
    const last = state.undoStack.pop();
    if (last) restoreSnapshot(last);
    return;
  }
  if (k === 'n') {
    setScene(SCENES[(state.sceneIndex + 1) % SCENES.length].id);
    state.message = `Scene: ${SCENES[state.sceneIndex].label}`;
    state.messageTimer = 2;
    return;
  }
  if (k === 'm') {
    state.mode = MODES[(MODES.indexOf(state.mode) + 1) % MODES.length];
    state.message = `Mode: ${state.mode.toUpperCase()}`;
    state.messageTimer = 2;
    return;
  }
  if (k === 'g') {
    state.gravityId = nextGravity(state.gravityId);
    applyGravity(state.sim, state.gravityId);
    state.message = `Gravity: ${gravityById(state.gravityId).label}!`;
    state.messageTimer = 2;
    playPop();
    return;
  }
  if (k === 'h') { state.stressOn = !state.stressOn; return; }
  if (k === 'x') { state.slowMo = !state.slowMo; return; }
  if (k === ',') { state.wind = nextWind(state.wind, -1); state.sim.wind = state.wind; return; }
  if (k === '.') { state.wind = nextWind(state.wind, 1); state.sim.wind = state.wind; return; }
  toolForKey(state.toolbar, k);
}

function handleKeyUp(e) {
  const k = e.key.toLowerCase();
  if (k === 'arrowup') state.keys.up = false;
  if (k === 'arrowdown') state.keys.down = false;
}

function drawFrame() {
  drawWorld(ctx, state.sim, state.grid, state.scene, state.stressOn);
  state.toolZones = drawToolbar(ctx, state.toolbar, state.scene, state.score, state.stars, state.medals);
  state.stripZones = drawToolbarStrip(ctx, state.toolbar, state.gravityId);
  state.panelZones = drawSidePanel(ctx, state);
  drawHud(ctx, state);
}

function tick(dtScale = 1) {
  stepWorld(state.sim, (c, x, y) => {
    playCrash();
    chainSnap(state.chains, x, y, state.sim.time);
  });
  stepGrid(state.grid, state.sim.ground, gridEvents(), state.sim.gravity, state.sim.wind);
  stepChains(state.chains);
  checkBombs();
  const throttle = currentThrottle();
  driveAll(throttle);
  if (throttle !== 0 && state.sim.time % 0.5 < DT) playEngine();
  if (state.testing) {
    state.testTime += DT;
    if (state.scene === 'volcano' && state.chaosTimer > 0) {
      state.chaosTimer -= DT;
      if (state.chaosTimer <= 0) {
        state.chaosTimer = 2.5;
        spawnBomb(state.sim, 300 + Math.random() * 680, 110);
        paint(state.grid, 640, 240, M.EMBER, 24);
      }
    }
    const result = checkTrial(state);
    if (result) endTrial(result);
  }
  if (state.mode === 'chaos') chaosTick();
  if (state.chaosEventTimer > 0) {
    state.chaosEventTimer -= DT;
    if (state.chaosEventTimer <= 0) state.chaosEvent = '';
  }
  if (state.messageTimer > 0) {
    state.messageTimer -= DT;
    if (state.messageTimer <= 0) state.message = '';
  }
}

let frameCount = 0;
function gameLoop() {
  requestAnimationFrame(gameLoop);
  if (state.paused) { drawFrame(); return; }
  frameCount++;
  // 0.25x slow-mo: the world only advances one frame in four, so the
  // player watches a collapse frame by frame at full render rate.
  if (state.slowMo && frameCount % 4 !== 0) { drawFrame(); return; }
  tick(1);
  drawFrame();
  if (state.drag) {
    ctx.strokeStyle = 'rgba(255,215,106,0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(state.drag.x1, state.drag.y1);
    ctx.lineTo(state.drag.x2, state.drag.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// One physics step for staging: world + grid + drive.
function stageStep(frames, throttle = 0, driveRocket = true) {
  for (let i = 0; i < frames; i++) {
    stepWorld(state.sim, null);
    stepGrid(state.grid, state.sim.ground, gridEvents(), state.sim.gravity, state.sim.wind);
    stepChains(state.chains);
    checkBombs();
    if (state.vehicle) driveVehicle(state.sim, state.vehicle, throttle);
    if (state.hover) driveVehicle(state.sim, state.hover, throttle);
    if (driveRocket && state.rocket) driveVehicle(state.sim, state.rocket, throttle);
  }
}

function stageShot() {
  const sceneId = shot === 'collapse' ? 'tower' : shot === 'chain' ? 'chainlab' : shot === 'stress' ? 'skydock' : 'gap';
  state.sim = createWorld(groundFor(sceneId));
  state.grid = createGrid();
  state.scene = sceneId;
  state.sceneIndex = SCENES.findIndex((s) => s.id === sceneId);
  state.vehicle = null;
  state.hover = null;
  state.rocket = null;
  state.flag = null;
  state.testing = false;
  applyGravity(state.sim, 'earth');
  state.gravityId = 'earth';
  state.stressOn = shot === 'stress' || shot === 'collapse';
  state.wind = shot === 'stress' ? 0.6 : 0;
  state.sim.wind = state.wind;
  state.slowMo = shot === 'stress';
  const demo = buildDemoScene(state.sim, state.grid, shot);
  if (shot === 'cover') {
    state.vehicle = demo.vehicle ?? null;
    state.flag = demo.flag ?? null;
    state.hover = demo.hover ?? null;
    state.rocket = demo.rocket ?? null;
    stageStep(50, 1, false);
    stageStep(10, 1, true); // 10 frames of thrust: mid-flight, still in frame
    // Light the powder chain on the right cliff so it is mid-blast at
    // capture. (No castle fires here: they burned the tower in v4's
    // first cover and sent the chain counter to x219.)
    paint(state.grid, 1010, 540, M.EMBER, 12);
    paint(state.grid, 1160, 560, M.FIRE, 10, 60);
    stageStep(10, 1);
    state.message = 'SPANSMITH v4 — stress, wind, slow-mo & medals!';
    state.score = 1250;
    state.stars = 3;
    state.medals = { gap: 'gold', chainlab: 'silver' };
  } else if (shot === 'collapse') {
    state.weights = [spawnWeight(state.sim, 620, 300), spawnWeight(state.sim, 640, 220), spawnWeight(state.sim, 665, 280)];
    stageStep(40, 0);
    blast(state.sim, 640, 480, 120, 14);
    stageStep(14, 0);
    state.message = 'TOWER SIEGE — stress heatmap shows the red beams!';
    state.score = 420;
    state.stars = 1;
  } else if (shot === 'chain') {
    const firstTop = state.sim.points.find((d) => d.kind === 'joint' && d.y < 620 && d.x > 130 && d.x < 180);
    if (firstTop) firstTop.px = firstTop.x - 16;
    stageStep(8, 0);
    paint(state.grid, 590, 636, M.EMBER, 14); // on the powder trail
    stageStep(26, 0);
    state.message = 'CHAIN LAB — light it and watch it chain!';
    state.score = 900;
    state.stars = 2;
    state.medals = { chainlab: 'gold' };
  } else if (shot === 'stress') {
    state.hover = demo.hover ?? null;
    state.dockPads = demo.dockPads ?? null;
    stageStep(60, 1, false);
    paint(state.grid, 420, 300, M.FIRE, 14, 60);
    stageStep(12, 1);
    state.message = 'SKY DOCK — wind gusts, slow-mo 0.25x, hovercraft landing!';
    state.score = 760;
    state.stars = 2;
    state.medals = { skydock: 'silver', gap: 'gold' };
  }
}

function init() {
  resize();
  window.addEventListener('resize', resize);
  canvas.addEventListener('mousedown', handleMouse);
  canvas.addEventListener('mousemove', handleMouse);
  canvas.addEventListener('mouseup', handleMouse);
  window.addEventListener('keydown', handleKeys);
  window.addEventListener('keyup', handleKeyUp);
  setScene('gap');
  if (shot) {
    stageShot();
    drawFrame();
    if (statusEl) statusEl.textContent = `shot:${shot} errors:${window.__spansmithErrors.length}`;
    document.title = `SPANSMITH v4 shot=${shot} errors=${window.__spansmithErrors.length}`;
  } else {
    state.message = 'Build a bridge — T to test, N scenes, G gravity, H stress, X slow-mo!';
    state.messageTimer = 6;
    gameLoop();
  }
}

init();
