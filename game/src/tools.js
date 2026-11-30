// tools.js — SPANSMITH v4 toolbar and placement, from scratch.
// 20 tools in two rows: build tools drag beams/planks/ropes between two
// points (snapping to nearby joints and golden anchors), spawn tools
// drop parts on click, brush tools paint materials, Gust shoves the
// world. Every tool has a key so the whole game is keyboard-playable.

import { makePoint, makeStrut, addPoint, addStrut } from './engine.js';
import { paint, M } from './sand.js';
import { spawnWheel, spawnBall, spawnWeight, spawnBomb, spawnFan, MATS } from './parts.js';
import { buildRocket, buildHovercraft } from './vehicles.js';

export const TOOLS = [
  { id: 'beam', label: 'BEAM', key: '1', mode: 'drag', mat: 'wood', hint: 'Drag to build a wood beam' },
  { id: 'steel', label: 'STEEL', key: '2', mode: 'drag', mat: 'steel', hint: 'Drag to build a steel beam' },
  { id: 'plank', label: 'PLANK', key: '3', mode: 'drag', mat: 'plank', hint: 'Drag to build a wide plank' },
  { id: 'rope', label: 'ROPE', key: '4', mode: 'drag', mat: 'rope', hint: 'Drag to string a rope' },
  { id: 'wheel', label: 'WHEEL', key: '5', mode: 'click', hint: 'Click to drop a wheel' },
  { id: 'motor', label: 'MOTOR', key: '6', mode: 'click', hint: 'Click to drop a motor wheel' },
  { id: 'rocket', label: 'ROCKET', key: '7', mode: 'click', hint: 'Click to drop a thruster rocket' },
  { id: 'hover', label: 'HOVER', key: '8', mode: 'click', hint: 'Click to drop a hovercraft' },
  { id: 'ball', label: 'BALL', key: '9', mode: 'click', hint: 'Click to drop a ball' },
  { id: 'weight', label: 'WEIGHT', key: '0', mode: 'click', hint: 'Click to drop a heavy weight' },
  { id: 'wrecker', label: 'WRECKER', key: 'b', mode: 'click', hint: 'Click to drop a wrecking ball' },
  { id: 'bomb', label: 'BOMB', key: 'v', mode: 'click', hint: 'Click to drop a bomb' },
  { id: 'fan', label: 'FAN', key: 'f', mode: 'click', hint: 'Click to place a wind fan' },
  { id: 'fire', label: 'FIRE', key: 'g', mode: 'brush', mat: M.FIRE, hint: 'Drag to paint fire' },
  { id: 'water', label: 'WATER', key: 'w', mode: 'brush', mat: M.WATER, hint: 'Drag to pour water' },
  { id: 'sand', label: 'SAND', key: 's', mode: 'brush', mat: M.SAND, hint: 'Drag to pour sand' },
  { id: 'oil', label: 'OIL', key: 'o', mode: 'brush', mat: M.OIL, hint: 'Drag to pour oil' },
  { id: 'powder', label: 'POWDER', key: 'p', mode: 'brush', mat: M.POWDER, hint: 'Drag to lay gunpowder' },
  { id: 'gust', label: 'GUST', key: 'e', mode: 'gust', hint: 'Drag to shove the world' },
  { id: 'eraser', label: 'ERASE', key: 'x', mode: 'brush', mat: M.EMPTY, hint: 'Drag to erase' },
];

export function buildToolbar() {
  return { tools: TOOLS, selected: 'beam' };
}

export function selectTool(toolbar, id) {
  if (toolbar.tools.some((t) => t.id === id)) toolbar.selected = id;
}

export function selectedTool(toolbar) {
  return toolbar.tools.find((t) => t.id === toolbar.selected) || toolbar.tools[0];
}

export function toolForKey(toolbar, key) {
  const t = toolbar.tools.find((x) => x.key === key);
  if (t) toolbar.selected = t.id;
  return t;
}

export function isDragTool(toolbar) {
  return selectedTool(toolbar).mode === 'drag';
}

// Snap a build endpoint to a nearby joint or anchor (within 26 px).
function snapTo(w, x, y) {
  let best = null, bestD = 26;
  for (const p of w.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function placeDrag(w, grid, toolbar, x1, y1, x2, y2) {
  const t = selectedTool(toolbar);
  if (t.mode !== 'drag') return null;
  const m = MATS[t.mat];
  const a = snapTo(w, x1, y1) || addPoint(w, makePoint(x1, y1, { kind: 'joint', r: 6 }));
  const b = snapTo(w, x2, y2) || addPoint(w, makePoint(x2, y2, { kind: 'joint', r: 6 }));
  if (a === b) return null;
  addStrut(w, makeStrut(a, b, {
    kind: t.mat === 'rope' ? 'rope' : 'beam', mat: t.mat,
    limit: m.limit, color: m.color, width: m.width,
  }));
  return { a, b };
}

export function clickTool(w, grid, toolbar, x, y) {
  const t = selectedTool(toolbar);
  if (t.mode !== 'click') return null;
  switch (t.id) {
    case 'wheel': return spawnWheel(w, x, y, false);
    case 'motor': return spawnWheel(w, x, y, true);
    case 'rocket': return buildRocket(w, x, y);
    case 'hover': return buildHovercraft(w, x, y);
    case 'ball': return spawnBall(w, x, y);
    case 'weight': return spawnWeight(w, x, y);
    case 'wrecker': {
      const anchor = addPoint(w, makePoint(x, y - 120, { pinned: true, kind: 'anchor', r: 7, color: '#e8a33d' }));
      const ball = spawnBall(w, x, y);
      ball.r = 18; ball.mass = 3;
      addStrut(w, makeStrut(anchor, ball, { kind: 'rope', mat: 'rope', limit: 0.45, color: '#d8c08a', width: 3 }));
      return ball;
    }
    case 'bomb': return spawnBomb(w, x, y);
    case 'fan': return spawnFan(w, x, y);
    default: return null;
  }
}

export function brushAt(w, grid, toolbar, x, y) {
  const t = selectedTool(toolbar);
  if (t.mode !== 'brush') return;
  paint(grid, x, y, t.mat, t.id === 'eraser' ? 26 : 18, 85);
}
