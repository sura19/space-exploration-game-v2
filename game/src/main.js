// PERIHELION's boot and fixed-step loop: input in, world stepped, screen
// drawn, sounds out. Screens: 0 title, 1 playing, 2 paused, 3 mission over.
// `?shot=<scene>&seed=<n>` renders one deterministic scene for screenshots.
import { makeRandom } from './random.js';
import { createWorld, EVENT_COLLECT, EVENT_HIT, EVENT_LOSE, EVENT_OVERHEAT, EVENT_SCAN_DONE, EVENT_SCAN_START, EVENT_SKIM, EVENT_WIN } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { applyShot } from './shots.js';

const SCREEN_TITLE = 0;
const SCREEN_PLAY = 1;
const SCREEN_PAUSE = 2;
const SCREEN_OVER = 3;
const STEP = 1 / 60;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');

const world = createWorld(makeRandom(seed));
const audio = createAudio();
const renderer = createRenderer(canvas);
let screen = SCREEN_TITLE;
let titleTime = 40;
let lastSkimSound = 0;
let lastAlarm = 0;

function setStatus(text) {
  if (status) status.textContent = text;
}

function launch() {
  if (screen === SCREEN_TITLE) {
    screen = SCREEN_PLAY;
    setStatus('Flying. Chart all 7 worlds, then dock at Haven.');
  }
}

function togglePause() {
  if (screen === SCREEN_PLAY) {
    screen = SCREEN_PAUSE;
    audio.stopHum();
  } else if (screen === SCREEN_PAUSE) {
    screen = SCREEN_PLAY;
  }
}

function restart() {
  if (screen === SCREEN_OVER || screen === SCREEN_PAUSE) {
    world.reset();
    screen = SCREEN_PLAY;
    setStatus('Flying. Chart all 7 worlds, then dock at Haven.');
  }
}

function flyTo(x, y) {
  if (screen !== SCREEN_PLAY) return;
  const ship = world.state.ship;
  ship.targetX = x;
  ship.targetY = y;
}

const input = createInput(canvas, {
  toggleMute: () => audio.toggleMute(),
  togglePause,
  restart,
  launch,
  flyTo,
});

function thrustFromInput(poll) {
  const ship = world.state.ship;
  if (poll.thrust.x !== 0 || poll.thrust.y !== 0) {
    ship.targetX = null;
    ship.targetY = null;
    return poll.thrust;
  }
  if (ship.targetX !== null && ship.targetY !== null) {
    const dx = ship.targetX - ship.x;
    const dy = ship.targetY - ship.y;
    const d = Math.hypot(dx, dy);
    if (d < 24) {
      ship.targetX = null;
      ship.targetY = null;
      return { x: 0, y: 0 };
    }
    return { x: dx / d, y: dy / d };
  }
  return { x: 0, y: 0 };
}

function handleEvents(events, now) {
  if (events & EVENT_SCAN_START) audio.blip();
  if (events & EVENT_COLLECT) audio.collect();
  if (events & EVENT_SCAN_DONE) audio.discovery();
  if (events & EVENT_HIT) audio.thud();
  if (events & EVENT_WIN) {
    audio.fanfare();
    screen = SCREEN_OVER;
    setStatus(`Mission complete. Final score ${world.state.score}. Press R to fly again.`);
  }
  if (events & EVENT_LOSE) {
    audio.alarm();
    screen = SCREEN_OVER;
    setStatus(`Mission lost: ${world.state.loseReason} Press R to fly again.`);
  }
  if (events & EVENT_SKIM && now - lastSkimSound > 0.6) {
    lastSkimSound = now;
    audio.skim();
  }
  if (events & EVENT_OVERHEAT && now - lastAlarm > 1.2) {
    lastAlarm = now;
    audio.alarm();
  }
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === SCREEN_TITLE) titleTime += dt;
  if (screen === SCREEN_PLAY) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      const poll = input.poll();
      const thrust = thrustFromInput(poll);
      const events = world.step(STEP, thrust, poll.scan, input.consumePulse());
      handleEvents(events, now / 1000);
      if (screen !== SCREEN_PLAY) break;
    }
    const ship = world.state.ship;
    if (ship.thrusting) audio.startHum();
    else audio.stopHum();
    if (world.state.scanTarget && Math.random() < 0.12) audio.scanTick();
  }
  const t = screen === SCREEN_TITLE ? titleTime : world.state.elapsed;
  renderer.render(world, screen, t);
  requestAnimationFrame(frame);
}

if (shotName) {
  screen = applyShot(world, shotName);
  renderer.render(world, screen, world.state.elapsed);
  window.__shotReady = true;
} else {
  setStatus('PERIHELION. Press Space to launch.');
  requestAnimationFrame(frame);
}

// Test hooks: the play-test driver reads the screen and the world through these.
window.__peri = {
  get screen() {
    return screen;
  },
  world,
  launch,
  restart,
};
