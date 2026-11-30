// Emberfield — keyboard and mouse. Keys move and pick builds, the cursor aims at a world point.

import { VIEW_W, VIEW_H, ZOOM } from './config.js';

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.keys = new Set();
    this.mouse = { sx: VIEW_W / 2, sy: VIEW_H / 2, wx: 0, wy: 0 };
    this.held = false;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const code = e.code;
      this.keys.add(code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
      game.audio?.unlock();
      if (code === 'KeyB') game.toggleBuild();
      else if (code === 'KeyE') game.player.eat(game);
      else if (code === 'KeyR' && game.player.dead) game.restart();
      else if (code === 'Escape' && game.buildOpen) game.toggleBuild(false);
      else if (code === 'Digit1') game.selectBuild(0);
      else if (code === 'Digit2') game.selectBuild(1);
      else if (code === 'Digit3') game.selectBuild(2);
      else if (code === 'Digit4') game.selectBuild(3);
      else if (code === 'Digit5') game.selectBuild(4);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.sx = ((e.clientX - r.left) / r.width) * VIEW_W;
      this.mouse.sy = ((e.clientY - r.top) / r.height) * VIEW_H;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      game.audio?.unlock();
      this.updateWorld();
      this.held = true;
      game.act(this.mouse.wx, this.mouse.wy);
    });

    window.addEventListener('mouseup', () => {
      this.held = false;
    });

    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      game.toggleBuild(false);
    });
  }

  updateWorld() {
    const cam = this.game.camera;
    this.mouse.wx = this.mouse.sx / ZOOM + cam.x;
    this.mouse.wy = this.mouse.sy / ZOOM + cam.y;
  }

  isDown(code) {
    return this.keys.has(code);
  }

  axisX() {
    return (
      (this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0) -
      (this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0)
    );
  }

  axisY() {
    return (
      (this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0) -
      (this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0)
    );
  }

  shift() {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
  }
}
