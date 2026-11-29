// physics.js — own verlet engine for SPANSMITH v2. No library.
// Dots integrate with verlet; links hold them at rest length; a link whose
// strain passes its limit snaps and throws sparks. The ground is a
// per-scene height function stored on the sim, so every scene has its own
// terrain. Heavy movers (wheels, balls, weights) also collide against the
// bars themselves, not just their endpoint dots — otherwise a wheel slips
// between two deck dots and falls straight through a bridge.
export const GRAV = 1400; // px / s^2
export const DT = 1 / 60;

export function makeDot(x, y, opts = {}) {
  return {
    x, y, px: x, py: y,
    fixed: !!(opts.fixed || opts.pin), // pinned anchors never move
    r: opts.r ?? 6,
    mass: opts.mass ?? 1,
    kind: opts.kind ?? 'joint',
    color: opts.color ?? '#8a6b46',
  };
}

export function makeLink(a, b, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    kind: opts.kind ?? 'beam', // beam | plank | rope | strut
    mat: opts.mat ?? 'wood',   // wood | steel | rope
    limit: opts.limit ?? 0.22, // strain at which it snaps
    stiff: opts.stiff ?? 1,
    broken: false,
    color: opts.color ?? '#b08954',
    width: opts.width ?? 7,
  };
}

export function createSim(groundFn) {
  return {
    dots: [],
    links: [],
    sparks: [],
    time: 0,
    shake: 0,
    gust: 0,
    snaps: 0,
    ground: groundFn || ((x) => 620),
  };
}

export function addDot(sim, d) { sim.dots.push(d); return d; }
export function addLink(sim, l) { sim.links.push(l); return l; }

function integrate(sim, dt = DT) {
  const g = GRAV * dt * dt;
  const damp = 0.995;
  for (const d of sim.dots) {
    if (d.fixed) { d.px = d.x; d.py = d.y; continue; }
    const vx = (d.x - d.px) * damp;
    const vy = (d.y - d.py) * damp;
    d.px = d.x; d.py = d.y;
    d.x += vx + sim.gust * dt * dt;
    d.y += vy + g * d.mass;
    if (sim.shake > 0) {
      d.x += Math.sin(sim.time * 34 + d.y * 0.02) * sim.shake * dt * dt * 60;
    }
  }
  sim.time += dt;
}

function hitFloor(sim) {
  for (const d of sim.dots) {
    if (d.fixed) continue;
    const gy = sim.ground(d.x);
    if (d.y + d.r > gy) {
      d.y = gy - d.r;
      d.px = d.x - (d.x - d.px) * 0.4; // ground friction
      d.py = d.y;
    }
    if (d.x < d.r) d.x = d.r;
    if (d.x > 1280 - d.r) d.x = 1280 - d.r;
    if (d.y < d.r) { d.y = d.r; d.py = d.y; }
  }
}

function hitDots(sim) {
  const pts = sim.dots;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j];
      if (a.fixed && b.fixed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d;
      const wa = a.fixed ? 0 : 1, wb = b.fixed ? 0 : 1, w = wa + wb;
      if (!w) continue;
      a.x -= dx * push * 0.5 * (wa / w);
      a.y -= dy * push * 0.5 * (wa / w);
      b.x += dx * push * 0.5 * (wb / w);
      b.y += dy * push * 0.5 * (wb / w);
    }
  }
}

function relaxLinks(sim, rounds = 8) {
  for (let it = 0; it < rounds; it++) {
    for (const c of sim.links) {
      if (c.broken) continue;
      const a = c.a, b = c.b;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0) continue;
      if (c.kind === 'rope' && d < c.rest) continue; // ropes pull, never push
      const diff = (d - c.rest) / d;
      const wa = a.fixed ? 0 : 1 / a.mass, wb = b.fixed ? 0 : 1 / b.mass;
      const w = wa + wb;
      if (!w) continue;
      const k = c.stiff * 0.5;
      a.x += dx * diff * k * (wa / w);
      a.y += dy * diff * k * (wa / w);
      b.x -= dx * diff * k * (wb / w);
      b.y -= dy * diff * k * (wb / w);
    }
  }
}

// Movers rest on bars: push a wheel/ball/weight out of any beam or plank
// segment it overlaps, so decks are solid along their whole length.
function hitBars(sim) {
  const movers = sim.dots.filter((p) => !p.fixed && (p.kind === 'ball' || p.kind === 'weight' || p.kind === 'wheel'));
  for (const p of movers) {
    for (const c of sim.links) {
      if (c.kind === 'rope') continue;
      const ax = c.a.x, ay = c.a.y, bx = c.b.x, by = c.b.y;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      if (!len2) continue;
      let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + dx * t, cy = ay + dy * t;
      const ox = p.x - cx, oy = p.y - cy;
      const min = p.r + c.width / 2;
      const d = Math.hypot(ox, oy);
      if (d >= min || d === 0) continue;
      const push = min - d;
      p.x += (ox / d) * push;
      p.y += (oy / d) * push;
    }
  }
}

function snapOverload(sim, onSnap) {
  for (const c of sim.links) {
    if (c.broken) continue;
    const d = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
    const strain = Math.abs(d - c.rest) / c.rest;
    if (c.kind === 'rope' && d < c.rest) continue;
    if (strain <= c.limit) continue;
    c.broken = true;
    sim.snaps++;
    const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
    for (let i = 0; i < 6; i++) {
      sim.sparks.push({
        x: mx, y: my,
        vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 160,
        life: 0.6, color: c.color, size: 2 + Math.random() * 3,
        kind: 'chip',
      });
    }
    if (onSnap) onSnap(c, mx, my);
  }
  sim.links = sim.links.filter((c) => !c.broken);
}

export function stepSim(sim, onSnap) {
  integrate(sim);
  relaxLinks(sim);
  hitDots(sim);
  hitBars(sim);
  hitFloor(sim);
  snapOverload(sim, onSnap);
  for (const s of sim.sparks) {
    s.life -= DT;
    s.x += s.vx * DT; s.y += s.vy * DT; s.vy += 500 * DT;
  }
  sim.sparks = sim.sparks.filter((s) => s.life > 0);
  if (sim.shake > 0) sim.shake = Math.max(0, sim.shake - DT * 0.55);
  if (sim.gust !== 0) sim.gust *= 0.94;
}

// A radial blast: breaks links near the centre, shoves dots away, shakes.
export function blast(sim, x, y, radius, power) {
  for (const c of sim.links) {
    const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius) c.broken = true;
  }
  sim.links = sim.links.filter((c) => !c.broken);
  for (const d of sim.dots) {
    if (d.fixed) continue;
    const dx = d.x - x, dy = d.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius * 1.6) continue;
    const f = (1 - dist / (radius * 1.6)) * power;
    d.px = d.x - (dx / dist) * f;
    d.py = d.y - (dy / dist) * f - f * 0.6;
  }
  sim.shake = Math.max(sim.shake, 0.9);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 320;
    sim.sparks.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.5 + Math.random() * 0.5,
      color: ['#ff9a3d', '#ffc93d', '#ff5a3d', '#8a8a8a'][i % 4],
      size: 2 + Math.random() * 4, kind: 'blast',
    });
  }
}

// ---- falling-sand / materials layer (cellular, lives with the physics) ----
// sand.js — falling-sand / materials layer for SPANSMITH v2.
// A 160x90 cellular grid (8px cells) living under the verlet world: sand,
// water, fire, oil, gunpowder, wood, metal, acid, smoke, ember and steam,
// with real interactions — fire burns wood and oil, water drowns fire,
// powder explodes, oil floats on water, acid eats wood and metal, sand
// piles up and buries things. The grid knows the scene's terrain through
// groundFn so grains rest on hills, cliffs and pit floors.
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
export function paint(grid, px, py, type, radiusPx = 10, aux = 0) {
  const r = Math.max(1, Math.round(radiusPx / CELL));
  const cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
  // Fire and ember ignite what they land on (wood, oil, powder) instead
  // of bouncing off occupied cells — otherwise the fire brush and the
  // castle trial could never light a wooden wall. Other materials only
  // fill empty cells.
  const ignites = type === M.FIRE || type === M.EMBER;
  const burnable = (t) => t === M.EMPTY || t === M.WOOD || t === M.OIL || t === M.POWDER;
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = cx + dx, y = cy + dy;
      if (!inGrid(x, y) || y * CELL < 64) continue; // never paint over the toolbar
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

function belowIs(grid, x, y, groundFn, kinds) {
  if (y + 1 >= ROWS) return false;
  if (isGround(groundFn, x, y + 1)) return false;
  return kinds.has(grid.type[at(x, y + 1)]);
}

function neighbour(grid, x, y, kinds) {
  // Returns [nx, ny] of a neighbouring cell of one of the kinds, or null.
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1]];
  for (const [dx, dy] of dirs) {
    const nx = x + dx, ny = y + dy;
    if (inGrid(nx, ny) && kinds.has(grid.type[at(nx, ny)])) return [nx, ny];
  }
  return null;
}

// One cellular step. `events` carries cross-layer hooks the game wires up:
// explode(px, py, radius), sizzle(px, py), splash(px, py).
export function stepGrid(grid, groundFn, events = {}) {
  const { type, aux } = grid;
  for (let y = ROWS - 1; y >= 0; y--) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    for (let k = 0; k < COLS; k++) {
      const x = dir === 1 ? k : COLS - 1 - k;
      const i = at(x, y);
      const t = type[i];
      if (t === M.EMPTY) continue;
      if (y * CELL < 64) { type[i] = M.EMPTY; continue; } // keep the toolbar clean
      if (isGround(groundFn, x, y)) {
        // Grains that landed inside terrain vanish; static wood/metal stay.
        if (t !== M.WOOD && t !== M.METAL) type[i] = M.EMPTY;
        continue;
      }
      const px = x * CELL + CELL / 2, py = y * CELL + CELL / 2;
      if (t === M.SAND || t === M.POWDER) {
        if (belowIs(grid, x, y, groundFn, new Set([M.EMPTY]))) { swap(grid, i, at(x, y + 1)); continue; }
        if (belowIs(grid, x, y, groundFn, LIQUID)) { swap(grid, i, at(x, y + 1)); continue; } // grains sink through liquid
        const d = Math.random() < 0.5 ? 1 : -1;
        for (const s of [d, -d]) {
          const nx = x + s;
          if (inGrid(nx, y + 1) && !isGround(groundFn, nx, y + 1) && type[at(nx, y + 1)] === M.EMPTY) {
            swap(grid, i, at(nx, y + 1)); break;
          }
        }
        if (t === M.POWDER && neighbour(grid, x, y, new Set([M.FIRE, M.EMBER]))) {
          type[i] = M.EMPTY;
          if (events.explode) events.explode(px, py, 70);
        }
      } else if (t === M.WATER || t === M.ACID || t === M.OIL) {
        // Oil floats: if water sits above oil, swap so oil rises.
        if (t === M.OIL && y > 0 && type[at(x, y - 1)] === M.WATER) { swap(grid, i, at(x, y - 1)); continue; }
        if (belowIs(grid, x, y, groundFn, new Set([M.EMPTY]))) { swap(grid, i, at(x, y + 1)); continue; }
        const d = Math.random() < 0.5 ? 1 : -1;
        let moved = false;
        for (const s of [d, -d]) {
          const nx = x + s;
          if (inGrid(nx, y + 1) && !isGround(groundFn, nx, y + 1) && type[at(nx, y + 1)] === M.EMPTY) {
            swap(grid, i, at(nx, y + 1)); moved = true; break;
          }
        }
        if (moved) continue;
        for (const s of [d, -d, d * 2, -d * 2]) {
          const nx = x + s;
          if (inGrid(nx, y) && !isGround(groundFn, nx, y) && type[at(nx, y)] === M.EMPTY) {
            swap(grid, i, at(nx, y)); break;
          }
        }
        if (t === M.WATER) {
          // Water drowns neighbouring fire -> steam.
          const hot = neighbour(grid, x, y, new Set([M.FIRE, M.EMBER]));
          if (hot) {
            setCell(grid, hot[0], hot[1], M.STEAM, 30);
            if (events.sizzle) events.sizzle(px, py);
          }
        }
        if (t === M.ACID) {
          // Acid eats wood and metal it touches.
          const food = neighbour(grid, x, y, new Set([M.WOOD, M.METAL]));
          if (food && Math.random() < 0.25) {
            setCell(grid, food[0], food[1], M.EMPTY);
            if (Math.random() < 0.3) type[i] = M.EMPTY; // acid is spent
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
        if (hot) { // doused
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
          } else if (Math.random() < 0.4) {
            setCell(grid, fx, fy, M.FIRE, 30 + ((Math.random() * 40) | 0));
          }
        }
        // Flames lick upward.
        if (y > 0 && type[at(x, y - 1)] === M.EMPTY && Math.random() < 0.5) {
          swap(grid, i, at(x, y - 1));
        }
      } else if (t === M.WOOD) {
        if (neighbour(grid, x, y, new Set([M.FIRE, M.EMBER])) && Math.random() < 0.06) {
          setCell(grid, x, y, M.FIRE, 40 + ((Math.random() * 40) | 0));
        }
      } else if (t === M.METAL) {
        // Static; only acid (handled above) or blasts move it.
      } else if (t === M.SMOKE || t === M.STEAM) {
        aux[i]--;
        if (aux[i] <= 0) { type[i] = M.EMPTY; continue; }
        if (y > 0 && type[at(x, y - 1)] === M.EMPTY && Math.random() < 0.6) {
          swap(grid, i, at(x, y - 1));
        } else if (y > 0 && Math.random() < 0.3) {
          const s = Math.random() < 0.5 ? 1 : -1;
          if (inGrid(x + s, y - 1) && type[at(x + s, y - 1)] === M.EMPTY) swap(grid, i, at(x + s, y - 1));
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
          } else {
            setCell(grid, fx, fy, M.FIRE, 30);
          }
        }
        if (y + 1 < ROWS && type[at(x, y + 1)] === M.EMPTY && Math.random() < 0.4) swap(grid, i, at(x, y + 1));
      }
    }
  }
}
