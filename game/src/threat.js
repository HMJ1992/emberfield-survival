// Emberfield — prowlers: what the night sends. They stalk the fire, chew through walls
// and punish anyone standing in the dark. Spikes and a swung tool are the answers.

import { TILE, RATES, BUILDS } from './config.js';
import { damageStructure, firelightAt } from './build.js';
import { dangerLevel } from './daycycle.js';

export class Prowler {
  constructor(x, y, seed = 0) {
    this.x = x;
    this.y = y;
    this.r = 12;
    this.hp = 30;
    this.maxHp = 30;
    this.phase = seed;
    this.seed = seed;
    this.state = 'stalk';
    this.attackTimer = 0;
    this.stun = 0;
    this.flash = 0;
    this.face = 1;
    this.speed = 46 + (seed % 3) * 6;
    this.howlTimer = 3 + (seed % 5);
    this.dead = false;
    this.frozen = false;
  }

  step(dt, game) {
    if (this.dead) return;
    const p = game.player;
    const w = game.world;
    this.phase += dt * 5.5;
    this.flash = Math.max(0, this.flash - dt * 4);
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.howlTimer -= dt;
    if (this.howlTimer < 0) {
      this.howlTimer = 9 + Math.random() * 8;
      game.audio?.howl();
    }
    if (this.frozen) return;
    if (this.stun > 0) {
      this.stun -= dt;
      return;
    }

    const dx = p.x - this.x;
    const dy = p.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.face = dx >= 0 ? 1 : -1;

    const light = w.nearestLight(this.x, this.y);
    const inFire = light && light.kind === 'campfire' && light.d < light.radius * 0.82;

    if (inFire) {
      // Repelled: back out of the warm circle, hissing.
      this.state = 'recoil';
      const ax = (this.x - light.x) / (light.d || 1);
      const ay = (this.y - light.y) / (light.d || 1);
      this.move(ax * this.speed * 1.15 * dt, ay * this.speed * 1.15 * dt, w);
      if (this.howlTimer > 8.4) game.audio?.hiss();
      return;
    }

    if (dist < 34 && this.attackTimer <= 0) {
      this.state = 'strike';
      this.attackTimer = 1.4;
      p.hurt(6, game);
      const kx = (p.x - this.x) / dist;
      const ky = (p.y - this.y) / dist;
      this.move(-kx * 10, -ky * 10, w);
      return;
    }

    this.state = dist < 150 ? 'lunge' : 'stalk';
    const speed = this.state === 'lunge' ? this.speed * 1.35 : this.speed;
    const nx = (dx / dist) * speed * dt;
    const ny = (dy / dist) * speed * dt;

    // Walls are in the way: chew through instead of sliding around.
    const aheadX = this.x + Math.sign(nx) * 22;
    const aheadY = this.y + Math.sign(ny) * 22;
    const s = w.structureAt(Math.floor(aheadX / TILE), Math.floor(aheadY / TILE));
    if (s && s.type === 'wall') {
      if (this.attackTimer <= 0) {
        this.attackTimer = 0.85;
        damageStructure(s, 9, game);
        game.spawnHit(s.x, s.y - 10, '-wall', '#c8b8a0');
        game.audio?.scratch();
      }
      return;
    }
    this.move(nx, ny, w);

    // Spike traps punish anything walking over them.
    for (const st of w.structures) {
      if (st.type !== 'spike') continue;
      if (Math.hypot(st.x - this.x, st.y - this.y) < 26) {
        this.hit(BUILDS.find((b) => b.key === 'spike').damage * dt, game, false);
        this.stun = Math.max(this.stun, 0.25);
        break;
      }
    }
  }

  move(dx, dy, world) {
    if (!world.blocked(this.x + dx, this.y, this.r)) this.x += dx;
    if (!world.blocked(this.x, this.y + dy, this.r)) this.y += dy;
  }

  hit(amount, game, knock = true) {
    this.hp -= amount;
    this.flash = 1;
    if (knock) {
      this.stun = Math.max(this.stun, 0.18);
      const p = game.player;
      const d = Math.hypot(p.x - this.x, p.y - this.y) || 1;
      this.move(((this.x - p.x) / d) * 9, ((this.y - p.y) / d) * 9, game.world);
    }
    if (this.hp <= 0 && !this.dead) {
      this.dead = true;
      game.onProwlerDown?.(this);
    }
  }
}

export class ThreatDirector {
  constructor() {
    this.prowlers = [];
    this.spawnTimer = 7;
    this.kills = 0;
    this.wave = 0;
  }

  reset() {
    this.prowlers = [];
    this.spawnTimer = 5;
    this.kills = 0;
    this.wave = 0;
  }

  maxAlive(world) {
    return 1 + Math.min(3, Math.floor(world.day / 2));
  }

  spawnAt(game, x, y) {
    const p = new Prowler(x, y, Math.random() * 6.28);
    this.prowlers.push(p);
    return p;
  }

  // A ring outside the firelight, on ground that can be walked.
  spawnPoint(game) {
    const w = game.world;
    const p = game.player;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 700 + Math.random() * 300;
      const x = p.x + Math.cos(a) * d;
      const y = p.y + Math.sin(a) * d;
      if (w.blocked(x, y, 12)) continue;
      if (firelightAt(w, x, y) > 0.15) continue;
      return { x, y };
    }
    return null;
  }

  update(dt, game) {
    const danger = dangerLevel(game.world);
    if (danger > 0.9 && this.prowlers.length < this.maxAlive(game.world)) {
      this.spawnTimer -= dt * danger;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = 7 + Math.random() * 4;
        const pt = this.spawnPoint(game);
        if (pt) {
          this.spawnAt(game, pt.x, pt.y);
          game.audio?.howl();
          game.toast('something moves in the dark');
        }
      }
    } else if (danger === 0) {
      this.spawnTimer = Math.max(this.spawnTimer, 2.5);
    }

    for (const p of this.prowlers) p.step(dt, game);

    const before = this.prowlers.length;
    this.prowlers = this.prowlers.filter((p) => {
      if (!p.dead) return true;
      game.spawnPuff(p.x, p.y, '#12161f', 16);
      return false;
    });
    if (this.prowlers.length < before) this.kills += before - this.prowlers.length;

    // Keep them from stacking into one silhouette.
    for (let i = 0; i < this.prowlers.length; i++) {
      for (let j = i + 1; j < this.prowlers.length; j++) {
        const a = this.prowlers[i];
        const b = this.prowlers[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > 0 && d < 26) {
          const push = (26 - d) * 0.5;
          const ux = (a.x - b.x) / d;
          const uy = (a.y - b.y) / d;
          a.move(ux * push, uy * push, game.world);
          b.move(-ux * push, -uy * push, game.world);
        }
      }
    }
  }

  // A click near a prowler is a swing at it.
  pickAt(x, y, radius = 46) {
    let best = null;
    let bestD = radius;
    for (const p of this.prowlers) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  nearestTo(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.prowlers) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }
}
