// render.js — everything the player sees: the ridge, the circuit, the cars and the HUD.
// Top-down canvas drawing. The camera follows a focus point (the player's car in a race, a
// staged spot in a screenshot scene) at a fixed zoom, so the track reads at a glance: pale
// grass, a gravel shoulder, dark asphalt, and the checkered start line across it.

import { SAMPLES, TRACK_WIDTH, WORLD, buildScenery, pointAt } from './track.js';
import { TOTAL_LAPS, formatTime } from './race.js';

const VIEW_W = 1060; // world units across the screen

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scenery = buildScenery();
    this.skids = []; // {x1,y1,x2,y2,alpha} tyre marks left by drifting cars
  }

  addSkid(car) {
    if (car.skid > 0.45 && Math.abs(car.speed) > 60) {
      const bx = Math.cos(car.angle);
      const by = Math.sin(car.angle);
      const sx = -by;
      const sy = bx;
      for (const side of [-8, 8]) {
        const x = car.x - bx * 13 + sx * side;
        const y = car.y - by * 13 + sy * side;
        const last = car._skidLast?.[side];
        if (last) this.skids.push({ x1: last.x, y1: last.y, x2: x, y2: y });
        car._skidLast = car._skidLast || {};
        car._skidLast[side] = { x, y };
      }
      if (this.skids.length > 900) this.skids.splice(0, this.skids.length - 900);
    } else if (car._skidLast) {
      car._skidLast = null;
    }
  }

  draw(race, focus, overlay = {}) {
    const { ctx, canvas } = this;
    const scale = canvas.width / VIEW_W;
    const camX = clamp(focus.x - VIEW_W / 2, 0, Math.max(0, WORLD.w - VIEW_W));
    const camY = clamp(focus.y - (VIEW_W * canvas.height / canvas.width) / 2, 0, Math.max(0, WORLD.h - VIEW_W * canvas.height / canvas.width));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#79a84f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, -camX * scale, -camY * scale);

    this.drawGround(ctx);
    this.drawTrack(ctx);
    for (const mark of this.skids) {
      ctx.strokeStyle = 'rgba(28,26,24,0.5)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(mark.x1, mark.y1);
      ctx.lineTo(mark.x2, mark.y2);
      ctx.stroke();
    }
    for (const car of race.cars) this.drawCar(ctx, car);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawHud(ctx, race, overlay);
    if (overlay.countdown) this.drawCountdown(ctx, overlay.countdown);
    if (overlay.title) this.drawTitle(ctx, overlay.title, overlay.subtitle);
    if (overlay.results) this.drawResults(ctx, race);
  }

  drawGround(ctx) {
    // Mow stripes: broad diagonal bands of two greens.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WORLD.w, WORLD.h);
    ctx.clip();
    ctx.fillStyle = '#7fae54';
    for (let x = -WORLD.h; x < WORLD.w + WORLD.h; x += 260) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 130, 0);
      ctx.lineTo(x + 130 + WORLD.h, WORLD.h);
      ctx.lineTo(x + WORLD.h, WORLD.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    for (const item of this.scenery) {
      if (item.kind === 'tree') {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.ellipse(item.x + 6, item.y + 9, item.r, item.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = item.shade > 0.5 ? '#3d6b26' : '#4a7d2d';
        ctx.beginPath(); ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = item.shade > 0.5 ? '#548636' : '#5f9440';
        ctx.beginPath(); ctx.arc(item.x - item.r * 0.25, item.y - item.r * 0.25, item.r * 0.62, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#8d8577';
        ctx.beginPath(); ctx.arc(item.x, item.y, item.r * 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a39a89';
        ctx.beginPath(); ctx.arc(item.x - 4, item.y - 4, item.r * 0.42, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Grandstand beside the start line, on the outside of the track, facing the grid.
    const start = pointAt(30);
    const outX = -Math.sin(start.heading);
    const outY = Math.cos(start.heading);
    ctx.save();
    ctx.translate(start.x + outX * (TRACK_WIDTH / 2 + 92), start.y + outY * (TRACK_WIDTH / 2 + 92));
    ctx.rotate(start.heading + Math.PI / 2);
    ctx.fillStyle = '#5b4632';
    ctx.fillRect(-120, -26, 240, 52);
    ctx.fillStyle = '#c9452c';
    for (let r = 0; r < 3; r++) ctx.fillRect(-112, -19 + r * 14, 224, 8);
    ctx.fillStyle = '#f3ead8';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUNSET RIDGE', 0, 4);
    ctx.restore();
  }

  trackPath(ctx) {
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES.length; i++) {
      const s = SAMPLES[i % SAMPLES.length];
      if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    }
    ctx.closePath();
  }

  drawTrack(ctx) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Gravel shoulder, then the kerb line, then asphalt.
    this.trackPath(ctx);
    ctx.strokeStyle = '#9a8a70';
    ctx.lineWidth = TRACK_WIDTH + 34;
    ctx.stroke();
    this.trackPath(ctx);
    ctx.strokeStyle = '#ddd6c4';
    ctx.lineWidth = TRACK_WIDTH + 14;
    ctx.stroke();
    this.trackPath(ctx);
    ctx.strokeStyle = '#3a3f46';
    ctx.lineWidth = TRACK_WIDTH;
    ctx.stroke();
    // Edge lines.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= SAMPLES.length; i += 2) {
        const s = SAMPLES[i % SAMPLES.length];
        const x = s.x - Math.sin(s.heading) * side * (TRACK_WIDTH / 2 - 7);
        const y = s.y + Math.cos(s.heading) * side * (TRACK_WIDTH / 2 - 7);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(245,242,232,0.85)';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    // Centre dashes.
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES.length; i++) {
      const s = SAMPLES[i % SAMPLES.length];
      if (i % 8 < 4) { if (i % 8 === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); }
    }
    ctx.strokeStyle = 'rgba(240,220,120,0.5)';
    ctx.lineWidth = 3;
    ctx.setLineDash([]);
    ctx.stroke();
    this.drawStartLine(ctx);
  }

  drawStartLine(ctx) {
    const spot = pointAt(0);
    const sx = -Math.sin(spot.heading);
    const sy = Math.cos(spot.heading);
    const cell = TRACK_WIDTH / 8;
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.rotate(spot.heading);
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = (i + row) % 2 === 0 ? '#14161a' : '#f5f2e8';
        ctx.fillRect(row * cell - cell, -TRACK_WIDTH / 2 + i * cell, cell, cell);
      }
    }
    ctx.restore();
  }

  drawCar(ctx, car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    // Shadow first, unrotated offset.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(3, 5, 24, 13, car.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(car.angle);
    // Tyres.
    ctx.fillStyle = '#15161a';
    for (const [tx, ty] of [[11, -13], [11, 13], [-12, -13], [-12, 13]]) {
      ctx.fillRect(tx - 5, ty - 3.4, 10, 6.8);
    }
    // Body: a rounded wedge, nose to the right (+x is forward).
    ctx.fillStyle = car.color;
    roundRect(ctx, -21, -11, 42, 22, 8);
    ctx.fill();
    ctx.fillStyle = car.trim;
    roundRect(ctx, -21, -3.4, 42, 6.8, 3);
    ctx.fill();
    // Cockpit and nose cone.
    ctx.fillStyle = '#20242c';
    roundRect(ctx, -6, -7, 13, 14, 5);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(9, -5.4);
    ctx.lineTo(9, 5.4);
    ctx.closePath();
    ctx.fill();
    // Rear wing.
    ctx.fillStyle = '#20242c';
    ctx.fillRect(-24, -12, 5.4, 24);
    // Number roundel.
    ctx.fillStyle = '#f7f4ea';
    ctx.beginPath(); ctx.arc(-13, 0, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242c';
    ctx.font = 'bold 8.4px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.index + 1), -13, 0.4);
    ctx.restore();

    // Name tag above each rival, so screenshots tell the field apart.
    if (!car.isPlayer) {
      ctx.fillStyle = 'rgba(14,16,20,0.62)';
      const label = car.name.toUpperCase();
      ctx.font = 'bold 12px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 12;
      roundRect(ctx, car.x - w / 2, car.y - 42, w, 17, 5);
      ctx.fill();
      ctx.fillStyle = '#f2efe4';
      ctx.textAlign = 'center';
      ctx.fillText(label, car.x, car.y - 30);
    }
  }

  drawHud(ctx, race, overlay) {
    const W = this.canvas.width;
    const player = race.player;
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap and position.
    panel(ctx, 16, 16, 208, 64);
    ctx.fillStyle = '#f5f1e3';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 32, 47);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`POS ${race.positionOf(player)} / ${race.cars.length}`, 32, 70);
    // Top-right: times.
    panel(ctx, W - 232, 16, 216, 64);
    ctx.fillStyle = '#f5f1e3';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(race.elapsedMs), W - 32, 42);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#cfd4c2';
    ctx.fillText(`BEST ${formatTime(player.bestLapMs)}`, W - 32, 64);
    // Bottom-right: the speed readout, big enough to read in a thumbnail.
    panel(ctx, W - 196, this.canvas.height - 104, 180, 88);
    ctx.fillStyle = '#f5f1e3';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(player.displaySpeed ?? 0), W - 78, this.canvas.height - 48);
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('km/h', W - 30, this.canvas.height - 48);
    if (player.offTrack) {
      ctx.fillStyle = '#ff9d5c';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('OFF TRACK', W - 30, this.canvas.height - 26);
    }
    this.drawMinimap(ctx, race);
    if (overlay.hint) {
      ctx.fillStyle = 'rgba(14,16,20,0.55)';
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(overlay.hint).width + 26;
      roundRect(ctx, (W - w) / 2, this.canvas.height - 40, w, 26, 7);
      ctx.fill();
      ctx.fillStyle = '#f2efe4';
      ctx.fillText(overlay.hint, W / 2, this.canvas.height - 22);
    }
  }

  drawMinimap(ctx, race) {
    const w = 172;
    const h = 118;
    const x = 16;
    const y = this.canvas.height - h - 16;
    panel(ctx, x, y, w, h);
    const sx = (w - 18) / WORLD.w;
    const sy = (h - 18) / WORLD.h;
    const s = Math.min(sx, sy);
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES.length; i += 4) {
      const p = SAMPLES[i % SAMPLES.length];
      const px = x + 9 + p.x * s;
      const py = y + 9 + p.y * s;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(245,241,227,0.75)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    for (const car of race.cars) {
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(x + 9 + car.x * s, y + 9 + car.y * s, car.isPlayer ? 4.4 : 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
  }

  drawCountdown(ctx, n) {
    ctx.fillStyle = 'rgba(10,12,16,0.34)';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 170px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(n), this.canvas.width / 2, this.canvas.height / 2 + 40);
    ctx.fillStyle = '#f5f1e3';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('SUNSET RIDGE GP — LIGHTS OUT IN', this.canvas.width / 2, this.canvas.height / 2 - 110);
  }

  drawTitle(ctx, title, subtitle) {
    const W = this.canvas.width;
    ctx.fillStyle = 'rgba(12,14,18,0.72)';
    roundRect(ctx, W / 2 - 300, 96, 600, 118, 14);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, W / 2, 152);
    ctx.fillStyle = '#f5f1e3';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(subtitle, W / 2, 188);
  }

  drawResults(ctx, race) {
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.fillStyle = 'rgba(10,12,16,0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 250, H / 2 - 168, 500, 336);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏁 FINISH — RESULTS', W / 2, H / 2 - 118);
    ctx.font = '17px system-ui, sans-serif';
    let y = H / 2 - 76;
    race.standings().forEach((car, i) => {
      const isP = car.isPlayer;
      ctx.fillStyle = isP ? '#ffd23e' : '#f5f1e3';
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${car.name}`, W / 2 - 216, y);
      ctx.textAlign = 'right';
      ctx.fillText(car.finishedAt !== null ? formatTime(car.finishedAt) : `LAP ${Math.min(car.lap, TOTAL_LAPS)}`, W / 2 + 216, y);
      y += 30;
    });
    ctx.fillStyle = '#cfd4c2';
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Your best lap: ${formatTime(race.player.bestLapMs)}`, W / 2 - 216, y + 8);
    ctx.textAlign = 'right';
    ctx.fillText('Press R to race again', W / 2 + 216, y + 8);
  }
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,15,19,0.66)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
