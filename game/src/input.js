// Keyboard and pointer input. Held keys give a move direction; one-shot presses
// (start, pause, eat, build, cook, mute) are queued as bit flags and taken once by
// the loop, so a press between two frames is never lost and never counted twice.
// The mouse position is kept in logical field coordinates for aiming and building.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT_BERRY = 4;
export const ACTION_EAT_MEAT = 8;
export const ACTION_BUILD_FIRE = 16;
export const ACTION_BUILD_SHELTER = 32;
export const ACTION_BUILD_SPIKES = 64;
export const ACTION_COOK = 128;
export const ACTION_MUTE = 256;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, toField) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let swing = false;
  // The screenshot bot's injection: a scripted {move, mouse, swing, actions}
  // goes through exactly this module, so staged scenes are reached through the
  // same queue a keyboard press fills. Null move means "no injection this step".
  let injectedMove = null;
  const mouse = { x: 640, y: 360, down: false };

  function updateMouse(event) {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) swing = true;
    } else if (event.code === 'Digit1') {
      if (!event.repeat) actions |= ACTION_BUILD_FIRE;
    } else if (event.code === 'Digit2') {
      if (!event.repeat) actions |= ACTION_BUILD_SHELTER;
    } else if (event.code === 'Digit3') {
      if (!event.repeat) actions |= ACTION_BUILD_SPIKES;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_EAT_BERRY;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_EAT_MEAT;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_COOK;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  window.addEventListener('blur', () => {
    left = right = up = down = false;
    mouse.down = false;
  });
  target.addEventListener('pointermove', updateMouse);
  target.addEventListener('pointerdown', (event) => {
    updateMouse(event);
    mouse.down = true;
    swing = true;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', () => {
    mouse.down = false;
  });

  return {
    mouse,
    /**
     * Feed a scripted step through this module (screenshot bot only). `move`
     * is a normalised {x, y} held direction, `mouse` a field point to aim at,
     * `swing` a click/E press, `actions` ACTION_* flags. Everything lands in
     * the same queue the keyboard fills, so direction()/takeSwing()/
     * takeActions() below report it exactly like a real press.
     */
    inject({ move, mouse: aim, swing: sw, actions: bits } = {}) {
      injectedMove = move || null;
      if (aim) { mouse.x = aim.x; mouse.y = aim.y; }
      if (sw) swing = true;
      if (bits) actions |= bits;
    },
    /** Normalised move direction {x, y}, or {0, 0} when still. */
    direction() {
      if (injectedMove) return injectedMove;
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    /** True once per swing press (mouse click or E). */
    takeSwing() {
      const taken = swing;
      swing = false;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
