# Sunset Ridge GP

A top-down circuit racing game for make.fun's best-racing-game bounty. Three laps of a
ridge circuit against three rival cars, with a countdown start, drifting, lap timing,
live positions and a results board at the flag.

## Play it

```sh
node serve.ts          # then open http://localhost:8091
```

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
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — four real renders of the game (see `shots.json` for the URLs).

## Check the hand-in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
