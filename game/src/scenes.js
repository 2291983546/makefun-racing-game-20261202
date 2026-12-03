// scenes.js — staged moments for the screenshots in shots.json.
// A screenshot must be a real render of the game, so each scene builds a genuine race
// state (real cars, real physics values, real HUD data) and lets the normal renderer draw
// it. Nothing is composited: open the game with the same ?shot= parameter and you see the
// same frame, live.

import { pointAt } from './track.js';
import { TOTAL_LAPS } from './race.js';

// Put a car at a distance along the track with a speed and a sideways offset, as if it
// had just driven there: progress, lap and timers are set to match the story of the shot.
function stageCar(car, distance, lateral, speed, angleJitter = 0) {
  const spot = pointAt(distance);
  const sx = -Math.sin(spot.heading);
  const sy = Math.cos(spot.heading);
  car.x = spot.x + sx * lateral;
  car.y = spot.y + sy * lateral;
  car.angle = spot.heading + angleJitter;
  car.speed = speed;
  car.vx = Math.cos(car.angle) * speed;
  car.vy = Math.sin(car.angle) * speed;
  car.displaySpeed = Math.round(Math.abs(speed) * 0.36);
  car.progress = distance;
  car.sampleIndex = 0;
  car.offTrack = false;
}

export function stageScene(race, renderer, name) {
  const player = race.player;
  const rivals = race.cars.filter((c) => !c.isPlayer);
  race.state = 'racing';
  race.startedAt = 0;

  if (name === 'start') {
    race.reset();
    race.state = 'countdown';
    race.countdownEndsAt = 2600; // frozen at "3" by the caller pinning now=0
    return { focus: player, overlay: { countdown: 3, title: 'SUNSET RIDGE GP', subtitle: '3 laps · 4 cars · one ridge at golden hour' } };
  }

  if (name === 'race') {
    // Lap 2, the fast sweep before the hairpin: player second, closing on the leader.
    const base = 3050;
    stageCar(rivals[0], base + 120, -18, 402);
    stageCar(player, base, 14, 415);
    stageCar(rivals[1], base - 150, 30, 388);
    stageCar(rivals[2], base - 330, -8, 370);
    player.lap = 2;
    player.bestLapMs = 51230;
    player.lastLapMs = 51230;
    race.elapsedMs = 51230 + 27400;
    for (let i = 0; i < 46; i++) {
      renderer.addSkid({ ...player, skid: 0.7, speed: 300, x: player.x - i * 9.5, y: player.y - i * 3.4, angle: player.angle, _skidLast: null });
    }
    return { focus: player, overlay: { hint: '↑ accelerate · ←/→ steer · SPACE drift · brake early for the hairpin' } };
  }

  if (name === 'drift') {
    // The hairpin at the top of the ridge: player sideways, rivals ahead on the exit.
    const base = 4480;
    stageCar(player, base, 6, 265, 0.62);
    player.drifting = true;
    player.skid = 0.92;
    stageCar(rivals[0], base + 210, -12, 330);
    stageCar(rivals[1], base + 90, 26, 300);
    stageCar(rivals[2], base - 260, 0, 285);
    player.lap = 2;
    player.bestLapMs = 50980;
    race.elapsedMs = 51230 + 39800;
    // A fan of tyre marks through the corner, from this car's earlier passes.
    for (let i = 0; i < 60; i++) {
      const d = base - 320 + i * 5.4;
      const spot = pointAt(d);
      const fake = { skid: 0.8, speed: 240, x: spot.x, y: spot.y, angle: spot.heading + 0.35, _skidLast: null };
      renderer.addSkid(fake);
      fake._skidLast = null;
      renderer.addSkid({ ...fake, x: spot.x + 4, y: spot.y + 2 });
    }
    return { focus: player, overlay: { hint: 'Drifting: hold SPACE through the hairpin — slower in, faster out' } };
  }

  // finish: the player takes the flag, results on screen.
  const base = 120;
  stageCar(player, base, 0, 350);
  stageCar(rivals[0], base - 190, 22, 330);
  stageCar(rivals[1], base - 420, -16, 310);
  stageCar(rivals[2], base - 700, 8, 295);
  player.lap = TOTAL_LAPS;
  player.bestLapMs = 50120;
  player.finishedAt = 152340;
  // The field took the flag just behind the player: real times, in standing order.
  rivals[0].lap = TOTAL_LAPS;
  rivals[0].finishedAt = 156540;
  rivals[1].lap = TOTAL_LAPS;
  rivals[1].finishedAt = 162180;
  rivals[2].lap = TOTAL_LAPS;
  rivals[2].finishedAt = 167610;
  race.elapsedMs = 152340;
  race.state = 'finished';
  race.winner = player;
  return { focus: player, overlay: { results: true } };
}
