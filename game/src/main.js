// main.js — SPANSMITH v3 game loop, input, modes and ?shot= staging.
// Modes: Free Play (no goal), Trials (one goal per scene), Chaos (random
// quakes, floods and meteor storms every few seconds). Seven scenes,
// eighteen tools, four gravities, motor vehicles with throttle, and a
// chain-reaction tracker that turns every cascade into a visible combo.
// Two physics layers (verlet structures + falling-sand materials).

import { createSim, stepSim, blast } from './engine.js';
import { createGrid, stepGrid, paint, countType, M } from './sand.js';
import { buildToolbar, selectTool, toolForKey, placeDrag, clickTool, brushAt, isDragTool, selectedTool } from './tools.js';
import { SCENES, groundFor, setupScene, checkTrial, buildDemoScene } from './scenes.js';
import { drawWorld, drawToolbar, drawToolbarStrip, drawHud, VIEW_W, VIEW_H, TOOLBAR_H } from './render.js';
import { playThunk, playSnap, playCrash, playWin, playPop, playBoom, playSplash, playSizzle, playGust, playChain, playEngine, ensureAudio } from './audio.js';
import { spawnWeight, spawnBomb } from './parts.js';
import { buildMotorCart, driveVehicle, spawnFlag } from './vehicles.js';
import { applyGravity, nextGravity, gravityById } from './gravity.js';
import { createChainTracker, chainEvent, chainSnap, stepChains, resetChains } from './chains.js';
import { buildPreset } from './presets.js';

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
  stripZones: null,
  scene: 'gap',
  sceneIndex: 0,
  mode: 'trials',
  gravityId: 'earth',
  chains: createChainTracker(),
  score: 0,
  stars: 0,
  message: '',
  messageTimer: 0,
  testing: false,
  testTime: 0,
  vehicle: null,
  rocket: null,
  flag: null,
  weights: null,
  paused: false,
  drag: null,
  brushing: false,
  mouse: { x: 0, y: 0 },
  keys: { up: false, down: false },
  undoStack: [],
  snapsAtStart: 0,
  towerLinksAtStart: 0,
  towerTopY: 0,
  woodStart: 0,
  woodLeft: 0,
  hutLinksAtStart: 0,
  chaosTimer: 0,
  chaosEvent: '',
  chaosEventTimer: 0,
};

function snapshot() {
  state.undoStack.push(JSON.stringify({
    dots: state.sim.dots.filter((d) => !d.pinned).map((d) => ({
      x: d.x, y: d.y, r: d.r, mass: d.mass, kind: d.kind, color: d.color,
      motor: d.motor, thrust: d.thrust,
    })),
    links: state.sim.links.map((c) => ({
      a: state.sim.dots.indexOf(c.a), b: state.sim.dots.indexOf(c.b),
      kind: c.kind, mat: c.mat, limit: c.limit, stiff: c.stiff, color: c.color, width: c.width,
    })),
  }));
  if (state.undoStack.length > 30) state.undoStack.shift();
}

function restoreSnapshot(json) {
  try {
    const data = JSON.parse(json);
    const sim = state.sim;
    const pins = sim.dots.filter((d) => d.pinned);
    sim.dots = [...pins];
    sim.links = [];
    const map = data.dots.map((q) => {
      const d = { x: q.x, y: q.y, px: q.x, py: q.y, pinned: false, r: q.r, mass: q.mass, kind: q.kind, color: q.color, motor: q.motor, thrust: q.thrust };
      sim.dots.push(d);
      return d;
    });
    for (const c of data.links) {
      const a = sim.dots[c.a], b = sim.dots[c.b];
      if (!a || !b) continue;
      sim.links.push({
        a, b, rest: Math.hypot(b.x - a.x, b.y - a.y), kind: c.kind, mat: c.mat,
        limit: c.limit, stiff: c.stiff, broken: false, color: c.color, width: c.width,
      });
    }
    state.vehicle = null;
    state.rocket = null;
  } catch { /* a bad undo is ignored */ }
}

export function setScene(id) {
  const idx = SCENES.findIndex((s) => s.id === id);
  state.sceneIndex = idx >= 0 ? idx : 0;
  state.scene = SCENES[state.sceneIndex].id;
  state.sim = createSim(groundFor(state.scene));
  state.grid = createGrid();
  state.vehicle = null;
  state.rocket = null;
  state.flag = null;
  state.weights = null;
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
  state.flag = demo.flag ?? null;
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
    // Record the tower top BEFORE the weights spawn: the min-y dot must
    // be a tower joint, or a falling weight reads as a collapsed tower.
    state.towerLinksAtStart = state.sim.links.length;
    state.towerTopY = Math.min(...state.sim.dots.map((d) => d.y));
    state.weights = [spawnWeight(state.sim, 620, 300), spawnWeight(state.sim, 640, 220), spawnWeight(state.sim, 665, 280)];
  } else if (state.scene === 'dam') {
    paint(state.grid, 300, 600, M.WATER, 130);
    paint(state.grid, 300, 600, M.WATER, 130);
    playSplash();
  } else if (state.scene === 'castle') {
    state.woodStart = countType(state.grid, M.WOOD);
    state.woodLeft = state.woodStart;
    paint(state.grid, 320, 620, M.FIRE, 30);
    paint(state.grid, 960, 620, M.FIRE, 30);
    paint(state.grid, 640, 620, M.FIRE, 26);
  } else if (state.scene === 'volcano') {
    state.hutLinksAtStart = state.sim.links.length;
    state.chaosTimer = 1.5;
  } else if (state.scene === 'chainlab') {
    resetChains(state.chains);
    paint(state.grid, 590, 600, M.EMBER, 14); // light the powder trail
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
    for (let i = 0; i < 3; i++) {
      spawnBomb(state.sim, 200 + Math.random() * 880, 110 + Math.random() * 60);
    }
    paint(state.grid, 640, 220, M.EMBER, 40);
    state.chaosEvent = 'METEOR SHOWER!';
    playBoom();
  } else {
    state.sim.gust = (Math.random() < 0.5 ? -1 : 1) * 900;
    state.chaosEvent = 'HURRICANE GUST!';
    playGust();
  }
  state.chaosEventTimer = 3;
}

// Bombs detonate on a hard landing: ground contact or smacking a bar.
function checkBombs() {
  const sim = state.sim;
  for (const b of [...sim.dots]) {
    if (b.kind !== 'bomb') continue;
    let hit = b.y + b.r >= sim.ground(b.x) - 2;
    if (!hit) {
      for (const c of sim.links) {
        if (c.kind === 'rope') continue;
        const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
        const len2 = dx * dx + dy * dy;
        if (!len2) continue;
        let t = ((b.x - c.a.x) * dx + (b.y - c.a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = c.a.x + dx * t, cy = c.a.y + dy * t;
        if (Math.hypot(b.x - cx, b.y - cy) < b.r + c.width / 2) { hit = true; break; }
      }
    }
    if (!hit) continue;
    sim.dots = sim.dots.filter((d) => d !== b);
    gridEvents().explode(b.x, b.y, 90);
  }
}

// Throttle right now: ArrowUp/Down held by the player, or auto-drive
// during a vehicle trial.
function currentThrottle() {
  if (state.keys.up) return 1;
  if (state.keys.down) return -1;
  if (state.testing && (state.scene === 'gap' || state.scene === 'chainlab')) return 1;
  return 0;
}

function driveAll(throttle) {
  if (state.vehicle) driveVehicle(state.sim, state.vehicle, throttle);
  if (state.rocket) driveVehicle(state.sim, state.rocket, throttle);
  // Loose motor wheels (dropped with the Motor tool) drive too.
  const inVehicle = new Set();
  for (const v of [state.vehicle, state.rocket]) {
    if (v) for (const w of v.wheels) inVehicle.add(w);
  }
  const loose = state.sim.dots.filter((d) => d.motor && !inVehicle.has(d));
  if (loose.length > 0) {
    driveVehicle(state.sim, { kind: 'loose', wheels: loose, body: loose[0], thrusters: [] }, throttle);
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

// Row-1 toolbar hit: 14 buttons, 70 wide, 73 apart, starting at x=208.
function toolbarHit(x, y) {
  if (y < 8 || y > 56) return null;
  let bx = 208;
  for (const t of state.toolbar.tools.slice(0, 14)) {
    if (x >= bx && x <= bx + 70) return t.id;
    bx += 73;
  }
  return null;
}

// Row-2 strip hit: small tool chips, preset buttons, gravity chips.
function stripHit(x, y) {
  if (y < 66 || y > 90 || !state.stripZones) return null;
  for (const z of state.stripZones.tools) {
    if (x >= z.x && x <= z.x + z.w) return { kind: 'tool', id: z.id };
  }
  for (const z of state.stripZones.presets) {
    if (x >= z.x && x <= z.x + z.w) return { kind: 'preset', id: z.id };
  }
  for (const z of state.stripZones.gravity) {
    if (x >= z.x && x <= z.x + z.w) return { kind: 'gravity', id: z.id };
  }
  return null;
}

function handleMouse(e) {
  const p = toWorld(e);
  state.mouse = p;
  if (e.type === 'mousedown') {
    ensureAudio();
    const hit = toolbarHit(p.x, p.y);
    if (hit) { selectTool(state.toolbar, hit); playPop(); return; }
    const strip = stripHit(p.x, p.y);
    if (strip) {
      if (strip.kind === 'tool') { selectTool(state.toolbar, strip.id); playPop(); return; }
      if (strip.kind === 'gravity') {
        state.gravityId = strip.id;
        applyGravity(state.sim, strip.id);
        state.message = `Gravity: ${gravityById(strip.id).label}!`;
        state.messageTimer = 2;
        playPop();
        return;
      }
      if (strip.kind === 'preset') {
        snapshot();
        const msg = buildPreset(state.sim, state.grid, strip.id, state.scene);
        if (msg) { state.message = msg; state.messageTimer = 2; }
        playSnap();
        return;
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
      if (made && made.thrusters) state.rocket = made; // a clicked rocket becomes the driven vehicle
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
  toolForKey(state.toolbar, k);
}

function handleKeyUp(e) {
  const k = e.key.toLowerCase();
  if (k === 'arrowup') state.keys.up = false;
  if (k === 'arrowdown') state.keys.down = false;
}

function drawFrame() {
  drawWorld(ctx, state.sim, state.grid, state.scene);
  drawToolbar(ctx, state.toolbar, state.scene, state.score, state.stars, state.mode);
  state.stripZones = drawToolbarStrip(ctx, state.toolbar, state.gravityId);
  drawHud(ctx, state);
}

function gameLoop() {
  requestAnimationFrame(gameLoop);
  if (state.paused) {
    drawFrame();
    return;
  }
  const before = state.sim.snaps;
  stepSim(state.sim, (c, x, y) => {
    playCrash();
    chainSnap(state.chains, x, y, state.sim.time);
  });
  stepGrid(state.grid, state.sim.ground, gridEvents(), state.sim.gravity);
  stepChains(state.chains);
  checkBombs();
  const throttle = currentThrottle();
  driveAll(throttle);
  if (throttle !== 0 && state.sim.time % 0.5 < 1 / 60) playEngine();

  if (state.testing) {
    state.testTime += 1 / 60;
    if (state.scene === 'castle') state.woodLeft = countType(state.grid, M.WOOD);
    if (state.scene === 'volcano' && state.chaosTimer > 0) {
      state.chaosTimer -= 1 / 60;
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
    state.chaosEventTimer -= 1 / 60;
    if (state.chaosEventTimer <= 0) state.chaosEvent = '';
  }
  if (state.messageTimer > 0) {
    state.messageTimer -= 1 / 60;
    if (state.messageTimer <= 0) state.message = '';
  }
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

// One deterministic-ish physics step for staging: sim + grid + drive.
// `driveRocket` lets the cover fire the rocket only briefly: a rocket
// under full thrust for 80 frames tumbles (the sequential constraint
// solver feeds tiny asymmetries into rotation), but 30 frames of thrust
// lifts it cleanly upright and it coasts the rest of the staging.
function stageStep(frames, throttle = 0, driveRocket = true) {
  for (let i = 0; i < frames; i++) {
    stepSim(state.sim, null);
    stepGrid(state.grid, state.sim.ground, gridEvents(), state.sim.gravity);
    stepChains(state.chains);
    checkBombs();
    if (state.vehicle) driveVehicle(state.sim, state.vehicle, throttle);
    if (driveRocket && state.rocket) driveVehicle(state.sim, state.rocket, throttle);
  }
}

function stageShot() {
  const sceneId = shot === 'collapse' ? 'tower' : shot === 'chain' ? 'chainlab' : shot === 'challenge' ? 'volcano' : 'gap';
  state.sim = createSim(groundFor(sceneId));
  state.grid = createGrid();
  state.scene = sceneId;
  state.sceneIndex = SCENES.findIndex((s) => s.id === sceneId);
  state.vehicle = null;
  state.rocket = null;
  state.flag = null;
  state.weights = null;
  state.testing = false;
  applyGravity(state.sim, 'earth');
  state.gravityId = 'earth';
  const demo = buildDemoScene(state.sim, state.grid, shot);
  if (shot === 'cover') {
    state.vehicle = demo.vehicle ?? null;
    state.flag = demo.flag ?? null;
    state.rocket = demo.rocket ?? null;
    // Drive the cart across the bridge for 50 frames (the rocket sits
    // on the ground), then fire the rocket for the last 30 frames so it
    // is freshly mid-flight, upright, at capture.
    stageStep(50, 1, false);
    stageStep(30, 1, true);
    // Light the castle towers NOW (after the long step): fire painted
    // earlier would have burned the walls away before the capture.
    paint(state.grid, 320, 540, M.FIRE, 12, 60);
    paint(state.grid, 960, 540, M.FIRE, 12, 60);
    // Light the powder chain on the right cliff so it is mid-blast.
    paint(state.grid, 1010, 540, M.EMBER, 12);
    paint(state.grid, 1160, 560, M.FIRE, 10, 60);
    stageStep(10, 1);
    state.message = 'SPANSMITH v3 — gravity, motors & chain reactions!';
    state.score = 1250;
    state.stars = 3;
  } else if (shot === 'collapse') {
    state.weights = [spawnWeight(state.sim, 620, 300), spawnWeight(state.sim, 640, 220), spawnWeight(state.sim, 665, 280)];
    stageStep(40, 0);
    // Break the middle tower's core so it is genuinely mid-collapse at
    // capture: weights alone only dent a tower built to survive them.
    blast(state.sim, 640, 480, 120, 14);
    stageStep(14, 0);
    state.message = 'TOWER SIEGE — weights incoming!';
    state.score = 420;
    state.stars = 1;
  } else if (shot === 'chain') {
    // Tip the first domino, then light the powder trail a few frames
    // later so the cascade is fresh at capture.
    const firstTop = state.sim.dots.find((d) => d.kind === 'joint' && d.y < 620 && d.x > 130 && d.x < 180);
    if (firstTop) firstTop.px = firstTop.x - 4;
    stageStep(8, 0);
    paint(state.grid, 590, 600, M.EMBER, 14);
    stageStep(26, 0);
    state.message = 'CHAIN LAB — light it and watch it chain!';
    state.score = 900;
    state.stars = 2;
  } else if (shot === 'challenge') {
    state.sim.shake = 0.7;
    stageStep(45, 0);
    paint(state.grid, 640, 320, M.FIRE, 40);
    paint(state.grid, 640, 340, M.EMBER, 26);
    paint(state.grid, 560, 420, M.FIRE, 20);
    paint(state.grid, 720, 420, M.FIRE, 20);
    stageStep(6, 0);
    state.message = 'VOLCANO TRIAL — protect the hut!';
    state.score = 200;
    state.stars = 2;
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
    // ?shot= captures are frozen right after staging: the live loop
    // would burn the staged fires out and let the popups expire before
    // the capture. The frame below is the staged scene, drawn once.
    drawFrame();
  } else {
    state.message = 'Build a bridge — press T to test the motor cart, N for scenes, G for gravity!';
    state.messageTimer = 6;
    gameLoop();
  }
}

init();
