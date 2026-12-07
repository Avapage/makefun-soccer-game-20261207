// input.js - keyboard and mouse state, read fresh every frame by main.js.
// Keys are tracked by code so WASD and arrows both work, and the game never
// depends on a key-repeat event.
const KEYS = new Set();
const PRESSED = new Set();
let mouse = { x: 0, y: 0, seen: false, clicked: false, clickX: 0, clickY: 0 };

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) PRESSED.add(e.code);
    KEYS.add(e.code);
  });
  window.addEventListener('keyup', (e) => KEYS.delete(e.code));
  window.addEventListener('blur', () => {
    KEYS.clear();
    PRESSED.clear();
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.seen = true;
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.clicked = true;
    mouse.clickX = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.clickY = ((e.clientY - r.top) / r.height) * canvas.height;
  });
}

export function keyDown(code) {
  return KEYS.has(code);
}

export function keyPressed(code) {
  return PRESSED.has(code);
}

export function consumeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}

export function mousePos() {
  if (!mouse.seen) return null;
  return { x: mouse.x, y: mouse.y };
}

// Call once at the end of each frame so a press only fires on one frame.
export function endFrame() {
  PRESSED.clear();
}

// Movement vector from WASD or the arrow keys, normalised.
export function moveVector() {
  let x = 0;
  let y = 0;
  if (keyDown('KeyA') || keyDown('ArrowLeft')) x -= 1;
  if (keyDown('KeyD') || keyDown('ArrowRight')) x += 1;
  if (keyDown('KeyW') || keyDown('ArrowUp')) y -= 1;
  if (keyDown('KeyS') || keyDown('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}
