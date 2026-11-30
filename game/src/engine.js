// engine.js — SPANSMITH v4 verlet physics, written from scratch.
// Points carry current and previous position; struts hold pairs of points
// at a rest length and break when strained past their material limit.
// Gravity is a VECTOR so Earth / Moon / Zero-G / Reverse all run through
// the same integrator, and a wind value pushes everything sideways.
// Every strut also reports its live strain (0..1+ of its limit) so the
// stress heatmap can colour it green -> amber -> red.

export const DT = 1 / 60;
export const WORLD_W = 1280;
export const WORLD_H = 720;

export const GRAVITIES = {
  earth: { id: 'earth', label: 'EARTH', gx: 0, gy: 1400, icon: '▼' },
  moon: { id: 'moon', label: 'MOON', gx: 0, gy: 450, icon: '◐' },
  zero: { id: 'zero', label: 'ZERO-G', gx: 60, gy: 0, icon: '○' },
  reverse: { id: 'reverse', label: 'REVERSE', gx: 0, gy: -1400, icon: '▲' },
};
export const GRAVITY_ORDER = ['earth', 'moon', 'zero', 'reverse'];

export function makePoint(x, y, opts = {}) {
  return {
    x, y, px: x, py: y,
    pinned: !!opts.pinned,
    r: opts.r ?? 6,
    mass: opts.mass ?? 1,
    kind: opts.kind ?? 'joint', // joint | anchor | wheel | ball | weight | bomb | thruster | flag | fan
    color: opts.color ?? '#8a6b46',
    motor: !!opts.motor,
    thrust: opts.thrust ?? 0,
    lift: opts.lift ?? 0, // hovercraft lift power (0 = not a hover pad)
  };
}

export function makeStrut(a, b, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    kind: opts.kind ?? 'beam', // beam | plank | rope | strut
    mat: opts.mat ?? 'wood', // wood | steel | rope | plank
    limit: opts.limit ?? 0.22,
    stiff: opts.stiff ?? 1,
    broken: false,
    strain: 0, // live |length-rest|/rest / limit, updated every step
    color: opts.color ?? '#b08954',
    width: opts.width ?? 7,
  };
}

export function createWorld(groundFn) {
  return {
    points: [],
    struts: [],
    sparks: [],
    flames: [],
    time: 0,
    shake: 0,
    gust: 0,
    wind: 0, // -1..1, global wind; fans and gusts add to it locally
    snaps: 0,
    blasts: 0,
    gravity: GRAVITIES.earth,
    ground: groundFn || ((x) => 640),
  };
}

export function addPoint(w, p) { w.points.push(p); return p; }
export function addStrut(w, s) { w.struts.push(s); return s; }

function integrate(w, dt = DT) {
  const g = w.gravity;
  const gx = g.gx * dt * dt;
  const gy = g.gy * dt * dt;
  const windPush = w.wind * 260 * dt * dt + w.gust * dt * dt;
  const damp = 0.995;
  for (const p of w.points) {
    if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
    const vx = (p.x - p.px) * damp;
    const vy = (p.y - p.py) * damp;
    p.px = p.x; p.py = p.y;
    p.x += vx + gx * p.mass + windPush;
    p.y += vy + gy * p.mass;
    if (w.shake > 0) p.x += Math.sin(w.time * 34 + p.y * 0.02) * w.shake * dt * dt * 60;
  }
  w.time += dt;
}

function hitBounds(w) {
  const down = w.gravity.gy >= 0;
  for (const p of w.points) {
    if (p.pinned) continue;
    const floorY = w.ground(p.x);
    if (down) {
      if (p.y + p.r > floorY) {
        p.y = floorY - p.r;
        p.px = p.x - (p.x - p.px) * 0.4;
        p.py = p.y;
      }
      if (p.y < p.r) { p.y = p.r; p.py = p.y; }
    } else {
      const ceiling = 100;
      if (p.y - p.r < ceiling) {
        p.y = ceiling + p.r;
        p.px = p.x - (p.x - p.px) * 0.4;
        p.py = p.y;
      }
      if (p.y + p.r > floorY) { p.y = floorY - p.r; p.py = p.y; }
    }
    if (p.x < p.r) { p.x = p.r; p.px = p.x; }
    if (p.x > WORLD_W - p.r) { p.x = WORLD_W - p.r; p.px = p.x; }
  }
}

function hitPoints(w) {
  const pts = w.points;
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
      const wa = a.pinned ? 0 : 1, wb = b.pinned ? 0 : 1, wt = wa + wb;
      if (!wt) continue;
      a.x -= dx * push * 0.5 * (wa / wt);
      a.y -= dy * push * 0.5 * (wa / wt);
      b.x += dx * push * 0.5 * (wb / wt);
      b.y += dy * push * 0.5 * (wb / wt);
    }
  }
}

function relaxStruts(w, rounds = 8) {
  for (let it = 0; it < rounds; it++) {
    for (const s of w.struts) {
      if (s.broken) continue;
      const a = s.a, b = s.b;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0) continue;
      if (s.kind === 'rope' && d < s.rest) continue;
      const diff = (d - s.rest) / d;
      const wa = a.pinned ? 0 : 1 / a.mass, wb = b.pinned ? 0 : 1 / b.mass;
      const wt = wa + wb;
      if (!wt) continue;
      const k = s.stiff * 0.5;
      a.x += dx * diff * k * (wa / wt);
      a.y += dy * diff * k * (wa / wt);
      b.x -= dx * diff * k * (wb / wt);
      b.y -= dy * diff * k * (wb / wt);
    }
  }
}

// Movers rest on whole strut segments, not just endpoints, so wheels can
// roll along a bridge deck instead of falling between joints.
export function strutContact(w, p) {
  let touching = false;
  for (const s of w.struts) {
    if (s.kind === 'rope') continue;
    const ax = s.a.x, ay = s.a.y, bx = s.b.x, by = s.b.y;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (!len2) continue;
    let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + dx * t, cy = ay + dy * t;
    const ox = p.x - cx, oy = p.y - cy;
    const min = p.r + s.width / 2;
    const d = Math.hypot(ox, oy);
    if (d >= min || d === 0) continue;
    touching = true;
    const push = min - d;
    p.x += (ox / d) * push;
    p.y += (oy / d) * push;
  }
  return touching;
}

function hitStruts(w) {
  for (const p of w.points) {
    if (p.pinned) continue;
    if (p.kind === 'ball' || p.kind === 'weight' || p.kind === 'wheel' || p.kind === 'bomb') strutContact(w, p);
  }
}

// Live strain for the stress heatmap, then snap anything past its limit.
function measureAndSnap(w, onSnap) {
  for (const s of w.struts) {
    if (s.broken) continue;
    const d = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y);
    const stretch = Math.abs(d - s.rest) / s.rest;
    s.strain = s.limit > 0 ? stretch / s.limit : 0;
    if (s.kind === 'rope' && d < s.rest) { s.strain = 0; continue; }
    if (stretch <= s.limit) continue;
    s.broken = true;
    w.snaps++;
    const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
    for (let i = 0; i < 6; i++) {
      w.sparks.push({
        x: mx, y: my,
        vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 160,
        life: 0.6, color: s.color, size: 2 + Math.random() * 3, kind: 'chip',
      });
    }
    if (onSnap) onSnap(s, mx, my);
  }
  w.struts = w.struts.filter((s) => !s.broken);
}

export function stepWorld(w, onSnap) {
  integrate(w);
  relaxStruts(w);
  hitPoints(w);
  hitStruts(w);
  hitBounds(w);
  measureAndSnap(w, onSnap);
  for (const s of w.sparks) {
    s.life -= DT;
    s.x += s.vx * DT; s.y += s.vy * DT; s.vy += 500 * DT;
  }
  w.sparks = w.sparks.filter((s) => s.life > 0);
  for (const f of w.flames) {
    f.life -= DT;
    f.y += f.vy * DT; f.x += f.vx * DT; f.vy -= 60 * DT;
  }
  w.flames = w.flames.filter((f) => f.life > 0);
  if (w.shake > 0) w.shake = Math.max(0, w.shake - DT * 0.55);
  if (w.gust !== 0) w.gust *= 0.94;
}

// Peak strain across the whole world, 0..1+, for the HUD stress meter.
export function peakStrain(w) {
  let peak = 0;
  for (const s of w.struts) if (s.strain > peak) peak = s.strain;
  return peak;
}

// A radial blast: breaks struts near the centre, shoves points away.
export function blast(w, x, y, radius, power) {
  for (const s of w.struts) {
    const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius) s.broken = true;
  }
  w.struts = w.struts.filter((s) => !s.broken);
  for (const p of w.points) {
    if (p.pinned) continue;
    const dx = p.x - x, dy = p.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius * 1.6) continue;
    const f = (1 - dist / (radius * 1.6)) * power;
    p.px = p.x - (dx / dist) * f;
    p.py = p.y - (dy / dist) * f - f * 0.6;
  }
  w.blasts++;
  w.shake = Math.max(w.shake, 0.9);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 320;
    w.sparks.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.5 + Math.random() * 0.5,
      color: ['#ff9a3d', '#ffc93d', '#ff5a3d', '#8a8a8a'][i % 4],
      size: 2 + Math.random() * 4, kind: 'blast',
    });
  }
}

export function puffFlame(w, x, y, dirX, dirY, big = false) {
  w.flames.push({
    x, y,
    vx: dirX * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40,
    vy: dirY * (60 + Math.random() * 80),
    life: 0.35 + Math.random() * 0.25,
    size: big ? 7 + Math.random() * 5 : 4 + Math.random() * 3,
    color: ['#ffcf3d', '#ff7a2d', '#ff5a1d'][Math.floor(Math.random() * 3)],
  });
}
