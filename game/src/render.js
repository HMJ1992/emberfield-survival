// Emberfield — everything drawn: terrain, trees, resource nodes, builds, the wanderer,
// prowlers, weather, and the light that decides what the night lets you see.

import { TILE, VIEW_W, VIEW_H, PALETTE, BUILDS, ZOOM } from './config.js';
import { ambientAt } from './daycycle.js';

const TAU = Math.PI * 2;

function hash(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w - k, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + k);
  ctx.lineTo(x + w, y + h - k);
  ctx.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  ctx.lineTo(x + k, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - k);
  ctx.lineTo(x, y + k);
  ctx.quadraticCurveTo(x, y, x + k, y);
  ctx.closePath();
}

function mix(hexA, hexB, f) {
  const pa = parseInt(hexA.slice(1), 16);
  const pb = parseInt(hexB.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - f) + ((pb >> 16) & 255) * f);
  const g = Math.round(((pa >> 8) & 255) * (1 - f) + ((pb >> 8) & 255) * f);
  const b = Math.round((pa & 255) * (1 - f) + (pb & 255) * f);
  return `rgb(${r},${g},${b})`;
}

const SHADES = {
  grass: [0, 0.25, 0.5, 0.75, 1].map((f) => mix('#327040', '#569858', f)),
  dirt: [0, 0.34, 0.67, 1].map((f) => mix('#63452b', '#7a5734', f)),
  rocky: [0, 0.5, 1].map((f) => mix('#5c6168', '#757b83', f)),
  water: [0, 0.5, 1].map((f) => mix('#17415a', '#2f7d96', f))
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.light = document.createElement('canvas');
    this.light.width = VIEW_W;
    this.light.height = VIEW_H;
    this.lctx = this.light.getContext('2d');
    this.t = 0;
    this.viewW = VIEW_W / ZOOM;
    this.viewH = VIEW_H / ZOOM;
  }

  draw(game) {
    const ctx = this.ctx;
    const cam = game.camera;
    this.t = game.world.time;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#1d3320';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    const shx = (Math.random() - 0.5) * game.shake;
    const shy = (Math.random() - 0.5) * game.shake;

    ctx.save();
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-cam.x + shx, -cam.y + shy);
    this.drawGround(ctx, game, cam);
    this.drawDecor(ctx, game, cam);
    this.drawTreeTrunks(ctx, game, cam);
    this.drawNodes(ctx, game, cam);
    this.drawStructures(ctx, game, cam);
    this.drawEntities(ctx, game, cam);
    this.drawTreeCanopies(ctx, game, cam);
    this.drawParticles(ctx, game);
    ctx.restore();

    this.drawWeather(ctx, game, cam);
    this.drawLight(ctx, game, cam, shx, shy);
    this.drawEyeGlow(ctx, game, cam);
    this.drawGhost(ctx, game, cam);
    return ctx;
  }

  drawGround(ctx, game, cam) {
    const w = game.world;
    const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const x1 = Math.min(w.w - 1, Math.ceil((cam.x + this.viewW) / TILE) + 1);
    const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const y1 = Math.min(w.h - 1, Math.ceil((cam.y + this.viewH) / TILE) + 1);

    ctx.fillStyle = SHADES.grass[3];
    ctx.fillRect(x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE);

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const t = w.tileAt(tx, ty);
        if (t === 0) continue;
        const h = hash(tx, ty);
        const px = tx * TILE;
        const py = ty * TILE;
        if (t === 1) {
          ctx.fillStyle = SHADES.dirt[Math.floor(h * SHADES.dirt.length)];
          rr(ctx, px - 2, py - 2, TILE + 4, TILE + 4, 15);
          ctx.fill();
        } else if (t === 3) {
          ctx.fillStyle = SHADES.rocky[Math.floor(h * SHADES.rocky.length)];
          rr(ctx, px - 1, py - 1, TILE + 2, TILE + 2, 10);
          ctx.fill();
        } else if (t === 2) {
          ctx.fillStyle = SHADES.water[Math.floor(h * SHADES.water.length)];
          rr(ctx, px - 2, py - 2, TILE + 4, TILE + 4, 16);
          ctx.fill();
        }
      }
    }

    // Ground texture: short clumps of shade, never a disc, so the field reads as grass.
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (w.tileAt(tx, ty) !== 0) continue;
        const h = hash(tx * 5 + 3, ty * 7 + 1);
        if (h > 0.3) continue;
        const gx = tx * TILE + h * 40;
        const gy = ty * TILE + hash(tx + 2, ty + 3) * 40;
        ctx.strokeStyle = h < 0.15 ? 'rgba(24,58,32,0.20)' : 'rgba(150,200,140,0.10)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(gx + i * 6, gy + i * 2);
          ctx.lineTo(gx + i * 6 + 9, gy + i * 2 - 4);
          ctx.stroke();
        }
      }
    }

    // Water: two drifting highlight bands per tile.
    const tsec = this.t;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (w.tileAt(tx, ty) !== 2) continue;
        const px = tx * TILE;
        const py = ty * TILE;
        for (let i = 0; i < 2; i++) {
          const ph = tsec * 0.6 + tx * 0.9 + ty * 1.7 + i * 2.1;
          const ox = Math.sin(ph) * 9;
          ctx.strokeStyle = `rgba(160,230,240,${0.12 + 0.06 * Math.sin(ph * 1.7)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px + 10 + ox, py + 16 + i * 16);
          ctx.quadraticCurveTo(px + 24 + ox, py + 12 + i * 16, px + 38 + ox, py + 17 + i * 16);
          ctx.stroke();
        }
      }
    }
  }

  drawDecor(ctx, game, cam) {
    const w = game.world;
    const pad = 40;
    for (const d of w.decor) {
      if (d.x < cam.x - pad || d.x > cam.x + this.viewW + pad || d.y < cam.y - pad || d.y > cam.y + this.viewH + pad) continue;
      const s = d.size;
      if (d.kind === 'blade') {
        // Short tufts of grass: darker than the ground, never bright enough to read as rain.
        ctx.strokeStyle = d.tint > 0.82 ? 'rgba(120,180,110,0.34)' : 'rgba(26,64,34,0.42)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.quadraticCurveTo(d.x + Math.sin(d.rot) * 2 * s, d.y - 5 * s, d.x + Math.sin(d.rot) * 4 * s, d.y - 8 * s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(d.x + 2, d.y);
        ctx.quadraticCurveTo(d.x + 2 + Math.cos(d.rot) * 2 * s, d.y - 4 * s, d.x + 2 + Math.cos(d.rot) * 3 * s, d.y - 6 * s);
        ctx.stroke();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = d.tint > 0.5 ? '#f0d071' : '#e8eef2';
        ctx.beginPath();
        ctx.arc(d.x, d.y - 3, 2.4 * s, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(60,90,50,0.6)';
        ctx.fillRect(d.x - 0.6, d.y - 2, 1.2, 4);
      } else if (d.kind === 'pebble') {
        ctx.fillStyle = 'rgba(168,156,134,0.5)';
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, 2.6 * s, 1.7 * s, d.rot, 0, TAU);
        ctx.fill();
      } else if (d.kind === 'shard') {
        ctx.fillStyle = 'rgba(200,206,214,0.4)';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - 4 * s);
        ctx.lineTo(d.x + 3 * s, d.y + 1);
        ctx.lineTo(d.x - 3 * s, d.y + 1);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  drawTreeTrunks(ctx, game, cam) {
    for (const tr of game.world.trees) {
      if (tr.x < cam.x - 80 || tr.x > cam.x + this.viewW + 80 || tr.y < cam.y - 80 || tr.y > cam.y + this.viewH + 140) continue;
      const sway = Math.sin(this.t * 0.7 + tr.seed) * 2;
      ctx.fillStyle = 'rgba(8,18,10,0.34)';
      ctx.beginPath();
      ctx.ellipse(tr.x + 14, tr.y + 14, 30, 12, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = PALETTE.bark;
      ctx.beginPath();
      ctx.moveTo(tr.x - 6 + sway * 0.3, tr.y + 18);
      ctx.lineTo(tr.x + 6 + sway * 0.3, tr.y + 18);
      ctx.lineTo(tr.x + 4 + sway, tr.y - 12);
      ctx.lineTo(tr.x - 4 + sway, tr.y - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.barkLight;
      ctx.fillRect(tr.x - 1.6 + sway, tr.y - 10, 2.2, 26);
    }
  }

  drawTreeCanopies(ctx, game, cam) {
    for (const tr of game.world.trees) {
      if (tr.x < cam.x - 100 || tr.x > cam.x + this.viewW + 100 || tr.y < cam.y - 100 || tr.y > cam.y + this.viewH + 100) continue;
      const sway = Math.sin(this.t * 0.7 + tr.seed) * 2.4;
      const r = tr.r;
      const cx = tr.x + sway;
      const cy = tr.y - r * 0.6;
      // Dark rim so a canopy never melts into the grass.
      ctx.fillStyle = '#15301c';
      ctx.beginPath();
      ctx.arc(cx, cy + 3, r * 1.02, 0, TAU);
      ctx.fill();
      ctx.fillStyle = tr.hue > 0.6 ? '#2a5a30' : '#28522c';
      ctx.beginPath();
      ctx.arc(cx - r * 0.48, cy + r * 0.14, r * 0.7, 0, TAU);
      ctx.arc(cx + r * 0.5, cy + r * 0.08, r * 0.64, 0, TAU);
      ctx.arc(cx, cy - r * 0.26, r * 0.76, 0, TAU);
      ctx.fill();
      const g = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.52, r * 0.1, cx, cy, r * 1.0);
      g.addColorStop(0, tr.hue > 0.6 ? '#6ba85f' : '#5f9c58');
      g.addColorStop(0.5, tr.hue > 0.6 ? '#3f7b42' : '#3a723e');
      g.addColorStop(1, 'rgba(38,80,42,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.99, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,44,24,0.45)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = tr.seed + i * 1.57;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r * 0.4, cy + Math.sin(a) * r * 0.32, r * 0.28, a, a + 1.0);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(200,240,180,0.10)';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.36, cy - r * 0.5, r * 0.3, r * 0.2, -0.5, 0, TAU);
      ctx.fill();
    }
  }

  drawNodes(ctx, game, cam) {
    for (const n of game.world.nodes) {
      if (n.x < cam.x - 70 || n.x > cam.x + this.viewW + 70 || n.y < cam.y - 70 || n.y > cam.y + this.viewH + 70) continue;
      const sh = Math.sin(n.shake * 22) * n.shake * 4;
      ctx.save();
      ctx.translate(n.x + sh, n.y);
      ctx.fillStyle = 'rgba(8,20,12,0.3)';
      ctx.beginPath();
      ctx.ellipse(2, 11, 23, 9, 0, 0, TAU);
      ctx.fill();
      if (n.type === 'berry') this.drawBerryBush(ctx, n);
      else if (n.type === 'twig') this.drawTwigBush(ctx, n);
      else if (n.type === 'rock') this.drawRock(ctx, n);
      else this.drawFlint(ctx, n);
      ctx.restore();
    }
  }

  drawBerryBush(ctx, n) {
    const full = n.amount / n.max;
    const r = 21;
    ctx.fillStyle = 'rgba(16,40,22,0.55)';
    ctx.beginPath();
    ctx.arc(-9, -3, r * 0.76, 0, TAU);
    ctx.arc(9, -6, r * 0.72, 0, TAU);
    ctx.arc(0, -15, r * 0.8, 0, TAU);
    ctx.fill();
    ctx.fillStyle = full > 0 ? '#3d7a44' : '#4d5342';
    ctx.beginPath();
    ctx.arc(-8, -5, r * 0.66, 0, TAU);
    ctx.arc(8, -8, r * 0.62, 0, TAU);
    ctx.arc(0, -15, r * 0.68, 0, TAU);
    ctx.fill();
    ctx.fillStyle = full > 0 ? '#4e9052' : '#5b6150';
    ctx.beginPath();
    ctx.arc(-6, -14, r * 0.42, 0, TAU);
    ctx.arc(9, -12, r * 0.32, 0, TAU);
    ctx.fill();
    const berries = Math.round(n.amount * 3);
    for (let i = 0; i < berries; i++) {
      const a = n.seed + i * 2.1;
      const bx = Math.cos(a) * 13;
      const by = -8 + Math.sin(a * 1.7) * 9;
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,180,190,0.85)';
      ctx.beginPath();
      ctx.arc(bx - 1.1, by - 1.2, 1.3, 0, TAU);
      ctx.fill();
    }
    if (full < 0.4) {
      ctx.strokeStyle = 'rgba(120,92,58,0.85)';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-6 + i * 7, -2);
        ctx.lineTo(-10 + i * 8, -17);
        ctx.stroke();
      }
    }
  }

  drawTwigBush(ctx, n) {
    const full = n.amount / n.max;
    ctx.fillStyle = 'rgba(16,40,22,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, -5, 20, 14, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = full > 0 ? '#4a5731' : '#4e5342';
    ctx.beginPath();
    ctx.ellipse(0, -7, 18, 12, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = full > 0 ? '#a37a45' : '#6b5f49';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    const sticks = Math.max(2, Math.round(n.amount) + 1);
    for (let i = 0; i < sticks; i++) {
      const a = -Math.PI / 2 + (i - (sticks - 1) / 2) * 0.44 + Math.sin(n.seed) * 0.2;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(Math.cos(a) * 23, -4 + Math.sin(a) * 23);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220,180,110,0.5)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < sticks; i++) {
      const a = -Math.PI / 2 + (i - (sticks - 1) / 2) * 0.44;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(Math.cos(a) * 19, -6 + Math.sin(a) * 19);
      ctx.stroke();
    }
  }

  drawRock(ctx, n) {
    const full = n.amount / n.max;
    const s = 0.78 + full * 0.4;
    ctx.fillStyle = '#2f343a';
    ctx.beginPath();
    ctx.moveTo(-19 * s, 5);
    ctx.lineTo(-14 * s, -13 * s);
    ctx.lineTo(-2 * s, -19 * s);
    ctx.lineTo(13 * s, -14 * s);
    ctx.lineTo(18 * s, 3);
    ctx.lineTo(6 * s, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(-14 * s, -13 * s);
    ctx.lineTo(-2 * s, -19 * s);
    ctx.lineTo(7 * s, -11 * s);
    ctx.lineTo(-4 * s, -6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockLight;
    ctx.beginPath();
    ctx.moveTo(-2 * s, -19 * s);
    ctx.lineTo(13 * s, -14 * s);
    ctx.lineTo(7 * s, -8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(28,32,38,0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -6 * s);
    ctx.lineTo(2 * s, 7);
    ctx.stroke();
  }

  drawFlint(ctx, n) {
    const s = 0.85 + (n.amount / n.max) * 0.35;
    ctx.fillStyle = '#1f232a';
    ctx.beginPath();
    ctx.moveTo(-15 * s, 3);
    ctx.lineTo(-8 * s, -15 * s);
    ctx.lineTo(5 * s, -10 * s);
    ctx.lineTo(2 * s, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.flint;
    ctx.beginPath();
    ctx.moveTo(2 * s, 5);
    ctx.lineTo(5 * s, -10 * s);
    ctx.lineTo(16 * s, -4 * s);
    ctx.lineTo(12 * s, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(190,210,230,0.6)';
    ctx.beginPath();
    ctx.moveTo(-8 * s, -15 * s);
    ctx.lineTo(5 * s, -10 * s);
    ctx.lineTo(-2 * s, -7 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(230,245,255,0.4)';
    ctx.fillRect(7 * s, -7 * s, 4 * s, 1.8);
  }

  drawStructures(ctx, game, cam) {
    for (const s of game.world.structures) {
      if (s.x < cam.x - 90 || s.x > cam.x + this.viewW + 90 || s.y < cam.y - 90 || s.y > cam.y + this.viewH + 90) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      if (s.type === 'campfire') this.drawCampfire(ctx, s);
      else if (s.type === 'wall') this.drawWall(ctx, s);
      else if (s.type === 'shelter') this.drawShelter(ctx, s);
      else if (s.type === 'spike') this.drawSpike(ctx, s);
      else if (s.type === 'torchpost') this.drawTorchPost(ctx, s);
      ctx.restore();
    }
  }

  drawCampfire(ctx, s) {
    const t = this.t;
    ctx.fillStyle = 'rgba(26,18,12,0.6)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 36, 18, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + s.seed;
      const sx = Math.cos(a) * 28;
      const sy = Math.sin(a) * 13 + 4;
      ctx.fillStyle = i % 2 ? '#6f747b' : '#8a9098';
      ctx.beginPath();
      ctx.ellipse(sx, sy, 8, 5.8, a, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(210,216,224,0.45)';
      ctx.beginPath();
      ctx.ellipse(sx - 1.6, sy - 2.2, 4.2, 2.4, a, 0, TAU);
      ctx.fill();
    }
    ctx.save();
    ctx.rotate(0.5);
    ctx.fillStyle = PALETTE.bark;
    rr(ctx, -20, -5, 40, 10, 5);
    ctx.fill();
    ctx.rotate(-1.0);
    ctx.fillStyle = PALETTE.barkLight;
    rr(ctx, -18, -4, 36, 8, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#241610';
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 6, 0, 0, TAU);
    ctx.fill();

    const f1 = 0.84 + 0.16 * Math.sin(t * 9 + s.seed);
    const f2 = 0.8 + 0.2 * Math.sin(t * 12.7 + s.seed * 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,86,24,0.9)';
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(-11, -24 * f1, -2, -38 * f1);
    ctx.quadraticCurveTo(5, -22 * f2, 7, -36 * f2);
    ctx.quadraticCurveTo(14, -18 * f1, 14, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,158,60,0.95)';
    ctx.beginPath();
    ctx.moveTo(-9, 2);
    ctx.quadraticCurveTo(-6, -18 * f2, 0, -28 * f1);
    ctx.quadraticCurveTo(7, -16 * f1, 9, 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,236,186,0.98)';
    ctx.beginPath();
    ctx.ellipse(0, -9 * f1, 5, 10 * f2, 0, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.9 + i * 0.37 + s.seed) % 1;
      const ex = Math.sin((t + i) * 2.4 + s.seed) * 14 * ph;
      const ey = -14 - ph * 58;
      ctx.fillStyle = `rgba(255,${150 + i * 12},80,${(1 - ph) * 0.9})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 2 * (1 - ph * 0.6), 0, TAU);
      ctx.fill();
    }
  }

  drawWall(ctx, s) {
    const dmg = 1 - s.hp / s.maxHp;
    ctx.fillStyle = 'rgba(10,14,18,0.4)';
    ctx.beginPath();
    ctx.ellipse(5, 21, 28, 9, 0, 0, TAU);
    ctx.fill();
    for (let r = 0; r < 3; r++) {
      const y = -23 + r * 15.5;
      const off = r % 2 ? 8 : 0;
      for (let c = -1; c < 3; c++) {
        const x = -25 + c * 17 + off;
        const shade = 0.5 + ((r * 3 + c) % 3) * 0.14;
        ctx.fillStyle = mix('#565b62', '#9aa0a8', shade - dmg * 0.3);
        rr(ctx, x, y, 16, 13.5, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(240,246,252,0.18)';
        rr(ctx, x + 1, y + 1, 14, 4, 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(28,32,38,0.5)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-26, -24, 52, 46);
    if (dmg > 0.25) {
      ctx.strokeStyle = `rgba(18,16,14,${0.35 + dmg * 0.5})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-12, -21);
      ctx.lineTo(-4, -8);
      ctx.lineTo(-10, 2);
      ctx.lineTo(-2, 15);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(12, -19);
      ctx.lineTo(6, -6);
      ctx.stroke();
    }
  }

  drawShelter(ctx, s) {
    ctx.fillStyle = 'rgba(10,14,18,0.34)';
    ctx.beginPath();
    ctx.ellipse(5, 23, 36, 11, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#5a4530';
    ctx.fillRect(-25, -32, 4, 58);
    ctx.fillRect(21, -32, 4, 58);
    ctx.fillStyle = '#b08a62';
    ctx.beginPath();
    ctx.moveTo(-32, -6);
    ctx.lineTo(0, -40);
    ctx.lineTo(32, -6);
    ctx.lineTo(27, 1);
    ctx.lineTo(0, -29);
    ctx.lineTo(-27, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(88,62,40,0.9)';
    ctx.beginPath();
    ctx.ellipse(0, 7, 23, 14, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,32,0.55)';
    ctx.lineWidth = 1.3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 11, -9);
      ctx.lineTo(i * 8, -36 + Math.abs(i) * 5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,200,130,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 13, 6, 0, 0, TAU);
    ctx.fill();
  }

  drawSpike(ctx, s) {
    ctx.fillStyle = 'rgba(36,26,18,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 9, 25, 9, 0, 0, TAU);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + s.seed;
      const bx = Math.cos(a) * 13;
      const by = Math.sin(a) * 6 + 4;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a * 0.4);
      ctx.fillStyle = '#8a6a3f';
      ctx.beginPath();
      ctx.moveTo(-3.2, 4);
      ctx.lineTo(0, -24);
      ctx.lineTo(3.2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#efe4d2';
      ctx.beginPath();
      ctx.moveTo(-2.6, -13);
      ctx.lineTo(0, -24);
      ctx.lineTo(2.6, -13);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawTorchPost(ctx, s) {
    ctx.fillStyle = 'rgba(10,14,18,0.34)';
    ctx.beginPath();
    ctx.ellipse(3, 17, 13, 6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.bark;
    rr(ctx, -4.5, -30, 9, 47, 3);
    ctx.fill();
    ctx.fillStyle = '#6b4f34';
    rr(ctx, -6.5, -37, 13, 10, 3);
    ctx.fill();
    const f = 0.8 + 0.2 * Math.sin(this.t * 11 + s.seed);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,120,40,0.95)';
    ctx.beginPath();
    ctx.moveTo(-6.5, -37);
    ctx.quadraticCurveTo(-4, -50 * f, 0, -57 * f);
    ctx.quadraticCurveTo(4, -48 * f, 6.5, -37);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,228,175,0.95)';
    ctx.beginPath();
    ctx.ellipse(0, -41 * f, 2.8, 6.5, 0, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  drawEntities(ctx, game, cam) {
    const list = [];
    for (const p of game.threat.prowlers) list.push({ y: p.y, kind: 'prowler', ref: p });
    list.push({ y: game.player.y, kind: 'player', ref: game.player });
    list.sort((a, b) => a.y - b.y);
    for (const e of list) {
      if (e.ref.x < cam.x - 90 || e.ref.x > cam.x + this.viewW + 90 || e.ref.y < cam.y - 90 || e.ref.y > cam.y + this.viewH + 90) continue;
      if (e.kind === 'prowler') this.drawProwler(ctx, e.ref, game);
      else this.drawPlayer(ctx, e.ref, game);
    }
  }

  drawProwler(ctx, p, game) {
    const bob = Math.sin(p.phase) * 1.6;
    const lunge = p.state === 'lunge' ? 2 : 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(4,8,14,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 24, 8, 0, 0, TAU);
    ctx.fill();
    ctx.scale(p.face * 1.12, 1.12);
    ctx.translate(0, bob - lunge);

    const body = p.flash > 0.35 ? '#7a6650' : PALETTE.prowler;
    // A faint rim keeps the silhouette readable on dark ground.
    ctx.fillStyle = 'rgba(255,150,90,0.16)';
    ctx.beginPath();
    ctx.ellipse(0, -1, 24, 12, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-25, 6);
    ctx.quadraticCurveTo(-17, -9, -4, -11);
    ctx.quadraticCurveTo(6, -13, 12, -7);
    ctx.lineTo(20, -3);
    ctx.quadraticCurveTo(25, 2, 19, 5);
    ctx.quadraticCurveTo(6, 9, -4, 9);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(168,198,236,0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-25, 6);
    ctx.quadraticCurveTo(-17, -9, -4, -11);
    ctx.quadraticCurveTo(6, -13, 12, -7);
    ctx.lineTo(20, -3);
    ctx.quadraticCurveTo(25, 2, 19, 5);
    ctx.stroke();

    ctx.strokeStyle = body;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    const swing = Math.sin(p.phase * 1.4) * 4;
    const legs = [
      [-15, 6, -19 + swing, 16],
      [-6, 8, -4 - swing, 16],
      [6, 7, 10 + swing, 16],
      [13, 5, 18 - swing, 15]
    ];
    for (const [x1, y1, x2, y2] of legs) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(x1 + 2, y1 + 5, x2, y2);
      ctx.stroke();
    }

    ctx.fillStyle = '#1b242e';
    for (let i = 0; i < 3; i++) {
      const x = -12 + i * 8;
      ctx.beginPath();
      ctx.moveTo(x, -10);
      ctx.lineTo(x + 3, -17 - i);
      ctx.lineTo(x + 6, -10);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(19, -3, 8.5, 6.8, -0.18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#05070b';
    ctx.beginPath();
    ctx.ellipse(24, 0, 4.4, 3.2, 0.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(230,220,205,0.55)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(22 + i * 1.6, 2);
      ctx.lineTo(23 + i * 1.6, 5.5);
      ctx.stroke();
    }

    const glow = 0.75 + 0.25 * Math.sin(p.phase * 2.4);
    ctx.globalCompositeOperation = 'lighter';
    for (const ex of [16.5, 21.5]) {
      const g = ctx.createRadialGradient(ex, -6, 0, ex, -6, 8);
      g.addColorStop(0, `rgba(255,200,120,${0.95 * glow})`);
      g.addColorStop(0.4, `rgba(255,150,60,${0.55 * glow})`);
      g.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, -6, 8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff0cc';
      ctx.beginPath();
      ctx.ellipse(ex, -6, 2, 1.5, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  drawPlayer(ctx, p, game) {
    const bob = p.moving ? Math.sin(p.walkPhase * 2) * 1.8 : Math.sin(p.walkPhase * 0.8) * 0.8;
    const lean = p.moving ? Math.sin(p.walkPhase) * 0.06 : 0;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(4,8,14,0.38)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 16, 7, 0, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = '#1b2632';
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    const stride = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
    ctx.beginPath();
    ctx.moveTo(-4, 6);
    ctx.lineTo(-5 - stride, 16);
    ctx.moveTo(4, 6);
    ctx.lineTo(5 + stride, 16);
    ctx.stroke();

    ctx.translate(0, bob);
    ctx.rotate(lean);
    ctx.scale(1.14, 1.14);

    const g = ctx.createLinearGradient(-15, -16, 15, 12);
    g.addColorStop(0, PALETTE.cloakLight);
    g.addColorStop(0.55, PALETTE.cloak);
    g.addColorStop(1, '#22303e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-14, 9);
    ctx.quadraticCurveTo(-15, -7, -6, -13);
    ctx.quadraticCurveTo(0, -16, 6, -13);
    ctx.quadraticCurveTo(15, -7, 14, 9);
    ctx.quadraticCurveTo(0, 14, -14, 9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,170,0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = PALETTE.hood;
    ctx.beginPath();
    ctx.arc(0, -14, 10, Math.PI * 0.98, Math.PI * 2.02);
    ctx.quadraticCurveTo(9, -2, 0, -2);
    ctx.quadraticCurveTo(-9, -2, -10, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,180,0.22)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#0d141d';
    ctx.beginPath();
    ctx.ellipse(0.5, -10, 6, 5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(214,158,110,0.95)';
    ctx.beginPath();
    ctx.ellipse(0.8, -9.6, 3.7, 3.1, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,222,170,0.7)';
    ctx.beginPath();
    ctx.arc(2.2, -10.6, 1.2, 0, TAU);
    ctx.fill();

    const lx = 13 * p.face;
    ctx.strokeStyle = '#2b3a48';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(6 * p.face, -6);
    ctx.lineTo(lx, -2);
    ctx.stroke();
    ctx.fillStyle = '#3a4a58';
    rr(ctx, lx - 3.6, -3, 7.2, 8.4, 2);
    ctx.fill();
    const lg = ctx.createRadialGradient(lx, 1, 0, lx, 1, 13);
    lg.addColorStop(0, 'rgba(255,240,190,1)');
    lg.addColorStop(0.35, 'rgba(255,175,85,0.7)');
    lg.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, 1, 13, 0, TAU);
    ctx.fill();

    if (p.swing > 0) {
      const a = -1.0 + (1 - p.swing) * 2.0;
      ctx.strokeStyle = 'rgba(255,244,215,0.9)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -4, 27, a - 0.55, a + 0.45);
      ctx.stroke();
      ctx.strokeStyle = '#b08a62';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(Math.cos(a) * 25, -4 + Math.sin(a) * 25);
      ctx.stroke();
      ctx.fillStyle = '#8f959d';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 27, -4 + Math.sin(a) * 27, 4.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#c6ccd4';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 27 - 1, -4 + Math.sin(a) * 27 - 1, 2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx, game) {
    for (const q of game.particles) {
      const a = Math.max(0, q.life / q.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = q.color;
      if (q.kind === 'text') {
        ctx.font = `700 ${q.size}px "Trebuchet MS", "Segoe UI", sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(8,12,18,0.75)';
        ctx.lineWidth = 3;
        ctx.strokeText(q.text, q.x, q.y);
        ctx.fillText(q.text, q.x, q.y);
      } else {
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.size * (0.5 + a * 0.6), 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawWeather(ctx, game, cam) {
    const t = this.t;
    const phase = game.world.phase;
    const night = phase === 'night';
    // Drifting motes in screen space: pollen by day, cold ash at night.
    for (let i = 0; i < 30; i++) {
      const sx = (i * 397 + t * (night ? 12 : 26)) % (VIEW_W + 160) - 80;
      const sy = (i * 233 + Math.sin(t * 0.5 + i) * 34 + t * 9) % (VIEW_H + 160) - 80;
      ctx.fillStyle = night ? 'rgba(150,180,220,0.10)' : 'rgba(255,232,180,0.16)';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3) * 0.7, 0, TAU);
      ctx.fill();
    }
    if (phase === 'dusk' || phase === 'dawn') {
      for (let i = 0; i < 4; i++) {
        const x = ((i * 340 + t * 14) % (VIEW_W + 400)) - 200;
        const y = 300 + i * 110 + Math.sin(t * 0.3 + i) * 20;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 200);
        g.addColorStop(0, 'rgba(210,196,205,0.10)');
        g.addColorStop(1, 'rgba(210,196,205,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 200, 0, TAU);
        ctx.fill();
      }
    }
  }

  drawLight(ctx, game, cam, shx, shy) {
    const amb = ambientAt(game.world.time);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `rgba(${amb.r},${amb.g},${amb.b},${amb.alpha})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.restore();
    if (amb.warm > 0.001) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,162,96,${amb.warm})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.restore();
    }

    const lc = this.lctx;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.clearRect(0, 0, VIEW_W, VIEW_H);
    lc.fillStyle = `rgba(8,11,22,${amb.dark})`;
    lc.fillRect(0, 0, VIEW_W, VIEW_H);

    const lights = [];
    for (const l of game.world.lights()) {
      const flick = 0.94 + 0.06 * Math.sin(this.t * 7 + l.seed) + 0.02 * Math.sin(this.t * 17 + l.seed * 3);
      lights.push({
        x: (l.x - cam.x + shx) * ZOOM,
        y: (l.y - cam.y + shy) * ZOOM,
        r: l.radius * flick * ZOOM,
        warm: l.kind === 'campfire'
      });
    }
    const p = game.player;
    const lantern = 0.55 + 0.45 * Math.min(1, amb.dark * 1.6);
    lights.push({
      x: (p.x - cam.x + shx) * ZOOM,
      y: (p.y - 4 - cam.y + shy) * ZOOM,
      r: 160 * lantern * ZOOM,
      warm: true
    });

    lc.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const g = lc.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.45, 'rgba(0,0,0,0.92)');
      g.addColorStop(0.78, 'rgba(0,0,0,0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(l.x, l.y, l.r, 0, TAU);
      lc.fill();
    }
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.light, 0, 0);

    const strength = 0.16 + amb.dark * 0.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      if (!l.warm) continue;
      const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 1.05);
      g.addColorStop(0, `rgba(255,150,70,${0.26 * strength})`);
      g.addColorStop(0.5, `rgba(255,120,50,${0.12 * strength})`);
      g.addColorStop(1, 'rgba(255,100,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r * 1.05, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // Prowler eyes burn through the dark: drawn after the darkness pass so they always read.
  drawEyeGlow(ctx, game, cam) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of game.threat.prowlers) {
      const sx = (p.x - cam.x) * ZOOM;
      const sy = (p.y - cam.y) * ZOOM;
      if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
      const glow = 0.7 + 0.3 * Math.sin(p.phase * 2.4);
      const hx = sx + 22 * p.face;
      const hy = sy - 7;
      for (const off of [-3, 3]) {
        const g = ctx.createRadialGradient(hx + off, hy, 0, hx + off, hy, 26);
        g.addColorStop(0, `rgba(255,214,150,${0.85 * glow})`);
        g.addColorStop(0.35, `rgba(255,150,60,${0.42 * glow})`);
        g.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(hx + off, hy, 26, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(255,246,224,${0.95 * glow})`;
        ctx.beginPath();
        ctx.ellipse(hx + off, hy, 2.6, 2, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawGhost(ctx, game, cam) {
    if (!game.buildOpen) return;
    const build = BUILDS[game.player.selectedBuild];
    const tx = Math.floor(game.cursor.wx / TILE);
    const ty = Math.floor(game.cursor.wy / TILE);
    const ok = !game.buildReason(tx, ty);
    const px = (tx * TILE + TILE / 2 - cam.x) * ZOOM;
    const py = (ty * TILE + TILE / 2 - cam.y) * ZOOM;
    const half = (TILE / 2) * ZOOM;
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = ok ? 'rgba(255,206,140,0.95)' : 'rgba(255,110,90,0.95)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.strokeRect(px - half, py - half, half * 2, half * 2);
    ctx.setLineDash([]);
    ctx.fillStyle = ok ? 'rgba(255,206,140,0.16)' : 'rgba(255,110,90,0.16)';
    ctx.fillRect(px - half, py - half, half * 2, half * 2);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = ok ? 'rgba(255,232,196,0.95)' : 'rgba(255,170,160,0.95)';
    ctx.font = '600 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(build.name, px, py - half - 9);
    ctx.restore();
  }
}
