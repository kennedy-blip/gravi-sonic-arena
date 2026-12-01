export function createInputState() {
  return { left: false, right: false, thrust: false, fire: false, parry: false, angle: 0, tiltX: 0, tiltY: 0, pointerX: 0.5, pointerY: 0.5, connectedGamepad: false, gamepadIndex: -1 };
}

export function attachInputHandlers(target, state, onInput = () => {}) {
  const down = (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (key === 'a' || key === 'arrowleft') state.left = true;
    if (key === 'd' || key === 'arrowright') state.right = true;
    if (key === 'w' || key === 'arrowup') state.thrust = true;
    if (key === ' ' || key === 'enter') { state.fire = true; state.parry = true; }
    onInput(state);
  };
  const up = (event) => {
    const key = event.key.toLowerCase();
    if (key === 'a' || key === 'arrowleft') state.left = false;
    if (key === 'd' || key === 'arrowright') state.right = false;
    if (key === 'w' || key === 'arrowup') state.thrust = false;
    if (key === ' ' || key === 'enter') { state.fire = false; state.parry = false; }
    onInput(state);
  };
  const pointer = (event) => {
    const rect = target.getBoundingClientRect();
    state.pointerX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    state.pointerY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    state.angle = Math.atan2(state.pointerY - 0.5, state.pointerX - 0.5);
    if (event.buttons) state.thrust = true;
    onInput(state);
  };
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('pointermove', pointer);
  return () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
    target.removeEventListener('pointermove', pointer);
  };
}

export function readGamepad(state) {
  if (!navigator.getGamepads) return state;
  const pad = Array.from(navigator.getGamepads()).find(Boolean);
  if (!pad) { state.connectedGamepad = false; state.gamepadIndex = -1; return state; }
  state.connectedGamepad = true; state.gamepadIndex = pad.index;
  const axis = (v) => Math.abs(v) < 0.12 ? 0 : Math.sign(v) * (0.3 * Math.abs(v) + 0.7 * Math.pow(Math.abs(v), 3));
  const x = axis(pad.axes[0] || 0), y = axis(pad.axes[1] || 0);
  state.left = x < -0.25; state.right = x > 0.25;
  state.thrust = y < -0.25 || Boolean(pad.buttons[0]?.pressed);
  state.fire = Boolean(pad.buttons[1]?.pressed);
  state.parry = Boolean(pad.buttons[2]?.pressed);
  if (Math.abs(x) + Math.abs(y) > 0.1) state.angle = Math.atan2(y, x);
  return state;
}

export function bindOrientation(state, onChange = () => {}) {
  const handle = (event) => {
    state.tiltX = Math.max(-1, Math.min(1, (event.gamma || 0) / 35));
    state.tiltY = Math.max(-1, Math.min(1, (event.beta || 0) / 35));
    onChange(state);
  };
  window.addEventListener('deviceorientation', handle, true);
  return () => window.removeEventListener('deviceorientation', handle, true);
}
