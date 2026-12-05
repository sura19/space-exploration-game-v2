// PERIHELION's rules and state, with no drawing and no browser in it: the
// ship, the seven moving worlds, the star you dive for fuel, the heat that
// dive costs, the storm that ends the mission, the scan, and the win.
// step() advances one fixed step and returns what happened as bit flags,
// so the caller can react (sound, announcements) without the world
// knowing about screens or speakers.
import {
  ASTEROID_COUNT, CACHE_FLAVORS, FUEL, HAVEN, HEAT, HULL,
  RELIC_FLAVORS, SCORE, SCAN, SHIP, SKY, STAR, STORM_SECONDS, TRACTOR, WORLDS,
} from './config.js';
import { cometPosition, havenPosition, skyDistance, worldPosition } from './orbits.js';
import { randomRange } from './random.js';

export const KIND_HELIUM = 0;
export const KIND_RELIC = 1;
export const KIND_CACHE = 2;
export const KIND_ASTEROID = 3;

export const EVENT_SCAN_DONE = 1;
export const EVENT_COLLECT = 2;
export const EVENT_HIT = 4;
export const EVENT_WIN = 8;
export const EVENT_LOSE = 16;
export const EVENT_BEACON_READY = 32;
export const EVENT_SCAN_START = 64;
export const EVENT_SKIM = 128;
export const EVENT_OVERHEAT = 256;

const TAU = Math.PI * 2;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function logLine(text, kind) {
  return { text, kind: kind || 'info' };
}

export function createWorld(random) {
  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, skimming: false, targetX: null, targetY: null };
  const worlds = WORLDS.map((w) => ({ ...w, charted: false, scanProgress: 0 }));
  const nodes = [];
  const asteroids = [];
  const particles = [];
  const stars = [];
  const state = {
    ship, worlds, nodes, asteroids, particles, stars,
    fuel: FUEL.start, heat: 0, hull: HULL.max,
    stormLeft: STORM_SECONDS, score: 0,
    helium: 0, relics: 0, caches: 0, charted: 0,
    elapsed: 0, log: [], scanTarget: null,
    docked: false, over: false, won: false, loseReason: '',
    pulseCooldown: 0, message: '', messageTimer: 0,
    revealQueue: [],
  };

  function scatterStars() {
    stars.length = 0;
    for (let i = 0; i < 240; i += 1) {
      stars.push({
        x: randomRange(random, SKY.x, SKY.x + SKY.width),
        y: randomRange(random, SKY.y, SKY.y + SKY.height),
        size: randomRange(random, 0.6, 2.2),
        twinkle: random() * TAU,
        bright: randomRange(random, 0.3, 1),
      });
    }
  }

  function placeNode(kind, nearWorld) {
    // Sites hide near a world the pilot already knows, or anywhere in the
    // dark if no world is named — never inside the star's corona.
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 40; tries += 1) {
      if (nearWorld) {
        const a = random() * TAU;
        const r = randomRange(random, 60, 110);
        x = nearWorld.x + Math.cos(a) * r;
        y = nearWorld.y + Math.sin(a) * r;
      } else {
        x = randomRange(random, SKY.x + 40, SKY.x + SKY.width - 40);
        y = randomRange(random, SKY.y + 40, SKY.y + SKY.height - 40);
      }
      const inSky = x > SKY.x + 24 && x < SKY.x + SKY.width - 24 && y > SKY.y + 24 && y < SKY.y + SKY.height - 24;
      if (inSky && distance(x, y, STAR.x, STAR.y) > STAR.corona + 50) break;
    }
    return { kind, x, y, active: true, revealed: false, phase: random() * TAU, bob: randomRange(random, 6, 14) };
  }

  function scatterNodes() {
    nodes.length = 0;
    // What the pilot can see at launch: three helium pockets and one relic.
    // The rest stay hidden until a charted world points at them.
    for (let i = 0; i < 3; i += 1) { const n = placeNode(KIND_HELIUM, null); n.revealed = true; nodes.push(n); }
    for (let i = 0; i < 3; i += 1) nodes.push(placeNode(KIND_HELIUM, null));
    for (let i = 0; i < 3; i += 1) nodes.push(placeNode(KIND_RELIC, null));
    for (let i = 0; i < 4; i += 1) nodes.push(placeNode(KIND_CACHE, null));
    nodes[3].revealed = true; // one relic is visible from the start.
  }

  function scatterAsteroids() {
    asteroids.length = 0;
    for (let i = 0; i < ASTEROID_COUNT; i += 1) {
      const a = random() * TAU;
      let x = 0;
      let y = 0;
      // Never spawn on the star: a rock drifting across Ember reads as a
      // bug, and it would hide the EMBER label.
      for (let tries = 0; tries < 40; tries += 1) {
        x = randomRange(random, SKY.x + 60, SKY.x + SKY.width - 60);
        y = randomRange(random, SKY.y + 60, SKY.y + SKY.height - 60);
        if (distance(x, y, STAR.x, STAR.y) > STAR.corona + 60) break;
      }
      asteroids.push({
        x, y,
        vx: Math.cos(a) * randomRange(random, 10, 30),
        vy: Math.sin(a) * randomRange(random, 10, 30),
        radius: randomRange(random, 12, 26),
        spin: randomRange(random, -0.6, 0.6),
        angle: random() * TAU,
        hitCooldown: 0,
      });
    }
  }

  function addLog(text, kind) {
    // Never stack two identical lines in a row: a repeated log reads as a bug.
    if (state.log.length > 0 && state.log[0].text === text) return;
    state.log.unshift(logLine(text, kind));
    if (state.log.length > 7) state.log.length = 7;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * TAU;
      const s = randomRange(random, speed * 0.3, speed);
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: randomRange(random, 0.4, 0.9), max: 0.9, color, size: randomRange(random, 1.5, 3.5) });
    }
    if (particles.length > 240) particles.splice(0, particles.length - 240);
  }

  function reset() {
    // Park the ship beside Haven, on the far side from the star, so the
    // pilot never spawns inside Ember's disc or its corona.
    const haven = havenPosition(0);
    const awayX = (haven.x - STAR.x) / HAVEN.orbit;
    const awayY = (haven.y - STAR.y) / HAVEN.orbit;
    ship.x = haven.x + awayX * 70;
    ship.y = haven.y + awayY * 70;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.thrusting = false;
    ship.skimming = false;
    ship.targetX = null;
    ship.targetY = null;
    for (const w of worlds) {
      w.charted = false;
      w.scanProgress = 0;
    }
    state.fuel = FUEL.start;
    state.heat = 0;
    state.hull = HULL.max;
    state.stormLeft = STORM_SECONDS;
    state.score = 0;
    state.helium = 0;
    state.relics = 0;
    state.caches = 0;
    state.charted = 0;
    state.elapsed = 0;
    state.log.length = 0;
    state.scanTarget = null;
    state.docked = false;
    state.over = false;
    state.won = false;
    state.loseReason = '';
    state.pulseCooldown = 0;
    state.message = '';
    state.messageTimer = 0;
    state.revealQueue = [KIND_RELIC, KIND_CACHE, KIND_HELIUM, KIND_CACHE, KIND_RELIC, KIND_HELIUM, KIND_CACHE];
    particles.length = 0;
    scatterNodes();
    scatterAsteroids();
    scatterStars();
    addLog('PERIHELION launched from Haven Station.', 'info');
    addLog('MISSION: chart all 7 worlds, then dock at Haven.', 'goal');
    addLog('FUEL LIVES IN THE SUN — skim the corona to refuel.', 'goal');
    addLog('Mind the heat: a long dive will eat your hull.', 'info');
  }

  /** Nearest uncharted world to the ship, for the HUD and the next-move hint. */
  function nextWorld() {
    let best = null;
    let bestD = Infinity;
    for (let i = 0; i < worlds.length; i += 1) {
      const w = worlds[i];
      if (w.charted) continue;
      const p = worldPosition(i, state.elapsed);
      const d = distance(ship.x, ship.y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        best = { index: i, world: w, x: p.x, y: p.y, distanceKm: skyDistance(ship.x, ship.y, p.x, p.y) };
      }
    }
    return best;
  }

  /** The uncharted world in scan range right now, if any. */
  function worldInRange() {
    for (let i = 0; i < worlds.length; i += 1) {
      const w = worlds[i];
      if (w.charted) continue;
      const p = worldPosition(i, state.elapsed);
      if (distance(ship.x, ship.y, p.x, p.y) < SCAN.range + w.radius) return { index: i, world: w, x: p.x, y: p.y };
    }
    return null;
  }

  function havenInRange() {
    const h = havenPosition(state.elapsed);
    return distance(ship.x, ship.y, h.x, h.y) < 110;
  }

  /** Reveal one hidden site near a world: a discovery changes the next move. */
  function revealSite(near) {
    const kind = state.revealQueue.shift();
    if (kind === undefined) return;
    const node = nodes.find((n) => n.kind === kind && !n.revealed);
    if (!node) return;
    const a = random() * TAU;
    const r = randomRange(random, 70, 120);
    node.x = Math.max(SKY.x + 30, Math.min(SKY.x + SKY.width - 30, near.x + Math.cos(a) * r));
    node.y = Math.max(SKY.y + 30, Math.min(SKY.y + SKY.height - 30, near.y + Math.sin(a) * r));
    node.revealed = true;
    const label = kind === KIND_RELIC ? 'a relic signal' : kind === KIND_CACHE ? 'a signal cache' : 'a helium pocket';
    addLog(`Signal found: ${label} near ${near.world.name}.`, 'find');
  }

  function startScan(target) {
    if (state.scanTarget || target.world.charted) return 0;
    state.scanTarget = target;
    target.world.scanProgress = 0;
    state.fuel = Math.max(0, state.fuel - FUEL.scanCost);
    addLog(`Scanning ${target.world.name}… hold steady, pilot.`, 'scan');
    return EVENT_SCAN_START;
  }

  function finishScan(target) {
    const w = target.world;
    w.charted = true;
    w.scanProgress = 1;
    state.charted += 1;
    state.score += SCORE.scan;
    state.scanTarget = null;
    addLog(`${w.name} CHARTED +${SCORE.scan} — ${w.find}.`, 'find');
    burst(target.x, target.y - w.radius, '#5fd8e8', 26, 120);
    revealSite(target);
    if (state.charted === worlds.length) {
      addLog('ALL 7 WORLDS CHARTED — dock at Haven Station and press E!', 'goal');
      state.message = 'ALL WORLDS CHARTED — DOCK AT HAVEN!';
      state.messageTimer = 4;
      return EVENT_SCAN_DONE | EVENT_BEACON_READY;
    }
    const next = nextWorld();
    if (next) addLog(`Next: ${next.world.name}, ${next.distanceKm} km out.`, 'info');
    return EVENT_SCAN_DONE;
  }

  function collectNode(node) {
    node.active = false;
    if (node.kind === KIND_HELIUM) {
      state.helium += 1;
      state.fuel = Math.min(FUEL.max, state.fuel + 14);
      state.score += SCORE.helium;
      addLog(`Helium-3 pocket ${state.helium} scooped +${SCORE.helium} — tanks +14.`, 'fuel');
      burst(node.x, node.y, '#5fd8e8', 14, 90);
    } else if (node.kind === KIND_RELIC) {
      state.relics += 1;
      state.score += SCORE.relic;
      addLog(`RELIC ${state.relics} recovered +${SCORE.relic} — ${RELIC_FLAVORS[(state.relics - 1) % RELIC_FLAVORS.length]}.`, 'find');
      burst(node.x, node.y, '#f2c14e', 18, 100);
    } else {
      state.caches += 1;
      state.score += SCORE.cache;
      addLog(`Signal cache ${state.caches} decoded +${SCORE.cache} — ${CACHE_FLAVORS[(state.caches - 1) % CACHE_FLAVORS.length]}.`, 'find');
      burst(node.x, node.y, '#b78cf2', 14, 90);
    }
    return EVENT_COLLECT;
  }

  function lose(reason) {
    if (state.over) return EVENT_LOSE;
    state.over = true;
    state.won = false;
    state.loseReason = reason;
    addLog(reason, 'bad');
    return EVENT_LOSE;
  }

  function win() {
    if (state.over) return EVENT_WIN;
    state.over = true;
    state.won = true;
    state.docked = true;
    state.message = '';
    state.messageTimer = 0;
    const fuelBonus = Math.round(state.fuel) * 2;
    const timeBonus = Math.round(state.stormLeft) * 1;
    state.score += SCORE.dock + fuelBonus + timeBonus;
    addLog(`DOCKED AT HAVEN +${SCORE.dock} — the Reach is charted. Fuel bonus +${fuelBonus}, time bonus +${timeBonus}.`, 'win');
    const h = havenPosition(state.elapsed);
    burst(h.x, h.y, '#f2c14e', 60, 220);
    burst(h.x, h.y, '#5fd8e8', 40, 160);
    return EVENT_WIN;
  }

  /**
   * One fixed step. `thrust` is {x, y} unit thrust (WASD/arrows or fly-to),
   * `scan` true while E is held, `pulse` true on a Space press this step.
   * Returns bit flags of what happened.
   */
  function step(dt, thrust, scan, pulse) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    state.stormLeft -= dt;
    if (state.pulseCooldown > 0) state.pulseCooldown -= dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // Thrust: accelerate, drain fuel, drift with drag. No fuel, no thrust.
    const mag = Math.hypot(thrust.x, thrust.y);
    ship.thrusting = mag > 0.05 && state.fuel > 0;
    if (ship.thrusting) {
      const nx = thrust.x / (mag || 1);
      const ny = thrust.y / (mag || 1);
      ship.vx += nx * SHIP.accel * dt;
      ship.vy += ny * SHIP.accel * dt;
      ship.angle = Math.atan2(ny, nx);
      state.fuel = Math.max(0, state.fuel - FUEL.thrustPerSecond * dt);
      if (random() < 0.5) {
        particles.push({
          x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
          vx: -Math.cos(ship.angle) * 90 + randomRange(random, -20, 20),
          vy: -Math.sin(ship.angle) * 90 + randomRange(random, -20, 20),
          life: 0.35, max: 0.35, color: '#ff9a3d', size: 2.5,
        });
      }
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(SKY.x + 20, Math.min(SKY.x + SKY.width - 20, ship.x));
    ship.y = Math.max(SKY.y + 20, Math.min(SKY.y + SKY.height - 20, ship.y));

    // Skimming the corona: fuel in, heat up. Deep space cools the ship down.
    const starDist = distance(ship.x, ship.y, STAR.x, STAR.y);
    ship.skimming = starDist < STAR.corona + 6 && starDist > STAR.radius - 6;
    if (ship.skimming) {
      state.fuel = Math.min(FUEL.max, state.fuel + FUEL.skimPerSecond * dt);
      state.heat = Math.min(HEAT.max, state.heat + HEAT.skimPerSecond * dt);
      events |= EVENT_SKIM;
      if (random() < 0.6) {
        particles.push({
          x: ship.x + randomRange(random, -8, 8), y: ship.y + randomRange(random, -8, 8),
          vx: randomRange(random, -30, 30), vy: randomRange(random, -60, -10),
          life: 0.5, max: 0.5, color: '#ffb347', size: 3,
        });
      }
    } else if (state.heat > 0) {
      state.heat = Math.max(0, state.heat - HEAT.coolPerSecond * dt);
    }
    if (state.heat >= HEAT.max) {
      state.hull -= HEAT.damagePerSecond * dt;
      events |= EVENT_OVERHEAT;
      if (random() < 0.3) addLog('OVERHEAT! Pull out of the corona — the hull is cooking.', 'bad');
      if (state.hull <= 0) {
        state.hull = 0;
        return events | lose('HULL COOKED IN THE CORONA — Perihelion burned too close to the sun.');
      }
    }

    // Tractor pulse pulls nearby nodes in.
    if (pulse && state.pulseCooldown <= 0) {
      state.pulseCooldown = TRACTOR.pulseCooldown;
      for (const node of nodes) {
        if (!node.active || !node.revealed) continue;
        const d = distance(ship.x, ship.y, node.x, node.y);
        if (d < TRACTOR.pulseRadius && d > 1) {
          node.x += ((ship.x - node.x) / d) * 60;
          node.y += ((ship.y - node.y) / d) * 60;
        }
      }
    }

    // Pick up revealed nodes by flying through them.
    for (const node of nodes) {
      if (!node.active || !node.revealed) continue;
      if (distance(ship.x, ship.y, node.x, node.y) < TRACTOR.pickupRadius + node.bob * 0.4) {
        events |= collectNode(node);
      }
    }

    // Asteroids drift and spin; hits cost hull and shove the ship. They
    // never cross the star: one that wanders into the corona is pushed
    // back out along its radius, so Ember stays clean.
    for (const a of asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      const starD = distance(a.x, a.y, STAR.x, STAR.y);
      if (starD < STAR.corona + 40 && starD > 1) {
        const nx = (a.x - STAR.x) / starD;
        const ny = (a.y - STAR.y) / starD;
        a.x = STAR.x + nx * (STAR.corona + 40);
        a.y = STAR.y + ny * (STAR.corona + 40);
        const radial = a.vx * nx + a.vy * ny;
        if (radial < 0) {
          a.vx -= 2 * radial * nx;
          a.vy -= 2 * radial * ny;
        }
      }
      if (a.x < SKY.x + a.radius || a.x > SKY.x + SKY.width - a.radius) a.vx *= -1;
      if (a.y < SKY.y + a.radius || a.y > SKY.y + SKY.height - a.radius) a.vy *= -1;
      if (a.hitCooldown > 0) a.hitCooldown -= dt;
      const d = distance(ship.x, ship.y, a.x, a.y);
      if (a.hitCooldown <= 0 && d < a.radius + SHIP.radius) {
        a.hitCooldown = 1;
        state.hull -= HULL.asteroidHit;
        const push = 160;
        ship.vx += ((ship.x - a.x) / (d || 1)) * push;
        ship.vy += ((ship.y - a.y) / (d || 1)) * push;
        burst(ship.x, ship.y, '#ff6a5e', 16, 130);
        addLog(`Asteroid strike! Hull −${HULL.asteroidHit} — ${Math.max(0, Math.round(state.hull))} left.`, 'bad');
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.hull = 0;
          return events | lose('HULL BREACHED — Perihelion is lost among the rocks.');
        }
      }
    }

    // Scanning: hold E near an uncharted world; the ring fills, then it charts.
    const near = worldInRange();
    if (scan && near && !state.scanTarget) events |= startScan(near);
    if (state.scanTarget) {
      const target = state.scanTarget;
      const p = worldPosition(target.index, state.elapsed);
      if (distance(ship.x, ship.y, p.x, p.y) > SCAN.range + target.world.radius + 60 || !scan) {
        target.world.scanProgress = 0;
        state.scanTarget = null;
        addLog(`Scan of ${target.world.name} interrupted — hold E inside the ring.`, 'info');
      } else {
        target.world.scanProgress += dt / SCAN.seconds;
        if (target.world.scanProgress >= 1) events |= finishScan(target);
      }
    }

    // Docking: once all seven are charted, press E beside Haven Station.
    if (!state.docked && state.charted === worlds.length && scan && havenInRange()) {
      return events | win();
    }

    // Particles fade.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (state.fuel <= 0) return events | lose('FUEL EMPTY — Perihelion drifts dark, out of reach of home.');
    if (state.stormLeft <= 0) {
      state.stormLeft = 0;
      return events | lose('THE FLARE FRONT ARRIVED — the storm took the Reach before the chart was done.');
    }
    return events;
  }

  reset();
  return { state, reset, step, nextWorld, worldInRange, havenInRange, cometPosition: () => cometPosition(state.elapsed), havenPosition: () => havenPosition(state.elapsed) };
}
