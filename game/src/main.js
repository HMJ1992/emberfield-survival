// Emberfield — the loop that wires everything together, and the debug hook the checks use.

import { VIEW_W, VIEW_H, FIXED_DT, SIM_SCALE, TILE, RATES, BUILDS, ZOOM } from './config.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Renderer } from './render.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { ThreatDirector } from './threat.js';
import { place, placeReason, buildAt } from './build.js';
import { applyShot } from './shots.js';

export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.seed = opts.seed ?? 1;
    this.world = new World(this.seed);
    const spawn = this.findSpawn();
    this.player = new Player(spawn.x, spawn.y);
    this.threat = new ThreatDirector();
    this.renderer = new Renderer(canvas);
    this.hud = new Hud(this.world);
    this.audio = new Audio();
    this.camera = { x: 0, y: 0 };
    this.cursor = { sx: VIEW_W / 2, sy: VIEW_H / 2, wx: spawn.x, wy: spawn.y };
    this.particles = [];
    this.time = 0;
    this.shake = 0;
    this.buildOpen = false;
    this.toastText = '';
    this.toastTimer = 0;
    this.shotMode = null;
    this.input = new Input(canvas, this);
    this.acc = 0;
    this.last = 0;
    this.snapCamera();
  }

  findSpawn() {
    const w = this.world;
    const cx = Math.floor(w.w / 2);
    const cy = Math.floor(w.h / 2);
    for (let r = 0; r < 12; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (w.tileAt(tx, ty) === 0 && !w.structureAt(tx, ty)) {
            return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
          }
        }
      }
    }
    return { x: cx * TILE, y: cy * TILE };
  }

  snapCamera() {
    const maxX = this.world.w * TILE - VIEW_W / ZOOM;
    const maxY = this.world.h * TILE - VIEW_H / ZOOM;
    this.camera.x = Math.max(0, Math.min(maxX, this.player.x - VIEW_W / ZOOM / 2));
    this.camera.y = Math.max(0, Math.min(maxY, this.player.y - VIEW_H / ZOOM / 2));
  }

  updateCamera(dt) {
    const maxX = this.world.w * TILE - VIEW_W / ZOOM;
    const maxY = this.world.h * TILE - VIEW_H / ZOOM;
    const tx = Math.max(0, Math.min(maxX, this.player.x - VIEW_W / ZOOM / 2));
    const ty = Math.max(0, Math.min(maxY, this.player.y - VIEW_H / ZOOM / 2));
    const k = Math.min(1, dt * 7);
    this.camera.x += (tx - this.camera.x) * k;
    this.camera.y += (ty - this.camera.y) * k;
  }

  update(dt) {
    let left = dt;
    let guard = 0;
    while (left > 0.0001 && guard < 12) {
      const step = Math.min(left, 0.05);
      this.step(step);
      left -= step;
      guard++;
    }
  }

  step(dt) {
    this.time += dt;
    this.world.update(dt);
    this.player.update(dt, this);
    this.threat.update(dt, this);
    this.updateCamera(dt);
    this.input.updateWorld();
    this.cursor.sx = this.input.mouse.sx;
    this.cursor.sy = this.input.mouse.sy;
    this.cursor.wx = this.cursor.sx + this.camera.x;
    this.cursor.wy = this.cursor.sy + this.camera.y;
    this.shake = Math.max(0, this.shake - dt * 22);
    this.toastTimer = Math.max(0, this.toastTimer - dt);

    for (const q of this.particles) {
      q.life -= dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.kind !== 'text') {
        q.vy += (q.gravity ?? 0) * dt;
        q.vx *= 0.98;
      }
    }
    this.particles = this.particles.filter((q) => q.life > 0);
  }

  render() {
    this.renderer.draw(this);
    this.hud.draw(this.renderer.ctx, this);
  }

  start() {
    const loop = (now) => {
      if (!this.last) this.last = now;
      let dt = (now - this.last) / 1000;
      this.last = now;
      if (!Number.isFinite(dt) || dt < 0) dt = 0;
      dt = Math.min(0.1, dt);
      this.acc += dt;
      let guard = 0;
      while (this.acc >= FIXED_DT && guard < 8) {
        this.update(FIXED_DT);
        this.acc -= FIXED_DT;
        guard++;
      }
      if (guard >= 8) this.acc = 0;
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  act(wx, wy) {
    if (this.player.dead) {
      this.restart();
      return;
    }
    if (this.buildOpen) {
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      place(this, tx, ty);
      return;
    }
    const p = this.player;
    const target = this.threat.pickAt(wx, wy, 52);
    if (target && Math.hypot(target.x - p.x, target.y - p.y) < RATES.attackRange && p.attackCooldown <= 0) {
      p.attackCooldown = RATES.attackCooldown;
      p.swing = 1;
      p.aim = Math.atan2(wy - p.y, wx - p.x);
      p.face = wx >= p.x ? 1 : -1;
      target.hit(RATES.attackDamage, this);
      this.audio.chop();
      this.spawnHit(target.x, target.y - 20, `-${RATES.attackDamage}`, '#ffd08a');
      this.shake = Math.min(9, this.shake + 3);
      return;
    }
    const node = this.world.nodeNear(wx, wy, 46);
    if (node && Math.hypot(node.x - p.x, node.y - p.y) < RATES.gatherRange) {
      if (node.amount <= 0) {
        this.toast('stripped bare — it grows back');
        return;
      }
      p.swing = 1;
      p.attackCooldown = 0.26;
      p.face = node.x >= p.x ? 1 : -1;
      this.world.harvest(node, this);
      return;
    }
    if (node) {
      this.toast('step closer');
    }
  }

  onGather(node, item) {
    const map = { berry: '#c8384f', twig: '#a9834e', stone: '#b0b6bd', flint: '#8fa2b8' };
    this.audio.pick();
    this.spawnHit(node.x, node.y - 26, `+1 ${item}`, map[item] ?? '#f4e7d3');
    for (let i = 0; i < 5; i++) {
      this.particles.push({
        x: node.x,
        y: node.y - 10,
        vx: (Math.random() - 0.5) * 70,
        vy: -40 - Math.random() * 50,
        gravity: 130,
        life: 0.5,
        maxLife: 0.5,
        size: 2.2,
        color: map[item] ?? '#f4e7d3',
        kind: 'dot'
      });
    }
  }

  onProwlerDown(p) {
    this.audio.crumble();
    this.spawnHit(p.x, p.y - 24, 'down', '#ffd08a');
    this.shake = Math.min(12, this.shake + 6);
  }

  onDeath() {
    this.audio.crumble();
    this.shake = 12;
  }

  spawnHit(x, y, text, color) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: -26,
      life: 0.95,
      maxLife: 0.95,
      size: 15,
      color,
      kind: 'text',
      text
    });
  }

  spawnPuff(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 20 + Math.random() * 80;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 20,
        gravity: 40,
        life: 0.6 + Math.random() * 0.4,
        maxLife: 1,
        size: 2 + Math.random() * 3,
        color,
        kind: 'dot'
      });
    }
  }

  toast(text) {
    this.toastText = text;
    this.toastTimer = 1.9;
  }

  toggleBuild(force) {
    this.buildOpen = force ?? !this.buildOpen;
  }

  selectBuild(i) {
    this.player.selectedBuild = Math.max(0, Math.min(BUILDS.length - 1, i));
    if (!this.buildOpen) this.toast(`${BUILDS[this.player.selectedBuild].name} ready — click a tile`);
  }

  buildReason(tx, ty) {
    return placeReason(this, tx, ty, buildAt(this.player.selectedBuild));
  }

  restart() {
    this.player.dead = false;
    this.player.hp = this.player.maxHp;
    this.player.hunger = this.player.maxHunger;
    this.player.stamina = this.player.maxStamina;
    this.player.invuln = 1.4;
    const spawn = this.findSpawn();
    this.player.x = spawn.x;
    this.player.y = spawn.y;
    this.threat.reset();
    this.world.time = 0;
    this.world.day = 1;
    this.snapCamera();
    this.toast('the ember catches again');
  }

  // Headless hook: run `steps` frames of the fixed step, fast-forwarded so a check can
  // span a whole day in 600 steps (1 step = SIM_SCALE/60 s of game time).
  simulate(steps = 600, scale = SIM_SCALE) {
    const n = Math.max(0, Math.floor(steps));
    for (let i = 0; i < n; i++) this.update(FIXED_DT * scale);
    return {
      hp: Math.round(this.player.hp * 10) / 10,
      hunger: Math.round(this.player.hunger * 10) / 10,
      phase: this.world.phase,
      day: this.world.day,
      time: Math.round(this.world.time * 10) / 10,
      prowlers: this.threat.prowlers.length,
      built: this.world.structures.length
    };
  }
}

const canvas = document.getElementById('game');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 1) || 1;
const game = new Game(canvas, { seed });
const shot = params.get('shot');
if (shot) applyShot(game, shot);
game.start();
window.__emberfield = {
  world: game.world,
  player: game.player,
  game,
  simulate: (steps, scale) => game.simulate(steps, scale),
  scene: (name) => applyShot(game, name)
};
const boot = document.getElementById('boot');
if (boot) boot.remove();
