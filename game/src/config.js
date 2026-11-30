// Emberfield — tuning constants, palette, items and the build catalogue.
// Everything the other modules share lives here, so the game reads as one system.

export const TILE = 48;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const MAP_W = 76;
export const MAP_H = 58;
export const FIXED_DT = 1 / 60;
// The debug hook advances the whole day in 600 steps: 1 step = SIM_SCALE/60 s.
export const SIM_SCALE = 18;
// Camera zoom: close enough that the character reads in a shrunk screenshot.
export const ZOOM = 1.3;

export const CYCLE = { day: 90, dusk: 60, night: 60, dawn: 30 };
export const CYCLE_LEN = CYCLE.day + CYCLE.dusk + CYCLE.night + CYCLE.dawn;

export const PALETTE = {
  grass: '#2f6b3a',
  grassAlt: '#356f3f',
  grassDark: '#24522e',
  grassLit: '#4a8a52',
  dirt: '#6b4a2f',
  dirtAlt: '#755234',
  dirtDark: '#543a24',
  water: '#1b4256',
  waterDeep: '#123240',
  waterLight: '#2f7a92',
  rock: '#6a6f76',
  rockLight: '#8f959d',
  rockDark: '#454a51',
  flint: '#3a3f47',
  night: '#0a0f1e',
  ember: '#ff8a3d',
  emberHot: '#ffd08a',
  bark: '#4a3524',
  barkLight: '#5f4530',
  canopy: '#2b5c34',
  canopyLight: '#417d47',
  canopyDark: '#1d4326',
  berry: '#c8384f',
  berryDark: '#8e2436',
  cloak: '#33465c',
  cloakLight: '#46607a',
  hood: '#28374a',
  skin: '#c98f63',
  prowler: '#0e131c',
  prowlerEye: '#ffb24a',
  hudBg: 'rgba(11,17,25,0.68)',
  hudEdge: 'rgba(255,198,132,0.30)',
  ink: '#f4e7d3',
  hp: '#d6413f',
  hpDark: '#7d1f1e',
  food: '#e2a33c',
  foodDark: '#8a5d18'
};

export const ITEMS = {
  twig: { name: 'Twig', color: '#9a7442', light: '#bd9358' },
  berry: { name: 'Berry', color: '#c8384f', light: '#e2606f' },
  stone: { name: 'Stone', color: '#8b9199', light: '#b0b6bd' },
  flint: { name: 'Flint', color: '#3a3f47', light: '#6b727c' },
  torch: { name: 'Torch', color: '#ff8a3d', light: '#ffd08a' }
};

export const ITEM_ORDER = ['twig', 'berry', 'stone', 'flint', 'torch'];

// Five builds, keys 1..5. Each spends gathered material on a different answer
// to the night: light, a wall, a place to rest, a trap, a cheap lamp.
export const BUILDS = [
  {
    key: 'campfire',
    name: 'Campfire',
    cost: { twig: 6, stone: 5 },
    blurb: 'light and warmth, prowlers keep their distance',
    light: 300,
    warmth: 240
  },
  {
    key: 'wall',
    name: 'Wall',
    cost: { stone: 3, twig: 2 },
    blurb: 'blocks a prowler, it has to break through',
    solid: true,
    hp: 90
  },
  {
    key: 'shelter',
    name: 'Shelter',
    cost: { twig: 8, flint: 2 },
    blurb: 'rest here by day to mend',
    rest: true
  },
  {
    key: 'spike',
    name: 'Spike Trap',
    cost: { twig: 3, flint: 2 },
    blurb: 'hurts whatever steps on it',
    damage: 26
  },
  {
    key: 'torchpost',
    name: 'Torch Post',
    cost: { twig: 2, flint: 1 },
    blurb: 'a small light, no warmth',
    light: 165
  }
];

export const RATES = {
  walk: 152,
  sprint: 232,
  sprintStamina: 30,
  staminaRegen: 16,
  hungerPerSec: 0.30,
  starveDamagePerSec: 2.4,
  healPerSec: 0.55,
  eatHunger: 24,
  attackDamage: 15,
  attackRange: 92,
  attackCooldown: 0.42,
  gatherRange: 96,
  reach: 165
};

export const NODE_DEFS = {
  berry: { item: 'berry', amount: 3, regrow: 55, r: 27 },
  twig: { item: 'twig', amount: 4, regrow: 70, r: 23 },
  rock: { item: 'stone', amount: 4, regrow: 95, r: 27 },
  flint: { item: 'flint', amount: 2, regrow: 120, r: 21 }
};
