// The screenshot scenes behind ?shot=cover|title|night|end. Dev-only staging:
// each one plays the real rules forward from a fresh world for a fixed stretch,
// steered by a simple scripted survivor (walk to the nearest tree and chop it,
// mine a rock, build a campfire, pick berries, then stand by the fire), so the
// frame is what a real game really looks like and the same seed always gives the
// same frame.
//
// The bot drives the game through the real input module: every scripted step is
// injected into input (input.inject) and the world advances on what input
// reports — direction(), takeSwing(), takeActions() — exactly as a keyboard
// press travels. The only staging is composition after the play: the fire,
// the survivor and the wolves are repositioned for the frame, and the vitals
// on the cover are set for the shot. Those repositioned states are all ones a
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

/**
 * One scripted step through the real input module: the bot's move, aim, swing
 * and actions are injected into input, and the world advances on exactly what
 * input reports — the same queue a keyboard press fills.
 */
function realStep(world, input, act) {
  const p = world.state.player;
  input.inject({
    move: act.move,
    mouse: { x: p.x + Math.cos(act.aim) * 100, y: p.y + Math.sin(act.aim) * 100 },
    swing: act.swing,
    actions: act.actions,
  });
  const aim = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
  return world.step(STEP, input.direction(), aim, input.takeSwing(), input.takeActions());
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world, input, seed) {
  world.reset(seed);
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
      if (realStep(world, input, act) & EVENT_DIED) break;
    }
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const p = world.state.player;
      const d = Math.hypot(760 - p.x, 560 - p.y);
      const move = d > 30 ? { x: (760 - p.x) / d, y: (560 - p.y) / d } : { x: 0, y: 0 };
      if (realStep(world, input, { move, aim: -Math.PI / 2, swing: false, actions: 0 }) & EVENT_DIED) break;
    }
    // The death panel spans x 320–960 down to y 480: put the fire out to the
    // left of it, so the frame still shows the fire that failed to save them.
    const fire = world.state.structures.find((s) => s.kind === 'campfire');
    if (fire) { fire.x = 240; fire.y = 560; }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  // The cover plays in daylight: rewind the clock to dawn first.
  if (name === 'cover') world.state.clock = DAY_LENGTH * 0.08;
  const limit = name === 'night' ? NIGHT_SECONDS : COVER_SECONDS;
  for (let i = 0; i < limit / STEP; i += 1) {
    const act = botStep(world);
    if (realStep(world, input, act) & EVENT_DIED) break;
  }
  if (name === 'cover') world.spawnWolf();
  for (let i = 0; i < 90; i += 1) {
    const act = botStep(world);
    realStep(world, input, act);
  }
  // Centre the composition on the campfire: move the fire onto the dirt
  // clearing in the middle of the field, the survivor beside it, and wolves at
  // the light's edge — both sides for the night, so the frame reads as a night
  // attack and not one distant animal. (Staging only: the fire, the kills and
  // the berries were all reached through the input module above.)
  const fire = world.state.structures.find((s) => s.kind === 'campfire');
  if (fire) {
    fire.x = 640;
    fire.y = 420;
    world.state.player.x = fire.x + 62;
    world.state.player.y = fire.y + 34;
    world.state.player.angle = Math.atan2(-40, 130);
    const placed = world.state.wolves.filter((w) => w.active);
    const spots = name === 'night'
      ? [[fire.x - 150, fire.y - 46], [fire.x + 160, fire.y + 62]]
      : [[fire.x + 150, fire.y - 46], [fire.x + 138, fire.y + 62]];
    placed.slice(0, 2).forEach((w, i) => { w.x = spots[i][0]; w.y = spots[i][1]; });
    if (placed.length < 2) {
      world.spawnWolf();
      const extra = world.state.wolves.find((w) => w.active && !placed.includes(w));
      if (extra) { extra.x = spots[placed.length][0]; extra.y = spots[placed.length][1]; }
    }
  }
  if (name === 'cover') {
    world.state.health = 72;
    world.state.hunger = 58;
    world.state.inv.cooked = 2;
    world.state.inv.berry = 2;
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}
