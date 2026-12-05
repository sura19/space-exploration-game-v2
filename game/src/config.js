// PERIHELION — tuning, colours, and the seven worlds of the Ember Reach.
// One file, one job: every number the game balances on lives here, so a
// balance change never means hunting through the rules or the renderer.
export const VIEW = { width: 1280, height: 720 };
// The playable sky: the star system is drawn inside this rectangle, between
// the left worlds panel and the right log panel, so no planet or label ever
// slides under a HUD panel.
export const SKY = { x: 246, y: 96, width: 788, height: 568 };
export const STAR = { x: 640, y: 380, radius: 46, corona: 86 };

export const SHIP = { accel: 260, maxSpeed: 300, drag: 0.55, radius: 11 };

export const FUEL = { start: 78, max: 100, thrustPerSecond: 5.2, scanCost: 4, skimPerSecond: 26 };
export const HEAT = { max: 100, skimPerSecond: 34, coolPerSecond: 11, damagePerSecond: 9 };
export const HULL = { max: 100, asteroidHit: 12, heatDamage: 9 };
export const STORM_SECONDS = 480; // 8:00 until the flare front arrives.
export const SCAN = { range: 150, seconds: 2.6 };
export const TRACTOR = { pickupRadius: 26, pulseRadius: 190, pulseCooldown: 2.5 };

export const SCORE = { scan: 250, relic: 150, cache: 80, helium: 40, dock: 500 };

// Seven original worlds. angle0 is where each world sits at t = 0; speed is
// radians per second, so every world keeps moving and every route is timed.
// find is the one line the log prints when the world is charted — each world
// tells its own story, never a repeat.
export const WORLDS = [
  { name: 'EMBERIS', kind: 'lava', orbit: 128, speed: 0.055, angle0: 0.6, radius: 17, color: '#e85d3d', dark: '#7a2413', find: 'a volcano that rains black glass' },
  { name: 'THALASSA', kind: 'ocean', orbit: 168, speed: -0.042, angle0: 2.4, radius: 20, color: '#3fa8d8', dark: '#14486b', find: 'a sea with no shore, and something singing under it' },
  { name: 'VESKAR', kind: 'desert', orbit: 205, speed: 0.034, angle0: 4.4, radius: 16, color: '#d8a45a', dark: '#7a5a22', find: 'dunes that walk, and a riverbed older than the star' },
  { name: 'NIVARA', kind: 'ice', orbit: 238, speed: -0.028, angle0: 1.2, radius: 18, color: '#cfe8ef', dark: '#5a7f92', find: 'ice that remembers every ship that ever passed' },
  { name: 'SYLVA', kind: 'jungle', orbit: 268, speed: 0.023, angle0: 5.5, radius: 21, color: '#5fae5f', dark: '#224d22', find: 'a jungle that grows toward the dark, not the light' },
  { name: 'OSSA', kind: 'giant', orbit: 296, speed: -0.018, angle0: 3.3, radius: 30, color: '#d8b25a', dark: '#8a6a2a', ring: true, find: 'a giant that wears its rings like a ledger of storms' },
  { name: 'VHALK', kind: 'shattered', orbit: 322, speed: 0.014, angle0: 0.2, radius: 14, color: '#9a8fd8', dark: '#4a3f7a', find: 'a world broken open, its core still warm' },
];

// Haven Station rides a slow orbit of its own, close to the star: the way
// home is never far from the fuel.
export const HAVEN = { orbit: 108, speed: 0.03, angle0: 3.9 };

export const ASTEROID_COUNT = 16;
export const COMET = { orbit: 340, speed: -0.011, angle0: 2.0 };

// Relics and signal caches, hidden until a charted world points at them.
// Each one carries its own flavour line, so the log never repeats itself.
export const RELIC_FLAVORS = [
  'a bell that rings in no air',
  'a chart of a system that is not here',
  'a key with no lock left in the Reach',
];
export const CACHE_FLAVORS = [
  'a mayday loop, 41 years old',
  'a lullaby in a dead language',
  'a weather report for a world that drowned',
  'a joke, told to no one, still transmitting',
];

export const PALETTE = {
  bg: '#050914',
  panel: 'rgba(8, 14, 32, 0.88)',
  panelEdge: '#2a3a5e',
  ink: '#e8ecf5',
  dim: '#9aa8c4',
  amber: '#f2c14e',
  cyan: '#5fd8e8',
  green: '#7ddc8a',
  red: '#ff6a5e',
  gold: '#ffd97a',
};
