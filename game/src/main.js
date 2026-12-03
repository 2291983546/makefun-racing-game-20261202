// main.js — boots Sunset Ridge GP: canvas, loop, and the ?shot= scenes the screenshots
// are taken from. In a normal visit the race runs live from the countdown; with ?shot=
// the staged scene is drawn once and held, so a headless browser can capture it.

import { Race } from './race.js';
import { Renderer } from './render.js';
import { bindInput, keys } from './input.js';
import { stageScene } from './scenes.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = new Race();
const renderer = new Renderer(canvas);
bindInput(window);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

function announce(text) {
  if (status) status.textContent = text;
}

if (shotName) {
  const { focus, overlay } = stageScene(race, renderer, shotName);
  renderer.draw(race, focus, overlay);
  announce(`Sunset Ridge GP screenshot scene: ${shotName}`);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let lastAnnouncedLap = 1;
  const frame = (now) => {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    if (race.state === 'finished' && keys.restart) race.reset();
    if (race.state === 'countdown' && keys.start) race.countdownEndsAt = Math.min(race.countdownEndsAt ?? now, now);
    race.update(now, dt);
    for (const car of race.cars) renderer.addSkid(car);
    const overlay = {};
    if (race.state === 'countdown') overlay.countdown = race.countdownNumber(now);
    if (race.state === 'finished') overlay.results = true;
    if (race.state === 'racing' && race.elapsedMs < 5000) {
      overlay.hint = '↑ accelerate · ←/→ steer · SPACE drift · ↓ brake';
    }
    renderer.draw(race, race.player, overlay);
    if (race.player.lap !== lastAnnouncedLap) {
      lastAnnouncedLap = race.player.lap;
      announce(`Lap ${race.player.lap} of 3. Position ${race.positionOf(race.player)} of 4.`);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
