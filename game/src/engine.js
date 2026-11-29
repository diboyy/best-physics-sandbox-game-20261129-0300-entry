// engine.js — SPANSMITH v3 verlet engine, written from scratch.
// Dots carry position and previous position (verlet integration); links
// hold pairs of dots at a rest length and snap when strained past their
// material limit. The sim owns a gravity VECTOR (not a scalar) so the four
// gravity modes — Earth down, Moon low-g down, Zero-g drift, Reverse up —
// all run through the same integrator. Heavy movers collide with whole
// beam segments, never just endpoints, so wheels cannot slip through a
// deck between two joints.

export const DT = 1 / 60;

// Gravity modes. gy is px/s^2 along the screen's y axis (down positive);
// gx is a small sideways drift used by Zero-g so grains wander.
export const GRAVITY_MODES = {
  earth:   { id: 'earth',   label: 'EARTH',   gx: 0,    gy: 1400, icon: '▼' },
  moon:    { id: 'moon',    label: 'MOON',    gx: 0,    gy: 450,  icon: '◐' },
  zero:    { id: 'zero',    label: 'ZERO-G',  gx: 60,   gy: 0,    icon: '○' },
  reverse: { id: 'reverse', label: 'REVERSE', gx: 0,    gy: -1400, icon: '▲' },
};
export const GRAVITY_ORDER = ['earth', 'moon', 'zero', 'reverse'];

export function makeDot(x, y, opts = {}) {
  return {
    x, y, px: x, py: y,
    pinned: !!opts.pinned,
    r: opts.r ?? 6,
    mass: opts.mass ?? 1,
    kind: opts.kind ?? 'joint', // joint | anchor | wheel | ball | weight | bomb | thruster | flag
    color: opts.color ?? '#8a6b46',
    motor: !!opts.motor,        // a motor wheel: the drive code spins it
    thrust: opts.thrust ?? 0,   // thruster power (0 = not a thruster)
  };
}

export function makeLink(a, b, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    kind: opts.kind ?? 'beam', // beam | plank | rope | strut
    mat: opts.mat ?? 'wood',   // wood | steel | rope | plank
    limit: opts.limit ?? 0.22, // strain at which the link snaps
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
    flames: [],
    time: 0,
    shake: 0,
    gust: 0,
    snaps: 0,
    blasts: 0,
    gravity: GRAVITY_MODES.earth,
    ground: groundFn || ((x) => 640),
  };
}

export function addDot(sim, d) { sim.dots.push(d); return d; }
export function addLink(sim, l) { sim.links.push(l); return l; }

function integrate(sim, dt = DT) {
  const g = sim.gravity;
  const gx = g.gx * dt * dt;
  const gy = g.gy * dt * dt;
  const damp = 0.995;
  for (const d of sim.dots) {
    if (d.pinned) { d.px = d.x; d.py = d.y; continue; }
    const vx = (d.x - d.px) * damp;
    const vy = (d.y - d.py) * damp;
    d.px = d.x; d.py = d.y;
    d.x += vx + gx * d.mass + sim.gust * dt * dt;
    d.y += vy + gy * d.mass;
    if (sim.shake > 0) {
      d.x += Math.sin(sim.time * 34 + d.y * 0.02) * sim.shake * dt * dt * 60;
    }
  }
  sim.time += dt;
}

function hitBounds(sim) {
  const gyDown = sim.gravity.gy >= 0;
  for (const d of sim.dots) {
    if (d.pinned) continue;
    const floorY = sim.ground(d.x);
    if (gyDown) {
      // Normal gravity: the terrain floor holds things up.
      if (d.y + d.r > floorY) {
        d.y = floorY - d.r;
        d.px = d.x - (d.x - d.px) * 0.4; // ground friction
        d.py = d.y;
      }
      if (d.y < d.r) { d.y = d.r; d.py = d.y; }
    } else {
      // Reverse gravity: the ceiling is the floor. Dots rest upside-down
      // against the top of the world (just under the toolbar).
      const ceiling = 100;
      if (d.y - d.r < ceiling) {
        d.y = ceiling + d.r;
        d.px = d.x - (d.x - d.px) * 0.4;
        d.py = d.y;
      }
      if (d.y + d.r > floorY) { d.y = floorY - d.r; d.py = d.y; }
    }
    if (d.x < d.r) { d.x = d.r; d.px = d.x; }
    if (d.x > 1280 - d.r) { d.x = 1280 - d.r; d.px = d.x; }
  }
}

function hitDots(sim) {
  const pts = sim.dots;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j];
      if (a.pinned && b.pinned) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d;
      const wa = a.pinned ? 0 : 1, wb = b.pinned ? 0 : 1, w = wa + wb;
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
      const wa = a.pinned ? 0 : 1 / a.mass, wb = b.pinned ? 0 : 1 / b.mass;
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
// segment it overlaps, so decks are solid along their whole length and a
// motor wheel can roll along a bridge instead of falling between joints.
export function barContact(sim, p) {
  let touching = false;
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
    touching = true;
    const push = min - d;
    p.x += (ox / d) * push;
    p.y += (oy / d) * push;
  }
  return touching;
}

function hitBars(sim) {
  const movers = sim.dots.filter((p) => !p.pinned && (p.kind === 'ball' || p.kind === 'weight' || p.kind === 'wheel' || p.kind === 'bomb'));
  for (const p of movers) barContact(sim, p);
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
  hitBounds(sim);
  snapOverload(sim, onSnap);
  for (const s of sim.sparks) {
    s.life -= DT;
    s.x += s.vx * DT; s.y += s.vy * DT; s.vy += 500 * DT;
  }
  sim.sparks = sim.sparks.filter((s) => s.life > 0);
  for (const f of sim.flames) {
    f.life -= DT;
    f.y += f.vy * DT; f.x += f.vx * DT; f.vy -= 60 * DT;
  }
  sim.flames = sim.flames.filter((f) => f.life > 0);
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
    if (d.pinned) continue;
    const dx = d.x - x, dy = d.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius * 1.6) continue;
    const f = (1 - dist / (radius * 1.6)) * power;
    d.px = d.x - (dx / dist) * f;
    d.py = d.y - (dy / dist) * f - f * 0.6;
  }
  sim.blasts++;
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

// Thruster flame particles, spawned by the vehicle code each tick.
export function puffFlame(sim, x, y, dirX, dirY, big = false) {
  sim.flames.push({
    x, y,
    vx: dirX * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
    vy: dirY * (60 + Math.random() * 80),
    life: 0.35 + Math.random() * 0.25,
    size: big ? 7 + Math.random() * 5 : 4 + Math.random() * 3,
    color: ['#ffcf3d', '#ff7a2d', '#ff5a1d'][Math.floor(Math.random() * 3)],
  });
}
