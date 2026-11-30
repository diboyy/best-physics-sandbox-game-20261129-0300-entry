// render.js — all drawing for SPANSMITH v4, written from scratch.
// One canvas, no assets: sky with sun, clouds, hills and balloons, the
// terrain, the materials grid, verlet parts coloured by the STRESS
// heatmap when it is on (green -> amber -> red), wind streamers that
// show which way the wind blows, sparks and thruster flames, the
// two-row toolbar (20 tools, presets, gravity chips), a side panel for
// wind / stress / slow-mo / mode, and the HUD with score, stars,
// medals, chain counter and trial banners.

import { SCENES } from './scenes.js';
import { CELL, COLS, ROWS, MAT_COLORS, M } from './sand.js';
import { PRESETS } from './presets.js';
import { GRAVITY_ORDER, GRAVITIES } from './engine.js';
import { stressColor, stressBands } from './stress.js';
import { windLabel } from './wind.js';

export const VIEW_W = 1280, VIEW_H = 720;
export const TOOLBAR_H = 96;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, w, scene) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, scene.sky[0]);
  g.addColorStop(1, scene.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = scene.id === 'volcano' || scene.id === 'castle' ? '#ff9a5a' : '#ffd23d';
  ctx.beginPath(); ctx.arc(1120, 150, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,210,61,0.18)';
  ctx.beginPath(); ctx.arc(1120, 150, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  const drift = (w.time * 6 + w.wind * 40 * w.time) % 1400;
  for (const [cx, cy, cw] of [[180, 130, 90], [520, 110, 70], [820, 140, 100], [1080, 220, 60], [340, 210, 60], [660, 250, 80]]) {
    const x = ((cx + drift) % 1400) - 60;
    ctx.beginPath(); ctx.ellipse(x, cy, cw, cw * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= VIEW_W; x += 16) ctx.lineTo(x, 600 - 36 * Math.sin(x / 260) - 14 * Math.sin(x / 97));
  ctx.lineTo(VIEW_W, 640);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let i = 0; i < 40; i++) ctx.fillRect((i * 197) % VIEW_W, (i * 89) % 160 + 100, 2, 2);
}

function drawBalloons(ctx, w) {
  const cols = ['#e05252', '#2e8a7a', '#8a5fc0'];
  for (let i = 0; i < 3; i++) {
    const bx = (([380, 760, 1060][i] + w.time * (6 + i * 3)) % 1400) - 60;
    const by = [175, 145, 205][i] + Math.sin(w.time * 0.7 + i * 2) * 6;
    ctx.fillStyle = cols[i];
    ctx.beginPath(); ctx.ellipse(bx, by, 30, 36, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.ellipse(bx - 10, by - 8, 10, 18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx - 14, by + 28); ctx.lineTo(bx - 8, by + 48);
    ctx.moveTo(bx + 14, by + 28); ctx.lineTo(bx + 8, by + 48);
    ctx.stroke();
    ctx.fillStyle = '#8a6b46';
    ctx.fillRect(bx - 8, by + 48, 16, 12);
  }
}

function drawWindStreamers(ctx, w) {
  if (Math.abs(w.wind) < 0.15 && Math.abs(w.gust) < 50) return;
  const speed = w.wind * 160 + w.gust * 0.1;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const y = 130 + i * 52;
    const x0 = ((i * 173 + w.time * speed) % 1500) - 110;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + 60 * Math.sign(speed || 1), y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 + 60 * Math.sign(speed || 1), y);
    ctx.lineTo(x0 + 48 * Math.sign(speed || 1), y - 5);
    ctx.moveTo(x0 + 60 * Math.sign(speed || 1), y);
    ctx.lineTo(x0 + 48 * Math.sign(speed || 1), y + 5);
    ctx.stroke();
  }
}

export function drawWorld(ctx, w, grid, sceneId, stressOn) {
  const scene = SCENES.find((s) => s.id === sceneId) ?? SCENES[0];
  drawSky(ctx, w, scene);
  drawBalloons(ctx, w);
  drawWindStreamers(ctx, w);
  // Terrain.
  ctx.fillStyle = '#2c2118';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 8) ctx.lineTo(x, w.ground(x));
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 8) {
    const y = w.ground(x);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = '#3d7a3d';
  for (let x = 0; x <= VIEW_W; x += 8) ctx.fillRect(x, w.ground(x) - 3, 8, 4);
  // Materials grid: one fillRect per run of equal colour per row.
  for (let row = 0; row < ROWS; row++) {
    let runColor = null, runStart = 0;
    for (let cx = 0; cx <= COLS; cx++) {
      const v = cx < COLS ? grid.cells[row * COLS + cx] : M.EMPTY;
      const col = v === M.EMPTY ? null : MAT_COLORS[v];
      if (col !== runColor) {
        if (runColor) ctx.fillStyle = runColor, ctx.fillRect(runStart * CELL, row * CELL, (cx - runStart) * CELL, CELL);
        runColor = col; runStart = cx;
      }
    }
  }
  // Struts: heatmap colour when stress view is on, material colour otherwise.
  for (const s of w.struts) {
    ctx.strokeStyle = stressOn ? stressColor(s.strain) : s.color;
    ctx.lineWidth = s.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.a.x, s.a.y);
    ctx.lineTo(s.b.x, s.b.y);
    ctx.stroke();
    if (stressOn && s.strain >= 0.75) {
      ctx.fillStyle = '#ff2d2d';
      ctx.beginPath(); ctx.arc((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Points.
  for (const p of w.points) {
    if (p.kind === 'anchor') {
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
      continue;
    }
    if (p.kind === 'wheel') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 3, 0, Math.PI * 2); ctx.stroke();
      const a = w.time * 3 + p.x;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (p.r - 2), p.y + Math.sin(a) * (p.r - 2));
      ctx.stroke();
      continue;
    }
    if (p.kind === 'flag') {
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y + 14); ctx.lineTo(p.x, p.y - 18); ctx.stroke();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 18); ctx.lineTo(p.x + 22, p.y - 11); ctx.lineTo(p.x, p.y - 4);
      ctx.closePath(); ctx.fill();
      continue;
    }
    if (p.kind === 'fan') {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const a = w.time * 9 + k * 2.1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 1), p.y + Math.sin(a) * (p.r - 1));
        ctx.stroke();
      }
      continue;
    }
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    if (p.kind === 'bomb') {
      ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - p.r); ctx.lineTo(p.x + 4, p.y - p.r - 6); ctx.stroke();
    }
  }
  // Flames and sparks.
  for (const f of w.flames) {
    ctx.fillStyle = f.color;
    ctx.globalAlpha = Math.max(0, f.life * 2);
    ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const s of w.sparks) {
    ctx.fillStyle = s.color;
    ctx.globalAlpha = Math.max(0, s.life * 1.6);
    ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    ctx.globalAlpha = 1;
  }
}

// Row 1: title + 20 tool buttons. Returns the hit zones.
export function drawToolbar(ctx, toolbar, sceneId, score, stars, medals) {
  ctx.fillStyle = 'rgba(10,14,24,0.92)';
  ctx.fillRect(0, 0, VIEW_W, TOOLBAR_H);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('SPANSMITH v4', 10, 26);
  ctx.fillStyle = '#cfe0ff';
  ctx.font = '12px sans-serif';
  ctx.fillText(`${SCENES.find((s) => s.id === sceneId)?.label ?? ''}  ★${stars}  ${score} pts`, 10, 44);
  const zones = [];
  let bx = 150;
  for (const t of toolbar.tools) {
    const sel = toolbar.selected === t.id;
    ctx.fillStyle = sel ? '#ffd23d' : '#232c40';
    roundRect(ctx, bx, 8, 50, 40, 6); ctx.fill();
    ctx.fillStyle = sel ? '#111' : '#dfe8ff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, bx + 25, 32);
    ctx.textAlign = 'left';
    zones.push({ id: t.id, x: bx, w: 50 });
    bx += 54;
  }
  // Medals earned, right of the tools.
  let mx = bx + 4;
  ctx.font = 'bold 13px sans-serif';
  for (const [scene, medal] of Object.entries(medals)) {
    const icon = medal === 'gold' ? '🥇' : medal === 'silver' ? '🥈' : '🥉';
    ctx.fillStyle = '#fff';
    ctx.fillText(icon, mx, 34);
    mx += 22;
  }
  return zones;
}

// Row 2: presets + gravity chips. Returns hit zones.
export function drawToolbarStrip(ctx, toolbar, gravityId) {
  const zones = { presets: [], gravity: [] };
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('PRESETS:', 10, 80);
  let bx = 76;
  for (const p of PRESETS) {
    ctx.fillStyle = '#2e4a6b';
    roundRect(ctx, bx, 60, 78, 28, 6); ctx.fill();
    ctx.fillStyle = '#dfe8ff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, bx + 39, 78);
    ctx.textAlign = 'left';
    zones.presets.push({ id: p.id, x: bx, w: 78 });
    bx += 82;
  }
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('GRAVITY:', bx + 6, 80);
  bx += 72;
  for (const gid of GRAVITY_ORDER) {
    const g = GRAVITIES[gid];
    const sel = gravityId === gid;
    ctx.fillStyle = sel ? '#ffd23d' : '#232c40';
    roundRect(ctx, bx, 60, 62, 28, 6); ctx.fill();
    ctx.fillStyle = sel ? '#111' : '#dfe8ff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${g.icon} ${g.label}`, bx + 31, 78);
    ctx.textAlign = 'left';
    zones.gravity.push({ id: gid, x: bx, w: 62 });
    bx += 66;
  }
  return zones;
}

// Right-edge panel: wind controls, stress toggle, slow-mo, mode.
export function drawSidePanel(ctx, state) {
  const x = 1188, wpx = 84;
  let y = 108;
  const zones = {};
  const button = (label, active, key) => {
    ctx.fillStyle = active ? '#ffd23d' : 'rgba(20,28,44,0.9)';
    roundRect(ctx, x, y, wpx, 30, 6); ctx.fill();
    ctx.fillStyle = active ? '#111' : '#dfe8ff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + wpx / 2, y + 19);
    ctx.textAlign = 'left';
    zones[key] = { x, y, w: wpx, h: 30 };
    y += 34;
  };
  ctx.fillStyle = 'rgba(20,28,44,0.9)';
  roundRect(ctx, x, y, wpx, 30, 6); ctx.fill();
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(windLabel(state.wind), x + wpx / 2, y + 19);
  ctx.textAlign = 'left';
  y += 34;
  button('◀ WIND', false, 'windMinus');
  button('WIND ▶', false, 'windPlus');
  button(state.stressOn ? '◆ STRESS ON' : '◇ STRESS', state.stressOn, 'stress');
  button(state.slowMo ? '▶▶ 0.25x SLOW' : '▶ 1x SPEED', state.slowMo, 'slowmo');
  button(`MODE: ${state.mode.toUpperCase()}`, false, 'mode');
  // Stress meter.
  const bands = stressBands(state.sim);
  ctx.fillStyle = 'rgba(20,28,44,0.9)';
  roundRect(ctx, x, y, wpx, 52, 6); ctx.fill();
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#4caf50'; ctx.fillText(`● ${bands.safe} safe`, x + 8, y + 16);
  ctx.fillStyle = '#ffc93d'; ctx.fillText(`● ${bands.loaded} loaded`, x + 8, y + 30);
  ctx.fillStyle = '#ff2d2d'; ctx.fillText(`● ${bands.critical + bands.snapping} hot`, x + 8, y + 44);
  return zones;
}

export function drawHud(ctx, state) {
  const c = state.chains;
  if (c.popup && c.popupTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, c.popupTimer);
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`CHAIN x${c.popup.n}! +${25 * c.popup.n}`, c.popup.x, c.popup.y - 20);
    ctx.restore();
    ctx.textAlign = 'left';
  }
  if (state.message) {
    ctx.fillStyle = 'rgba(10,14,24,0.85)';
    const wpx = Math.min(900, 40 + state.message.length * 9);
    roundRect(ctx, (VIEW_W - wpx) / 2, VIEW_H - 56, wpx, 36, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, VIEW_H - 32);
    ctx.textAlign = 'left';
  }
  if (state.chaosEvent) {
    ctx.fillStyle = '#ff5a3d';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.chaosEvent, VIEW_W / 2, 140);
    ctx.textAlign = 'left';
  }
  if (state.testing) {
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(`TRIAL ${state.testTime.toFixed(1)}s — ${SCENES.find((s) => s.id === state.scene)?.label ?? ''}`, 12, 116);
    if (state.scene === 'chainlab') ctx.fillText(`BEST CHAIN x${state.chains.best} (need x3, gold x8)`, 12, 136);
    if (state.scene === 'skydock') ctx.fillText('Land the hovercraft on a dock pad!', 12, 136);
  }
  if (state.slowMo) {
    ctx.fillStyle = '#7ec8f0';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('◐ SLOW-MO 0.25x — press X to resume', 12, 156);
  }
}
