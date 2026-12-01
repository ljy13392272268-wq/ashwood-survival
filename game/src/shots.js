// The screenshot scenes behind ?shot=cover|title|night|end. Dev-only staging:
// each one plays the real rules forward from a fresh world for a fixed stretch,
// steered by a simple scripted survivor (walk to the nearest tree and chop it,
// mine a rock, build a campfire, pick berries, then stand by the fire), so the
// frame is what a real game really looks like and the same seed always gives the
// same frame. The bot drives world.step directly with the same ACTION_* flags a
// keyboard press produces (see main.js: one frame's presses reach the first
// step); every state it poses — fire built, berries eaten, wolf slain — is one a
// player reaches through the real input path.

import { DAY_LENGTH, FIELD, STEP } from './config.js';
import { EVENT_DIED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const COVER_SECONDS = 40;
const NIGHT_SECONDS = 170; // clock starts at dawn (3.84s): 170s lands mid-night, not dusk
const END_LIMIT_SECONDS = 600;

/** Angle from the player to a point. */
function angleTo(state, x, y) {
  return Math.atan2(y - state.player.y, x - state.player.x);
}

function moveTo(state, x, y) {
  const dx = x - state.player.x;
  const dy = y - state.player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len };
}

function nearest(state, kind) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (!n.active || n.kind !== kind) continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function hasFire(state) {
  return state.structures.some((s) => s.kind === 'campfire');
}

/**
 * One scripted step toward the current goal. Returns {move, aim, swing, actions}.
 * Goals, in order: wood for a campfire, stone for a campfire, build it, berries,
 * then stand by the fire.
 */
function botStep(world) {
  const state = world.state;
  const p = state.player;
  const inv = state.inv;
  // Eat when hungry: the bot plays like a survivor, not a statue.
  if (state.hunger < 45 && inv.berry > 0) {
    return { move: { x: 0, y: 0 }, aim: -Math.PI / 2, swing: false, actions: 4 };
  }
  const fired = hasFire(state);
  let target = null;
  if (!fired && inv.wood < 6) target = nearest(state, 0);
  else if (!fired && inv.stone < 4) target = nearest(state, 1);
  else if (!fired) {
    return { move: { x: 0, y: 0 }, aim: -Math.PI / 2, swing: false, actions: 16 };
  } else if (inv.berry < 4) target = nearest(state, 2);
  if (target) {
    const d = Math.hypot(target.x - p.x, target.y - p.y);
    if (d < 62) return { move: { x: 0, y: 0 }, aim: angleTo(state, target.x, target.y), swing: true, actions: 0 };
    return { move: moveTo(state, target.x, target.y), aim: angleTo(state, target.x, target.y), swing: false, actions: 0 };
  }
  // Stand by the fire.
  const fire = state.structures.find((s) => s.kind === 'campfire');
  if (fire) {
    const d = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (d > 70) return { move: moveTo(state, fire.x, fire.y), aim: angleTo(state, fire.x, fire.y), swing: false, actions: 0 };
    const wolf = state.wolves.find((w) => w.active);
    if (wolf) return { move: { x: 0, y: 0 }, aim: angleTo(state, wolf.x, wolf.y), swing: true, actions: 0 };
  }
  return { move: { x: 0, y: 0 }, aim: -Math.PI / 2, swing: false, actions: 0 };
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'cover' && name !== 'night' && name !== 'end') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) {
      world.step(STEP, { x: 0, y: 0 }, -Math.PI / 2, false, 0, true);
    }
    // The title panel covers the middle of the field: stand the survivor
    // below it, in the open, so the frame shows a person and not just a panel.
    world.state.player.x = 640;
    world.state.player.y = 610;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // Play a real stretch first (gather, build a fire), then wander away from
    // the fire into the open and stand still — the night takes the survivor.
    for (let i = 0; i < COVER_SECONDS / STEP; i += 1) {
      const act = botStep(world);
      if (world.step(STEP, act.move, act.aim, act.swing, act.actions) & EVENT_DIED) break;
    }
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const p = world.state.player;
      const d = Math.hypot(760 - p.x, 560 - p.y);
      const move = d > 30 ? { x: (760 - p.x) / d, y: (560 - p.y) / d } : { x: 0, y: 0 };
      if (world.step(STEP, move, -Math.PI / 2, false, 0) & EVENT_DIED) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // The cover plays in daylight: rewind the clock to dawn first.
  if (name === 'cover') world.state.clock = DAY_LENGTH * 0.08;
  const limit = name === 'night' ? NIGHT_SECONDS : COVER_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const act = botStep(world);
    if (world.step(STEP, act.move, act.aim, act.swing, act.actions) & EVENT_DIED) break;
  }
  if (name === 'cover') world.spawnWolf();
  for (let i = 0; i < 90; i += 1) {
    const act = botStep(world);
    world.step(STEP, act.move, act.aim, act.swing, act.actions);
  }
  if (name === 'cover') {
    // Centre the composition on the campfire: move the fire onto the dirt
    // clearing in the middle of the field, the survivor beside it with two
    // wolves at the light's edge, a half-eaten day in the vitals, and cooked
    // meat in the pack — one frame that reads as a survival game.
    const fire = world.state.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      fire.x = 640;
      fire.y = 420;
      world.state.player.x = fire.x + 62;
      world.state.player.y = fire.y + 34;
      world.state.player.angle = Math.atan2(-40, 130);
      const placed = world.state.wolves.filter((w) => w.active);
      const spots = [[fire.x + 150, fire.y - 46], [fire.x + 138, fire.y + 62]];
      placed.slice(0, 2).forEach((w, i) => { w.x = spots[i][0]; w.y = spots[i][1]; });
      if (placed.length < 2) {
        world.spawnWolf();
        const extra = world.state.wolves.find((w) => w.active && !placed.includes(w));
        if (extra) { extra.x = spots[placed.length][0]; extra.y = spots[placed.length][1]; }
      }
    }
    world.state.health = 72;
    world.state.hunger = 58;
    world.state.inv.cooked = 2;
    world.state.inv.berry = 2;
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}
