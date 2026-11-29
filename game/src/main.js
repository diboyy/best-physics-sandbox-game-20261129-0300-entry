// main.js — SPANSMITH v2 game loop, input, modes and ?shot= staging.
// Modes: Free Play (no goal), Trials (one goal per scene), Chaos (random
// quakes, floods and meteor storms every few seconds). Six scenes, fourteen
// tools, two physics layers (verlet structures + falling-sand materials).

import { createSim, stepSim, blast, createGrid, stepGrid, paint, eraseSand, countType, M } from './physics.js';
import { buildToolbar, selectTool, toolForKey, placeDrag, clickTool, brushAt, isDragTool, selectedTool } from './tools.js';
import { SCENES, groundFor, setupScene, checkTrial, buildDemoScene } from './levels.js';
import { drawWorld, drawToolbar, drawHud, VIEW_W, VIEW_H, TOOLBAR_H } from './render.js';
import { playThunk, playSnap, playCrash, playWin, playPop, playBoom, playSplash, playSizzle, playGust, ensureAudio } from './audio.js';
import { spawnCart, spawnWeight, spawnBomb, clearPlayer } from './parts.js';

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
  scene: 'gap',
  sceneIndex: 0,
  mode: 'trials',
  score: 0,
  stars: 0,
  message: '',
  messageTimer: 0,
  testing: false,
  testTime: 0,
  cart: null,
  weights: null,
  paused: false,
  drag: null,
  brushing: false,
  mouse: { x: 0, y: 0 },
  undoStack: [],
  snapsAtStart: 0,
  woodStart: 0,
  woodLeft: 0,
  hutLinksAtStart: 0,
  chaosTimer: 0,
  chaosEvent: '',
  chaosEventTimer: 0,
};

function snapshot() {
  state.undoStack.push(JSON.stringify({
    dots: state.sim.dots.filter((d) => !d.fixed).map((d) => ({
      x: d.x, y: d.y, r: d.r, mass: d.mass, kind: d.kind, color: d.color,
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
    const pins = sim.dots.filter((d) => d.fixed);
    sim.dots = [...pins];
    sim.links = [];
    const map = data.dots.map((q) => {
      const d = { x: q.x, y: q.y, px: q.x, py: q.y, fixed: false, r: q.r, mass: q.mass, kind: q.kind, color: q.color };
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
  } catch { /* a bad undo is ignored */ }
}

export function setScene(id) {
  const idx = SCENES.findIndex((s) => s.id === id);
  state.sceneIndex = idx >= 0 ? idx : 0;
  state.scene = SCENES[state.sceneIndex].id;
  state.sim = createSim(groundFor(state.scene));
  state.grid = createGrid();
  state.cart = null;
  state.weights = null;
  state.testing = false;
  state.testTime = 0;
  state.message = '';
  state.undoStack = [];
  state.chaosTimer = 5;
  state.chaosEvent = '';
  const demo = setupScene(state.sim, state.grid, state.scene);
  state.cart = demo.cart ?? null;
}

function gridEvents() {
  return {
    explode: (x, y, r) => {
      blast(state.sim, x, y, r, 12);
      paint(state.grid, x, y, M.EMPTY, r);
      paint(state.grid, x, y, M.FIRE, r * 0.7);
      paint(state.grid, x, y, M.SMOKE, r * 0.9);
      state.sim.shake = Math.max(state.sim.shake, 0.8);
      playBoom();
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
    state.cart = spawnCart(state.sim, 400, 604);
  } else if (state.scene === 'tower') {
    state.weights = [spawnWeight(state.sim, 620, 300), spawnWeight(state.sim, 660, 250), spawnWeight(state.sim, 590, 250)];
  } else if (state.scene === 'dam') {
    paint(state.grid, 300, 580, M.WATER, 130);
    paint(state.grid, 300, 580, M.WATER, 130);
    playSplash();
  } else if (state.scene === 'castle') {
    state.woodStart = countType(state.grid, M.WOOD);
    state.woodLeft = state.woodStart;
    paint(state.grid, 320, 600, M.FIRE, 30);
    paint(state.grid, 960, 600, M.FIRE, 30);
    paint(state.grid, 640, 600, M.FIRE, 26);
  } else if (state.scene === 'volcano') {
    state.hutLinksAtStart = state.sim.links.length;
    state.chaosTimer = 1.5;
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
    paint(state.grid, 200 + Math.random() * 200, 120, M.WATER, 90);
    state.chaosEvent = 'FLASH FLOOD!';
    playSplash();
  } else if (roll < 0.8) {
    for (let i = 0; i < 3; i++) {
      spawnBomb(state.sim, 200 + Math.random() * 880, 90 + Math.random() * 60);
    }
    paint(state.grid, 640, 200, M.EMBER, 40);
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

function toolbarHit(x, y) {
  if (y > TOOLBAR_H) return null;
  let bx = 208;
  for (const t of state.toolbar.tools) {
    if (x >= bx && x <= bx + 70 && y >= 8 && y <= 56) return t.id;
    bx += 73;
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
      clickTool(state.sim, state.grid, state.toolbar, p.x, p.y);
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
  toolForKey(state.toolbar, k);
}

function gameLoop() {
  requestAnimationFrame(gameLoop);
  if (state.paused) {
    drawWorld(ctx, state.sim, state.grid, state.scene);
    drawToolbar(ctx, state.toolbar, state.scene, state.score, state.stars, state.mode);
    drawHud(ctx, state);
    return;
  }
  const before = state.sim.snaps;
  stepSim(state.sim, () => playCrash());
  stepGrid(state.grid, state.sim.ground, gridEvents());
  checkBombs();
  if (state.sim.snaps > before) state.score = Math.max(0, state.score - 5);

  // Cart motor: drive it right while testing the gap.
  if (state.testing && state.cart) {
    for (const w of [state.cart.w1, state.cart.w2]) {
      w.px = w.x - 2.2;
      if (w.y + w.r >= state.sim.ground(w.x) - 1) w.px = w.x - 2.6;
    }
  }
  if (state.testing) {
    state.testTime += 1 / 60;
    if (state.scene === 'castle') state.woodLeft = countType(state.grid, M.WOOD);
    if (state.scene === 'volcano' && state.chaosTimer > 0) {
      state.chaosTimer -= 1 / 60;
      if (state.chaosTimer <= 0) {
        state.chaosTimer = 2.5;
        spawnBomb(state.sim, 300 + Math.random() * 680, 90);
        paint(state.grid, 640, 220, M.EMBER, 24);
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
  drawWorld(ctx, state.sim, state.grid, state.scene);
  drawToolbar(ctx, state.toolbar, state.scene, state.score, state.stars, state.mode);
  drawHud(ctx, state);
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

function stageShot() {
  // Fresh sim + grid (no scene setup yet): buildDemoScene does its own
  // setup, so starting from setScene's bridge would double everything.
  const sceneId = shot === 'collapse' ? 'tower' : shot === 'challenge' ? 'volcano' : 'gap';
  state.sim = createSim(groundFor(sceneId));
  state.grid = createGrid();
  state.scene = sceneId;
  state.sceneIndex = SCENES.findIndex((s) => s.id === sceneId);
  state.cart = null;
  state.weights = null;
  state.testing = false;
  const demo = buildDemoScene(state.sim, state.grid, shot);
  if (shot === 'cover') {
    state.scene = 'gap';
    state.cart = demo.cart ?? null;
    state.testing = true;
    for (let i = 0; i < 95; i++) {
      stepSim(state.sim, null);
      stepGrid(state.grid, state.sim.ground, gridEvents());
      if (state.cart) for (const w of [state.cart.w1, state.cart.w2]) w.px = w.x - 2.2;
    }
    state.testing = false;
    // Light the castle towers NOW (after the long step): fire painted
    // earlier would have burned the walls away before the capture.
    // Small patches only — a big paint turns the whole wall into one
    // fireball that hides the bridge and cart. Long fuse (aux 60) so
    // flames are still alive at the capture ~24 frames later.
    paint(state.grid, 320, 540, M.FIRE, 12, 60);
    paint(state.grid, 960, 540, M.FIRE, 12, 60);
    for (let i = 0; i < 4; i++) {
      stepSim(state.sim, null);
      stepGrid(state.grid, state.sim.ground, gridEvents());
    }
    state.message = 'SPANSMITH v2 — build it, burn it, blow it up!';
    state.score = 300;
    state.stars = 3;
  } else if (shot === 'collapse') {
    state.scene = 'tower';
    for (let i = 0; i < 55; i++) {
      stepSim(state.sim, null);
      stepGrid(state.grid, state.sim.ground, gridEvents());
    }
    state.message = 'TOWER SIEGE — weights incoming!';
    state.score = 120;
    state.stars = 1;
  } else if (shot === 'challenge') {
    state.scene = 'volcano';
    state.sim.shake = 0.7;
    for (let i = 0; i < 45; i++) {
      stepSim(state.sim, null);
      stepGrid(state.grid, state.sim.ground, gridEvents());
    }
    // Re-light the peak after the step: flames burn out in ~30 frames,
    // so the capture needs fresh fire — painted above the mountain
    // surface (peak y=340), never inside the terrain.
    paint(state.grid, 640, 300, M.FIRE, 40);
    paint(state.grid, 640, 320, M.EMBER, 26);
    paint(state.grid, 560, 400, M.FIRE, 20);
    paint(state.grid, 720, 400, M.FIRE, 20);
    for (let i = 0; i < 6; i++) {
      stepSim(state.sim, null);
      stepGrid(state.grid, state.sim.ground, gridEvents());
    }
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
  setScene('gap');
  if (shot) {
    stageShot();
  } else {
    state.message = 'Build a bridge — press T to test the cart, N for scenes, M for modes!';
    state.messageTimer = 6;
  }
  gameLoop();
}

init();
