[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sura19/space-exploration-game-v2/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sura19/space-exploration-game-v2/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

> **Repo name note (for the submitter):** the rank/reward badges above use the
> proposed repo name `space-exploration-game-v2`. If the GitHub repository is
> created under a different name, replace that segment in the two badge URLs
> (and their links) with the real name before submitting.

# Perihelion — Dive the Sun, Chart the Dark

A complete, original 2D space exploration game that plays offline in a desktop browser from its own files. No network, no downloaded assets — all art is drawn in code and all sound is synthesised with WebAudio.

You fly the survey ship **SSV Perihelion** through the Ember Reach, one star system where **seven worlds ride their orbits in real time** around the star Ember. **Chart all 7 worlds, then dock at Haven Station** before the flare front arrives in 8:00.

## The twist: fuel lives in the sun

There are no fuel clouds out here. The only tank is the star itself: **skim Ember's corona to refuel** — but every second in the fire drives your **heat** up, and at 100° heat the hull starts cooking. A far world costs fuel to reach and fuel to return, so every route is a decision: burn out to a distant world, or dive the sun first and arrive with a full tank and a hot hull?

## Why every route is a decision

- **Fuel** drains on every burn and every scan. The sun refuels you — diving out of your way for it is a real choice, priced in heat.
- **Heat** is the dive's bill: it cools only in deep space, so a long skim trades hull for fuel.
- **Time** runs the whole mission: the flare front arrives in 8:00, and the worlds keep moving — distances on the chart change as they orbit.
- **Discoveries change the next move**: each charted world reveals a hidden site — a relic, a signal cache, or a helium pocket — and points you at the next world.
- **Win**: all 7 worlds charted + docked at Haven (fuel and time left become bonus points). **Lose**: fuel empty, hull breached or cooked, or the flare front arrives.

## How to play

Serve the game locally (`node serve.ts`, then open http://localhost:8080) or open `game/index.html` from any static server.

| Control | What it does |
| --- | --- |
| WASD / Arrow keys | Thrust (with drift — the ship keeps sliding) |
| Click a point | Fly there (autopilot thrust) |
| E (hold, near a world) | Scan the world / dock at Haven |
| Space | Tractor pulse — pulls nearby sites in |
| P / Esc | Pause · M mute · R restart |

HUD: objective + twist up top, score + flare clock, fuel / heat / hull bars, the worlds list (with live distances as they orbit), cargo counts (Helium-3 / Relics / Caches), the discovery log, and a dashed route line to your next uncharted world.

## The seven worlds

| World | Kind | What the scan finds |
| --- | --- | --- |
| EMBERIS | Lava | a volcano that rains black glass |
| THALASSA | Ocean | a sea with no shore, and something singing under it |
| VESKAR | Desert | dunes that walk, and a riverbed older than the star |
| NIVARA | Ice | ice that remembers every ship that ever passed |
| SYLVA | Jungle | a jungle that grows toward the dark, not the light |
| OSSA | Ringed giant | a giant that wears its rings like a ledger of storms |
| VHALK | Shattered | a world broken open, its core still warm |

## Structure

- `game/src/config.js` — tuning, colours, the seven worlds, the star
- `game/src/random.js` — seeded random (repeatable starfields and layouts)
- `game/src/orbits.js` — where things are in the sky, as a function of time
- `game/src/world.js` — rules and state: ship physics, skimming, heat, storm, scanning, cargo, win/lose
- `game/src/input.js` — keyboard + mouse, click-to-fly steering
- `game/src/audio.js` — synthesised WebAudio sounds (thruster hum, blips, chimes, fanfare)
- `game/src/render.js` — all drawing: star, orbits, worlds, ship, HUD, title/win/lose screens
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=start|play|discovery|victory&seed=1`)
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — the hand-in program (Node 22): copies `game/` + `screenshots/` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
