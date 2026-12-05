// Playwright driver for PERIHELION: takes the 4 entry screenshots from the
// deterministic ?shot= scenes, then play-tests the live game (launch,
// thrust + fuel drain, click-to-fly, scan, sun-skim refuel + heat, pause,
// dock-to-win) and reports console errors.
// Usage: node tools/shots.mjs [port] — serve game/ first (node serve.ts [port]).
import { createRequire } from 'node:module';
import { readFileSync, statSync } from 'node:fs';

const require = createRequire('/home/hatch/workspace/makefun/screenshot-tool/package.json');
const { chromium } = require('playwright');

const port = process.argv[2] || '8091';
const base = `http://localhost:${port}`;
const entry = '/home/hatch/workspace/makefun/spacegame-entry-v2';
const shots = JSON.parse(readFileSync(`${entry}/shots.json`, 'utf8'));

const browser = await chromium.launch();
let failures = 0;
function check(label, ok, detail) {
  console.log(`${label}: ${detail} ${ok ? 'OK' : 'FAIL'}`);
  if (!ok) failures += 1;
}

for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(`${base}/index.html${shot.query}`, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForFunction(() => window.__shotReady, null, { timeout: 15000 });
  } catch {
    errors.push('__shotReady never set');
  }
  await page.waitForTimeout(200);
  const path = `${entry}/screenshots/${shot.name}`;
  await page.screenshot({ path, type: 'jpeg', quality: 82 });
  const size = statSync(path).size;
  check(shot.name, size <= 262144 && errors.length === 0, `${size} bytes${errors.length ? ` ERRORS: ${errors.join(' | ')}` : ''}`);
  await page.close();
}

// ---- live play-test ----
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));
await page.goto(`${base}/index.html?seed=7`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(500);
check('title screen', (await page.evaluate(() => window.__peri.screen)) === 0, 'screen 0');
await page.keyboard.press('Space');
await page.waitForTimeout(300);
check('launch', (await page.evaluate(() => window.__peri.screen)) === 1, 'screen 1');
// Clean the sky for a deterministic thrust read: no asteroids, no nodes
// on the flight path, a known fuel level, and a fixed start point.
await page.evaluate(() => {
  const w = window.__peri.world;
  for (const a of w.state.asteroids) { a.x = 260; a.y = 110; a.vx = 0; a.vy = 0; }
  for (const n of w.state.nodes) n.active = false;
  w.state.fuel = 78;
  w.state.heat = 0;
  w.state.ship.x = 400;
  w.state.ship.y = 200;
  w.state.ship.vx = 0;
  w.state.ship.vy = 0;
  w.state.ship.targetX = null;
  w.state.ship.targetY = null;
});
const before = await page.evaluate(() => ({ x: window.__peri.world.state.ship.x, fuel: window.__peri.world.state.fuel }));
await page.keyboard.down('KeyD');
await page.waitForTimeout(1500);
await page.keyboard.up('KeyD');
const after = await page.evaluate(() => ({ x: window.__peri.world.state.ship.x, fuel: window.__peri.world.state.fuel }));
check('thrust moves + drains fuel', after.x > before.x + 20 && after.fuel < before.fuel, `${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
// Click-to-fly.
const shipPos = await page.evaluate(() => ({ x: window.__peri.world.state.ship.x, y: window.__peri.world.state.ship.y }));
await page.mouse.click(900, 300);
await page.waitForTimeout(1200);
const afterClick = await page.evaluate(() => ({ x: window.__peri.world.state.ship.x, y: window.__peri.world.state.ship.y }));
check('click-to-fly', Math.abs(afterClick.x - shipPos.x) > 5 || Math.abs(afterClick.y - shipPos.y) > 5, JSON.stringify(afterClick));
// Teleport next to an uncharted world and scan it with E.
const scanned = await page.evaluate(() => {
  const w = window.__peri.world;
  const idx = w.state.worlds.findIndex((sys) => !sys.charted);
  const s = w.state.worlds[idx];
  const t = w.state.elapsed;
  const a = s.angle0 + s.speed * t;
  const px = 640 + Math.cos(a) * s.orbit;
  const py = 380 + Math.sin(a) * s.orbit;
  w.state.ship.x = px - 60;
  w.state.ship.y = py + 30;
  w.state.ship.vx = 0;
  w.state.ship.vy = 0;
  w.state.ship.targetX = null;
  w.state.ship.targetY = null;
  // Park the asteroids in the far corner so a random strike cannot shove
  // the ship out of scan range mid-test.
  for (const a of w.state.asteroids) { a.x = 260; a.y = 110; a.vx = 0; a.vy = 0; }
  return s.name;
});
await page.keyboard.down('KeyE');
await page.waitForTimeout(3500);
await page.keyboard.up('KeyE');
const scanResult = await page.evaluate(() => ({ charted: window.__peri.world.state.charted, score: window.__peri.world.state.score, log: window.__peri.world.state.log[0]?.text }));
check(`scan of ${scanned}`, scanResult.charted >= 1 && scanResult.score >= 250, JSON.stringify(scanResult));
// Sun-skim: park the ship in the corona, fuel must rise and heat must rise.
const skim = await page.evaluate(() => {
  const w = window.__peri.world;
  w.state.ship.x = 640 + 70;
  w.state.ship.y = 380;
  w.state.ship.vx = 0;
  w.state.ship.vy = 0;
  w.state.ship.targetX = null;
  w.state.ship.targetY = null;
  for (const a of w.state.asteroids) { a.x = 260; a.y = 110; a.vx = 0; a.vy = 0; }
  w.state.fuel = 40;
  w.state.heat = 0;
  return { fuel: w.state.fuel, heat: w.state.heat };
});
await page.waitForTimeout(2000);
const skimAfter = await page.evaluate(() => ({ fuel: window.__peri.world.state.fuel, heat: window.__peri.world.state.heat, skimming: window.__peri.world.state.ship.skimming }));
check('corona skim refuels + heats', skimAfter.fuel > skim.fuel + 5 && skimAfter.heat > 10, `${JSON.stringify(skim)} -> ${JSON.stringify(skimAfter)}`);
// Pause and resume.
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
const paused = await page.evaluate(() => window.__peri.screen);
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
const resumed = await page.evaluate(() => window.__peri.screen);
check('pause/resume', paused === 2 && resumed === 1, `${paused} -> ${resumed}`);
// Dock-to-win: chart everything, park at Haven, press E.
const winResult = await page.evaluate(() => {
  const w = window.__peri.world;
  for (const sys of w.state.worlds) { sys.charted = true; sys.scanProgress = 1; }
  w.state.charted = 7;
  const h = w.havenPosition();
  w.state.ship.x = h.x + 20;
  w.state.ship.y = h.y + 10;
  w.state.ship.vx = 0;
  w.state.ship.vy = 0;
  w.state.ship.targetX = null;
  w.state.ship.targetY = null;
  return true;
});
await page.keyboard.down('KeyE');
await page.waitForTimeout(600);
await page.keyboard.up('KeyE');
const endState = await page.evaluate(() => ({ screen: window.__peri.screen, won: window.__peri.world.state.won, score: window.__peri.world.state.score }));
check('dock at Haven wins', endState.screen === 3 && endState.won === true && endState.score > 500, JSON.stringify(endState));
// Restart from the end screen.
await page.keyboard.press('KeyR');
await page.waitForTimeout(300);
const restarted = await page.evaluate(() => ({ screen: window.__peri.screen, charted: window.__peri.world.state.charted }));
check('R restarts', restarted.screen === 1 && restarted.charted === 0, JSON.stringify(restarted));
if (errors.length) {
  failures += 1;
  console.log('PLAY-TEST CONSOLE ERRORS:', errors.join(' | '));
} else console.log('play-test: no console errors');
await page.close();
await browser.close();
console.log(failures === 0 ? 'ALL SHOTS + PLAY-TEST OK' : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
