// The screenshot scenes behind ?shot=cover|title|night|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a simple
// scripted survivor (walk to the nearest tree and chop it, mine a rock, build a
// campfire, pick berries, then stand by the fire), so the frame is what a real
// game really looks like and the same seed always gives the same frame.

import { DAY_LENGTH, FIELD, STEP } from './config.js';
import { EVENT_DIED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const COVER_SECONDS = 40;
const NIGHT_SECONDS = 150;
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
      const d = Math.hypot(1180 - p.x, 640 - p.y);
      const move = d > 30 ? { x: (1180 - p.x) / d, y: (640 - p.y) / d } : { x: 0, y: 0 };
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
  return { screen: SCREEN_PLAY, best: world.state.score };
}
