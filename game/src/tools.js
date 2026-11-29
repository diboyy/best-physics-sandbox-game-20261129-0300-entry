// tools.js — the toolbar: tool definitions, selection and placement.
// Build tools drag, drop tools click, brush tools (fire / water / sand /
// acid) paint the materials grid, gust drags a wind shove, eraser drags.
import { spawnBar, spawnPlank, spawnWheel, spawnBall, spawnWeight, spawnWrecker, spawnBomb, eraseAt } from './parts.js';
import { paint, eraseSand, M } from './physics.js';

export const TOOLS = [
  { id: 'beam',   label: 'Beam',   key: '1', hint: 'Drag: wood beam',        color: '#b08954', mode: 'drag' },
  { id: 'steel',  label: 'Steel',  key: '2', hint: 'Drag: steel bar, stiff', color: '#7e93a8', mode: 'drag' },
  { id: 'plank',  label: 'Plank',  key: '3', hint: 'Drag: wide plank',       color: '#c9a35f', mode: 'drag' },
  { id: 'rope',   label: 'Rope',   key: '4', hint: 'Drag: rope, pulls only', color: '#d8c49a', mode: 'drag' },
  { id: 'wheel',  label: 'Wheel',  key: '5', hint: 'Click: drop a wheel',    color: '#2e3440', mode: 'click' },
  { id: 'ball',   label: 'Ball',   key: '6', hint: 'Click: drop a ball',     color: '#e05252', mode: 'click' },
  { id: 'weight', label: 'Weight', key: '7', hint: 'Click: heavy weight',    color: '#3d4a5c', mode: 'click' },
  { id: 'wreck',  label: 'Wrecker', key: '8', hint: 'Click: wrecking ball',  color: '#232a35', mode: 'click' },
  { id: 'bomb',   label: 'Bomb',   key: '9', hint: 'Click: bomb, boom on hit', color: '#1c1c22', mode: 'click' },
  { id: 'fire',   label: 'Fire',   key: '0', hint: 'Drag: light fires',     color: '#ff7a2d', mode: 'brush', mat: M.FIRE },
  { id: 'water',  label: 'Water',  key: 'w', hint: 'Drag: pour water',      color: '#3d8fd1', mode: 'brush', mat: M.WATER },
  { id: 'sand',   label: 'Sand',   key: 's', hint: 'Drag: pour sand',       color: '#d9b06a', mode: 'brush', mat: M.SAND },
  { id: 'gust',   label: 'Gust',   key: 'g', hint: 'Drag: shove of wind',   color: '#a8d8ea', mode: 'gust' },
  { id: 'erase',  label: 'Erase',  key: 'e', hint: 'Drag: erase parts',     color: '#e8e8e8', mode: 'drag' },
];

export function buildToolbar() {
  return { tools: TOOLS, selected: 'beam' };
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

export function selectedTool(toolbar) {
  return TOOLS.find((t) => t.id === toolbar.selected) ?? TOOLS[0];
}

// Drag tools place on mouse-up; brush tools paint continuously.
export function placeDrag(sim, grid, toolbar, x1, y1, x2, y2) {
  const tool = toolbar.selected;
  if (tool === 'beam') return spawnBar(sim, x1, y1, x2, y2, 'wood');
  if (tool === 'steel') return spawnBar(sim, x1, y1, x2, y2, 'steel');
  if (tool === 'plank') return spawnPlank(sim, x1, y1, x2, y2);
  if (tool === 'rope') return spawnBar(sim, x1, y1, x2, y2, 'rope');
  if (tool === 'erase') {
    eraseAt(sim, x2, y2, 34);
    eraseSand(grid, x2, y2, 30);
    return true;
  }
  return null;
}

export function clickTool(sim, grid, toolbar, x, y) {
  const tool = toolbar.selected;
  if (tool === 'wheel') return spawnWheel(sim, x, y);
  if (tool === 'ball') return spawnBall(sim, x, y);
  if (tool === 'weight') return spawnWeight(sim, x, y);
  if (tool === 'wreck') return spawnWrecker(sim, x, y);
  if (tool === 'bomb') return spawnBomb(sim, x, y);
  if (tool === 'fire') { paint(grid, x, y, M.FIRE, 16); return true; }
  if (tool === 'water') { paint(grid, x, y, M.WATER, 18); return true; }
  if (tool === 'sand') { paint(grid, x, y, M.SAND, 16); return true; }
  return null;
}

// While a brush drag is held, keep painting along the cursor.
export function brushAt(sim, grid, toolbar, x, y) {
  const t = selectedTool(toolbar);
  if (t.mode !== 'brush') return;
  paint(grid, x, y, t.mat, t.id === 'fire' ? 16 : 18);
  if (t.id === 'fire') paint(grid, x, y, M.EMBER, 8);
}

export function isDragTool(toolbar) {
  return selectedTool(toolbar).mode === 'drag';
}
