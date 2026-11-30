// Emberfield — the four deterministic scenes behind ?shot=. Each one writes state directly
// (position, pack, health, hour, spawns) so a screenshot never depends on playing forward.

import { TILE, ZOOM, VIEW_W, VIEW_H } from './config.js';
import { Prowler } from './threat.js';

function flatten(world, cx, cy, r) {
  const t0x = Math.floor((cx - r) / TILE);
  const t1x = Math.floor((cx + r) / TILE);
  const t0y = Math.floor((cy - r) / TILE);
  const t1y = Math.floor((cy + r) / TILE);
  for (let ty = t0y; ty <= t1y; ty++) {
    for (let tx = t0x; tx <= t1x; tx++) {
      if (tx < 1 || ty < 1 || tx >= world.w - 1 || ty >= world.h - 1) continue;
      const px = tx * TILE + TILE / 2;
      const py = ty * TILE + TILE / 2;
      if (Math.hypot(px - cx, py - cy) > r) continue;
      world.tiles[ty * world.w + tx] = 0;
    }
  }
  world.trees = world.trees.filter((t) => Math.hypot(t.x - cx, t.y - cy) > r * 0.95);
  world.nodes = world.nodes.filter((n) => Math.hypot(n.x - cx, n.y - cy) > r * 0.9);
}

function patch(world, cx, cy, rx, ry, type = 1) {
  const t0x = Math.floor((cx - rx) / TILE);
  const t1x = Math.floor((cx + rx) / TILE);
  const t0y = Math.floor((cy - ry) / TILE);
  const t1y = Math.floor((cy + ry) / TILE);
  for (let ty = t0y; ty <= t1y; ty++) {
    for (let tx = t0x; tx <= t1x; tx++) {
      if (tx < 1 || ty < 1 || tx >= world.w - 1 || ty >= world.h - 1) continue;
      const px = tx * TILE + TILE / 2;
      const py = ty * TILE + TILE / 2;
      const dx = (px - cx) / rx;
      const dy = (py - cy) / ry;
      if (dx * dx + dy * dy > 1) continue;
      world.tiles[ty * world.w + tx] = type;
    }
  }
}

function tree(world, x, y, r, hue) {
  world.trees.push({ x, y, r, seed: (x * 0.01 + y * 0.02) % 6.28, hue });
  world.trees.sort((a, b) => a.y - b.y);
}

function node(world, type, x, y, amount) {
  return world.spawnNode(type, x, y, amount);
}

function clear(world) {
  world.structures = [];
  world.nodes = [];
  world.trees = world.trees.filter(() => false);
}

export function applyShot(game, name) {
  const w = game.world;
  const p = game.player;
  const cx = Math.floor(w.w / 2) * TILE + TILE / 2;
  const cy = Math.floor(w.h / 2) * TILE + TILE / 2;
  game.shotMode = name;
  game.threat.reset();
  clear(w);
  flatten(w, cx, cy, 760);

  p.x = cx;
  p.y = cy;
  p.dead = false;
  p.hurtTimer = 0;
  p.invuln = 0;
  p.face = 1;
  p.moving = false;
  p.walkPhase = 0.6;
  p.selectedBuild = 0;
  p.stamina = 100;
  w.stats = { gathered: 0, built: 0 };

  if (name === 'cover') {
    w.time = 34;
    w.day = 3;
    p.hp = 76;
    p.hunger = 63;
    p.inv = { twig: 5, berry: 3, stone: 2, flint: 1, torch: 0 };
    p.swing = 0.62;
    p.x = cx;
    p.y = cy;
    patch(w, cx - 60, cy + 60, 230, 150, 1);
    node(w, 'berry', cx - 112, cy - 16, 2);
    node(w, 'twig', cx + 118, cy + 78, 4);
    node(w, 'rock', cx - 52, cy + 128, 4);
    node(w, 'flint', cx + 168, cy - 58, 2);
    node(w, 'twig', cx + 40, cy - 148, 4);
    w.addStructure('campfire', cx + 214, cy + 158);
    w.addStructure('wall', cx - 246, cy + 96);
    w.addStructure('wall', cx - 246, cy + 146);
    tree(w, cx - 320, cy - 210, 38, 0.3);
    tree(w, cx + 300, cy - 268, 34, 0.75);
    tree(w, cx + 356, cy + 196, 40, 0.2);
    tree(w, cx - 306, cy + 246, 32, 0.65);
    tree(w, cx - 430, cy + 30, 36, 0.4);
    w.stats = { gathered: 9, built: 3 };
    const pr = new Prowler(cx + 392, cy - 150, 1.2);
    pr.frozen = true;
    pr.state = 'stalk';
    game.threat.prowlers.push(pr);
    game.camera.x = cx - VIEW_W / ZOOM / 2;
    game.camera.y = cy - VIEW_H / ZOOM / 2;
  } else if (name === 'build') {
    w.time = 62;
    w.day = 4;
    p.hp = 88;
    p.hunger = 71;
    p.inv = { twig: 12, berry: 5, stone: 9, flint: 4, torch: 1 };
    p.x = cx + 54;
    p.y = cy + 40;
    patch(w, cx - 40, cy - 20, 250, 170, 1);
    const btx = Math.floor(cx / TILE);
    const bty = Math.floor(cy / TILE);
    w.addStructure('campfire', (btx - 1) * TILE + TILE / 2, (bty - 1) * TILE + TILE / 2);
    w.addStructure('wall', (btx - 3) * TILE + TILE / 2, (bty - 3) * TILE + TILE / 2);
    w.addStructure('wall', (btx - 2) * TILE + TILE / 2, (bty - 3) * TILE + TILE / 2);
    w.addStructure('wall', (btx - 3) * TILE + TILE / 2, (bty - 2) * TILE + TILE / 2);
    w.addStructure('shelter', (btx + 3) * TILE + TILE / 2, (bty - 2) * TILE + TILE / 2);
    w.addStructure('spike', (btx + 3) * TILE + TILE / 2, (bty + 3) * TILE + TILE / 2);
    node(w, 'twig', cx - 210, cy + 96, 3);
    node(w, 'berry', cx + 176, cy - 150, 3);
    node(w, 'rock', cx + 224, cy + 130, 3);
    tree(w, cx - 330, cy - 250, 40, 0.35);
    tree(w, cx + 330, cy - 250, 36, 0.7);
    tree(w, cx + 380, cy + 180, 34, 0.25);
    w.stats = { gathered: 41, built: 6 };
    const pr = new Prowler(cx + 400, cy + 232, 2.4);
    pr.frozen = true;
    game.threat.prowlers.push(pr);
    game.camera.x = cx + 54 - VIEW_W / ZOOM / 2;
    game.camera.y = cy + 40 - VIEW_H / ZOOM / 2;
  } else if (name === 'night') {
    w.time = 174;
    w.day = 5;
    p.hp = 27;
    p.hunger = 34;
    p.inv = { twig: 4, berry: 1, stone: 6, flint: 2, torch: 1 };
    p.hurtTimer = 0.3;
    patch(w, cx - 40, cy + 20, 210, 150, 1);
    const btx = Math.floor(cx / TILE);
    const bty = Math.floor(cy / TILE);
    w.addStructure('campfire', (btx - 2) * TILE + TILE / 2, (bty - 1) * TILE + TILE / 2);
    w.addStructure('wall', (btx + 1) * TILE + TILE / 2, (bty - 2) * TILE + TILE / 2);
    w.addStructure('wall', (btx + 2) * TILE + TILE / 2, (bty - 2) * TILE + TILE / 2);
    w.addStructure('spike', (btx + 2) * TILE + TILE / 2, (bty + 1) * TILE + TILE / 2);
    node(w, 'twig', cx - 260, cy + 140, 2);
    tree(w, cx - 380, cy - 230, 40, 0.3);
    tree(w, cx + 400, cy - 300, 36, 0.6);
    tree(w, cx - 420, cy + 210, 34, 0.5);
    w.stats = { gathered: 63, built: 9 };
    const a = new Prowler(cx + 250, cy - 120, 1.1);
    a.frozen = true;
    a.state = 'lunge';
    const b = new Prowler(cx + 316, cy + 96, 3.7);
    b.frozen = true;
    b.state = 'stalk';
    game.threat.prowlers.push(a, b);
    game.camera.x = cx - VIEW_W / ZOOM / 2;
    game.camera.y = cy - VIEW_H / ZOOM / 2;
  } else if (name === 'dawn') {
    w.time = 214;
    w.day = 7;
    p.hp = 61;
    p.hunger = 17;
    p.inv = { twig: 7, berry: 2, stone: 5, flint: 3, torch: 1 };
    p.x = cx + 12;
    p.y = cy + 18;
    const btx = Math.floor(cx / TILE);
    const bty = Math.floor(cy / TILE);
    w.addStructure('campfire', (btx - 1) * TILE + TILE / 2, (bty) * TILE + TILE / 2);
    w.addStructure('shelter', (btx + 3) * TILE + TILE / 2, (bty - 2) * TILE + TILE / 2);
    w.addStructure('wall', (btx - 3) * TILE + TILE / 2, (bty - 1) * TILE + TILE / 2);
    w.addStructure('wall', (btx - 3) * TILE + TILE / 2, (bty) * TILE + TILE / 2);
    w.addStructure('torchpost', (btx + 2) * TILE + TILE / 2, (bty + 2) * TILE + TILE / 2);
    w.addStructure('spike', (btx - 1) * TILE + TILE / 2, (bty + 3) * TILE + TILE / 2);
    node(w, 'berry', cx - 190, cy + 120, 3);
    node(w, 'twig', cx + 210, cy + 90, 3);
    node(w, 'rock', cx - 230, cy - 90, 3);
    tree(w, cx - 350, cy - 260, 40, 0.4);
    tree(w, cx + 360, cy - 230, 34, 0.7);
    tree(w, cx + 330, cy + 220, 38, 0.2);
    tree(w, cx - 320, cy + 250, 32, 0.55);
    w.stats = { gathered: 118, built: 14 };
    game.threat.kills = 11;
    game.camera.x = cx + 12 - VIEW_W / ZOOM / 2;
    game.camera.y = cy + 18 - VIEW_H / ZOOM / 2;
  }

  const maxX = w.w * TILE - VIEW_W / ZOOM;
  const maxY = w.h * TILE - VIEW_H / ZOOM;
  game.camera.x = Math.max(0, Math.min(maxX, game.camera.x));
  game.camera.y = Math.max(0, Math.min(maxY, game.camera.y));
  game.cursor.sx = VIEW_W / 2;
  game.cursor.sy = VIEW_H / 2;
  game.cursor.wx = game.camera.x + VIEW_W / ZOOM / 2;
  game.cursor.wy = game.camera.y + VIEW_H / ZOOM / 2;
}
