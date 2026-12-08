// Keyboard and mouse input. Movement keys steer the controlled Comet; the
// mouse aims passes and shots so shaping a move beats chasing the ball.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 900, y: 360, down: false, seen: false },
    pressed: new Set(),
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (!input.keys.has(key)) input.pressed.add(key);
    input.keys.add(key);
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.seen = true;
  });
  canvas.addEventListener('mousedown', () => { input.mouse.down = true; input.pressed.add('mouse'); });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });

  input.axis = function axis() {
    let x = 0, y = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
    if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  };
  input.consumePressed = function consumePressed() {
    const pressed = new Set(input.pressed);
    input.pressed.clear();
    return pressed;
  };
  return input;
}

export const CONTROL_HELP = 'WASD move · SHIFT sprint · J / click pass · hold K shoot · L through-ball / tackle · Q switch · P pause · R restart';
