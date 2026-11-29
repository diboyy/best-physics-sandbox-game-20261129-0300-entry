// render.js — all drawing for SPANSMITH v2: sky, terrain, the materials
// grid, verlet parts, sparks, toolbar and HUD. One canvas, no assets.
import { SCENES } from './levels.js';
import { CELL, COLS, ROWS, MAT_COLORS, M } from './physics.js';

export const VIEW_W = 1280, VIEW_H = 720;
export const TOOLBAR_H = 64;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, sim, grid, sceneId) {
  const scene = SCENES.find((s) => s.id === sceneId) ?? SCENES[0];
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, scene.sky[0]);
  g.addColorStop(1, scene.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars / embers in the sky for mood.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 40; i++) {
    const sx = (i * 197) % VIEW_W, sy = (i * 89) % 200 + 70;
    ctx.fillRect(sx, sy, 2, 2);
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
        // Flicker: fire cells vary in brightness.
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
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - d.r + 2, d.y);
      ctx.lineTo(d.x + d.r - 2, d.y);
      ctx.moveTo(d.x, d.y - d.r + 2);
      ctx.lineTo(d.x, d.y + d.r - 2);
      ctx.stroke();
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

  // Sparks / debris.
  for (const s of sim.sparks) {
    ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 1.6));
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

export function drawToolbar(ctx, toolbar, sceneId, score, stars, mode) {
  ctx.fillStyle = 'rgba(8,12,22,0.92)';
  ctx.fillRect(0, 0, VIEW_W, TOOLBAR_H);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SPANSMITH v2', 12, 24);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('materials · mayhem · bridges', 12, 46);

  let bx = 208;
  for (const t of toolbar.tools) {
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
  // Score block lives in the HUD (bottom-right) — 14 tool buttons fill the bar.
}

export function drawHud(ctx, state) {
  const scene = SCENES.find((s) => s.id === state.scene);
  // Score block, bottom-right.
  ctx.fillStyle = 'rgba(8,12,22,0.78)';
  roundRect(ctx, VIEW_W - 250, VIEW_H - 34, 238, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(`★ ${state.stars}   ${state.score} pts · ${scene ? scene.label : ''} · ${state.mode}`, VIEW_W - 22, VIEW_H - 22);
  ctx.textAlign = 'left';
  // Scene challenge card.
  ctx.fillStyle = 'rgba(8,12,22,0.78)';
  roundRect(ctx, 12, TOOLBAR_H + 10, 520, 54, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(scene ? `TRIAL: ${scene.label}` : '', 24, TOOLBAR_H + 28);
  ctx.fillStyle = '#dbe6f5';
  ctx.font = '12px sans-serif';
  ctx.fillText(scene ? scene.desc : '', 24, TOOLBAR_H + 48);

  // Tool hint.
  const t = state.toolbar.tools.find((x) => x.id === state.toolbar.selected);
  if (t) {
    ctx.fillStyle = 'rgba(8,12,22,0.66)';
    roundRect(ctx, 12, VIEW_H - 34, 560, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#c8d6ea';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${t.label}: ${t.hint}   ·   T test · N next scene · C clear · U undo · Space pause`, 22, VIEW_H - 22);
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

  // Message banner.
  if (state.message) {
    ctx.fillStyle = 'rgba(8,12,22,0.82)';
    const w = Math.min(720, 40 + state.message.length * 9);
    roundRect(ctx, VIEW_W / 2 - w / 2, 120, w, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, 141);
    ctx.textAlign = 'left';
  }
}
