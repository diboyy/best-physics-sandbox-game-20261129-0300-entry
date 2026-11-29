// vehicles.js — motorized vehicles for SPANSMITH v3.
// v2's cart was passive: it rolled only because the loop shoved its
// wheels. v3 vehicles drive THEMSELVES. A motor wheel spins when it
// touches ground or a deck (the drive pushes its previous position
// backwards, so verlet moves it forwards) and a thruster pushes its
// whole vehicle in the direction it points, with a flame trail. The
// player steers with W/S (throttle forward/back) or A/D for thrust
// direction; trials auto-drive. A vehicle is { wheels, body, thrusters,
// kind, throttle } and the goal flag is a dot the trial watches.

import { makeDot, makeLink, addDot, addLink, barContact, puffFlame } from './engine.js';

export const STEEL = '#7e93a8';
export const BODY_RED = '#c94f4f';
export const BODY_TEAL = '#2e8a7a';

// A motor wheel: like a wheel, but flagged motor so driveVehicle spins it.
export function spawnMotorWheel(sim, x, y) {
  return addDot(sim, makeDot(x, y, { r: 13, mass: 1.6, kind: 'wheel', motor: true, color: '#232a35' }));
}

// A thruster dot: bolted to a vehicle body, pushes the vehicle along its
// aim direction while the throttle is on. Aim is a unit vector stored on
// the dot (aimX, aimY); default aims up.
export function spawnThruster(sim, x, y, aimX = 0, aimY = -1) {
  const t = addDot(sim, makeDot(x, y, { r: 8, mass: 0.6, kind: 'thruster', thrust: 1, color: '#ff7a2d' }));
  t.aimX = aimX; t.aimY = aimY;
  return t;
}

// The motor cart: two motor wheels + a steel chassis triangle + a driver
// cab. Throttle drives it right (positive) or left (negative).
export function buildMotorCart(sim, x, y) {
  const w1 = spawnMotorWheel(sim, x, y);
  const w2 = spawnMotorWheel(sim, x + 44, y);
  const body = addDot(sim, makeDot(x + 22, y - 18, { r: 9, mass: 1, kind: 'joint', color: BODY_RED }));
  const cab = addDot(sim, makeDot(x + 22, y - 34, { r: 7, mass: 0.7, kind: 'joint', color: '#ffd23d' }));
  const steel = (a, b) => addLink(sim, makeLink(a, b, { kind: 'beam', mat: 'steel', limit: 0.3, color: STEEL, width: 5 }));
  steel(w1, w2); steel(w1, body); steel(w2, body); steel(body, cab);
  return { kind: 'cart', wheels: [w1, w2], body, thrusters: [], throttle: 0, x0: x };
}

// The rocket: a teal chassis with two upward thrusters and a nose cone.
// Hold throttle and it lifts off; steer with A/D to tilt the thrust.
export function buildRocket(sim, x, y) {
  // Heavy low end, light nose: the rocket hangs upright under gravity
  // while the thrusters lift it (a bottom-heavy rocket is a stable
  // pendulum; a top-heavy one tumbles end-over-end).
  const nose = addDot(sim, makeDot(x, y - 52, { r: 8, mass: 0.4, kind: 'joint', color: BODY_TEAL }));
  const b1 = addDot(sim, makeDot(x - 12, y - 20, { r: 8, mass: 1.5, kind: 'joint', color: BODY_TEAL }));
  const b2 = addDot(sim, makeDot(x + 12, y - 20, { r: 8, mass: 1.5, kind: 'joint', color: BODY_TEAL }));
  const t1 = spawnThruster(sim, x - 12, y + 2, 0, -1);
  const t2 = spawnThruster(sim, x + 12, y + 2, 0, -1);
  const link = (a, b, mat = 'steel') => addLink(sim, makeLink(a, b, {
    kind: 'beam', mat, limit: 0.3, color: mat === 'steel' ? STEEL : '#b08954', width: 5,
  }));
  link(nose, b1); link(nose, b2); link(b1, b2); link(b1, t1); link(b2, t2); link(t1, t2);
  // Triangulate the frame (nose to each thruster): without these
  // diagonals the thrust bends the rocket sideways and it tumbles
  // end-over-end instead of rising straight.
  link(nose, t1); link(nose, t2);
  return { kind: 'rocket', wheels: [], body: b1, body2: b2, nose, thrusters: [t1, t2], throttle: 0, x0: x };
}

// A rover: a long chassis on three motor wheels — the workhorse for the
// Rover Run trial, built to climb the gap bridge without tipping.
export function buildRover(sim, x, y) {
  const w1 = spawnMotorWheel(sim, x, y);
  const w2 = spawnMotorWheel(sim, x + 36, y);
  const w3 = spawnMotorWheel(sim, x + 72, y);
  const b1 = addDot(sim, makeDot(x + 10, y - 16, { r: 8, mass: 1, kind: 'joint', color: BODY_TEAL }));
  const b2 = addDot(sim, makeDot(x + 62, y - 16, { r: 8, mass: 1, kind: 'joint', color: BODY_TEAL }));
  const steel = (a, b) => addLink(sim, makeLink(a, b, { kind: 'beam', mat: 'steel', limit: 0.3, color: STEEL, width: 5 }));
  steel(w1, w2); steel(w2, w3); steel(w1, b1); steel(w2, b1); steel(w2, b2); steel(w3, b2); steel(b1, b2);
  return { kind: 'rover', wheels: [w1, w2, w3], body: b1, thrusters: [], throttle: 0, x0: x };
}

// Is this wheel resting on something it can push against?
function wheelGrounded(sim, w) {
  const gyDown = sim.gravity.gy >= 0;
  if (gyDown) {
    if (w.y + w.r >= sim.ground(w.x) - 2) return true;
  } else {
    if (w.y - w.r <= 100 + 2) return true; // ceiling in reverse gravity
  }
  return barContact(sim, w);
}

// Drive every vehicle one tick. `throttle` is -1..1 (set by the player or
// the trial). Motor wheels spin only while grounded, so a cart in mid-air
// cannot cheat across a gap. Thrusters fire whenever the throttle is on
// and push the whole vehicle along their aim.
export function driveVehicle(sim, vehicle, throttle) {
  if (!vehicle) return;
  vehicle.throttle = throttle;
  const speed = 2.6;
  const power = 4.0 * throttle;
  for (const w of vehicle.wheels) {
    if (throttle === 0) continue;
    if (!wheelGrounded(sim, w)) continue;
    // Verlet drive: move the previous position backwards and the dot
    // rolls forwards. The sign flips in reverse gravity (ceiling driving).
    const dir = sim.gravity.gy >= 0 ? 1 : -1;
    w.px = w.x - speed * throttle * dir;
  }
  for (const t of vehicle.thrusters) {
    if (throttle === 0) continue;
    // Thrust: give the thruster dot an upward velocity kick. The links
    // drag the rest of the vehicle along.
    const ax = t.aimX ?? 0, ay = t.aimY ?? -1;
    t.px = t.x - ax * power * 0.4;
    t.py = t.y - ay * power;
    // Flame trails behind the thrust direction — throttled, or the trail
    // becomes a solid column that hides the rocket itself.
    if (Math.random() < 0.45) {
      puffFlame(sim, t.x - ax * 6, t.y - ay * 6, -ax, -ay, vehicle.kind === 'rocket');
    }
  }
  // Rockets lift as one rigid body: the same upward kick on the nose and
  // BOTH chassis dots, so thrust cannot torque the rocket sideways (a
  // kick applied to one side only — or to the thrusters alone — lets the
  // sequential solver roll it).
  if (vehicle.kind === 'rocket' && throttle !== 0) {
    for (const d of [vehicle.body, vehicle.body2, vehicle.nose]) {
      if (!d) continue;
      d.py = d.y + power;
    }
  }
}

// A goal flag: a tall pole with a waving flag, placed by the trial. The
// trial wins when the vehicle's body passes the flag's x.
export function spawnFlag(sim, x, y) {
  const base = addDot(sim, makeDot(x, sim.ground(x), { pinned: true, r: 5, kind: 'anchor', color: '#e8a33d' }));
  const top = addDot(sim, makeDot(x, y, { r: 5, mass: 0.5, kind: 'flag', color: '#2ed573' }));
  addLink(sim, makeLink(base, top, { kind: 'beam', mat: 'steel', limit: 1, color: '#8a8a8a', width: 3 }));
  return { base, top, x };
}

export function vehicleReachedFlag(vehicle, flag) {
  if (!vehicle || !flag) return false;
  return vehicle.body.x >= flag.x - 6;
}
