// Emberfield — the HUD: health and hunger, the five-slot pack, the clock, the build strip,
// the minimap and the warnings that tell you a prowler is closing in.

import { VIEW_W, VIEW_H, PALETTE, ITEM_ORDER, BUILDS, TILE, MAP_W, MAP_H, CYCLE_LEN } from './config.js';
import { phaseInfoAt } from './daycycle.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function rr(ctx, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, value, max, color, dark) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(6,10,16,0.72)';
  ctx.fill();
  const f = Math.max(0, Math.min(1, value / max));
  if (f > 0) {
    ctx.save();
    rr(ctx, x + 2, y + 2, (w - 4) * f, h - 4, (h - 4) / 2);
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, color);
    g.addColorStop(1, dark);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, y + 3, w, 3);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,214,170,0.22)';
  ctx.lineWidth = 1;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, h / 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(8,12,18,0.75)';
  ctx.font = `700 ${Math.round(h * 0.78)}px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(value)), x + w - 8, y + h / 2 + 1);
  ctx.fillStyle = 'rgba(255,246,232,0.92)';
  ctx.fillText(String(Math.round(value)), x + w - 9, y + h / 2);
  ctx.textBaseline = 'alphabetic';
}

function heartIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#d6413f';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-11, -2, -8, -12, 0, -6);
  ctx.bezierCurveTo(8, -12, 11, -2, 0, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,180,170,0.7)';
  ctx.beginPath();
  ctx.ellipse(-4, -5, 2.4, 1.6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function foodIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#c98a3c';
  ctx.beginPath();
  ctx.ellipse(0, -1, 6.4, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2a33c';
  ctx.beginPath();
  ctx.ellipse(-1.4, -2.4, 4.2, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efe0c4';
  ctx.beginPath();
  ctx.ellipse(5, 5, 3.4, 2.2, 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8c8a8';
  ctx.beginPath();
  ctx.arc(7.6, 7.2, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function berryIcon(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = '#3f7a45';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1, -9);
  ctx.lineTo(1, -2);
  ctx.moveTo(1, -4);
  ctx.lineTo(-6, -1);
  ctx.stroke();
  ctx.fillStyle = '#3f7a45';
  ctx.beginPath();
  ctx.ellipse(3.5, -10, 4.6, 2.4, -0.5, 0, Math.PI * 2);
  ctx.fill();
  for (const [bx, by, r] of [[-6, 2, 4.2], [2, 5, 4.4], [5, -1, 3.6]]) {
    ctx.fillStyle = '#c8384f';
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,200,0.85)';
    ctx.beginPath();
    ctx.arc(bx - 1.3, by - 1.4, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawItemIcon(ctx, item, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (item === 'twig') {
    ctx.strokeStyle = '#9a7442';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 7);
    ctx.lineTo(7, -7);
    ctx.moveTo(-6, -6);
    ctx.lineTo(7, 6);
    ctx.stroke();
    ctx.strokeStyle = '#bd9358';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-5, 5);
    ctx.lineTo(5, -5);
    ctx.stroke();
  } else if (item === 'berry') {
    berryIcon(ctx, 0, 0, 1.15);
  } else if (item === 'stone') {
    ctx.fillStyle = '#6f757d';
    ctx.beginPath();
    ctx.moveTo(-9, 4);
    ctx.lineTo(-5, -7);
    ctx.lineTo(3, -9);
    ctx.lineTo(9, -1);
    ctx.lineTo(5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b0b6bd';
    ctx.beginPath();
    ctx.moveTo(-5, -7);
    ctx.lineTo(3, -9);
    ctx.lineTo(5, -3);
    ctx.lineTo(-3, -1);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'flint') {
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(-3, -8);
    ctx.lineTo(6, -4);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(180,200,220,0.7)';
    ctx.beginPath();
    ctx.moveTo(-3, -8);
    ctx.lineTo(6, -4);
    ctx.lineTo(0, -1);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'torch') {
    ctx.strokeStyle = '#8a6a3f';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(-2, 9);
    ctx.lineTo(2, -4);
    ctx.stroke();
    const g = ctx.createRadialGradient(3, -8, 0, 3, -8, 9);
    g.addColorStop(0, 'rgba(255,235,180,0.95)');
    g.addColorStop(0.5, 'rgba(255,150,60,0.8)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(3, -8, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export class Hud {
  constructor(world) {
    this.mini = document.createElement('canvas');
    this.mini.width = MAP_W * 2;
    this.mini.height = MAP_H * 2;
    const m = this.mini.getContext('2d');
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const t = world.tileAt(x, y);
        m.fillStyle = t === 2 ? '#2f7d96' : t === 1 ? '#8a6140' : t === 3 ? '#7d838b' : '#3f7a45';
        m.fillRect(x * 2, y * 2, 2, 2);
      }
    }
  }

  draw(ctx, game) {
    this.bars(ctx, game);
    this.clock(ctx, game);
    this.hotbar(ctx, game);
    this.buildStrip(ctx, game);
    this.minimap(ctx, game);
    this.arrows(ctx, game);
    this.vignette(ctx, game);
    this.hint(ctx, game);
    this.toast(ctx, game);
    if (game.player.dead) this.death(ctx, game);
  }

  bars(ctx, game) {
    const p = game.player;
    const x = 26;
    const y = 22;
    const w = 318;
    const h = 96;
    rr(ctx, x, y, w, h, 16);
    ctx.fillStyle = PALETTE.hudBg;
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const critical = p.hp / p.maxHp < 0.35;
    const beat = critical ? 1 + 0.16 * Math.abs(Math.sin(game.time * 6)) : 1;
    if (critical) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,70,60,0.9)';
      ctx.shadowBlur = 14;
      heartIcon(ctx, x + 26, y + 30, 1.15 * beat);
      ctx.restore();
      ctx.strokeStyle = `rgba(255,80,64,${0.35 + 0.4 * Math.abs(Math.sin(game.time * 6))})`;
      ctx.lineWidth = 2;
      rr(ctx, x + 47, y + 19, w - 68, 22, 11);
      ctx.stroke();
    } else {
      heartIcon(ctx, x + 26, y + 30, 1.15);
    }
    bar(ctx, x + 48, y + 20, w - 70, 20, p.hp, p.maxHp, PALETTE.hp, PALETTE.hpDark);

    foodIcon(ctx, x + 26, y + 66, 1.0);
    bar(ctx, x + 48, y + 56, w - 70, 20, p.hunger, p.maxHunger, PALETTE.food, PALETTE.foodDark);

    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = 'rgba(244,231,211,0.55)';
    ctx.textAlign = 'left';
    ctx.fillText('HEALTH', x + 48, y + 16);
    ctx.fillText('HUNGER', x + 48, y + 92);
    if (p.hunger < 25) {
      const blink = 0.4 + 0.6 * Math.abs(Math.sin(game.time * 4));
      ctx.fillStyle = `rgba(255,140,90,${blink})`;
      ctx.font = `700 10px ${FONT}`;
      ctx.fillText('STARVING', x + 110, y + 92);
    }
  }

  clock(ctx, game) {
    const w = game.world;
    const info = w.phaseInfo ?? phaseInfoAt(w.time);
    const x = VIEW_W - 26;
    ctx.textAlign = 'right';
    ctx.font = `700 30px ${FONT}`;
    ctx.fillStyle = 'rgba(8,12,18,0.55)';
    ctx.fillText(`DAY ${w.day}`, x + 1, 55);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`DAY ${w.day}`, x, 54);

    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,206,150,0.9)';
    ctx.fillText(info.label.toUpperCase(), x - 20, 74);

    // Sun / moon glyph for the hour.
    const gx = x - 6;
    const gy = 69;
    if (info.key === 'night') {
      ctx.fillStyle = '#cfe0ff';
      ctx.beginPath();
      ctx.arc(gx, gy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(20,28,44,0.9)';
      ctx.beginPath();
      ctx.arc(gx + 3.4, gy - 2, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = info.key === 'dusk' ? '#ff9a5a' : info.key === 'dawn' ? '#ffd6a8' : '#ffd873';
      ctx.beginPath();
      ctx.arc(gx, gy, 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,150,0.55)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(gx + Math.cos(a) * 8.5, gy + Math.sin(a) * 8.5);
        ctx.lineTo(gx + Math.cos(a) * 11.5, gy + Math.sin(a) * 11.5);
        ctx.stroke();
      }
    }

    // Cycle bar.
    const bw = 168;
    const bx = x - bw;
    const by = 84;
    rr(ctx, bx, by, bw, 6, 3);
    ctx.fillStyle = 'rgba(8,12,18,0.6)';
    ctx.fill();
    const f = (w.time % CYCLE_LEN) / CYCLE_LEN;
    ctx.fillStyle = 'rgba(255,196,120,0.55)';
    rr(ctx, bx, by, bw * f, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#ffe6c0';
    ctx.beginPath();
    ctx.arc(bx + bw * f, by + 3, 3.4, 0, Math.PI * 2);
    ctx.fill();

    if (game.threat.prowlers.length > 0) {
      ctx.textAlign = 'right';
      ctx.font = `700 12px ${FONT}`;
      const blink = 0.55 + 0.45 * Math.abs(Math.sin(game.time * 3));
      ctx.fillStyle = `rgba(255,120,90,${blink})`;
      ctx.fillText(`${game.threat.prowlers.length} PROWLER${game.threat.prowlers.length > 1 ? 'S' : ''} OUT`, x, 106);
    }
  }

  hotbar(ctx, game) {
    const p = game.player;
    const size = 58;
    const gap = 9;
    const total = size * 5 + gap * 4;
    const x0 = VIEW_W / 2 - total / 2;
    const y = VIEW_H - 74;
    for (let i = 0; i < 5; i++) {
      const item = ITEM_ORDER[i];
      const x = x0 + i * (size + gap);
      rr(ctx, x, y, size, size, 12);
      ctx.fillStyle = 'rgba(10,16,24,0.62)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,206,150,0.22)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      const have = p.count(item) > 0;
      ctx.globalAlpha = have ? 1 : 0.38;
      drawItemIcon(ctx, item, x + size / 2, y + size / 2 - 2, 1.25);
      ctx.globalAlpha = 1;
      const n = p.count(item);
      ctx.textAlign = 'right';
      ctx.font = `700 15px ${FONT}`;
      ctx.fillStyle = n > 0 ? PALETTE.ink : 'rgba(244,231,211,0.32)';
      ctx.fillText(String(n), x + size - 7, y + size - 7);
      ctx.textAlign = 'left';
      ctx.font = `600 10px ${FONT}`;
      ctx.fillStyle = 'rgba(244,231,211,0.35)';
      ctx.fillText(String(i + 1), x + 7, y + 14);
      if (item === 'torch' && n > 0) {
        ctx.strokeStyle = 'rgba(255,170,90,0.5)';
        ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
      }
    }
  }

  buildStrip(ctx, game) {
    if (!game.buildOpen) {
      ctx.textAlign = 'center';
      ctx.font = `600 12px ${FONT}`;
      ctx.fillStyle = 'rgba(244,231,211,0.45)';
      ctx.fillText('B  build', VIEW_W / 2, VIEW_H - 86);
      return;
    }
    const cw = 152;
    const ch = 74;
    const gap = 8;
    const total = cw * 5 + gap * 4;
    const x0 = VIEW_W / 2 - total / 2;
    const y = VIEW_H - 172;
    for (let i = 0; i < BUILDS.length; i++) {
      const b = BUILDS[i];
      const x = x0 + i * (cw + gap);
      const sel = i === game.player.selectedBuild;
      const afford = game.player.canAfford(b.cost);
      rr(ctx, x, y, cw, ch, 12);
      ctx.fillStyle = sel ? 'rgba(38,28,18,0.9)' : 'rgba(10,16,24,0.78)';
      ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(255,196,120,0.95)' : 'rgba(255,206,150,0.18)';
      ctx.lineWidth = sel ? 2 : 1.2;
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.font = `700 13px ${FONT}`;
      ctx.fillStyle = afford ? PALETTE.ink : 'rgba(244,231,211,0.4)';
      ctx.fillText(b.name, x + 12, y + 24);
      ctx.font = `600 10px ${FONT}`;
      ctx.fillStyle = 'rgba(255,206,150,0.55)';
      ctx.fillText(`${i + 1}`, x + cw - 18, y + 20);
      let cx = x + 12;
      for (const [k, v] of Object.entries(b.cost)) {
        drawItemIcon(ctx, k, cx + 7, y + 46, 0.62);
        ctx.fillStyle = game.player.count(k) >= v ? 'rgba(244,231,211,0.8)' : 'rgba(255,120,100,0.9)';
        ctx.font = `600 11px ${FONT}`;
        ctx.fillText(String(v), cx + 15, y + 50);
        cx += 42;
      }
      ctx.fillStyle = 'rgba(244,231,211,0.4)';
      ctx.font = `500 9px ${FONT}`;
      ctx.fillText(b.blurb.slice(0, 26), x + 12, y + 66);
    }
  }

  minimap(ctx, game) {
    const w = 148;
    const h = 112;
    const x = VIEW_W - w - 26;
    const y = VIEW_H - h - 26;
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(10,16,24,0.62)';
    ctx.fill();
    ctx.save();
    rr(ctx, x + 3, y + 3, w - 6, h - 6, 9);
    ctx.clip();
    ctx.globalAlpha = 0.95;
    ctx.drawImage(this.mini, x + 3, y + 3, w - 6, h - 6);
    ctx.globalAlpha = 1;
    const sx = (w - 6) / (MAP_W * TILE);
    const sy = (h - 6) / (MAP_H * TILE);
    for (const s of game.world.structures) {
      ctx.fillStyle = s.type === 'campfire' ? '#ffb066' : '#d8c6a8';
      ctx.beginPath();
      ctx.arc(x + 3 + s.x * sx, y + 3 + s.y * sy, s.type === 'campfire' ? 3.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of game.threat.prowlers) {
      ctx.fillStyle = '#ff5a4a';
      ctx.beginPath();
      ctx.arc(x + 3 + p.x * sx, y + 3 + p.y * sy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe9c8';
    ctx.beginPath();
    ctx.arc(x + 3 + game.player.x * sx, y + 3 + game.player.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,200,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + 3 + game.player.x * sx, y + 3 + game.player.y * sy, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,206,150,0.25)';
    ctx.lineWidth = 1.2;
    rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 12);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `600 9px ${FONT}`;
    ctx.fillStyle = 'rgba(244,231,211,0.5)';
    ctx.fillText('EMBERFIELD', x + 8, y + 14);
  }

  arrows(ctx, game) {
    const cam = game.camera;
    for (const p of game.threat.prowlers) {
      const sx = p.x - cam.x;
      const sy = p.y - cam.y;
      if (sx > 20 && sx < VIEW_W - 20 && sy > 20 && sy < VIEW_H - 20) continue;
      const cx = VIEW_W / 2;
      const cy = VIEW_H / 2;
      const dx = sx - cx;
      const dy = sy - cy;
      const a = Math.atan2(dy, dx);
      const ex = Math.max(30, Math.min(VIEW_W - 30, cx + Math.cos(a) * (cx - 40)));
      const ey = Math.max(30, Math.min(VIEW_H - 30, cy + Math.sin(a) * (cy - 40)));
      const blink = 0.45 + 0.55 * Math.abs(Math.sin(game.time * 3.4 + p.seed));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.fillStyle = `rgba(255,90,74,${blink})`;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  vignette(ctx, game) {
    const p = game.player;
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.55, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.98);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(4,8,14,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const low = p.hp / p.maxHp < 0.35;
    if (low || p.hurtTimer > 0) {
      const pulse = low ? 0.18 + 0.14 * Math.abs(Math.sin(game.time * 4.2)) : p.hurtTimer * 0.7;
      const rg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
      rg.addColorStop(0, 'rgba(190,30,30,0)');
      rg.addColorStop(1, `rgba(190,30,30,${pulse})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  hint(ctx, game) {
    ctx.textAlign = 'left';
    ctx.font = `500 12px ${FONT}`;
    ctx.fillStyle = 'rgba(244,231,211,0.5)';
    ctx.fillText('WASD move   ·   click gather / strike   ·   E eat   ·   B build   1-5 pick', 26, VIEW_H - 26);
    if (game.world.stats.built > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(244,231,211,0.5)';
      ctx.fillText(`gathered ${game.world.stats.gathered}   built ${game.world.stats.built}   prowlers down ${game.threat.kills}`, VIEW_W - 190, VIEW_H - 26);
    }
  }

  toast(ctx, game) {
    if (!game.toastText || game.toastTimer <= 0) return;
    const a = Math.min(1, game.toastTimer * 1.6);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = `600 15px ${FONT}`;
    const w = ctx.measureText(game.toastText).width + 36;
    rr(ctx, VIEW_W / 2 - w / 2, 132, w, 34, 17);
    ctx.fillStyle = 'rgba(10,16,24,0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,120,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,232,200,0.95)';
    ctx.fillText(game.toastText, VIEW_W / 2, 154);
    ctx.globalAlpha = 1;
  }

  death(ctx, game) {
    ctx.fillStyle = 'rgba(6,8,14,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = `700 44px ${FONT}`;
    ctx.fillStyle = '#f4e7d3';
    ctx.fillText('The ember went out', VIEW_W / 2, VIEW_H / 2 - 26);
    ctx.font = `500 16px ${FONT}`;
    ctx.fillStyle = 'rgba(244,231,211,0.7)';
    ctx.fillText(`You lasted ${game.world.day} day${game.world.day > 1 ? 's' : ''} and put down ${game.threat.kills} prowler${game.threat.kills === 1 ? '' : 's'}.`, VIEW_W / 2, VIEW_H / 2 + 14);
    ctx.fillStyle = 'rgba(255,206,150,0.9)';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('click to wake again', VIEW_W / 2, VIEW_H / 2 + 58);
  }
}
