// Keyboard input for roguelike: arrow keys for movement, other keys for actions
export const ACTION_MOVE = 1;
export const ACTION_WAIT = 2;
export const ACTION_RESTART = 4;

const MOVE_KEYS = {
  'ArrowUp': { dx: 0, dy: -1 },
  'ArrowDown': { dx: 0, dy: 1 },
  'ArrowLeft': { dx: -1, dy: 0 },
  'ArrowRight': { dx: 1, dy: 0 },
  'KeyW': { dx: 0, dy: -1 },
  'KeyS': { dx: 0, dy: 1 },
  'KeyA': { dx: -1, dy: 0 },
  'KeyD': { dx: 1, dy: 0 },
  'Numpad8': { dx: 0, dy: -1 },
  'Numpad2': { dx: 0, dy: 1 },
  'Numpad4': { dx: -1, dy: 0 },
  'Numpad6': { dx: 1, dy: 0 },
  'Numpad7': { dx: -1, dy: -1 },
  'Numpad9': { dx: 1, dy: -1 },
  'Numpad1': { dx: -1, dy: 1 },
  'Numpad3': { dx: 1, dy: 1 },
  'Numpad5': { dx: 0, dy: 0 }
};

const WAIT_KEYS = new Set(['Space', 'Period', 'Numpad5']);
const RESTART_KEYS = new Set(['KeyR']);

export function createInput(target) {
  let moveQueue = null;
  let actions = 0;
  
  window.addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code]) {
      moveQueue = MOVE_KEYS[event.code];
      event.preventDefault();
    } else if (WAIT_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_WAIT;
      event.preventDefault();
    } else if (RESTART_KEYS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
      event.preventDefault();
    }
  });
  
  window.addEventListener('blur', () => {
    moveQueue = null;
  });
  
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_WAIT;
  });
  
  return {
    /** Returns {dx, dy} for movement, or null if no move queued. */
    takeMove() {
      const move = moveQueue;
      moveQueue = null;
      return move;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    }
  };
}