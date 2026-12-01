// The game's rules and state, with no drawing and no browser in it: the survivor,
// the island's trees, rocks, bushes and grass, campfires, shelters and spikes,
// the wolves, the day/night clock, health and hunger. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the small floating-text list.

import { BUILD, DAY_LENGTH, FIELD, NODE, NIGHTS_TO_WIN, PLAYER, SPIKES, STEP, VITALS, WOLF } from './config.js';
import { createRandom } from './random.js';

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;
export const KIND_GRASS = 3;

export const EVENT_PICKUP = 1;
export const EVENT_HIT = 2;
export const EVENT_WOLF_DIED = 4;
export const EVENT_BUILD = 8;
export const EVENT_DIED = 16;
export const EVENT_WON = 32;
export const EVENT_COOK = 64;

const POND = { x: 1080, y: 110, r: 88 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function phaseOf(clock) {
  const f = clock / DAY_LENGTH;
  if (f < 0.1) return 'dawn';
  if (f < 0.55) return 'day';
  if (f < 0.68) return 'dusk';
  return 'night';
}

export function createWorld(random) {
  // The island layout comes from this stream. reset(seed) re-seeds it, so the
  // same seed always gives the same island — the title backdrop and the game
  // that starts from it are one island, not two.
  let rng = random;
  const player = { x: 640, y: 420, angle: -Math.PI / 2, hurt: 0, swing: 0, swingCd: 0 };
  const nodes = [];
  const structures = [];
  const wolves = [];
  for (let i = 0; i < 4; i += 1) wolves.push({ active: false, x: 0, y: 0, hp: 0, bite: 0, brave: false });
  const floats = [];
  const inv = { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, cooked: 0 };
  const state = {
    player, nodes, structures, wolves, floats, inv,
    health: VITALS.healthMax, hunger: VITALS.hungerMax,
    clock: DAY_LENGTH * 0.04, day: 1, nights: 0,
    score: 0, gathered: 0, slain: 0, built: 0, cooked: 0,
    won: false, over: false, muted: false,
    wolfTimer: 6, dayWolfSpawned: false, braveSpawned: false,
  };

  function scatter(count, kind, hits, minX, maxX, minY, maxY) {
    for (let n = 0; n < count; n += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 20; tries += 1) {
        x = minX + rng() * (maxX - minX);
        y = minY + rng() * (maxY - minY);
        if (dist(x, y, 640, 420) > 90 && dist(x, y, POND.x, POND.y) > POND.r + 40) break;
      }
      nodes.push({ kind, x, y, hits, maxHits: hits, active: true, wobble: rng() * Math.PI * 2 });
    }
  }

  /**
   * Fresh run. With a seed, the island is re-scattered from that seed, so the
   * same seed always gives the same island; without one the stream continues
   * and the next island is a new one.
   */
  function reset(seed) {
    if (seed !== undefined) rng = createRandom(seed);
    player.x = 640;
    player.y = 420;
    player.angle = -Math.PI / 2;
    player.hurt = 0;
    player.swing = 0;
    player.swingCd = 0;
    nodes.length = 0;
    structures.length = 0;
    for (const w of wolves) { w.active = false; w.brave = false; }
    floats.length = 0;
    inv.wood = 0; inv.stone = 0; inv.berry = 0; inv.fiber = 0; inv.meat = 0; inv.cooked = 0;
    state.health = VITALS.healthMax;
    state.hunger = VITALS.hungerMax;
    state.clock = DAY_LENGTH * 0.04;
    state.day = 1;
    state.nights = 0;
    state.score = 0;
    state.gathered = 0;
    state.slain = 0;
    state.built = 0;
    state.cooked = 0;
    state.won = false;
    state.over = false;
    state.wolfTimer = 6;
    state.dayWolfSpawned = false;
    state.braveSpawned = false;
    scatter(9, KIND_TREE, NODE.treeHits, 60, 1220, 90, 650);
    scatter(6, KIND_ROCK, NODE.rockHits, 60, 1220, 90, 650);
    scatter(6, KIND_BUSH, NODE.bushHits, 60, 1220, 90, 650);
    scatter(6, KIND_GRASS, NODE.grassHits, 60, 1220, 90, 650);
  }

  function addFloat(x, y, text, color) {
    if (floats.length > 24) floats.shift();
    floats.push({ x, y, text, color, life: 1.1 });
  }

  function nearStructure(kind, range) {
    for (const s of structures) {
      if (s.kind === kind && dist(player.x, player.y, s.x, s.y) < range) return s;
    }
    return null;
  }

  function yieldOf(kind) {
    if (kind === KIND_TREE) return ['wood', NODE.treeWood, '+2 Wood'];
    if (kind === KIND_ROCK) return ['stone', NODE.rockStone, '+2 Stone'];
    if (kind === KIND_BUSH) return ['berry', NODE.bushBerry, '+2 Berries'];
    return ['fiber', NODE.grassFiber, '+2 Fiber'];
  }

  function chop(node) {
    node.hits -= 1;
    node.wobble += 0.6;
    if (node.hits > 0) return EVENT_PICKUP;
    node.active = false;
    const [key, amount, label] = yieldOf(node.kind);
    inv[key] += amount;
    state.gathered += amount;
    state.score += amount;
    addFloat(node.x, node.y - 24, label, '#ffe9a8');
    return EVENT_PICKUP;
  }

  /** Angle difference, always in [0, PI]. */
  function angleDiff(a, b) {
    let d = Math.abs(a - b);
    if (d > Math.PI) d = Math.PI * 2 - d;
    return d;
  }

  function swingAxe() {
    if (player.swingCd > 0) return 0;
    player.swing = PLAYER.swingTime;
    player.swingCd = PLAYER.swingCooldown;
    const reach = PLAYER.swingRange + 26;
    // The axe hits what it is aimed at: the closest wolf or node inside the
    // swing arc, never a nearer thing off to the side.
    let wolf = null;
    let bestD = reach;
    for (const w of wolves) {
      if (!w.active) continue;
      const d = dist(player.x, player.y, w.x, w.y);
      const ang = Math.atan2(w.y - player.y, w.x - player.x);
      if (d < bestD && angleDiff(ang, player.angle) < PLAYER.swingArc) { bestD = d; wolf = w; }
    }
    if (wolf) {
      wolf.hp -= PLAYER.axeDamage;
      addFloat(wolf.x, wolf.y - 22, `-${PLAYER.axeDamage}`, '#ff8a7a');
      if (wolf.hp <= 0) {
        wolf.active = false;
        state.slain += 1;
        state.score += 25;
        inv.meat += WOLF.meatDrop;
        addFloat(wolf.x, wolf.y - 40, `+${WOLF.meatDrop} Meat`, '#ffb08a');
        return EVENT_WOLF_DIED;
      }
      return EVENT_HIT;
    }
    let node = null;
    bestD = reach;
    for (const n of nodes) {
      if (!n.active) continue;
      const d = dist(player.x, player.y, n.x, n.y);
      const ang = Math.atan2(n.y - player.y, n.x - player.x);
      if (d < bestD && angleDiff(ang, player.angle) < PLAYER.swingArc) { bestD = d; node = n; }
    }
    if (node) return chop(node);
    return 0;
  }

  function tryBuild(kind) {
    const cost = BUILD[kind];
    if (inv.wood < cost.wood || inv.stone < cost.stone || inv.fiber < cost.fiber) {
      addFloat(player.x, player.y - 30, 'Not enough materials', '#ff8a7a');
      return 0;
    }
    const bx = player.x + Math.cos(player.angle) * 52;
    const by = player.y + Math.sin(player.angle) * 52;
    if (bx < 50 || bx > FIELD.width - 50 || by < 70 || by > FIELD.height - 40) return 0;
    if (dist(bx, by, POND.x, POND.y) < POND.r + 30) return 0;
    // No building on top of a tree, rock, bush, grass tuft or another building.
    // The limits are the drawn sizes, not guesses: each kind uses its own
    // radius — campfire 26, shelter 34, spikes 40 — so a spot is too close to
    // a node at radius + 18 (canopy) + 2, and too close to another building at
    // the two radii + 2, or the edges visibly overlap.
    for (const n of nodes) {
      if (n.active && dist(bx, by, n.x, n.y) < BUILD[kind].radius + 20) {
        addFloat(player.x, player.y - 30, 'Too close to build here', '#ff8a7a');
        return 0;
      }
    }
    for (const s of structures) {
      if (dist(bx, by, s.x, s.y) < BUILD[kind].radius + BUILD[s.kind].radius + 2) {
        addFloat(player.x, player.y - 30, 'Too close to build here', '#ff8a7a');
        return 0;
      }
    }
    inv.wood -= cost.wood;
    inv.stone -= cost.stone;
    inv.fiber -= cost.fiber;
    structures.push({ kind, x: bx, y: by, ...(kind === 'spikes' ? { uses: SPIKES.uses } : {}) });
    state.built += 1;
    state.score += 20;
    addFloat(bx, by - 26, `${cost.name} built!`, '#8fd07a');
    return EVENT_BUILD;
  }

  function spawnWolf(brave) {
    for (const w of wolves) {
      if (w.active) continue;
      const edge = rng() < 0.5 ? 0 : 1;
      w.x = edge === 0 ? 40 + rng() * 200 : FIELD.width - 240 + rng() * 200;
      w.y = 90 + rng() * (FIELD.height - 180);
      w.hp = WOLF.health;
      w.bite = 0;
      w.brave = !!brave;
      w.active = true;
      return true;
    }
    return false;
  }

  function dawn() {
    state.day += 1;
    state.nights += 1;
    for (const n of nodes) { n.active = true; n.hits = n.maxHits; }
    for (const w of wolves) w.active = false;
    state.dayWolfSpawned = false;
    state.braveSpawned = false;
    state.wolfTimer = 8;
    addFloat(player.x, player.y - 34, `Day ${state.day} — you survived the night!`, '#8fd07a');
    if (state.nights >= NIGHTS_TO_WIN && !state.won) {
      state.won = true;
      return EVENT_WON;
    }
    return 0;
  }

  /**
   * One fixed step. `move` is a normalised {x, y}; `aim` is the mouse angle;
   * `swing` is true on a click/E press; `actions` are the ACTION_* flags.
   * With `idle` set (the title screen's backdrop) only the clock advances:
   * nothing starves, nothing hunts, nothing scores.
   */
  function step(dt, move, aim, swing, actions, idle) {
    if (state.over) return 0;
    if (idle) {
      state.clock += dt;
      if (state.clock >= DAY_LENGTH) state.clock -= DAY_LENGTH;
      return 0;
    }
    let events = 0;
    const phase = phaseOf(state.clock);

    // --- clock ---
    state.clock += dt;
    if (state.clock >= DAY_LENGTH) {
      state.clock -= DAY_LENGTH;
      events |= dawn();
    }
    if (phase === 'day' && state.day >= 2 && !state.dayWolfSpawned && state.clock > DAY_LENGTH * 0.4) {
      state.dayWolfSpawned = true;
      spawnWolf();
    }

    // --- movement ---
    player.angle = aim;
    const nx = player.x + move.x * PLAYER.speed * dt;
    const ny = player.y + move.y * PLAYER.speed * dt;
    player.x = Math.min(FIELD.width - 24, Math.max(24, nx));
    player.y = Math.min(FIELD.height - 24, Math.max(64, ny));
    if (dist(player.x, player.y, POND.x, POND.y) < POND.r + PLAYER.radius) {
      const a = Math.atan2(player.y - POND.y, player.x - POND.x);
      player.x = POND.x + Math.cos(a) * (POND.r + PLAYER.radius);
      player.y = POND.y + Math.sin(a) * (POND.r + PLAYER.radius);
    }
    for (const n of nodes) {
      if (!n.active) continue;
      const d = dist(player.x, player.y, n.x, n.y);
      const min = PLAYER.radius + 18;
      if (d < min && d > 0.01) {
        player.x = n.x + ((player.x - n.x) / d) * min;
        player.y = n.y + ((player.y - n.y) / d) * min;
      }
    }
    // Buildings are solid too: the survivor cannot stand inside a campfire or
    // a shelter (radius + player 16: fire 42, shelter 50). Spikes are low and walkable.
    for (const s of structures) {
      if (s.kind === 'spikes') continue;
      const d = dist(player.x, player.y, s.x, s.y);
      const min = PLAYER.radius + BUILD[s.kind].radius;
      if (d < min && d > 0.01) {
        player.x = s.x + ((player.x - s.x) / d) * min;
        player.y = s.y + ((player.y - s.y) / d) * min;
      }
    }
    if (player.hurt > 0) player.hurt -= dt;
    if (player.swing > 0) player.swing -= dt;
    if (player.swingCd > 0) player.swingCd -= dt;

    // --- actions ---
    if (swing) events |= swingAxe();
    if (actions & 4) {
      if (inv.berry > 0) {
        inv.berry -= 1;
        state.hunger = Math.min(VITALS.hungerMax, state.hunger + VITALS.berryHunger);
        addFloat(player.x, player.y - 30, '+26 Hunger', '#8fd07a');
      }
    }
    if (actions & 8) {
      if (inv.cooked > 0) {
        inv.cooked -= 1;
        state.hunger = Math.min(VITALS.hungerMax, state.hunger + VITALS.cookedHunger);
        addFloat(player.x, player.y - 30, '+38 Hunger', '#8fd07a');
      } else if (inv.meat > 0) {
        inv.meat -= 1;
        state.hunger = Math.min(VITALS.hungerMax, state.hunger + VITALS.meatHunger);
        state.health = Math.max(1, state.health + VITALS.meatHealth);
        addFloat(player.x, player.y - 30, 'Raw meat… -6 HP', '#ff8a7a');
      }
    }
    if (actions & 16) events |= tryBuild('campfire');
    if (actions & 32) events |= tryBuild('shelter');
    if (actions & 64) events |= tryBuild('spikes');
    if (actions & 128) {
      const fire = nearStructure('campfire', 110);
      if (fire && inv.meat > 0) {
        inv.meat -= 1;
        inv.cooked += 1;
        state.cooked += 1;
        state.score += 5;
        addFloat(fire.x, fire.y - 30, 'Cooked +1', '#ffe9a8');
        events |= EVENT_COOK;
      }
    }
    if (actions & 256) state.muted = !state.muted;

    // --- hunger / health ---
    state.hunger = Math.max(0, state.hunger - VITALS.hungerDrain * dt);
    if (state.hunger <= 0) state.health -= VITALS.starveDamage * dt;
    // Rest heals, but it does not stack: standing between a fire and a shelter
    // heals at the faster of the two rates, never both. (Stacking to 5.5/s let
    // a player stand still through every night without ever swinging an axe.)
    const fireNear = nearStructure('campfire', 130);
    const shelterNear = nearStructure('shelter', 120);
    const heal = Math.max(fireNear ? VITALS.fireHeal : 0, shelterNear ? VITALS.shelterHeal : 0);
    if (heal > 0) state.health = Math.min(VITALS.healthMax, state.health + heal * dt);

    // --- wolves ---
    const night = phase === 'night' || phase === 'dusk';
    if (night) {
      state.wolfTimer -= dt;
      const active = wolves.filter((w) => w.active).length;
      if (state.wolfTimer <= 0 && active < WOLF.maxNight) {
        // From the second night on, the first wolf of the night is brave: it
        // charges straight through campfire light, so a fire is no longer a
        // place to stand still and win.
        const brave = state.nights >= 1 && !state.braveSpawned;
        if (brave) state.braveSpawned = true;
        spawnWolf(brave);
        state.wolfTimer = WOLF.spawnIntervalNight;
      }
    }
    for (const w of wolves) {
      if (!w.active) continue;
      if (w.bite > 0) w.bite -= dt;
      const d = dist(w.x, w.y, player.x, player.y);
      const fire = nearStructure('campfire', WOLF.fireFear + 40);
      let tx = player.x;
      let ty = player.y;
      if (fire && !w.brave && d < WOLF.fireFear + 60) {
        // Wolves circle a lit campfire instead of charging through it.
        const a = Math.atan2(w.y - fire.y, w.x - fire.x);
        tx = fire.x + Math.cos(a) * (WOLF.fireFear + 30);
        ty = fire.y + Math.sin(a) * (WOLF.fireFear + 30);
      }
      // Spikes: 80 damage a second inside 40 px, and a wolf caught in them
      // slows to 40%, so even one that starts in the middle and walks straight
      // out takes ~41 damage — a kill for a 36 HP wolf. One wolf killed burns
      // one of the 3 uses (3 uses = 3 wolves, as the menu says), then the
      // spikes break. A set with no uses left stops hurting in the same step,
      // so a fourth wolf piling in on the same instant survives with real
      // health — it is the spent spikes that save it, not a sliver of HP.
      // The death check uses a 1e-6 epsilon: 80 * dt is not exact in binary,
      // so a lethal dose can leave hp at +8e-15 instead of 0, and a wolf
      // left on that sliver would keep biting at full strength (R4).
      let slowed = false;
      for (const s of structures) {
        if (s.kind === 'spikes' && s.uses > 0 && dist(w.x, w.y, s.x, s.y) < SPIKES.radius) {
          slowed = true;
          w.hp -= SPIKES.dps * dt;
          if (w.hp <= 1e-6) {
            w.active = false;
            state.slain += 1;
            state.score += 25;
            inv.meat += WOLF.meatDrop;
            events |= EVENT_WOLF_DIED;
            s.uses -= 1;
            if (s.uses <= 0) s.spent = true;
          }
        }
      }
      if (!w.active) continue;
      let speed = night ? WOLF.nightSpeed : WOLF.speed;
      if (slowed) speed *= SPIKES.slow;
      const dx = tx - w.x;
      const dy = ty - w.y;
      const len = Math.hypot(dx, dy) || 1;
      w.x += (dx / len) * speed * dt;
      w.y += (dy / len) * speed * dt;
      if (dist(w.x, w.y, player.x, player.y) < PLAYER.radius + WOLF.radius - 4 && w.bite <= 0 && player.hurt <= 0) {
        state.health -= VITALS.wolfBite;
        player.hurt = PLAYER.hurtCooldown;
        w.bite = WOLF.biteCooldown;
        addFloat(player.x, player.y - 30, `-${VITALS.wolfBite} HP`, '#ff6b5e');
        events |= EVENT_HIT;
      }
    }
    // Spikes that spent their 3 uses break apart.
    for (let i = structures.length - 1; i >= 0; i -= 1) {
      if (structures[i].spent) {
        addFloat(structures[i].x, structures[i].y - 26, 'Spikes broke', '#ff8a7a');
        structures.splice(i, 1);
      }
    }

    // --- floating text ---
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      floats[i].life -= dt;
      floats[i].y -= 22 * dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }

    // --- death ---
    if (state.health <= 0) {
      state.health = 0;
      state.over = true;
      events |= EVENT_DIED;
    }
    return events;
  }

  reset();
  return { state, reset, step, spawnWolf, pond: POND };
}

export { STEP };
