// Deterministic screenshot scenes for PERIHELION: each one builds a fixed
// mission state — same seed, same clock, same log — so the screenshots are
// repeatable renders of the game's own code, never staged in an editor.
// `?shot=start|play|discovery|victory&seed=1` picks one. Returns the
// screen the game should show for that scene.
import { worldPosition } from './orbits.js';

function setLog(world, lines) {
  const s = world.state;
  s.log.length = 0;
  // addLog unshifts, so feed lines oldest-first and they land newest-first.
  for (const [text, kind] of lines) {
    if (s.log.length > 0 && s.log[0].text === text) continue;
    s.log.unshift({ text, kind });
    if (s.log.length > 7) s.log.length = 7;
  }
}

function chart(world, indexes) {
  for (const i of indexes) {
    world.state.worlds[i].charted = true;
    world.state.worlds[i].scanProgress = 1;
  }
  world.state.charted = indexes.length;
}

function placeShipNear(world, x, y, angle, vx, vy) {
  const ship = world.state.ship;
  ship.x = x;
  ship.y = y;
  ship.vx = vx;
  ship.vy = vy;
  ship.angle = angle;
  ship.thrusting = true;
}

export function applyShot(world, name) {
  const s = world.state;
  world.reset();
  s.log.length = 0;
  if (name === 'start') {
    s.elapsed = 40;
    return 0;
  }
  if (name === 'play') {
    s.elapsed = 140;
    chart(world, [0, 1, 2]);
    s.score = 980;
    s.helium = 2;
    s.relics = 1;
    s.caches = 1;
    s.fuel = 62;
    s.heat = 41;
    s.hull = 88;
    s.stormLeft = 372;
    setLog(world, [
      ['Next: OSSA, 350 km out.', 'info'],
      ['Signal cache 1 decoded +80 — a mayday loop, 41 years old.', 'find'],
      ['RELIC 1 recovered +150 — a bell that rings in no air.', 'find'],
      ['VESKAR CHARTED +250 — dunes that walk, and a riverbed older than the star.', 'find'],
      ['THALASSA CHARTED +250 — a sea with no shore, and something singing under it.', 'find'],
      ['EMBERIS CHARTED +250 — a volcano that rains black glass.', 'find'],
    ]);
    // Ship mid-burn toward OSSA, the ringed giant, at t = 140 — placed
    // up-left of it, inside the sky, so the ship and its route line read.
    const ossa = worldPosition(5, 140);
    placeShipNear(world, ossa.x - 150, ossa.y - 90, 0.54, 120, 70);
    return 1;
  }
  if (name === 'discovery') {
    s.elapsed = 210;
    chart(world, [0, 1, 2, 3, 4]);
    s.score = 1560;
    s.helium = 3;
    s.relics = 1;
    s.caches = 2;
    s.fuel = 54;
    s.heat = 18;
    s.hull = 91;
    s.stormLeft = 298;
    s.message = 'NIVARA CHARTED +250 — ICE THAT REMEMBERS EVERY SHIP';
    s.messageTimer = 3.5;
    setLog(world, [
      ['Next: VHALK, 572 km out.', 'info'],
      ['Signal cache 2 decoded +80 — a lullaby in a dead language.', 'find'],
      ['SYLVA CHARTED +250 — a jungle that grows toward the dark, not the light.', 'find'],
      ['VESKAR CHARTED +250 — dunes that walk, and a riverbed older than the star.', 'find'],
      ['THALASSA CHARTED +250 — a sea with no shore, and something singing under it.', 'find'],
      ['EMBERIS CHARTED +250 — a volcano that rains black glass.', 'find'],
      ['NIVARA CHARTED +250 — ice that remembers every ship that ever passed.', 'find'],
    ]);
    // NIVARA sits low in the sky at t = 210, clear of the banner; the
    // ship holds just above it with the discovery burst still fading.
    const niv = worldPosition(3, 210);
    placeShipNear(world, niv.x - 90, niv.y - 60, 0.7, 40, 30);
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      s.particles.push({ x: niv.x, y: niv.y - 18, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.7, max: 0.9, color: '#5fd8e8', size: 2.5 });
    }
    return 1;
  }
  if (name === 'victory') {
    s.elapsed = 400;
    chart(world, [0, 1, 2, 3, 4, 5, 6]);
    s.score = 3420;
    s.helium = 6;
    s.relics = 3;
    s.caches = 4;
    s.fuel = 41;
    s.heat = 0;
    s.hull = 72;
    s.stormLeft = 96;
    s.over = true;
    s.won = true;
    s.docked = true;
    setLog(world, [
      ['MISSION: chart all 7 worlds, then dock at Haven.', 'goal'],
      ['VHALK CHARTED +250 — a world broken open, its core still warm.', 'find'],
      ['OSSA CHARTED +250 — a giant that wears its rings like a ledger of storms.', 'find'],
      ['RELIC 3 recovered +150 — a key with no lock left in the Reach.', 'find'],
      ['ALL 7 WORLDS CHARTED — dock at Haven Station and press E!', 'goal'],
      ['DOCKED AT HAVEN +500 — the Reach is charted. Fuel bonus +82, time bonus +96.', 'win'],
    ]);
    const haven = world.havenPosition();
    s.ship.x = haven.x + 60;
    s.ship.y = haven.y + 30;
    s.ship.vx = 0;
    s.ship.vy = 0;
    s.ship.angle = Math.PI;
    s.ship.thrusting = false;
    return 3;
  }
  return 0;
}
