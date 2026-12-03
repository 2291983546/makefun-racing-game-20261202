// input.js — keyboard state for the player car. Arrows or WASD drive, Space is the
// handbrake (drift), Enter starts, R restarts after the flag. Nothing here knows about
// physics; car.js reads the plain flags this module keeps.

export const keys = {
  up: false, down: false, left: false, right: false,
  drift: false, start: false, restart: false,
};

const BINDINGS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  Enter: 'start',
  KeyR: 'restart',
};

export function bindInput(window) {
  window.addEventListener('keydown', (event) => {
    const flag = BINDINGS[event.code];
    if (flag) {
      keys[flag] = true;
      if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const flag = BINDINGS[event.code];
    if (flag) keys[flag] = false;
  });
  window.addEventListener('blur', () => {
    for (const name of Object.keys(keys)) keys[name] = false;
  });
}

// The player's control intent for one step, in the shape car.js expects.
export function playerControl() {
  return {
    throttle: keys.up ? 1 : 0,
    brake: keys.down ? 1 : 0,
    steer: (keys.left ? -1 : 0) + (keys.right ? 1 : 0),
    drift: keys.drift,
  };
}
