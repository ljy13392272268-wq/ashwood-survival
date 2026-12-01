// ASHWOOD — Survive the Night. Every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn + day + dusk + night) lasts this long, in seconds. */
export const DAY_LENGTH = 96;
/** Survive this many nights and the run is won (play may continue endlessly). */
export const NIGHTS_TO_WIN = 3;

export const PLAYER = {
  radius: 16,
  speed: 230,
  swingRange: 78,
  swingArc: 1.9,
  swingTime: 0.32,
  swingCooldown: 0.38,
  axeDamage: 12,
  chopDamage: 1,
  hurtCooldown: 0.9,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrain: 0.65, // hunger points per second while alive: a full run costs ~177, so food is not optional
  starveDamage: 4.0, // health per second while hunger is 0 (beats a campfire's heal)
  berryHunger: 26,
  meatHunger: 12,
  meatHealth: -6, // raw meat is risky food
  cookedHunger: 38,
  fireHeal: 2.5, // health per second resting by a lit campfire
  shelterHeal: 4.0, // health per second resting by a shelter: clearly the fastest rest, worth 8 wood + 4 fiber — but it does not scare wolves
  wolfBite: 9,
};

/** Spikes: damage per second inside the radius, the slow they inflict, and
 *  how many wolves one set kills (one kill burns one use, as the menu says). */
export const SPIKES = {
  dps: 80,
  radius: 40,
  slow: 0.4, // a wolf caught in spikes slows to 40%: even one that starts in the middle and walks straight out takes ~41 damage — a kill for a 36 HP wolf
  uses: 3,
};

/** Costs are [wood, stone, fiber]; desc is the one-line effect shown in the build menu.
 *  radius is the drawn half-width, and the build rules use it: a spot is too
 *  close to a node when it is within radius + 18 (canopy) + 2, and too close
 *  to another building when it is within the two radii + 2. */
export const BUILD = {
  campfire: { wood: 5, stone: 3, fiber: 0, name: 'Campfire', key: '1', radius: 26, desc: 'Heals 2.5/s · wolves keep away' },
  shelter: { wood: 8, stone: 0, fiber: 4, name: 'Shelter', key: '2', radius: 34, desc: 'Heals 4.0/s · fastest · no wolf fear' },
  spikes: { wood: 4, stone: 2, fiber: 0, name: 'Spikes', key: '3', radius: 40, desc: 'Kills 1 wolf per use · 3 uses' },
};

export const NODE = {
  treeHits: 4, // chops to fell a tree
  rockHits: 4,
  bushHits: 3, // picks to strip a berry bush
  grassHits: 2,
  treeWood: 2,
  rockStone: 2,
  bushBerry: 2,
  grassFiber: 2,
};

export const WOLF = {
  radius: 15,
  speed: 168,
  nightSpeed: 196,
  health: 36,
  biteCooldown: 1.1,
  spawnIntervalNight: 9,
  maxNight: 3,
  fireFear: 150, // wolves will not come closer to a lit fire than this
  meatDrop: 2,
};

export const PALETTE = {
  backdrop: '#0d1420',
  grassA: '#4a7a3f',
  grassB: '#3f6d37',
  grassC: '#557f46',
  dirt: '#8a6f4d',
  water: '#2e6f8e',
  waterEdge: '#7fb8cc',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#35802f',
  treeLeaf2: '#43913a',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#d43d4e',
  fiber: '#c9b458',
  fireCore: '#ffcf5c',
  fireMid: '#ff8a3c',
  fireOut: '#e5532f',
  player: '#e8b34a',
  playerDark: '#7a5a2a',
  playerCloak: '#6b4f24',
  wolf: '#7f858f',
  wolfDark: '#565c66',
  wolfEye: '#ffd34d',
  hudBg: 'rgba(12, 18, 28, 0.78)',
  hudBorder: 'rgba(255, 255, 255, 0.16)',
  text: '#f2ede0',
  muted: '#b9c0a8',
  danger: '#ff6b5e',
  good: '#8fd07a',
  gold: '#ffcf5c',
  night: '#070d26',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'ashwood.best';
