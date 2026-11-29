// tools.js — the build toolbar: tool definitions, selection and placement.

import { spawnBeam, spawnPlank, spawnRope, spawnWheel, spawnBall, spawnWeight, spawnWreckingBall, eraseAt } from './parts.js';

export const TOOLS = [
  { id: 'beam',   label: 'Beam',   key: '1', hint: 'Drag: wood beam, strong', color: '#b08954' },
  { id: 'plank',  label: 'Plank',  key: '2', hint: 'Drag: wide light plank', color: '#c9a35f' },
  { id: 'rope',   label: 'Rope',   key: '3', hint: 'Drag: rope, pulls only', color: '#d8c49a' },
  { id: 'wheel',  label: 'Wheel',  key: '4', hint: 'Click: drop a wheel', color: '#2e3440' },
  { id: 'ball',   label: 'Ball',   key: '5', hint: 'Click: drop a bouncy ball', color: '#e05252' },
  { id: 'weight', label: 'Weight', key: '6', hint: 'Click: drop a heavy weight', color: '#3d4a5c' },
  { id: 'wreck',  label: 'Wrecker', key: '7', hint: 'Click: wrecking ball', color: '#232a35' },
  { id: 'erase',  label: 'Eraser', key: '8', hint: 'Drag: erase parts', color: '#e8e8e8' },
];

export function buildToolbar() {
  return { tools: TOOLS, selected: 'beam', dragStart: null };
}

export function selectTool(toolbar, id) {
  if (TOOLS.some((t) => t.id === id)) toolbar.selected = id;
  return toolbar.selected;
}

export function toolForKey(toolbar, key) {
  const t = TOOLS.find((t) => t.key === key);
  if (t) toolbar.selected = t.id;
  return toolbar.selected;
}

// Drag tools (beam / plank / rope / erase) place on mouse-up.
export function placePart(world, toolbar, x1, y1, x2, y2) {
  const tool = toolbar.selected;
  if (tool === 'beam') return spawnBeam(world, x1, y1, x2, y2, 'wood');
  if (tool === 'plank') return spawnPlank(world, x1, y1, x2, y2);
  if (tool === 'rope') return spawnRope(world, x1, y1, x2, y2);
  if (tool === 'erase') return eraseAt(world, x2, y2, 34);
  return null;
}

// Click tools place on mouse-down.
export function clickPart(world, toolbar, x, y) {
  const tool = toolbar.selected;
  if (tool === 'wheel') return spawnWheel(world, x, y);
  if (tool === 'ball') return spawnBall(world, x, y);
  if (tool === 'weight') return spawnWeight(world, x, y);
  if (tool === 'wreck') return spawnWreckingBall(world, x, y);
  return null;
}

export function isDragTool(toolbar) {
  return ['beam', 'plank', 'rope', 'erase'].includes(toolbar.selected);
}
