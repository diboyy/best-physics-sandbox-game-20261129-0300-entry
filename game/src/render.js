// render.js — all drawing for SPANSMITH v3, written from scratch.
// One canvas, no assets: sky with sun, clouds and distant hills (the sky
// is never empty dark space), terrain with grass, the materials grid,
// verlet parts, sparks and thruster flames, the two-row toolbar (tools
// plus presets and gravity chips), the HUD with score, stars, chain
// counter and throttle bar, and the big chain-reaction popups.

import { SCENES } from './scenes.js';
import { CELL, COLS, ROWS, MAT_COLORS, M } from './sand.js';
import { PRESETS } from './presets.js';
import { GRAVITY_ORDER, GRAVITY_MODES } from './engine.js';

export const VIEW_W = 1280, VIEW_H = 720;
export const TOOLBAR_H = 96; // row 1 tools (64) + row 2 presets/gravity (32)

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, sim, scene) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, scene.sky[0]);
  g.addColorStop(1, scene.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Sun / moon disc, top-left, so the upper sky has a focal point.
  ctx.fillStyle = scene.id === 'volcano' || scene.id === 'castle' ? '#ff9a5a' : '#ffd23d';
  ctx.beginPath();
  ctx.arc(1120, 150, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,210,61,0.18)';
  ctx.beginPath();
  ctx.arc(1120, 150, 52, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds — soft ellipses that fill the upper sky.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  const drift = (sim.time * 6) % 1400;
  const clouds = [
    [180, 130, 90], [520, 110, 70], [820, 140, 100], [1080, 220, 60], [340, 210, 60], [660, 250, 80],
  ];
  for (const [cx, cy, w] of clouds) {
    const x = ((cx + drift) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(x, cy, w, w * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hills: two soft ridges above the terrain line.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= VIEW_W; x += 16) {
    ctx.lineTo(x, 600 - 36 * Math.sin(x / 260) - 14 * Math.sin(x / 97));
  }
  ctx.lineTo(VIEW_W, 640);
  ctx.closePath();
  ctx.fill();

  // Stars / embers in the sky for mood.
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 197) % VIEW_W, sy = (i * 89) % 160 + 100;
    ctx.fillRect(sx, sy, 2, 2);
  }
}

export function drawWorld(ctx, sim, grid, sceneId) {
  const scene = SCENES.find((s) => s.id === sceneId) ?? SCENES[0];
  drawSky(ctx, sim, scene);

  // Hot-air balloons drifting across the upper sky, so the top half of
  // the frame is never empty dark space. Decorative only — no physics.
  const balloonCols = ['#e05252', '#2e8a7a', '#8a5fc0'];
  const balloonBase = [[380, 175], [760, 145], [1060, 205]];
  for (let i = 0; i < 3; i++) {
    const [bx0, by0] = balloonBase[i];
    const bx = ((bx0 + sim.time * (6 + i * 3)) % 1400) - 60;
    const by = by0 + Math.sin(sim.time * 0.7 + i * 2) * 6;
    ctx.fillStyle = balloonCols[i];
    ctx.beginPath();
    ctx.ellipse(bx, by, 30, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.ellipse(bx - 10, by - 8, 10, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx - 14, by + 28);
    ctx.lineTo(bx - 8, by + 48);
    ctx.moveTo(bx + 14, by + 28);
    ctx.lineTo(bx + 8, by + 48);
    ctx.stroke();
    ctx.fillStyle = '#8a6b46';
    ctx.fillRect(bx - 8, by + 48, 16, 12);
  }

  // Terrain: fill under the height function.
  ctx.fillStyle = '#2c2118';
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 8) ctx.lineTo(x, sim.ground(x));
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 8) {
    const y = sim.ground(x);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Grass line on top of the terrain.
  ctx.strokeStyle = '#5d8a4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 0; x <= VIEW_W; x += 8) {
    const y = sim.ground(x);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Materials grid.
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const t = grid.type[y * COLS + x];
      if (t === M.EMPTY) continue;
      ctx.fillStyle = MAT_COLORS[t] ?? '#ffffff';
      if (t === M.FIRE) {
        const f = 0.75 + 0.25 * Math.sin(sim.time * 22 + x * 1.7 + y * 2.3);
        ctx.fillStyle = f > 0.9 ? '#ffc93d' : f > 0.8 ? '#ff7a2d' : '#ff5a1d';
      }
      if (t === M.WATER) ctx.globalAlpha = 0.85;
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      ctx.globalAlpha = 1;
    }
  }

  // Links (beams, planks, ropes, struts).
  for (const c of sim.links) {
    ctx.strokeStyle = c.color;
    ctx.lineWidth = c.width;
    ctx.lineCap = 'round';
    if (c.kind === 'rope') {
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 3;
    }
    ctx.beginPath();
    ctx.moveTo(c.a.x, c.a.y);
    ctx.lineTo(c.b.x, c.b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (c.kind === 'plank') {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c.a.x, c.a.y);
      ctx.lineTo(c.b.x, c.b.y);
      ctx.stroke();
    }
  }

  // Dots: anchors as gold diamonds, joints as pegs, movers as bodies.
  for (const d of sim.dots) {
    if (d.kind === 'anchor') {
      ctx.fillStyle = '#e8a33d';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - 9);
      ctx.lineTo(d.x + 8, d.y);
      ctx.lineTo(d.x, d.y + 9);
      ctx.lineTo(d.x - 8, d.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a5a10';
      ctx.lineWidth = 2;
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
    if (d.kind === 'joint') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(d.x - 2, d.y - 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (d.kind === 'wheel') {
      // Hub + spokes; motor wheels get a teal hub so they read as powered.
      ctx.strokeStyle = d.motor ? '#2ed573' : 'rgba(255,255,255,0.5)';
      ctx.lineWidth = d.motor ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(d.x - d.r + 2, d.y);
      ctx.lineTo(d.x + d.r - 2, d.y);
      ctx.moveTo(d.x, d.y - d.r + 2);
      ctx.lineTo(d.x, d.y + d.r - 2);
      ctx.stroke();
    }
    if (d.kind === 'thruster') {
      ctx.fillStyle = '#ffcf3d';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (d.kind === 'flag') {
      ctx.fillStyle = '#2ed573';
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + 22, d.y + 6);
      ctx.lineTo(d.x, d.y + 12);
      ctx.closePath();
      ctx.fill();
    }
    if (d.kind === 'weight') {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KG', d.x, d.y + 1);
    }
    if (d.kind === 'bomb') {
      ctx.fillStyle = '#ff5a3d';
      ctx.beginPath();
      ctx.arc(d.x + 3, d.y - d.r - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd23d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - d.r);
      ctx.lineTo(d.x + 3, d.y - d.r - 3);
      ctx.stroke();
    }
  }

  // Thruster flames (drawn under sparks so the fire reads on top).
  for (const f of sim.flames) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 2.4));
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Sparks / debris.
  for (const s of sim.sparks) {
    ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 1.6));
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

// Row 1 of the toolbar: 18 tool buttons in two flows (title + tools).
// Tools are 62px wide so all 18 fit: 208 + 18*65 = 1378 > 1280, so the
// last row wraps: first 14 tools on row 1, the remaining 4 (oil, powder,
// gust, erase) start a second flow at the right of the title. Simpler:
// row 1 shows tools 0..13, row 2 left shows tools 14..17 as small chips
// next to the presets. See drawToolbarStrip for row 2.
export function drawToolbar(ctx, toolbar, sceneId, score, stars, mode) {
  ctx.fillStyle = 'rgba(8,12,22,0.92)';
  ctx.fillRect(0, 0, VIEW_W, TOOLBAR_H);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPANSMITH v3', 12, 24);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('gravity · motors · chains', 12, 46);

  let bx = 208;
  const shown = toolbar.tools.slice(0, 14);
  for (const t of shown) {
    const sel = toolbar.selected === t.id;
    ctx.fillStyle = sel ? t.color : 'rgba(255,255,255,0.10)';
    roundRect(ctx, bx, 8, 70, 48, 8);
    ctx.fill();
    if (sel) {
      ctx.strokeStyle = '#ffd23d';
      ctx.lineWidth = 2;
      roundRect(ctx, bx, 8, 70, 48, 8);
      ctx.stroke();
    }
    ctx.fillStyle = sel ? '#101623' : '#e8eef7';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, bx + 35, 26);
    ctx.fillStyle = sel ? 'rgba(16,22,35,0.75)' : 'rgba(232,238,247,0.6)';
    ctx.font = '10px sans-serif';
    ctx.fillText(`[${t.key}]`, bx + 35, 44);
    bx += 73;
  }
}

// Row 2 (y 64–92): remaining tools as small chips, preset buttons, and
// the gravity selector on the right. Returns the hit zones so main.js can
// click them: { tools: [{id,x}], presets: [{id,x}], gravity: [{id,x}] }.
export function drawToolbarStrip(ctx, toolbar, gravityId) {
  const zones = { tools: [], presets: [], gravity: [] };
  // Remaining tools (oil, powder, gust, erase) as small chips.
  let bx = 12;
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('MORE:', bx, 78);
  bx += 48;
  for (const t of toolbar.tools.slice(14)) {
    const sel = toolbar.selected === t.id;
    ctx.fillStyle = sel ? t.color : 'rgba(255,255,255,0.10)';
    roundRect(ctx, bx, 66, 62, 24, 6);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 2; roundRect(ctx, bx, 66, 62, 24, 6); ctx.stroke(); }
    ctx.fillStyle = sel ? '#101623' : '#e8eef7';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, bx + 31, 79);
    zones.tools.push({ id: t.id, x: bx, w: 62 });
    bx += 66;
  }
  // Preset buttons.
  bx += 14;
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BUILD:', bx, 78);
  bx += 48;
  for (const p of PRESETS) {
    ctx.fillStyle = 'rgba(46,138,122,0.85)';
    roundRect(ctx, bx, 66, 72, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.label, bx + 36, 79);
    zones.presets.push({ id: p.id, x: bx, w: 72 });
    bx += 76;
  }
  // Gravity selector, right-aligned.
  let gx = VIEW_W - 12;
  for (let i = GRAVITY_ORDER.length - 1; i >= 0; i--) {
    const g = GRAVITY_MODES[GRAVITY_ORDER[i]];
    const w = 84;
    gx -= w;
    const sel = gravityId === g.id;
    ctx.fillStyle = sel ? '#ffd23d' : 'rgba(255,255,255,0.10)';
    roundRect(ctx, gx, 66, w - 4, 24, 6);
    ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; roundRect(ctx, gx, 66, w - 4, 24, 6); ctx.stroke(); }
    ctx.fillStyle = sel ? '#101623' : '#e8eef7';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${g.icon} ${g.label}`, gx + (w - 4) / 2, 79);
    zones.gravity.push({ id: g.id, x: gx, w: w - 4 });
    gx -= 4;
  }
  ctx.fillStyle = '#9fb4d8';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('GRAVITY:', gx - 6, 78);
  ctx.textAlign = 'left';
  return zones;
}

export function drawHud(ctx, state) {
  const scene = SCENES.find((s) => s.id === state.scene);
  // Score block, bottom-right — now shows the chain counter too.
  const chain = state.chains?.chain ?? 0;
  const best = state.chains?.best ?? 0;
  ctx.fillStyle = 'rgba(8,12,22,0.78)';
  roundRect(ctx, VIEW_W - 330, VIEW_H - 34, 318, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★ ${state.stars}   ${state.score} pts · CHAIN x${Math.max(chain, best)} · ${scene ? scene.label : ''} · ${state.mode}`, VIEW_W - 22, VIEW_H - 22);
  ctx.textAlign = 'left';

  // Scene challenge card.
  ctx.fillStyle = 'rgba(8,12,22,0.78)';
  roundRect(ctx, 12, TOOLBAR_H + 10, 560, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(scene ? `TRIAL: ${scene.label}` : '', 24, TOOLBAR_H + 28);
  ctx.fillStyle = '#dbe6f5';
  ctx.font = '12px sans-serif';
  ctx.fillText(scene ? scene.desc : '', 24, TOOLBAR_H + 48);

  // Gravity chip, top-right under the toolbar.
  const g = GRAVITY_MODES[state.gravityId] ?? GRAVITY_MODES.earth;
  ctx.fillStyle = 'rgba(8,12,22,0.78)';
  roundRect(ctx, VIEW_W - 262, TOOLBAR_H + 10, 250, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`${g.icon} GRAVITY: ${g.label}`, VIEW_W - 250, TOOLBAR_H + 28);
  ctx.fillStyle = '#dbe6f5';
  ctx.font = '12px sans-serif';
  ctx.fillText(state.gravityId === 'earth' ? 'Full weight — structures must hold' : state.gravityId === 'moon' ? 'Floaty falls — gentle chaos' : state.gravityId === 'zero' ? 'No weight — sand and parts drift' : 'Falls UP — build on the ceiling!', VIEW_W - 250, TOOLBAR_H + 48);

  // Throttle bar, bottom-left, when a vehicle is selected/driving.
  if (state.vehicle) {
    const th = state.vehicle.throttle ?? 0;
    ctx.fillStyle = 'rgba(8,12,22,0.78)';
    roundRect(ctx, 12, VIEW_H - 62, 260, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#2ed573';
    const w = Math.max(0, Math.min(1, Math.abs(th))) * 200;
    roundRect(ctx, 66, VIEW_H - 58, Math.max(4, w), 16, 4);
    ctx.fill();
    ctx.fillStyle = '#dbe6f5';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(th > 0 ? 'THROTTLE ▶' : th < 0 ? '◀ REVERSE' : 'THROTTLE —', 22, VIEW_H - 50);
  }

  // Tool hint.
  const t = state.toolbar.tools.find((x) => x.id === state.toolbar.selected);
  if (t) {
    ctx.fillStyle = 'rgba(8,12,22,0.66)';
    roundRect(ctx, 12, VIEW_H - 34, 620, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#c8d6ea';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${t.label}: ${t.hint}   ·   ↑/↓ throttle · T test · N scene · G gravity · C clear · U undo · Space pause`, 22, VIEW_H - 22);
  }

  // Chaos banner.
  if (state.mode === 'chaos' && state.chaosEvent) {
    ctx.fillStyle = 'rgba(180,30,30,0.85)';
    roundRect(ctx, VIEW_W / 2 - 170, TOOLBAR_H + 10, 340, 34, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`⚠ ${state.chaosEvent} ⚠`, VIEW_W / 2, TOOLBAR_H + 28);
    ctx.textAlign = 'left';
  }

  // Chain popups — big, centred over the blast, so a cascade reads.
  // Stacked upward when several fire at once, so they never overlap.
  if (state.chains) {
    const pops = [...state.chains.popups].sort((a, b) => b.life - a.life);
    pops.forEach((p, idx) => {
      const py = p.y - idx * 52;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      ctx.fillStyle = 'rgba(8,12,22,0.85)';
      const w = 40 + p.text.length * (p.big ? 22 : 15);
      roundRect(ctx, p.x - w / 2, py - 26, w, p.big ? 52 : 40, 10);
      ctx.fill();
      ctx.strokeStyle = '#ff7a2d';
      ctx.lineWidth = 2;
      roundRect(ctx, p.x - w / 2, py - 26, w, p.big ? 52 : 40, 10);
      ctx.stroke();
      ctx.fillStyle = '#ffcf3d';
      ctx.font = `bold ${p.big ? 26 : 18}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, py + (p.big ? 2 : -4));
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(p.sub, p.x, py + (p.big ? 22 : 12));
      ctx.textAlign = 'left';
    });
    ctx.globalAlpha = 1;
  }

  // Message banner — below the trial card, clear of the sky bridge.
  if (state.message) {
    ctx.fillStyle = 'rgba(8,12,22,0.82)';
    const w = Math.min(720, 40 + state.message.length * 9);
    roundRect(ctx, VIEW_W / 2 - w / 2, 170, w, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, 191);
    ctx.textAlign = 'left';
  }
}
