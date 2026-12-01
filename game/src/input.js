// JUNK ORBIT — input: keyboard plus mouse. Arrow keys / WASD thrust the skiff,
// Space (or a mouse click, or holding the mouse button to steer toward the
// cursor) fires the magnet pulse. P pauses, M mutes, R restarts, Enter starts.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    mouse: { x: 0, y: 0, down: false, clicked: false },
    /** Set by the game when it consumes an edge-triggered action. */
    pressed: new Set(),
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'pulse',
    Enter: 'start',
    KeyP: 'pause',
    KeyM: 'mute',
    KeyR: 'restart',
  };

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) state.pressed.add(action);
    keys.add(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPos(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPos(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    state.mouse.down = true;
    state.mouse.clicked = true;
    state.pressed.add('start');
    state.pressed.add('pulse');
  });
  window.addEventListener('pointerup', () => {
    state.mouse.down = false;
  });

  return state;
}

/** Thrust vector for this frame: keys, or toward the cursor while held. */
export function thrustVector(input, shipX, shipY) {
  let tx = 0;
  let ty = 0;
  if (input.keys.has('left')) tx -= 1;
  if (input.keys.has('right')) tx += 1;
  if (input.keys.has('up')) ty -= 1;
  if (input.keys.has('down')) ty += 1;
  if (tx === 0 && ty === 0 && input.mouse.down) {
    const dx = input.mouse.x - shipX;
    const dy = input.mouse.y - shipY;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      tx = dx / d;
      ty = dy / d;
    }
  }
  return { tx, ty };
}

/** True once for a key/click pressed since the last frame; then consumed. */
export function wasPressed(input, action) {
  if (!input.pressed.has(action)) return false;
  input.pressed.delete(action);
  return true;
}

/** Clear all edge-triggered presses (screen change). */
export function clearPressed(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}
