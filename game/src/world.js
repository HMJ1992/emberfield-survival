// Emberfield — the tile world: terrain, scenery, resource nodes and the structures on it.
// Generation is seeded and deterministic, so a screenshot URL always renders the same valley.

import { TILE, MAP_W, MAP_H, NODE_DEFS, BUILDS } from './config.js';
import { updateClock, phaseInfoAt } from './daycycle.js';

export const T = { GRASS: 0, DIRT: 1, WATER: 2, ROCKY: 3 };

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y, seed) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function noise2(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  const top = a + (b - a) * xf;
  const bottom = c + (d - c) * xf;
  return top + (bottom - top) * yf;
}

export class World {
  constructor(seed = 1) {
    this.seed = seed | 0;
    this.w = MAP_W;
    this.h = MAP_H;
    this.tiles = new Uint8Array(MAP_W * MAP_H);
    this.decor = [];
    this.trees = [];
    this.nodes = [];
    this.structures = [];
    this.time = 0;
    this.day = 1;
    this.phase = 'day';
    this.phaseInfo = phaseInfoAt(0);
    this.nextNodeId = 1;
    this.stats = { gathered: 0, built: 0 };
    this.generate();
  }

  generate() {
    const rnd = mulberry32(this.seed * 7919 + 13);
    const seed = this.seed * 131 + 7;
    const ponds = [
      { x: 17, y: 41, r: 6.6 },
      { x: 59, y: 15, r: 5.4 },
      { x: 45, y: 31, r: 3.2 }
    ];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const n = 0.62 * noise2(x / 13, y / 13, seed) + 0.38 * noise2(x / 4.5, y / 4.5, seed + 11);
        let t = n > 0.47 ? T.GRASS : T.DIRT;
        const rocky = noise2(x / 7 + 50, y / 7, seed + 31);
        if (t === T.GRASS && rocky > 0.76) t = T.ROCKY;
        for (const p of ponds) {
          const d = Math.hypot(x - p.x, y - p.y) + (noise2(x / 2.2, y / 2.2, seed + 7) - 0.5) * 1.7;
          if (d < p.r) { t = T.WATER; break; }
          if (d < p.r + 1.15 && t !== T.WATER) t = T.DIRT;
        }
        this.tiles[y * this.w + x] = t;
      }
    }
    this.buildDecor(rnd, seed);
    this.plantTrees(rnd);
    this.scatterNodes(rnd);
  }

  buildDecor(rnd, seed) {
    for (let ty = 0; ty < this.h; ty++) {
      for (let tx = 0; tx < this.w; tx++) {
        const t = this.tiles[ty * this.w + tx];
        if (t === T.WATER) continue;
        const count = t === T.GRASS ? 3 : t === T.DIRT ? 1 : 1;
        for (let i = 0; i < count; i++) {
          const h = hash2(tx * 4 + i, ty * 7 + i * 3, seed + 5);
          if (h > 0.72) continue;
          const x = tx * TILE + hash2(tx + i * 11, ty, seed + 17) * TILE;
          const y = ty * TILE + hash2(tx, ty + i * 13, seed + 23) * TILE;
          let kind = 'blade';
          if (t === T.GRASS && h < 0.055) kind = 'flower';
          else if (t === T.DIRT && h < 0.12) kind = 'pebble';
          else if (t === T.ROCKY) kind = 'shard';
          this.decor.push({
            x, y, kind,
            size: 0.7 + hash2(tx + i, ty + i, seed + 29) * 0.8,
            rot: hash2(tx + i * 3, ty + i * 5, seed + 37) * Math.PI,
            tint: hash2(tx + i * 7, ty + i * 9, seed + 41)
          });
        }
      }
    }
  }

  plantTrees(rnd) {
    let tries = 0;
    while (this.trees.length < 78 && tries < 4000) {
      tries++;
      const tx = 2 + Math.floor(rnd() * (this.w - 4));
      const ty = 2 + Math.floor(rnd() * (this.h - 4));
      const t = this.tileAt(tx, ty);
      if (t !== T.GRASS) continue;
      if (Math.abs(tx - this.w / 2) < 5 && Math.abs(ty - this.h / 2) < 4) continue;
      const x = tx * TILE + TILE / 2 + (rnd() - 0.5) * 16;
      const y = ty * TILE + TILE / 2 + (rnd() - 0.5) * 16;
      if (this.trees.some((o) => Math.hypot(o.x - x, o.y - y) < TILE * 2.1)) continue;
      this.trees.push({
        x, y,
        r: 26 + rnd() * 16,
        seed: rnd() * 6.28,
        hue: rnd()
      });
    }
    this.trees.sort((a, b) => a.y - b.y);
  }

  scatterNodes(rnd) {
    const plan = [
      ['berry', 26],
      ['twig', 34],
      ['rock', 22],
      ['flint', 15]
    ];
    for (const [type, count] of plan) {
      let placed = 0;
      let tries = 0;
      while (placed < count && tries < 4000) {
        tries++;
        const tx = 2 + Math.floor(rnd() * (this.w - 4));
        const ty = 2 + Math.floor(rnd() * (this.h - 4));
        const t = this.tileAt(tx, ty);
        if (t === T.WATER) continue;
        if (type === 'flint' && t === T.GRASS) continue;
        if (type === 'rock' && t === T.GRASS && rnd() > 0.35) continue;
        const x = tx * TILE + TILE / 2 + (rnd() - 0.5) * 20;
        const y = ty * TILE + TILE / 2 + (rnd() - 0.5) * 20;
        if (Math.abs(x - (this.w * TILE) / 2) < 150 && Math.abs(y - (this.h * TILE) / 2) < 120) continue;
        if (this.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 84)) continue;
        if (this.trees.some((o) => Math.hypot(o.x - x, o.y - y) < 46)) continue;
        this.spawnNode(type, x, y);
        placed++;
      }
    }
  }

  spawnNode(type, x, y, amount) {
    const def = NODE_DEFS[type];
    const node = {
      id: this.nextNodeId++,
      type,
      x,
      y,
      tx: Math.floor(x / TILE),
      ty: Math.floor(y / TILE),
      amount: amount ?? def.amount,
      max: def.amount,
      regrow: 0,
      shake: 0,
      seed: (x * 0.017 + y * 0.031) % 6.283
    };
    this.nodes.push(node);
    return node;
  }

  tileAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return T.WATER;
    return this.tiles[ty * this.w + tx];
  }

  tileAtPixel(x, y) {
    return this.tileAt(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  isWater(x, y) {
    return this.tileAtPixel(x, y) === T.WATER;
  }

  structureAt(tx, ty) {
    return this.structures.find((s) => s.tx === tx && s.ty === ty) ?? null;
  }

  // Solid for walking: deep water and built walls.
  blocked(x, y, r = 13) {
    const pts = [
      [x - r, y - r * 0.6],
      [x + r, y - r * 0.6],
      [x - r, y + r * 0.6],
      [x + r, y + r * 0.6]
    ];
    for (const [px, py] of pts) {
      if (this.tileAtPixel(px, py) === T.WATER) return true;
      const s = this.structureAt(Math.floor(px / TILE), Math.floor(py / TILE));
      if (s && BUILDS.find((b) => b.key === s.type)?.solid) return true;
    }
    return false;
  }

  nodeNear(x, y, radius) {
    let best = null;
    let bestD = radius;
    for (const n of this.nodes) {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) { bestD = d; best = n; }
    }
    return best;
  }

  nodesWithin(x, y, radius) {
    return this.nodes.filter((n) => Math.hypot(n.x - x, n.y - y) <= radius);
  }

  harvest(node, game) {
    if (node.amount <= 0) return false;
    const def = NODE_DEFS[node.type];
    node.amount -= 1;
    node.shake = 1;
    if (node.amount <= 0) node.regrow = def.regrow;
    this.stats.gathered += 1;
    game?.player?.add(def.item, 1);
    game?.onGather?.(node, def.item);
    return true;
  }

  addStructure(type, x, y) {
    const def = BUILDS.find((b) => b.key === type);
    const s = {
      type,
      x,
      y,
      tx: Math.floor(x / TILE),
      ty: Math.floor(y / TILE),
      hp: def?.hp ?? 100,
      maxHp: def?.hp ?? 100,
      seed: (x * 0.013 + y * 0.029) % 6.283,
      built: this.time
    };
    this.structures.push(s);
    this.stats.built += 1;
    return s;
  }

  lights() {
    const out = [];
    for (const s of this.structures) {
      const def = BUILDS.find((b) => b.key === s.type);
      if (def?.light) out.push({ x: s.x, y: s.y - 6, radius: def.light, seed: s.seed, kind: s.type });
    }
    return out;
  }

  nearestLight(x, y) {
    let best = null;
    for (const l of this.lights()) {
      const d = Math.hypot(l.x - x, l.y - y);
      if (!best || d < best.d) best = { ...l, d };
    }
    return best;
  }

  update(dt) {
    updateClock(this, dt);
    for (const n of this.nodes) {
      if (n.shake > 0) n.shake = Math.max(0, n.shake - dt * 3.4);
      if (n.amount <= 0) {
        n.regrow -= dt;
        if (n.regrow <= 0) n.amount = n.max;
      }
    }
    for (const s of this.structures) {
      if (s.hp < s.maxHp && s.type === 'wall') s.hp = Math.min(s.maxHp, s.hp + dt * 0.6);
    }
  }
}
