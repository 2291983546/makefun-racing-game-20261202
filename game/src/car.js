// car.js — arcade car physics and the AI drivers.
// A car is a point with a heading and a speed; grip blends the velocity toward the heading
// so a car slides when it yaws faster than it turns. The handbrake drops grip and lets the
// tail swing out — a drift — which is slower on straights but rotates the car for hairpins.
// Off the asphalt, drag and a low speed cap punish cutting across the grass.

import { SAMPLES, TRACK_LENGTH, TRACK_WIDTH, curvatureAt, nearestSample, pointAt } from './track.js';

export const CAR_COLORS = [
  { body: '#e33f2e', trim: '#ffd23e', name: 'You' },
  { body: '#2e7de3', trim: '#ffffff', name: 'Vex' },
  { body: '#39b54a', trim: '#123d1a', name: 'Moss' },
  { body: '#f2f2f2', trim: '#e33f2e', name: 'Ilsa' },
];

const ACCEL = 300;          // units per second^2 at full throttle
const TOP_SPEED = 465;      // on asphalt
const GRASS_TOP_SPEED = 150;
const REVERSE_TOP = 90;
const BRAKE_FORCE = 520;
const ROLLING_DRAG = 0.35;  // fraction of speed lost per second, coasting
const GRIP = 9.5;           // how fast velocity aligns to heading, per second
const DRIFT_GRIP = 2.6;

export class Car {
  constructor(index) {
    this.index = index;
    this.isPlayer = index === 0;
    const look = CAR_COLORS[index];
    this.color = look.body;
    this.trim = look.trim;
    this.name = look.name;
    this.x = 0; this.y = 0;
    this.angle = 0;
    this.vx = 0; this.vy = 0;
    this.speed = 0;           // signed speed along the heading
    this.sampleIndex = 0;     // nearest track sample, for progress
    this.progress = 0;        // continuous distance travelled along the track
    this.offTrack = false;
    this.drifting = false;
    this.skid = 0;             // 0..1, how sideways the car is moving (drawn as smoke/marks)
    // AI personality: aggression moves the top speed and the braking point.
    this.skill = [1, 0.965, 0.945, 0.925][index] ?? 0.95;
    this.laneOffset = [0, -26, 24, -6][index] ?? 0;
    this.finishedAt = null;
  }

  // Place the car on the grid: `back` units behind the start line, `lane` to the side.
  placeOnGrid(back, lane) {
    const spot = pointAt(-back);
    const sideX = -Math.sin(spot.heading);
    const sideY = Math.cos(spot.heading);
    this.x = spot.x + sideX * lane;
    this.y = spot.y + sideY * lane;
    this.angle = spot.heading;
    this.vx = 0; this.vy = 0; this.speed = 0;
    this.progress = -back;
    this.sampleIndex = nearestSample(this.x, this.y).index;
    this.finishedAt = null;
  }

  // Advance one step under a control intent {throttle, brake, steer, drift}.
  step(control, dt) {
    const near = nearestSample(this.x, this.y, this.sampleIndex);
    // Unwrap the sample's cumulative distance into continuous progress, so crossing the
    // start line reads as +TRACK_LENGTH of travel, never as a jump back to zero.
    let delta = SAMPLES[near.index].dist - SAMPLES[this.sampleIndex].dist;
    if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
    if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
    this.progress += delta;
    this.sampleIndex = near.index;
    this.offTrack = near.distance > TRACK_WIDTH / 2 - 6;

    const topSpeed = (this.offTrack ? GRASS_TOP_SPEED : TOP_SPEED) * (this.isPlayer ? 1 : this.skill);
    if (control.throttle > 0) {
      this.speed += ACCEL * control.throttle * dt * (this.offTrack ? 0.55 : 1);
    } else if (control.brake > 0) {
      this.speed -= (this.speed > 4 ? BRAKE_FORCE : ACCEL * 0.6) * dt;
    } else {
      this.speed -= this.speed * ROLLING_DRAG * dt;
    }
    if (this.offTrack) this.speed -= this.speed * 1.1 * dt;
    this.speed = Math.max(-REVERSE_TOP, Math.min(topSpeed, this.speed));

    // Steering bites harder at speed, and a drifting car yaws much faster.
    this.drifting = Boolean(control.drift) && Math.abs(this.speed) > 120;
    const steerRate = (this.drifting ? 2.9 : 1.95) * Math.min(1, Math.abs(this.speed) / 190 + 0.12);
    if (this.speed !== 0) {
      this.angle += control.steer * steerRate * dt * Math.sign(this.speed);
    }

    // Velocity: part locked to the heading (grip), part kept from before (slide).
    const grip = this.drifting ? DRIFT_GRIP : GRIP;
    const blend = Math.min(1, grip * dt);
    const hx = Math.cos(this.angle) * this.speed;
    const hy = Math.sin(this.angle) * this.speed;
    this.vx += (hx - this.vx) * blend;
    this.vy += (hy - this.vy) * blend;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Skid amount: the sideways share of the velocity, for the renderer.
    const fwd = this.vx * Math.cos(this.angle) + this.vy * Math.sin(this.angle);
    const side = -this.vx * Math.sin(this.angle) + this.vy * Math.cos(this.angle);
    const mag = Math.hypot(this.vx, this.vy);
    this.skid = mag > 30 ? Math.min(1, Math.abs(side) / mag) : 0;
    this.displaySpeed = Math.round(mag * 0.36); // world units -> a believable km/h
  }
}

// An AI driver: aim at a point ahead on the racing line, brake for the curvature there,
// and rubber-band gently so the field stays close for a whole race.
export function aiControl(car, race) {
  const lookahead = 60 + Math.abs(car.speed) * 0.55;
  const targetDist = car.progress + lookahead;
  const curve = curvatureAt(targetDist, 300);
  const target = pointAt(targetDist);
  const sideX = -Math.sin(target.heading);
  const sideY = Math.cos(target.heading);
  const tx = target.x + sideX * car.laneOffset * (curve > 0.25 ? 0.3 : 1);
  const ty = target.y + sideY * car.laneOffset * (curve > 0.25 ? 0.3 : 1);

  let wanted = Math.atan2(ty - car.y, tx - car.x);
  let diff = wanted - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed from curvature; rubber band vs the player's progress.
  const cornerSpeed = 470 - Math.min(300, curve * 620);
  let throttle = 1;
  let brake = 0;
  const gap = race.player.progress - car.progress;
  const band = Math.max(-0.045, Math.min(0.055, gap * 0.00012));
  const speedLimit = cornerSpeed * car.skill * (1 + band);
  if (Math.abs(car.speed) > speedLimit) { throttle = 0; brake = car.speed > speedLimit + 40 ? 1 : 0; }
  if (Math.abs(diff) > 1.15) { throttle = 0.25; }
  return { throttle, brake, steer, drift: curve > 0.62 && Math.abs(car.speed) > 250 };
}
