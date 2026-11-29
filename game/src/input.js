// Tumbleworks input: mouse, touch and keyboard. The toolbar lives on
// the canvas, so every click is hit-tested here first; the rest goes to
// the world as a tool action. Dragging uses a spring, so a grabbed body
// swings and spins like it is really held.
import { TOOLS, WORLD } from './config.js';
import { bodyAt, detonateBomb, launchCart, removeBody, spawnPart, toLocal } from './world.js';
import { makePin, makeRope, wakeBody } from './physics.js';
import { buttonAt, levelButtons } from './render.js';
import { sounds, toggleMute, unlockAudio } from './audio.js';

const GRAB_STIFFNESS = 260;
const GRAB_DAMPING = 18;

/** The live input state the main loop reads every frame. */
export function createInput() {
  return {
    tool: 'block',
    mouse: { x: 0, y: 0, down: false },
    ghost: null, // { kind, width, height, radius, x, y, angle } or null
    ropeStart: null, // { x, y, body, localX, localY } or null
    grabbed: null, // { body, localX, localY } or null
    placeAngle: 0,
    paused: false,
    muted: false,
    time: 0,
  };
}

/** Canvas pixels into the 1280x800 world. */
export function toWorldCoords(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * WORLD.width,
    y: ((clientY - rect.top) / rect.height) * WORLD.height,
  };
}

function ghostFor(tool, x, y, angle) {
  if (tool === 'block') return { kind: 'box', width: 64, height: 64, x, y, angle };
  if (tool === 'plank') return { kind: 'box', width: 140, height: 16, x, y, angle };
  if (tool === 'ball') return { kind: 'circle', radius: 26, x, y, angle: 0 };
  if (tool === 'wheel') return { kind: 'circle', radius: 30, x, y, angle: 0 };
  if (tool === 'bomb') return { kind: 'circle', radius: 18, x, y, angle: 0 };
  return null;
}

/** The mouse spring: pull a grabbed body toward the cursor, firmly. */
export function updateGrab(ui, dt) {
  const grabbed = ui.grabbed;
  if (!grabbed) return;
  const body = grabbed.body;
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const px = body.x + grabbed.localX * cos - grabbed.localY * sin;
  const py = body.y + grabbed.localX * sin + grabbed.localY * cos;
  const ax = (ui.mouse.x - px) * GRAB_STIFFNESS - body.vx * GRAB_DAMPING;
  const ay = (ui.mouse.y - py) * GRAB_STIFFNESS - body.vy * GRAB_DAMPING;
  wakeBody(body);
  body.vx += ax * dt;
  body.vy += ay * dt;
  // The hold also steadies the spin.
  body.av *= 0.92;
}

/**
 * One click in the world with the current tool. Returns 'handled' when
 * the click did something, so the caller can play a sound or ignore it.
 */
function applyTool(ui, world, x, y) {
  const tool = ui.tool;
  if (tool === 'grab') {
    const body = bodyAt(world, x, y);
    if (body) {
      const local = toLocal(body, x, y);
      ui.grabbed = { body, localX: local.x, localY: local.y };
      wakeBody(body);
      return 'handled';
    }
    return null;
  }
  if (tool === 'erase') {
    const body = bodyAt(world, x, y);
    if (body && removeBody(world, body)) {
      sounds.click();
      return 'handled';
    }
    return null;
  }
  if (tool === 'rope') {
    const body = bodyAt(world, x, y);
    const local = body ? toLocal(body, x, y) : { x: 0, y: 0 };
    if (!ui.ropeStart) {
      ui.ropeStart = { x, y, body, localX: local.x, localY: local.y };
      sounds.click();
      return 'handled';
    }
    const start = ui.ropeStart;
    ui.ropeStart = null;
    const length = Math.hypot(x - start.x, y - start.y);
    if (length < 20) return null;
    const rope = makeRope(
      start.body, start.localX, start.localY,
      body, local.x, local.y,
      length,
    );
    // A free end ties to a fixed point in the sky.
    if (!start.body) {
      rope.bodyA = null;
      rope.localAx = start.x;
      rope.localAy = start.y;
    }
    if (!body) {
      rope.bodyB = null;
      rope.localBx = x;
      rope.localBy = y;
    }
    world.constraints.push(rope);
    world.partsUsed += 1;
    sounds.click();
    return 'handled';
  }
  if (tool === 'pin') {
    const body = bodyAt(world, x, y);
    if (body) {
      const local = toLocal(body, x, y);
      world.constraints.push(makePin(body, local.x, local.y, x, y));
      world.partsUsed += 1;
      sounds.click();
      return 'handled';
    }
    return null;
  }
  if (tool === 'bomb') {
    const body = bodyAt(world, x, y);
    if (body && body.label === 'bomb') {
      detonateBomb(world, body);
      sounds.thud(1);
      return 'handled';
    }
    const placed = spawnPart(world, 'bomb', x, y);
    if (placed) sounds.click();
    return placed ? 'handled' : null;
  }
  const placed = spawnPart(world, tool, x, y, ui.placeAngle);
  if (placed) sounds.click();
  return placed ? 'handled' : null;
}

/** Pick a level from the title screen. Returns the level id or null. */
function titleClick(x, y) {
  for (const button of levelButtons()) {
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
      return button.id;
    }
  }
  return null;
}

/** Wire the canvas and keyboard up to a world. Returns a detach function. */
export function bindInput(canvas, world, ui, hooks) {
  const onMouseMove = (event) => {
    const point = toWorldCoords(canvas, event.clientX, event.clientY);
    ui.mouse.x = point.x;
    ui.mouse.y = point.y;
    if (world.status === 'play') {
      ui.ghost = ghostFor(ui.tool, point.x, point.y, ui.placeAngle);
    } else {
      ui.ghost = null;
    }
  };
  const onMouseDown = (event) => {
    unlockAudio();
    const point = toWorldCoords(canvas, event.clientX, event.clientY);
    ui.mouse.x = point.x;
    ui.mouse.y = point.y;
    ui.mouse.down = true;
    if (world.status === 'title') {
      const levelId = titleClick(point.x, point.y);
      if (levelId) hooks.startLevel(levelId);
      return;
    }
    if (world.status !== 'play') return;
    const button = buttonAt(point.x, point.y);
    if (button) {
      if (button.id === 'reset') hooks.resetLevel();
      else if (button.id === 'pause') ui.paused = !ui.paused;
      else if (button.id === 'launch') launchCart(world);
      else ui.tool = button.id;
      sounds.click();
      return;
    }
    applyTool(ui, world, point.x, point.y);
  };
  const onMouseUp = () => {
    ui.mouse.down = false;
    ui.grabbed = null;
  };
  const onWheel = (event) => {
    event.preventDefault();
    ui.placeAngle += event.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12;
  };
  const onKeyDown = (event) => {
    unlockAudio();
    if (event.key === ' ') {
      event.preventDefault();
      if (world.status === 'play') ui.paused = !ui.paused;
      return;
    }
    if (event.key === 'm' || event.key === 'M') {
      ui.muted = toggleMute();
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      if (world.status === 'play') hooks.resetLevel();
      return;
    }
    if (event.key === 'l' || event.key === 'L') {
      hooks.nextLevel();
      return;
    }
    if (event.key === 'Escape') {
      ui.ropeStart = null;
      ui.tool = 'grab';
      return;
    }
    const tool = TOOLS.find((entry) => entry.key === event.key);
    if (tool) {
      ui.tool = tool.id;
      sounds.click();
    }
  };
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  return () => {
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKeyDown);
  };
}
