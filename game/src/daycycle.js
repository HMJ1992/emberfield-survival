// Emberfield — the clock: day, dusk, night, dawn; ambient darkness and colour grade.
// The world only asks this module what time it is and how dark the air is.

import { CYCLE, CYCLE_LEN } from './config.js';

export const PHASES = [
  { key: 'day', label: 'Day', from: 0, to: CYCLE.day },
  { key: 'dusk', label: 'Dusk', from: CYCLE.day, to: CYCLE.day + CYCLE.dusk },
  { key: 'night', label: 'Night', from: CYCLE.day + CYCLE.dusk, to: CYCLE.day + CYCLE.dusk + CYCLE.night },
  { key: 'dawn', label: 'Dawn', from: CYCLE.day + CYCLE.dusk + CYCLE.night, to: CYCLE_LEN }
];

export function wrapTime(t) {
  return ((t % CYCLE_LEN) + CYCLE_LEN) % CYCLE_LEN;
}

export function phaseAt(t) {
  const u = wrapTime(t);
  for (const p of PHASES) if (u >= p.from && u < p.to) return p.key;
  return 'day';
}

export function phaseInfoAt(t) {
  const u = wrapTime(t);
  for (const p of PHASES) {
    if (u >= p.from && u < p.to) {
      return { key: p.key, label: p.label, u, progress: (u - p.from) / (p.to - p.from) };
    }
  }
  return { key: 'day', label: 'Day', u, progress: 0 };
}

export function updateClock(world, dt) {
  const before = world.time;
  world.time = before + dt;
  const dayBefore = Math.floor(before / CYCLE_LEN);
  const dayAfter = Math.floor(world.time / CYCLE_LEN);
  if (dayAfter > dayBefore) world.day += dayAfter - dayBefore;
  world.phase = phaseAt(world.time);
  world.phaseInfo = phaseInfoAt(world.time);
}

// Darkness and colour grade, as keyframes over the 240 s cycle and interpolated.
const KEYS = [
  { u: 0, dark: 0.0, r: 255, g: 242, b: 208, a: 0.05, warm: 0.03 },
  { u: 55, dark: 0.0, r: 255, g: 238, b: 200, a: 0.07, warm: 0.05 },
  { u: 88, dark: 0.14, r: 255, g: 194, b: 138, a: 0.26, warm: 0.10 },
  { u: 112, dark: 0.44, r: 236, g: 128, b: 90, a: 0.38, warm: 0.13 },
  { u: 148, dark: 0.78, r: 96, g: 100, b: 164, a: 0.36, warm: 0.02 },
  { u: 172, dark: 0.84, r: 62, g: 82, b: 154, a: 0.32, warm: 0.0 },
  { u: 206, dark: 0.78, r: 70, g: 88, b: 156, a: 0.30, warm: 0.02 },
  { u: 214, dark: 0.38, r: 255, g: 132, b: 108, a: 0.52, warm: 0.20 },
  { u: 228, dark: 0.10, r: 255, g: 176, b: 138, a: 0.34, warm: 0.15 },
  { u: 240, dark: 0.0, r: 255, g: 242, b: 208, a: 0.05, warm: 0.03 }
];

export function ambientAt(t) {
  const u = wrapTime(t);
  let i = 0;
  for (let k = 0; k < KEYS.length - 1; k++) if (u >= KEYS[k].u && u <= KEYS[k + 1].u) { i = k; break; }
  const a = KEYS[i];
  const b = KEYS[i + 1] ?? KEYS[0];
  const span = (b.u === a.u ? 1 : b.u - a.u);
  const f = Math.max(0, Math.min(1, (u - a.u) / span));
  const mix = (x, y) => x + (y - x) * f;
  return {
    dark: mix(a.dark, b.dark),
    r: Math.round(mix(a.r, b.r)),
    g: Math.round(mix(a.g, b.g)),
    b: Math.round(mix(a.b, b.b)),
    alpha: mix(a.a, b.a),
    warm: mix(a.warm ?? 0, b.warm ?? 0)
  };
}

export function isNight(world) {
  return world.phase === 'night';
}

// Dusk after the sun is well down already behaves like night for spawning.
export function dangerLevel(world) {
  const info = world.phaseInfo ?? phaseInfoAt(world.time);
  if (info.key === 'night') return 1;
  if (info.key === 'dusk') return info.progress > 0.62 ? 0.6 : 0.1;
  if (info.key === 'dawn') return 0.25 * (1 - info.progress);
  return 0;
}

export function clockText(world) {
  const info = world.phaseInfo ?? phaseInfoAt(world.time);
  return `${info.label}`;
}
