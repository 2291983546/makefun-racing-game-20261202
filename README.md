# makefun-racing-game-20261202

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/2291983546/makefun-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/2291983546/makefun-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Sunset Ridge GP is a top-down circuit racing game: three laps of a ridge circuit against three rival cars, with a countdown start, drifting, lap timing, live positions and a results board at the flag.

## Run it

```sh
node serve.ts          # then open http://localhost:8091
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=j4p6nqkg&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

## Play it

Or serve `game/` with any static file server and open `game/index.html`.

Controls: arrow keys or WASD to drive, Space to drift (handbrake), Enter to skip the
countdown, R to restart after the finish.

## Layout

- `game/` — the game itself: plain static files, no build step, no network requests.
  - `game/src/track.js` — the circuit: a Catmull-Rom loop, sampled once, with progress
    and curvature helpers.
  - `game/src/car.js` — arcade car physics (grip, drift, grass) and the AI drivers.
  - `game/src/race.js` — grid, countdown, laps, timing, positions.
  - `game/src/render.js` — canvas drawing: track, cars, HUD, minimap, overlays.
  - `game/src/input.js` — keyboard state.
  - `game/src/scenes.js` — the staged states the screenshots in `screenshots/` render.
  - `game/src/main.js` — boot and the game loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` with `vendor/makefun-game.ts`.
