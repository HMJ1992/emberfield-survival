// Emberfield — the wanderer: movement, stamina, hunger, health and what they carry.

import { RATES, ITEMS } from './config.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.r = 13;
    this.maxHp = 100;
    this.hp = 100;
    this.maxHunger = 100;
    this.hunger = 100;
    this.maxStamina = 100;
    this.stamina = 100;
    this.inv = { twig: 0, berry: 0, stone: 0, flint: 0, torch: 0 };
    this.aim = 0;
    this.face = 1;
    this.moving = false;
    this.sprinting = false;
    this.walkPhase = 0;
    this.swing = 0;
    this.attackCooldown = 0;
    this.hurtTimer = 0;
    this.invuln = 0;
    this.eatTimer = 0;
    this.selectedBuild = 0;
    this.dead = false;
    this.resting = false;
    this.stepPhase = 0;
  }

  count(item) {
    return this.inv[item] ?? 0;
  }

  add(item, n = 1) {
    this.inv[item] = this.count(item) + n;
  }

  take(item, n = 1) {
    if (this.count(item) < n) return false;
    this.inv[item] = this.count(item) - n;
    return true;
  }

  canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => this.count(k) >= v);
  }

  pay(cost) {
    for (const [k, v] of Object.entries(cost)) this.inv[k] = this.count(k) - v;
  }

  costText(cost) {
    return Object.entries(cost)
      .map(([k, v]) => `${v} ${ITEMS[k].name.toLowerCase()}`)
      .join(', ');
  }

  update(dt, game) {
    if (this.dead) return;
    const input = game.input;
    let ax = input.axisX();
    let ay = input.axisY();
    const len = Math.hypot(ax, ay);
    if (len > 0) {
      ax /= len;
      ay /= len;
    }
    const wantsSprint = input.isDown('shift') && this.stamina > 2 && len > 0;
    const speed = wantsSprint ? RATES.sprint : RATES.walk;
    this.sprinting = wantsSprint;
    this.moving = len > 0.01;

    if (this.moving) {
      const step = speed * dt;
      const nx = this.x + ax * step;
      const ny = this.y + ay * step;
      if (!game.world.blocked(nx, this.y, this.r)) this.x = nx;
      if (!game.world.blocked(this.x, ny, this.r)) this.y = ny;
      this.walkPhase += dt * (wantsSprint ? 13 : 8.5);
      this.stepPhase += dt;
      if (this.stepPhase > (wantsSprint ? 0.26 : 0.36)) {
        this.stepPhase = 0;
        game.audio?.step(game.world.tileAtPixel(this.x, this.y));
      }
      if (ax !== 0) this.face = ax > 0 ? 1 : -1;
    } else {
      this.walkPhase += dt * 1.6;
    }

    if (wantsSprint) this.stamina = Math.max(0, this.stamina - RATES.sprintStamina * dt);
    else this.stamina = Math.min(this.maxStamina, this.stamina + RATES.staminaRegen * dt);

    const drain = RATES.hungerPerSec * (this.moving ? 1.18 : 1) * (wantsSprint ? 1.35 : 1);
    this.hunger = Math.max(0, this.hunger - drain * dt);

    this.resting = false;
    if (this.hunger <= 0) {
      this.hp = Math.max(0, this.hp - RATES.starveDamagePerSec * dt);
    } else if (this.hunger > 55 && this.hp < this.maxHp) {
      const nearShelter = game.world.structures.some(
        (s) => s.type === 'shelter' && Math.hypot(s.x - this.x, s.y - this.y) < 90
      );
      const rate = nearShelter ? RATES.healPerSec * 2.4 : RATES.healPerSec * 0.5;
      this.hp = Math.min(this.maxHp, this.hp + rate * dt);
      this.resting = nearShelter;
    }

    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.eatTimer = Math.max(0, this.eatTimer - dt);
    if (!game.shotMode) this.swing = Math.max(0, this.swing - dt * 4.2);

    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      game.onDeath?.();
    }
  }

  hurt(amount, game) {
    if (this.invuln > 0 || this.dead) return;
    this.hp = Math.max(0, this.hp - amount);
    this.hurtTimer = 0.4;
    this.invuln = 0.7;
    game.audio?.hurt();
    game.shake = Math.min(14, game.shake + 5);
    game.spawnHit(this.x, this.y - 18, `-${Math.round(amount)}`, '#ff6b5a');
    if (this.hp <= 0) {
      this.dead = true;
      game.onDeath?.();
    }
  }

  eat(game) {
    if (this.dead) return false;
    if (this.count('berry') <= 0) {
      game.toast('no berries — strip a berry bush');
      return false;
    }
    if (this.hunger > 96) {
      game.toast('not hungry yet');
      return false;
    }
    this.take('berry', 1);
    this.hunger = Math.min(this.maxHunger, this.hunger + RATES.eatHunger);
    this.eatTimer = 0.35;
    game.audio?.eat();
    game.spawnHit(this.x, this.y - 30, '+hunger', '#e2a33c');
    return true;
  }
}
