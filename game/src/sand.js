// sand.js — SPANSMITH v4 falling-sand materials layer, from scratch.
// A cellular grid under the verlet world: sand, water, fire, oil,
// gunpowder, wood, metal and acid interact, plus smoke, ember and steam.
// The grid follows the same gravity vector as the verlet engine and the
// same wind, so a gust blows sand sideways and smoke trails bend.

export const CELL = 4;
export const COLS = 320; // 1280 / 4
export const ROWS = 180; // 720 / 4

export const M = {
  EMPTY: 0, SAND: 1, WATER: 2, FIRE: 3, OIL: 4, POWDER: 5,
  WOOD: 6, METAL: 7, ACID: 8, SMOKE: 9, EMBER: 10, STEAM: 11,
};

export const MAT_COLORS = {
  [M.SAND]: '#d8b25e', [M.WATER]: '#3d8fd8', [M.FIRE]: '#ff7a1d',
  [M.OIL]: '#6b4a8a', [M.POWDER]: '#3a3a3a', [M.WOOD]: '#7a5230',
  [M.METAL]: '#9aa4ad', [M.ACID]: '#7ee83d', [M.SMOKE]: '#8a8a8a',
  [M.EMBER]: '#ffcf3d', [M.STEAM]: '#d8e8f0',
};

export function createGrid() {
  return {
    cells: new Uint8Array(COLS * ROWS),
    heat: new Uint8Array(COLS * ROWS), // burn timer for wood / powder
    life: new Uint8Array(COLS * ROWS), // life timer for fire / smoke / steam
  };
}

export function cellAt(grid, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return M.EMPTY;
  return grid.cells[cy * COLS + cx];
}

export function setCell(grid, cx, cy, v) {
  if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return;
  grid.cells[cy * COLS + cx] = v;
  grid.heat[cy * COLS + cx] = 0;
  grid.life[cy * COLS + cx] = v === M.FIRE ? 20 + Math.floor(Math.random() * 30)
    : v === M.SMOKE || v === M.STEAM ? 60 + Math.floor(Math.random() * 80) : 0;
}

// Paint a disc of material at pixel coords. `amount` 0..100 is the fill
// chance per cell, so a brush can be soft or solid.
export function paint(grid, px, py, type, radius, amount = 80) {
  const cx0 = Math.floor((px - radius) / CELL), cx1 = Math.floor((px + radius) / CELL);
  const cy0 = Math.floor((py - radius) / CELL), cy1 = Math.floor((py + radius) / CELL);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      const dx = cx * CELL + CELL / 2 - px, dy = cy * CELL + CELL / 2 - py;
      if (dx * dx + dy * dy > radius * radius) continue;
      if (type === M.EMPTY || cellAt(grid, cx, cy) === M.EMPTY || Math.random() * 100 < amount) {
        setCell(grid, cx, cy, type);
      }
    }
  }
}

export function countType(grid, type) {
  let n = 0;
  for (let i = 0; i < grid.cells.length; i++) if (grid.cells[i] === type) n++;
  return n;
}

function swap(grid, i, j) {
  const t = grid.cells[i]; grid.cells[i] = grid.cells[j]; grid.cells[j] = t;
  const h = grid.heat[i]; grid.heat[i] = grid.heat[j]; grid.heat[j] = h;
  const l = grid.life[i]; grid.life[i] = grid.life[j]; grid.life[j] = l;
}

// One grid step. `groundFn` is the terrain height, `events` carries the
// callbacks the game wires up (explode / ignite / sizzle / splash),
// `gravity` is the verlet gravity vector, `wind` is -1..1.
export function stepGrid(grid, groundFn, events, gravity, wind = 0) {
  const down = gravity.gy >= 0;
  const dir = down ? 1 : -1; // scan from the falling side so grains settle
  const windStep = wind > 0.15 ? 1 : wind < -0.15 ? -1 : 0;
  for (let row = down ? ROWS - 1 : 0; down ? row >= 0 : row < ROWS; row += down ? -1 : 1) {
    const leftToRight = (row % 2 === 0);
    for (let k = 0; k < COLS; k++) {
      const cx = leftToRight ? k : COLS - 1 - k;
      const i = row * COLS + cx;
      const v = grid.cells[i];
      if (v === M.EMPTY) continue;
      const px = cx * CELL + CELL / 2, py = row * CELL + CELL / 2;
      const floorY = groundFn ? groundFn(px) : 720;
      const atFloor = down ? py + CELL / 2 >= floorY : py - CELL / 2 <= 100;

      if (v === M.FIRE) {
        if (--grid.life[i] <= 0) { setCell(grid, cx, row, Math.random() < 0.3 ? M.SMOKE : M.EMPTY); continue; }
        // Fire eats wood / powder / oil above and beside it.
        for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1]]) {
          const n = cellAt(grid, cx + dx, row + dy);
          if (n === M.WOOD || n === M.POWDER || n === M.OIL) {
            if (n === M.POWDER) {
              if (events.explode) events.explode(px, py, 70);
              setCell(grid, cx + dx, row + dy, M.FIRE);
            } else {
              setCell(grid, cx + dx, row + dy, M.FIRE);
              if (events.ignite) events.ignite(px, py);
            }
          }
        }
        // Fire drifts upward (or downward in reverse gravity), bent by wind.
        const ny = row - dir;
        if (Math.random() < 0.4) {
          const nx = cx + windStep + (Math.random() < 0.5 ? (Math.random() < 0.5 ? 1 : -1) : 0);
          if (cellAt(grid, nx, ny) === M.EMPTY) swap(grid, i, ny * COLS + nx);
        }
        continue;
      }
      if (v === M.SMOKE || v === M.STEAM) {
        if (--grid.life[i] <= 0) { setCell(grid, cx, row, M.EMPTY); continue; }
        const ny = row - dir;
        const nx = cx + windStep + (Math.random() < 0.5 ? (Math.random() < 0.5 ? 1 : -1) : 0);
        if (cellAt(grid, nx, ny) === M.EMPTY) swap(grid, i, ny * COLS + nx);
        continue;
      }
      if (v === M.EMBER) {
        if (Math.random() < 0.5) setCell(grid, cx, row, M.FIRE);
        else if (Math.random() < 0.2) setCell(grid, cx, row, M.EMPTY);
        continue;
      }
      if (v === M.WOOD || v === M.METAL) {
        // Wood next to fire catches; acid eats metal and wood.
        for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
          const n = cellAt(grid, cx + dx, row + dy);
          if (v === M.WOOD && (n === M.FIRE || n === M.EMBER)) {
            if (Math.random() < 0.25) { setCell(grid, cx, row, M.FIRE); if (events.ignite) events.ignite(px, py); }
          }
          if (v === M.METAL && n === M.ACID) {
            if (Math.random() < 0.1) setCell(grid, cx, row, M.EMPTY);
          }
        }
        continue;
      }
      if (v === M.POWDER) {
        for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
          const n = cellAt(grid, cx + dx, row + dy);
          if (n === M.FIRE || n === M.EMBER) {
            if (events.explode) events.explode(px, py, 70);
            setCell(grid, cx, row, M.FIRE);
            break;
          }
        }
        // Powder falls like sand.
      }
      // Falling grains and liquids: straight down, then diagonal, then
      // sideways for liquids; oil floats on water, acid sinks through it.
      const below = row + dir;
      const tryMove = (nx, ny) => {
        if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return false;
        const target = cellAt(grid, nx, ny);
        if (target === M.EMPTY) { swap(grid, i, ny * COLS + nx); return true; }
        if (v === M.OIL && target === M.WATER) { swap(grid, i, ny * COLS + nx); return true; }
        if (v === M.ACID && target === M.WATER) { swap(grid, i, ny * COLS + nx); return true; }
        if (v === M.WATER && target === M.FIRE) {
          setCell(grid, nx, ny, M.STEAM);
          setCell(grid, cx, row, M.EMPTY);
          if (events.sizzle) events.sizzle();
          return true;
        }
        if (v === M.WATER && target === M.OIL) return false; // water stays under oil
        return false;
      };
      if (atFloor) continue;
      const side = Math.random() < 0.5 ? 1 : -1;
      if (v === M.WATER || v === M.ACID) {
        if (tryMove(cx, below)) continue;
        if (tryMove(cx + side, below)) continue;
        if (tryMove(cx - side, below)) continue;
        if (tryMove(cx + side, row)) continue;
        if (tryMove(cx - side, row)) continue;
        if (windStep !== 0 && tryMove(cx + windStep, row)) continue;
      } else {
        // Sand, powder, oil: fall, then diagonally, then rest.
        if (tryMove(cx, below)) continue;
        if (tryMove(cx + side, below)) continue;
        if (tryMove(cx - side, below)) continue;
        if (v === M.OIL && tryMove(cx + side, row)) continue;
        if (v === M.OIL && tryMove(cx - side, row)) continue;
      }
    }
  }
}
