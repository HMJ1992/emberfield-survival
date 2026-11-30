// Emberfield — placing builds: reach, cost, and what a finished structure does.
// A campfire keeps prowlers out, a wall buys time, a shelter mends, spikes punish.

import { TILE, BUILDS, RATES } from './config.js';

export function buildAt(index) {
  return BUILDS[Math.max(0, Math.min(BUILDS.length - 1, index))];
}

export function tileUnder(x, y) {
  return { tx: Math.floor(x / TILE), ty: Math.floor(y / TILE) };
}

export function placeReason(game, tx, ty, build) {
  const w = game.world;
  const p = game.player;
  if (w.tileAt(tx, ty) === 2) return 'cannot build on water';
  if (w.structureAt(tx, ty)) return 'something is already there';
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  if (Math.hypot(cx - p.x, cy - p.y) > RATES.reach) return 'too far away';
  if (build.key === 'wall' && w.nodeNear(cx, cy, 26)) return 'clear the bush first';
  return null;
}

export function place(game, tx, ty) {
  const build = buildAt(game.player.selectedBuild);
  const reason = placeReason(game, tx, ty, build);
  if (reason) {
    game.toast(reason);
    game.audio?.deny();
    return false;
  }
  if (!game.player.canAfford(build.cost)) {
    game.toast(`need ${game.player.costText(build.cost)}`);
    game.audio?.deny();
    return false;
  }
  game.player.pay(build.cost);
  const s = game.world.addStructure(build.key, tx * TILE + TILE / 2, ty * TILE + TILE / 2);
  game.audio?.build(build.key);
  game.spawnPuff(s.x, s.y, build.key === 'campfire' ? '#ffb066' : '#b9a58a', 10);
  game.toast(`${build.name} built`);
  return true;
}

export function firelightAt(world, x, y) {
  let best = 0;
  for (const l of world.lights()) {
    const def = BUILDS.find((b) => b.key === l.kind);
    if (!def?.warmth) continue;
    const d = Math.hypot(l.x - x, l.y - y);
    if (d < def.warmth) best = Math.max(best, 1 - d / def.warmth);
  }
  return best;
}

export function damageStructure(s, amount, game) {
  s.hp = Math.max(0, s.hp - amount);
  if (s.hp <= 0) {
    game.world.structures = game.world.structures.filter((o) => o !== s);
    game.spawnPuff(s.x, s.y, '#8a7a68', 14);
    game.audio?.crumble();
  }
}

export function nearestStructure(world, type, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.structures) {
    if (s.type !== type) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { ...best, d: bestD } : null;
}
