// wind.js — SPANSMITH v4 wind, from scratch.
// A global wind value (-1..1) pushes verlet points, bends smoke and
// sand sideways, and shoves the hovercraft around. Players set it with
// the toolbar wind buttons (or keys , / .) and fans they place blow a
// local cone of wind. Chaos mode and the Sky Dock scene gust on their own.

export const WIND_STEPS = [-1, -0.6, -0.3, 0, 0.3, 0.6, 1];

export function windLabel(wind) {
  if (wind <= -0.8) return '◀◀ GALE';
  if (wind <= -0.4) return '◀ WIND';
  if (wind < -0.15) return '◀ BREEZE';
  if (wind <= 0.15) return 'CALM';
  if (wind < 0.4) return 'BREEZE ▶';
  if (wind < 0.8) return 'WIND ▶';
  return 'GALE ▶▶';
}

export function nextWind(wind, dir) {
  const idx = WIND_STEPS.reduce((best, v, i) => (
    Math.abs(v - wind) < Math.abs(WIND_STEPS[best] - wind) ? i : best
  ), 3);
  const next = Math.max(0, Math.min(WIND_STEPS.length - 1, idx + dir));
  return WIND_STEPS[next];
}

// Fans blow a cone of wind to their right (they can be flipped by
// placing them while holding Shift — the fan point remembers its aim).
export function fanWind(world, x, y) {
  let push = 0;
  for (const p of world.points) {
    if (p.kind !== 'fan' || p.pinned) continue;
    const dx = x - p.x, dy = y - p.y;
    if (dx > -20 && dx < 260 && Math.abs(dy) < 70) push += 500;
    if (dx < 20 && dx > -260 && Math.abs(dy) < 70) push -= 0; // fans blow right
  }
  return push;
}
