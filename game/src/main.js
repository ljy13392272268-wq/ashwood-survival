// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play, paused,
// game over and won (survived 3 nights).
//
// ?seed=N fixes the island. ?shot=cover|title|night|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_COOK, EVENT_DIED, EVENT_HIT, EVENT_PICKUP, EVENT_WOLF_DIED, EVENT_WON } from './world.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_BUILD_SPIKES, ACTION_CONFIRM, ACTION_COOK, ACTION_EAT_BERRY, ACTION_EAT_MEAT, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

/** Gameplay one-shot bits: everything the world spends, as opposed to UI bits. */
const GAMEPLAY_ACTIONS = ACTION_EAT_BERRY | ACTION_EAT_MEAT | ACTION_BUILD_FIRE | ACTION_BUILD_SHELTER | ACTION_BUILD_SPIKES | ACTION_COOK | ACTION_MUTE;

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// One input module for both paths: the game loop reads it every frame, and the
// screenshot bot injects scripted presses into it, so staged scenes travel the
// same queue a keyboard press fills.
const input = createInput(canvas, (clientX, clientY) => {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / 1280, rect.height / 720);
  const ox = (rect.width - 1280 * scale) / 2;
  const oy = (rect.height - 720 * scale) / 2;
  return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
});

// ---- tiny synth: no audio files, everything is an oscillator blip ----
let audio = null;
function beep(freq, dur, type, vol) {
  if (world.state.muted) return;
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  } catch {
    // Audio is decoration: a blocked context never breaks the game.
  }
}
function soundFor(events) {
  if (events & EVENT_PICKUP) beep(660, 0.07, 'triangle', 0.06);
  if (events & EVENT_HIT) beep(140, 0.12, 'sawtooth', 0.07);
  if (events & EVENT_WOLF_DIED) { beep(520, 0.09, 'triangle', 0.07); setTimeout(() => beep(780, 0.12, 'triangle', 0.07), 90); }
  if (events & EVENT_BUILD) { beep(392, 0.1, 'triangle', 0.08); setTimeout(() => beep(523, 0.14, 'triangle', 0.08), 110); }
  if (events & EVENT_COOK) beep(880, 0.08, 'sine', 0.05);
  if (events & EVENT_WON) { [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, 0.18, 'triangle', 0.08), i * 140)); }
  if (events & EVENT_DIED) beep(98, 0.5, 'sawtooth', 0.08);
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, input, seed);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      document.documentElement.setAttribute('data-ready', 'ready');
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  // Gameplay presses waiting for the next step that actually runs.
  let queuedActions = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame(keepIsland) {
    // From the title, keep the island the backdrop already shows: the island
    // you see is the island you play. A fresh run after death or victory gets
    // a new island.
    world.reset(keepIsland ? seed : undefined);
    accumulator = 0;
    queuedActions = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survive 3 nights.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`You did not survive. Score ${world.state.score}. Best ${best}.`);
  }

  // One-shot presses are taken once per frame, here. handleActions only spends
  // the UI bits (start / pause / resume / new run); the gameplay bits (build,
  // eat, cook, mute) are queued and handed to the next step that actually
  // runs. A frame with no step (a fast display, a 120 Hz screen) must not eat
  // them: the queue survives until a step consumes it, so a press between two
  // frames is never lost and never counted twice. But a press made on the very
  // frame a screen changes (P + 1 to pause, Space + 1 on the win screen) is
  // dropped: it was pressed on the old screen, so it never fires on the new
  // one. (v3 queued it anyway whenever the new screen was playable, so a
  // build pressed on the pause frame fired on resume.)
  function handleActions(actions) {
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame(true);
    else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) startGame(false);
    else if (actions & ACTION_CONFIRM && screen === SCREEN_WON) {
      screen = SCREEN_PLAY;
      announce('Playing on. The dawn is yours — keep going for score.');
    } else if (actions & ACTION_EAT_MEAT && screen === SCREEN_WON) startGame(false);
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step(pendingActions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, -Math.PI / 2, false, 0, true);
      return;
    }
    const aim = Math.atan2(input.mouse.y - world.state.player.y, input.mouse.x - world.state.player.x);
    const events = world.step(STEP, input.direction(), aim, input.takeSwing(), pendingActions);
    soundFor(events);
    if (events & EVENT_DIED) endGame();
    else if (events & EVENT_WON && screen === SCREEN_PLAY) {
      screen = SCREEN_WON;
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      announce('You survived 3 nights!');
    } else if (events & EVENT_HIT) announce(`Hit! Health ${Math.ceil(world.state.health)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const screenBefore = screen;
    const fresh = input.takeActions();
    handleActions(fresh);
    if (screenBefore === screen && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
      queuedActions |= fresh & GAMEPLAY_ACTIONS;
    }
    // The world only advances on the title backdrop and in play. On the won
    // screen it is frozen: nobody gets bitten while reading the victory panel.
    // A press queued on a paused / won / over screen is dropped, never fired
    // after the resume.
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? queuedActions : 0);
        if (first) queuedActions = 0;
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      queuedActions = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves bite unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Snapshot for the screenshot / playtest scripts (not part of the game UI).
  // `world` is exposed too, so a test can stage a state (e.g. the third night)
  // without playing three real nights to get there.
  window.__ashwood = {
    world,
    snapshot() {
      const s = world.state;
      return {
        screen, day: s.day, phase: s.clock, health: Math.round(s.health), hunger: Math.round(s.hunger),
        score: s.score, inv: { ...s.inv }, wolves: s.wolves.filter((w) => w.active).length,
        structures: s.structures.map((x) => x.kind), nodes: s.nodes.filter((n) => n.active).length,
        slain: s.slain, gathered: s.gathered, over: s.over, won: s.won, muted: s.muted,
        player: { x: Math.round(s.player.x), y: Math.round(s.player.y) },
        nodeList: s.nodes.filter((n) => n.active).map((n) => ({ kind: n.kind, x: Math.round(n.x), y: Math.round(n.y), hits: n.hits })),
        wolfList: s.wolves.filter((w) => w.active).map((w) => ({ x: Math.round(w.x), y: Math.round(w.y), hp: w.hp, brave: !!w.brave })),
        structureList: s.structures.map((x) => ({ kind: x.kind, x: Math.round(x.x), y: Math.round(x.y), uses: x.uses ?? null })),
      };
    },
  };

  announce('Ashwood. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
