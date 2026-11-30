// Emberfield — a small WebAudio synth: every sound is made here, no files.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, type = 'sine', gain = 0.5, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.3, filterFreq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0);
  }

  step(tile) {
    if (!this.ctx) return;
    this.noise(0.08, 0.09, tile === 2 ? 900 : tile === 1 ? 620 : 1500);
  }

  chop() {
    this.noise(0.14, 0.3, 780);
    this.tone(180, 0.12, 'triangle', 0.22, 120);
  }

  pick() {
    this.tone(520, 0.1, 'triangle', 0.3, 780);
    this.tone(880, 0.09, 'sine', 0.18, 1180, 0.04);
  }

  eat() {
    this.tone(300, 0.12, 'sine', 0.3, 210);
    this.tone(420, 0.1, 'sine', 0.22, 320, 0.08);
  }

  hurt() {
    this.tone(160, 0.26, 'sawtooth', 0.3, 70);
    this.noise(0.2, 0.22, 500);
  }

  build(kind) {
    if (kind === 'campfire') {
      this.noise(0.3, 0.3, 700);
      this.tone(220, 0.4, 'sine', 0.24, 330);
    } else if (kind === 'wall') {
      this.noise(0.22, 0.34, 420);
      this.tone(120, 0.2, 'square', 0.16, 90);
    } else {
      this.noise(0.18, 0.26, 900);
      this.tone(340, 0.18, 'triangle', 0.2, 480);
    }
  }

  deny() {
    this.tone(200, 0.12, 'square', 0.16, 150);
  }

  howl() {
    this.tone(320, 0.9, 'sine', 0.16, 190);
    this.tone(480, 0.7, 'sine', 0.08, 300, 0.06);
  }

  hiss() {
    this.noise(0.35, 0.16, 2600);
  }

  scratch() {
    this.noise(0.16, 0.24, 1800);
  }

  crumble() {
    this.noise(0.5, 0.3, 380);
    this.tone(90, 0.4, 'square', 0.18, 60);
  }
}
