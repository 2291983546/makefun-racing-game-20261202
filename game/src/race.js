// race.js — the race itself: grid, countdown, laps, timing and positions.
// Lap counting reads each car's continuous progress (car.js unwraps it), so a lap is done
// every TRACK_LENGTH of travel past the line. The field's order is simply progress order,
// which stays true in the corners and on the grass alike.

import { Car, aiControl } from './car.js';
import { TRACK_LENGTH } from './track.js';
import { playerControl } from './input.js';

export const TOTAL_LAPS = 3;
export const FIELD_SIZE = 4;

export class Race {
  constructor() {
    this.cars = [];
    for (let i = 0; i < FIELD_SIZE; i++) this.cars.push(new Car(i));
    this.player = this.cars[0];
    this.reset();
  }

  reset() {
    // Grid: two rows behind the start line, player on the second row — a start that
    // feels like a start, with traffic to pass.
    const slots = [
      { back: 26, lane: -34 }, { back: 26, lane: 34 },
      { back: 62, lane: -34 }, { back: 62, lane: 34 },
    ];
    const order = [2, 1, 0, 3]; // car index per slot: player starts third
    for (let slot = 0; slot < FIELD_SIZE; slot++) {
      this.cars[order[slot]].placeOnGrid(slots[slot].back, slots[slot].lane);
    }
    for (const car of this.cars) {
      car.lap = 1;
      car.lapStartedAt = 0;
      car.lastLapMs = null;
      car.bestLapMs = null;
      car.lapTimes = [];
    }
    this.state = 'countdown'; // countdown -> racing -> finished
    this.countdownEndsAt = null;
    this.startedAt = null;
    this.elapsedMs = 0;
    this.winner = null;
  }

  // Laps completed by a car: full TRACK_LENGTHs travelled past the line.
  lapOf(car) {
    return Math.max(1, Math.floor(car.progress / TRACK_LENGTH) + 1);
  }

  positionOf(car) {
    let pos = 1;
    for (const other of this.cars) {
      if (other !== car && other.progress > car.progress) pos++;
    }
    return pos;
  }

  standings() {
    return [...this.cars].sort((a, b) => b.progress - a.progress);
  }

  update(nowMs, dt) {
    if (this.state === 'countdown') {
      if (this.countdownEndsAt === null) this.countdownEndsAt = nowMs + 3000;
      if (nowMs >= this.countdownEndsAt) {
        this.state = 'racing';
        this.startedAt = nowMs;
        for (const car of this.cars) car.lapStartedAt = nowMs;
      }
      return;
    }
    if (this.state !== 'racing') return;
    this.elapsedMs = nowMs - this.startedAt;

    for (const car of this.cars) {
      const control = car.isPlayer ? playerControl() : aiControl(car, this);
      const lapBefore = this.lapOf(car);
      car.step(control, dt);
      const lapNow = this.lapOf(car);
      if (lapNow > lapBefore && car.finishedAt === null) {
        const lapMs = nowMs - car.lapStartedAt;
        car.lapStartedAt = nowMs;
        car.lastLapMs = lapMs;
        car.lapTimes.push(lapMs);
        if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
        if (lapNow > TOTAL_LAPS) {
          car.finishedAt = this.elapsedMs;
          if (car.isPlayer || this.winner === null) {
            if (this.winner === null) this.winner = car;
          }
          if (car.isPlayer) this.state = 'finished';
        }
      }
      car.lap = Math.min(lapNow, TOTAL_LAPS);
    }
    // The race also ends when every AI has finished and the player is a lap down on time:
    // keep it simple — the player's finish is the flag that matters.
  }

  countdownNumber(nowMs) {
    if (this.state !== 'countdown' || this.countdownEndsAt === null) return 0;
    const left = this.countdownEndsAt - nowMs;
    return Math.max(1, Math.ceil(left / 1000));
  }
}

export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.round(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}
