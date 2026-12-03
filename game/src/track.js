// track.js — the Sunset Ridge circuit: a closed loop through ridge country.
// The racing line is a Catmull-Rom spline through the control points below, sampled densely
// once at load. Everything else (physics, AI, rendering) works off those samples: a car's
// progress is a distance along the samples, and "off track" is a distance from them.

export const TRACK_WIDTH = 150; // full asphalt width, world units
export const WORLD = { w: 2400, h: 1600 };

// Control points of the ridge loop, in driving order. The shape is deliberate: a fast
// opening sweep, a tight hairpin at the top, a downhill esses and a long back straight.
const CONTROL_POINTS = [
  [300, 820], [380, 500], [700, 330], [1080, 350],
  [1300, 205], [1680, 240], [2030, 430], [1960, 760],
  [2160, 1060], [1880, 1330], [1420, 1260], [1180, 1440],
  [720, 1400], [430, 1160],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function buildSamples() {
  const pts = CONTROL_POINTS.map(([x, y]) => ({ x, y }));
  const samples = [];
  const perSegment = 40;
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < perSegment; j++) {
      samples.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  // Cumulative length and per-sample heading.
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    a.heading = Math.atan2(b.y - a.y, b.x - a.x);
    if (i > 0) length += Math.hypot(a.x - samples[i - 1].x, a.y - samples[i - 1].y);
    a.dist = i === 0 ? 0 : length;
  }
  const total = length + Math.hypot(samples[0].x - samples[samples.length - 1].x, samples[0].y - samples[samples.length - 1].y);
  return { samples, total };
}

const built = buildSamples();
export const SAMPLES = built.samples;
export const TRACK_LENGTH = built.total;

// Point and heading at a distance along the track (wraps around the loop).
export function pointAt(distance) {
  const n = SAMPLES.length;
  let d = distance % TRACK_LENGTH;
  if (d < 0) d += TRACK_LENGTH;
  // Binary search over the cumulative distances.
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (SAMPLES[mid].dist <= d) lo = mid; else hi = mid - 1;
  }
  const a = SAMPLES[lo];
  const b = SAMPLES[(lo + 1) % n];
  const segLen = (lo + 1 < n ? SAMPLES[lo + 1].dist : TRACK_LENGTH) - a.dist;
  const t = segLen > 0 ? (d - a.dist) / segLen : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, heading: a.heading };
}

// Curvature ahead: how sharply the heading changes over the next `lookahead` units.
// AI drivers and the brake-assist read this; 0 is a straight, larger is a tighter corner.
export function curvatureAt(distance, lookahead = 260) {
  const here = pointAt(distance).heading;
  const ahead = pointAt(distance + lookahead).heading;
  let diff = ahead - here;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

// Nearest sample to a world point. Searches a window around `hint` (the last known index)
// first, which is all a moving car ever needs, and falls back to a full scan.
export function nearestSample(x, y, hint = -1) {
  const n = SAMPLES.length;
  let best = -1;
  let bestD2 = Infinity;
  const scan = (i) => {
    const s = SAMPLES[i];
    const d2 = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  };
  if (hint >= 0) {
    for (let k = -30; k <= 60; k++) scan(((hint + k) % n + n) % n);
    if (bestD2 < 400 * 400) return { index: best, distance: Math.sqrt(bestD2) };
  }
  for (let i = 0; i < n; i++) scan(i);
  return { index: best, distance: Math.sqrt(bestD2) };
}

// Decorations that must not sit on the asphalt: trees and rocks placed by rejection
// sampling with a fixed seed, so every load draws the same ridge.
export function buildScenery() {
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const items = [];
  let tries = 0;
  while (items.length < 130 && tries < 4000) {
    tries++;
    const x = 60 + rand() * (WORLD.w - 120);
    const y = 60 + rand() * (WORLD.h - 120);
    const near = nearestSample(x, y);
    if (near.distance < TRACK_WIDTH / 2 + 55) continue;
    items.push({ x, y, r: 16 + rand() * 22, kind: rand() < 0.78 ? 'tree' : 'rock', shade: rand() });
  }
  return items;
}
