// main.js — SPANSMITH game loop, mouse/keyboard input, modes and ?shot= staging.

import { createWorld, stepWorld, groundYAt } from './physics.js';
import { buildToolbar, selectTool, toolForKey, placePart, clickPart, isDragTool, TOOLS } from './tools.js';
import { LEVELS, makeAnchors, challengeGap, challengeTower, challengeQuake, checkGoal, buildDemoScene } from './levels.js';
import { drawWorld, drawToolbar, drawHud, VIEW_W, VIEW_H, TOOLBAR_H } from './render.js';
import { playThunk, playSnap, playCrash, playWin, playPop, ensureAudio } from './audio.js';
import { spawnCart, clearDynamic } from './parts.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot') || '';

const state = {
  world: createWorld(),
  toolbar: buildToolbar(),
  level: 'gap',
  levelIndex: 1,
  score: 0,
  stars: 0,
  message: '',
  messageTimer: 0,
  testing: false,
  testTimer: 0,
  cart: null,
  paused: false,
  drag: null,
  mouse: { x: 0, y: 0 },
  undoStack: [],
};

function snapshot() {
  // Cheap undo: remember point/constraint counts is not enough, so store a
  // serialised copy of the live (non-pinned) structure.
  state.undoStack.push(JSON.stringify({
    points: state.world.points.filter((p) => !p.pin).map((p) => ({ x: p.x, y: p.y, r: p.r, mass: p.mass, kind: p.kind, color: p.color })),
    cons: state.world.cons.map((c) => ({ a: state.world.points.indexOf(c.a), b: state.world.points.indexOf(c.b), kind: c.kind, mat: c.mat, maxStrain: c.maxStrain, stiff: c.stiff, color: c.color, width: c.width })),
  }));
  if (state.undoStack.length > 30) state.undoStack.shift();
}

export function setLevel(id) {
  const idx = LEVELS.findIndex((l) => l.id === id);
  state.levelIndex = idx >= 0 ? idx : 0;
  state.level = LEVELS[state.levelIndex].id;
  state.world = createWorld();
  state.cart = null;
  state.testing = false;
  state.testTimer = 0;
  state.message = '';
  makeAnchors(state.world);
  state.undoStack = [];
}

export function startTest() {
  if (state.testing) return;
  state.testing = true;
  state.testTimer = 0;
  state.message = '';
  ensureAudio();
  if (state.level === 'gap') {
    state.cart = spawnCart(state.world, 380, 604);
  } else if (state.level === 'tower') {
    spawnWeight(state.world, 300, 380);
    spawnWeight(state.world, 330, 340);
    spawnWeight(state.world, 270, 340);
  } else if (state.level === 'quake') {
    state.world.shake = 1;
  }
  playPop();
}

function endTest(result) {
  state.testing = false;
  state.testTimer = 0;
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
  let bx = 218;
  for (const t of TOOLS) {
    if (x >= bx && x <= bx + 92 && y >= 8 && y <= 56) return t.id;
    bx += 98;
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
    if (isDragTool(state.toolbar)) {
      state.drag = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
    } else {
      snapshot();
      clickPart(state.world, state.toolbar, p.x, p.y);
      playThunk();
    }
  } else if (e.type === 'mousemove') {
    if (state.drag) { state.drag.x2 = p.x; state.drag.y2 = p.y; }
  } else if (e.type === 'mouseup') {
    if (state.drag) {
      const d = state.drag;
      state.drag = null;
      if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 14) {
        snapshot();
        const made = placePart(state.world, state.toolbar, d.x1, d.y1, d.x2, d.y2);
        if (made) playSnap();
      }
    }
  }
}

export function handleKeys(e) {
  const k = e.key.toLowerCase();
  if (k === ' ') { state.paused = !state.paused; e.preventDefault(); return; }
  if (k === 't') { startTest(); return; }
  if (k === 'c') { clearDynamic(state.world); state.cart = null; state.testing = false; state.message = 'Cleared — build again!'; state.messageTimer = 2; return; }
  if (k === 'u') {
    const last = state.undoStack.pop();
    if (last) { /* undo restores the last snapshot by rebuilding live points */ restoreSnapshot(last); }
    return;
  }
  if (k === 'q') {
    setLevel(LEVELS[(state.levelIndex + 1) % LEVELS.length].id);
    state.message = `Mode: ${LEVELS[state.levelIndex].label}`;
    state.messageTimer = 2;
    return;
  }
  toolForKey(state.toolbar, k);
}

function restoreSnapshot(json) {
  try {
    const data = JSON.parse(json);
    const world = state.world;
    const pins = world.points.filter((p) => p.pin);
    world.points = [...pins];
    world.cons = [];
    const map = data.points.map((q) => {
      const p = { x: q.x, y: q.y, ox: q.x, oy: q.y, pin: false, r: q.r, mass: q.mass, kind: q.kind, color: q.color };
      world.points.push(p);
      return p;
    });
    for (const c of data.cons) {
      const a = world.points[c.a], b = world.points[c.b];
      if (!a || !b) continue;
      world.cons.push({ a, b, rest: Math.hypot(b.x - a.x, b.y - a.y), kind: c.kind, mat: c.mat, maxStrain: c.maxStrain, stiff: c.stiff, broken: false, color: c.color, width: c.width });
    }
  } catch { /* ignore a bad undo */ }
}

function gameLoop() {
  requestAnimationFrame(gameLoop);
  if (state.paused) {
    drawWorld(ctx, state.world);
    drawToolbar(ctx, state.toolbar, state.level, state.score, state.stars);
    drawHud(ctx, state);
    return;
  }
  const before = state.world.breaks;
  stepWorld(state.world, () => playCrash());
  if (state.world.breaks > before) state.score = Math.max(0, state.score - 5);
  // Cart motor: push it right while testing the gap.
  if (state.testing && state.cart) {
    for (const w of [state.cart.w1, state.cart.w2]) {
      w.ox = w.x - 2.2; // steady drive to the right
      if (w.y + w.r >= groundYAt(w.x) - 1) w.ox = w.x - 2.6;
    }
    state.testTimer += 1 / 60;
  } else if (state.testing) {
    state.testTimer += 1 / 60;
  }
  if (state.testing) {
    const result = checkGoal(state);
    if (result) endTest(result);
  }
  if (state.messageTimer > 0) {
    state.messageTimer -= 1 / 60;
    if (state.messageTimer <= 0) state.message = '';
  }
  drawWorld(ctx, state.world);
  drawToolbar(ctx, state.toolbar, state.level, state.score, state.stars);
  drawHud(ctx, state);
  // Drag ghost line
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
  // Deterministic staged scenes for screenshots: build, then step physics
  // synchronously so the capture shows motion, not the first frame.
  const demo = buildDemoScene(state.world, shot);
  state.level = shot === 'collapse' ? 'tower' : shot === 'quake' ? 'quake' : 'gap';
  if (shot === 'bridge') {
    state.cart = demo.cart;
    state.testing = true;
    for (let i = 0; i < 95; i++) {
      stepWorld(state.world, null);
      if (state.cart) for (const w of [state.cart.w1, state.cart.w2]) w.ox = w.x - 2.2;
    }
    state.testing = false;
    state.message = 'SPAN THE GAP — cart crossing!';
    state.score = 300; state.stars = 3;
  } else if (shot === 'collapse') {
    for (let i = 0; i < 55; i++) stepWorld(state.world, null);
    state.message = 'TOWER DOWN! Rebuild stronger!';
    state.score = 120; state.stars = 1;
  } else if (shot === 'quake') {
    for (let i = 0; i < 45; i++) stepWorld(state.world, null);
    state.message = 'QUAKE TEST — hold on!';
    state.score = 200; state.stars = 2;
  }
}

function init() {
  resize();
  window.addEventListener('resize', resize);
  canvas.addEventListener('mousedown', handleMouse);
  canvas.addEventListener('mousemove', handleMouse);
  canvas.addEventListener('mouseup', handleMouse);
  window.addEventListener('keydown', handleKeys);
  if (shot) {
    stageShot();
  } else {
    setLevel('gap');
    state.message = 'Build a bridge, press T to test the cart!';
    state.messageTimer = 6;
    // A starter scaffold so the first screen is never empty.
    challengeGap(state.world);
    // …then clear it back to anchors only? No — keep the demo bridge as the
    // opening scene; the player can press C to clear and build their own.
  }
  gameLoop();
}

init();
