// Where things are in the sky, as a pure function of time. Worlds ride
// their orbits, Haven Station rides its own, and the comet sweeps the
// outer dark — nothing here knows about drawing or input, so the rules
// and the renderer always agree on a position.
import { COMET, HAVEN, STAR, WORLDS } from './config.js';

const TAU = Math.PI * 2;

function onOrbit(orbit, speed, angle0, t) {
  const a = angle0 + speed * t;
  return { x: STAR.x + Math.cos(a) * orbit, y: STAR.y + Math.sin(a) * orbit, angle: a };
}

/** Position of world `i` at mission time `t` (seconds). */
export function worldPosition(i, t) {
  const w = WORLDS[i];
  return onOrbit(w.orbit, w.speed, w.angle0, t);
}

/** Position of Haven Station at mission time `t`. */
export function havenPosition(t) {
  return onOrbit(HAVEN.orbit, HAVEN.speed, HAVEN.angle0, t);
}

/** Position of the Longtail Comet at mission time `t`. */
export function cometPosition(t) {
  return onOrbit(COMET.orbit, COMET.speed, COMET.angle0, t);
}

/** Distance in km between two sky points (1 px = 2 km on the chart). */
export function skyDistance(ax, ay, bx, by) {
  return Math.round(Math.hypot(ax - bx, ay - by) * 2);
}

/** How long, in seconds, until world `i` next crosses the ship's bearing
 *  from the star — the "window" the HUD counts down. Worlds move slowly,
 *  so a window is a planning hint, never a hard gate. */
export function nextWindowSeconds(i, t, shipX, shipY) {
  const w = WORLDS[i];
  const shipAngle = Math.atan2(shipY - STAR.y, shipX - STAR.x);
  const now = w.angle0 + w.speed * t;
  let delta = shipAngle - now;
  while (delta <= 0) delta += TAU;
  while (delta > TAU) delta -= TAU;
  const seconds = delta / Math.abs(w.speed);
  return Math.min(seconds, 599);
}
