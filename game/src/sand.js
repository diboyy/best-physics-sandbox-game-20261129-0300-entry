// sand.js — falling-sand materials layer for SPANSMITH v3, written from
// scratch. A 160x90 cellular grid (8px cells) living under the verlet
// world: sand, water, fire, oil, gunpowder, wood, metal, acid, smoke,
// ember and steam, with real interactions — fire burns wood and oil,
// water drowns fire, powder explodes, oil floats on water, acid eats
// wood and metal, sand piles up and buries things. The grid follows the
// sim's gravity mode: grains fall down on Earth/Moon, drift in Zero-g,
// and fall UP toward the ceiling in Reverse gravity. The `events` hooks
// (explode / sizzle / ignite) are how the chain-reaction tracker hears
// about every cascade step.

export const CELL = 8;
export const COLS = 160;
export const ROWS = 90;

export const M = {
  EMPTY: 0, SAND: 1, WATER: 2, FIRE: 3, OIL: 4, POWDER: 5,
  WOOD: 6, METAL: 7, ACID: 8, SMOKE: 9, EMBER: 10, STEAM: 11,
};

export const MAT_COLORS = {
  [M.SAND]: '#d9b06a', [M.WATER]: '#3d8fd1', [M.FIRE]: '#ff7a2d',
  [M.OIL]: '#5a4632', [M.POWDER]: '#3a3a3a', [M.WOOD]: '#9a6b33',
  [M.METAL]: '#8b98a8', [M.ACID]: '#7ee081', [M.SMOKE]: '#9a9a9a',
  [M.EMBER]: '#ffcf3d', [M.STEAM]: '#dfe9f2',
};

const LIQUID = new Set([M.WATER, M.OIL, M.ACID]);
const FLAMMABLE = new Set([M.WOOD, M.OIL, M.POWDER]);

export function createGrid() {
  return { type: new Uint8Array(COLS * ROWS), aux: new Uint8Array(COLS * ROWS) };
}

export const at = (x, y) => y * COLS + x;
export const inGrid = (x, y) => x >= 0 && x < COLS && y >= 0 && y < ROWS;

export function cellAt(grid, px, py) {
  const cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
  if (!inGrid(cx, cy)) return M.EMPTY;
  return grid.type[at(cx, cy)];
}

export function setCell(grid, cx, cy, type, aux = 0) {
  if (!inGrid(cx, cy)) return;
  const i = at(cx, cy);
  grid.type[i] = type;
  grid.aux[i] = aux;
}

// Paint a disc of material in pixel coords (brush tools, floods, eruptions).
export function paint(grid, px, py, type, radiusPx = 10, aux = 0, topY = 96) {
  const r = Math.max(1, Math.round(radiusPx / CELL));
  const cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
  // Fire and ember ignite what they land on (wood, oil, powder) instead
  // of bouncing off occupied cells — otherwise the fire brush and the
  // castle trial could never light a wooden wall.
  const ignites = type === M.FIRE || type === M.EMBER;
  const burnable = (t) => t === M.EMPTY || t === M.WOOD || t === M.OIL || t === M.POWDER;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = cx + dx, y = cy + dy;
      if (!inGrid(x, y) || y * CELL < topY) continue; // never paint over the toolbar
      const i = at(x, y);
      if (type !== M.EMPTY && !ignites && grid.type[i] !== M.EMPTY) continue;
      if (ignites && !burnable(grid.type[i])) continue;
      grid.type[i] = type;
      grid.aux[i] = aux || (type === M.FIRE ? 20 + ((Math.random() * 30) | 0)
        : type === M.EMBER ? 50 + ((Math.random() * 30) | 0)
        : type === M.SMOKE || type === M.STEAM ? 25 + ((Math.random() * 20) | 0) : 0);
    }
  }
}

export function eraseSand(grid, px, py, radiusPx = 30) {
  paint(grid, px, py, M.EMPTY, radiusPx);
}

export function countType(grid, type) {
  let n = 0;
  for (let i = 0; i < grid.type.length; i++) if (grid.type[i] === type) n++;
  return n;
}

function isGround(groundFn, cx, cy) {
  return cy * CELL + CELL / 2 >= groundFn(cx * CELL + CELL / 2);
}

function swap(grid, i, j) {
  const t = grid.type[i]; grid.type[i] = grid.type[j]; grid.type[j] = t;
  const a = grid.aux[i]; grid.aux[i] = grid.aux[j]; grid.aux[j] = a;
}

function neighbour(grid, x, y, kinds) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]];
  for (const [dx, dy] of dirs) {
    const nx = x + dx, ny = y + dy;
    if (inGrid(nx, ny) && kinds.has(grid.type[at(nx, ny)])) return [nx, ny];
  }
  return null;
}

// One cellular step. `grav` is a gravity mode object ({ gy }): gy > 0
// falls down, gy < 0 falls up, gy === 0 drifts sideways. `events` carries
// cross-layer hooks: explode(px, py, radius), sizzle(px, py),
// ignite(px, py) — ignite fires whenever fire/ember lights a new fuel
// cell, so the chain tracker can count the cascade step by step.
export function stepGrid(grid, groundFn, events = {}, grav = { gy: 1400 }) {
  const { type, aux } = grid;
  // Gravity direction: +1 = down, -1 = up, 0 = zero-g drift.
  const down = grav.gy > 0 ? 1 : grav.gy < 0 ? -1 : 0;
  const yStart = down >= 0 ? ROWS - 1 : 0;
  const yEnd = down >= 0 ? -1 : ROWS;
  const yStep = down >= 0 ? -1 : 1;
  const fall = (y) => y + down; // the cell "below" in the gravity direction
  const rise = (y) => y - down; // the cell "above"

  for (let y = yStart; y !== yEnd; y += yStep) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    for (let k = 0; k < COLS; k++) {
      const x = dir === 1 ? k : COLS - 1 - k;
      const i = at(x, y);
      const t = type[i];
      if (t === M.EMPTY) continue;
      if (y * CELL < 96) { type[i] = M.EMPTY; continue; } // keep the toolbar clean
      if (isGround(groundFn, x, y)) {
        if (t !== M.WOOD && t !== M.METAL) type[i] = M.EMPTY;
        continue;
      }
      const px = x * CELL + CELL / 2, py = y * CELL + CELL / 2;
      const belowEmpty = (nx, ny) => {
        if (ny * CELL < 96) return false; // the toolbar bottom is the ceiling: grains pile there, never vanish into it
        return inGrid(nx, ny) && !isGround(groundFn, nx, ny) && type[at(nx, ny)] === M.EMPTY;
      };
      const belowKind = (nx, ny, kinds) => inGrid(nx, ny) && !isGround(groundFn, nx, ny) && kinds.has(type[at(nx, ny)]);

      if (t === M.SAND || t === M.POWDER) {
        if (down === 0) {
          // Zero-g: grains wander sideways instead of falling.
          const s = Math.random() < 0.5 ? 1 : -1;
          if (belowEmpty(x + s, y)) { swap(grid, i, at(x + s, y)); continue; }
        } else if (belowEmpty(x, fall(y))) { swap(grid, i, at(x, fall(y))); continue; }
        else if (belowKind(x, fall(y), LIQUID)) { swap(grid, i, at(x, fall(y))); continue; }
        else {
          const d = Math.random() < 0.5 ? 1 : -1;
          for (const s of [d, -d]) {
            if (belowEmpty(x + s, fall(y))) { swap(grid, i, at(x + s, fall(y))); break; }
          }
        }
        if (t === M.POWDER && neighbour(grid, x, y, new Set([M.FIRE, M.EMBER]))) {
          type[i] = M.EMPTY;
          if (events.explode) events.explode(px, py, 70);
          if (events.ignite) events.ignite(px, py);
        }
      } else if (t === M.WATER || t === M.ACID || t === M.OIL) {
        if (down === 0) {
          const s = Math.random() < 0.5 ? 1 : -1;
          if (belowEmpty(x + s, y)) { swap(grid, i, at(x + s, y)); continue; }
          const vy = Math.random() < 0.5 ? 1 : -1;
          if (belowEmpty(x, y + vy)) { swap(grid, i, at(x, y + vy)); continue; }
        } else {
          if (t === M.OIL && y > 0 && type[at(x, y - 1)] === M.WATER) { swap(grid, i, at(x, y - 1)); continue; }
          if (belowEmpty(x, fall(y))) { swap(grid, i, at(x, fall(y))); continue; }
          const d = Math.random() < 0.5 ? 1 : -1;
          let moved = false;
          for (const s of [d, -d]) {
            if (belowEmpty(x + s, fall(y))) { swap(grid, i, at(x + s, fall(y))); moved = true; break; }
          }
          if (moved) continue;
          for (const s of [d, -d, d * 2, -d * 2]) {
            if (belowEmpty(x + s, y)) { swap(grid, i, at(x + s, y)); break; }
          }
        }
        if (t === M.WATER) {
          const hot = neighbour(grid, x, y, new Set([M.FIRE, M.EMBER]));
          if (hot) {
            setCell(grid, hot[0], hot[1], M.STEAM, 30);
            if (events.sizzle) events.sizzle(px, py);
          }
        }
        if (t === M.ACID) {
          const food = neighbour(grid, x, y, new Set([M.WOOD, M.METAL]));
          if (food && Math.random() < 0.25) {
            setCell(grid, food[0], food[1], M.EMPTY);
            if (Math.random() < 0.3) type[i] = M.EMPTY;
          }
        }
      } else if (t === M.FIRE) {
        aux[i]--;
        if (aux[i] <= 0) {
          type[i] = Math.random() < 0.3 ? M.SMOKE : M.EMPTY;
          aux[i] = 40;
          continue;
        }
        const hot = neighbour(grid, x, y, new Set([M.WATER]));
        if (hot) {
          type[i] = M.STEAM; aux[i] = 30;
          if (events.sizzle) events.sizzle(px, py);
          continue;
        }
        const fuel = neighbour(grid, x, y, FLAMMABLE);
        if (fuel) {
          const [fx, fy] = fuel;
          const ft = type[at(fx, fy)];
          if (ft === M.POWDER) {
            setCell(grid, fx, fy, M.EMPTY);
            if (events.explode) events.explode(fx * CELL, fy * CELL, 70);
            if (events.ignite) events.ignite(fx * CELL, fy * CELL);
          } else if (Math.random() < 0.4) {
            setCell(grid, fx, fy, M.FIRE, 30 + ((Math.random() * 40) | 0));
            if (events.ignite) events.ignite(fx * CELL, fy * CELL);
          }
        }
        // Flames lick away from gravity (up on Earth, down in Reverse).
        if (inGrid(x, rise(y)) && type[at(x, rise(y))] === M.EMPTY && Math.random() < 0.5) {
          swap(grid, i, at(x, rise(y)));
        }
      } else if (t === M.WOOD) {
        if (neighbour(grid, x, y, new Set([M.FIRE, M.EMBER])) && Math.random() < 0.06) {
          setCell(grid, x, y, M.FIRE, 40 + ((Math.random() * 40) | 0));
          if (events.ignite) events.ignite(px, py);
        }
      } else if (t === M.METAL) {
        // Static; only acid or blasts move it.
      } else if (t === M.SMOKE || t === M.STEAM) {
        aux[i]--;
        if (aux[i] <= 0) { type[i] = M.EMPTY; continue; }
        if (inGrid(x, rise(y)) && type[at(x, rise(y))] === M.EMPTY && Math.random() < 0.6) {
          swap(grid, i, at(x, rise(y)));
        } else if (inGrid(x, rise(y)) && Math.random() < 0.3) {
          const s = Math.random() < 0.5 ? 1 : -1;
          if (inGrid(x + s, rise(y)) && type[at(x + s, rise(y))] === M.EMPTY) swap(grid, i, at(x + s, rise(y)));
        }
      } else if (t === M.EMBER) {
        aux[i]--;
        if (aux[i] <= 0) { type[i] = M.SMOKE; aux[i] = 30; continue; }
        const fuel = neighbour(grid, x, y, FLAMMABLE);
        if (fuel && Math.random() < 0.3) {
          const [fx, fy] = fuel;
          if (type[at(fx, fy)] === M.POWDER) {
            setCell(grid, fx, fy, M.EMPTY);
            if (events.explode) events.explode(fx * CELL, fy * CELL, 70);
            if (events.ignite) events.ignite(fx * CELL, fy * CELL);
          } else {
            setCell(grid, fx, fy, M.FIRE, 30);
            if (events.ignite) events.ignite(fx * CELL, fy * CELL);
          }
        }
        if (down !== 0 && inGrid(x, fall(y)) && type[at(x, fall(y))] === M.EMPTY && Math.random() < 0.4) {
          swap(grid, i, at(x, fall(y)));
        }
      }
    }
  }
}
