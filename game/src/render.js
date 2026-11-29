// render.js — all canvas drawing for SPANSMITH: world, toolbar, HUD.

import { groundYAt } from './physics.js';
import { TOOLS } from './tools.js';
import { LEVELS } from './levels.js';

export const VIEW_W = 1280, VIEW_H = 720;
export const TOOLBAR_H = 64;

export function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#8ec9ee');
  g.addColorStop(0.55, '#cfe9f7');
  g.addColorStop(1, '#f6e3b8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun + clouds
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y, s] of [[180, 110, 1], [520, 70, 0.7], [860, 140, 0.9]]) {
    ctx.beginPath();
    ctx.ellipse(x, y, 70 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40 * s, y + 6, 46 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills
  ctx.fillStyle = '#9dbb8a';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.quadraticCurveTo(320, 480, 640, 600);
  ctx.quadraticCurveTo(960, 500, 1280, 610);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
}

export function drawGround(ctx) {
  // Left + right cliffs, pit under the gap.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(0, 620, 470, 100);
  ctx.fillRect(810, 620, 470, 100);
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(470, 712, 340, 8);
  // Grass tops
  ctx.fillStyle = '#5da24a';
  ctx.fillRect(0, 620, 470, 12);
  ctx.fillRect(810, 620, 470, 12);
  ctx.fillStyle = '#4c8a3d';
  ctx.fillRect(470, 712, 340, 6);
  // Gap warning stripes on cliff edges
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(458, 620, 12, 10);
  ctx.fillRect(810, 620, 12, 10);
  // Pit label
  ctx.fillStyle = '#7a5a34';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼ THE GAP — bridge it! ▼', 640, 700);
}

export function drawWorld(ctx, world) {
  drawSky(ctx);
  drawGround(ctx);
  // Constraints: beams / planks / ropes
  for (const c of world.cons) {
    const a = c.a, b = c.b;
    ctx.strokeStyle = c.color;
    ctx.lineWidth = c.width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (c.kind === 'rope') {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + Math.max(0, (Math.hypot(b.x - a.x, b.y - a.y) - c.rest) * 0.1);
      ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y);
    } else {
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    if (c.kind !== 'rope') {
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // Bolts at joints
    for (const p of [a, b]) {
      ctx.fillStyle = '#3a2c18';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Points: balls, weights, wheels, anchors
  for (const p of world.points) {
    if (p.pin) {
      ctx.fillStyle = '#e8a33d';
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7d5a2e'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#3a2c18';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      continue;
    }
    if (p.kind === 'joint') continue; // bolts already drawn
    if (p.kind === 'wheel') {
      ctx.fillStyle = '#2e3440';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.r * 0.8, p.y - p.r * 0.5); ctx.stroke();
      continue;
    }
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    if (p.kind === 'weight') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('5t', p.x, p.y + 1);
    }
    if (p.kind === 'ball') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(p.x - 4, p.y - 4, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Particles (break debris)
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / 0.6);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

export function drawToolbar(ctx, toolbar, levelId, score, stars) {
  ctx.fillStyle = 'rgba(24,32,44,0.94)';
  ctx.fillRect(0, 0, VIEW_W, TOOLBAR_H);
  // Title
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('SPANSMITH', 14, 26);
  ctx.fillStyle = '#9fc3e0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Bridge & Break Sandbox', 14, 48);
  // Tool buttons
  let x = 218;
  for (const t of TOOLS) {
    const w = 92, h = 48, y = 8;
    const sel = toolbar.selected === t.id;
    ctx.fillStyle = sel ? '#ffd76a' : '#2e3d52';
    ctx.strokeStyle = sel ? '#fff' : '#55677f';
    ctx.lineWidth = sel ? 3 : 1.5;
    roundRect(ctx, x, y, w, h, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = sel ? '#1a2432' : '#e8eef5';
    ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${t.key} ${t.label}`, x + w / 2, y + 19);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = sel ? '#1a2432' : '#9fb2c8';
    ctx.fillText(t.id === 'beam' ? 'wood · strong' : t.id === 'plank' ? 'wide · light' : t.id === 'rope' ? 'pulls only' : t.id === 'erase' ? 'remove parts' : 'click to drop', x + w / 2, y + 36);
    x += w + 6;
  }
  // Score / stars / level
  const lvl = LEVELS.find((l) => l.id === levelId);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`★ ${stars}   Score ${score}`, VIEW_W - 14, 24);
  ctx.fillStyle = '#9fc3e0';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(lvl ? lvl.label : '', VIEW_W - 14, 46);
}

export function drawHud(ctx, state) {
  const { level, message, testTimer, testing, paused } = state;
  const lvl = LEVELS.find((l) => l.id === level);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  // Challenge banner
  ctx.fillStyle = 'rgba(24,32,44,0.82)';
  roundRect(ctx, 12, TOOLBAR_H + 10, 470, 54, 10); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(lvl ? `CHALLENGE: ${lvl.label}` : '', 24, TOOLBAR_H + 32);
  ctx.fillStyle = '#e8eef5';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(lvl ? lvl.desc : '', 24, TOOLBAR_H + 52);
  // Controls hint (bottom bar)
  ctx.fillStyle = 'rgba(24,32,44,0.82)';
  ctx.fillRect(0, VIEW_H - 30, VIEW_W, 30);
  ctx.fillStyle = '#dfe9f2';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Drag to build  •  [T] test  •  [C] clear  •  [U] undo  •  [Space] pause  •  [1-8] tools  •  [Q] next challenge', VIEW_W / 2, VIEW_H - 10);
  // Big message (win / fail / testing)
  if (message) {
    ctx.font = 'bold 34px system-ui, sans-serif';
    const w = ctx.measureText(message).width + 48;
    ctx.fillStyle = 'rgba(24,32,44,0.9)';
    roundRect(ctx, (VIEW_W - w) / 2, 150, w, 62, 12); ctx.fill();
    ctx.fillStyle = message.includes('!') || message.includes('★') ? '#ffd76a' : '#ff9a8a';
    ctx.textAlign = 'center';
    ctx.fillText(message, VIEW_W / 2, 192);
  }
  if (testing) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`TESTING… ${Math.max(0, testTimer).toFixed(1)}s`, VIEW_W / 2, 130);
  }
  if (paused) {
    ctx.fillStyle = 'rgba(24,32,44,0.7)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — Space to resume', VIEW_W / 2, VIEW_H / 2);
  }
}

export function drawParticles(ctx, world) {
  // (particles are drawn inside drawWorld; kept for the file outline)
  void ctx; void world;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
