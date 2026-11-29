// physics.js — verlet particle / constraint solver for SPANSMITH.
// Own engine, no library: points integrate with verlet, distance constraints
// hold beams together, over-stressed constraints snap.
export const GRAVITY = 1400; // px / s^2
export const STEP = 1 / 60;

export function makePoint(x, y, opts = {}) {
  return {
    x, y, ox: x, oy: y,
    pin: !!opts.pin,
    r: opts.r ?? 6,
    mass: opts.mass ?? 1,
    kind: opts.kind ?? 'joint',
    color: opts.color ?? '#8a6b46',
  };
}

export function makeConstraint(a, b, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    a, b,
    rest: opts.rest ?? Math.hypot(dx, dy),
    kind: opts.kind ?? 'beam',       // beam | plank | rope | strut
    mat: opts.mat ?? 'wood',         // wood | steel | rope
    maxStrain: opts.maxStrain ?? 0.22,
    stiff: opts.stiff ?? 1,
    broken: false,
    color: opts.color ?? '#b08954',
    width: opts.width ?? 7,
  };
}

export function createWorld() {
  return {
    points: [], cons: [], particles: [],
    time: 0, shake: 0, wind: 0,
    breaks: 0, // snapped constraints this session
  };
}

export function addPoint(world, p) { world.points.push(p); return p; }
export function addConstraint(world, c) { world.cons.push(c); return c; }

export function integrateVerlet(world, dt = STEP) {
  const g = GRAVITY * dt * dt;
  const damp = 0.995;
  for (const p of world.points) {
    if (p.pin) { p.ox = p.x; p.oy = p.y; continue; }
    const vx = (p.x - p.ox) * damp;
    const vy = (p.y - p.oy) * damp;
    p.ox = p.x; p.oy = p.y;
    p.x += vx + world.wind * dt * dt;
    p.y += vy + g * p.mass;
    if (world.shake > 0) p.x += Math.sin(world.time * 34 + p.y * 0.02) * world.shake * dt * dt * 60;
  }
  world.time += dt;
}

export function groundYAt(x) {
  // Two cliffs with a gap in the middle (the Span-the-Gap crossing).
  if (x < 470) return 620;
  if (x > 810) return 620;
  return 712; // pit floor under the gap
}

export function collideGround(world) {
  for (const p of world.points) {
    if (p.pin) continue;
    const gy = groundYAt(p.x);
    if (p.y + p.r > gy) {
      p.y = gy - p.r;
      // friction: kill most horizontal velocity on contact
      p.ox = p.x - (p.x - p.ox) * 0.4;
      p.oy = p.y;
    }
    if (p.x < p.r) { p.x = p.r; }
    if (p.x > 1280 - p.r) { p.x = 1280 - p.r; }
    if (p.y < p.r) { p.y = p.r; p.oy = p.y; }
  }
}

export function collidePoints(world) {
  const pts = world.points;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j];
      if (a.pin && b.pin) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / d * 0.5;
      const wa = a.pin ? 0 : 1, wb = b.pin ? 0 : 1, w = wa + wb;
      if (!w) continue;
      a.x -= dx * push * (wa / w) * 2 * 0.5 * 2 * 0.5;
      a.y -= dy * push * (wa / w);
      b.x += dx * push * (wb / w);
      b.y += dy * push * (wb / w);
    }
  }
}

export function solveConstraints(world, iterations = 8) {
  for (let it = 0; it < iterations; it++) {
    for (const c of world.cons) {
      if (c.broken) continue;
      const a = c.a, b = c.b;
      let dx = b.x - a.x, dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      if (d === 0) continue;
      // Ropes only pull, never push.
      if (c.kind === 'rope' && d < c.rest) continue;
      const diff = (d - c.rest) / d;
      const wa = a.pin ? 0 : 1 / a.mass, wb = b.pin ? 0 : 1 / b.mass;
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

export function breakOverstressed(world, onBreak) {
  for (const c of world.cons) {
    if (c.broken) continue;
    const d = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
    const strain = Math.abs(d - c.rest) / c.rest;
    // Ropes only snap when stretched, beams/planks snap either way.
    if (c.kind === 'rope' && d < c.rest) continue;
    if (strain > c.maxStrain) {
      c.broken = true;
      world.breaks++;
      const mx = (c.a.x + c.b.x) / 2, my = (c.a.y + c.b.y) / 2;
      for (let i = 0; i < 6; i++) {
        world.particles.push({
          x: mx, y: my,
          vx: (Math.random() - 0.5) * 220, vy: -Math.random() * 160,
          life: 0.6, color: c.color, size: 2 + Math.random() * 3,
        });
      }
      if (onBreak) onBreak(c, mx, my);
    }
  }
  world.cons = world.cons.filter((c) => !c.broken);
}

export function collideSegments(world) {
  // Balls, weights and wheels rest on beams, not just on joints: without
  // this a wheel slips between two deck joints and falls through the bridge.
  const movers = world.points.filter((p) => !p.pin && (p.kind === 'ball' || p.kind === 'weight' || p.kind === 'wheel'));
  for (const p of movers) {
    for (const c of world.cons) {
      if (c.kind === 'rope') continue;
      const ax = c.a.x, ay = c.a.y, bx = c.b.x, by = c.b.y;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy;
      if (!len2) continue;
      let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + dx * t, cy = ay + dy * t;
      const ddx = p.x - cx, ddy = p.y - cy;
      const min = p.r + c.width / 2;
      const d = Math.hypot(ddx, ddy);
      if (d >= min || d === 0) continue;
      const push = min - d;
      p.x += (ddx / d) * push;
      p.y += (ddy / d) * push;
    }
  }
}

export function stepWorld(world, onBreak) {
  integrateVerlet(world);
  solveConstraints(world);
  collidePoints(world);
  collideSegments(world);
  collideGround(world);
  breakOverstressed(world, onBreak);
  // particles
  for (const pt of world.particles) {
    pt.life -= STEP;
    pt.x += pt.vx * STEP; pt.y += pt.vy * STEP; pt.vy += 500 * STEP;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - STEP * 0.55);
}
