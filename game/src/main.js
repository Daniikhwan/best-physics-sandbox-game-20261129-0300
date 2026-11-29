// Tumbleworks entry point: the loop, the screens, the screenshot mode.
// A fixed 60 Hz step keeps the simulation the same on every machine;
// the render loop just draws whatever the world holds right now.
import { WORLD } from './config.js';
import { STEP, createWorld, resetWorld, stepWorld } from './world.js';
import { render } from './render.js';
import { bindInput, createInput, updateGrab } from './input.js';
import { stageShot } from './shots.js';
import { sounds } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

const ui = createInput();
let world;
if (shotName) {
  const staged = stageShot(shotName, seed);
  world = staged.world;
  ui.tool = staged.tool;
} else {
  world = createWorld('sandbox', (Date.now() % 100000) | 0);
}
ui.time = 0;

let currentWorld = world;
const hooks = {
  startLevel(levelId) {
    const next = createWorld(levelId, (Date.now() % 100000) | 0);
    next.status = 'play';
    next.banner = next.level.name;
    next.bannerTimer = 2;
    currentWorld = next;
    world = next;
    ui.tool = 'block';
    ui.ropeStart = null;
    ui.grabbed = null;
    ui.paused = false;
    sounds.click();
  },
  resetLevel() {
    const next = resetWorld(currentWorld);
    currentWorld = next;
    world = next;
    ui.ropeStart = null;
    ui.grabbed = null;
    ui.paused = false;
    sounds.click();
  },
  nextLevel() {
    const ids = ['sandbox', 'bridge', 'tower', 'cart'];
    const index = ids.indexOf(currentWorld.level.id);
    hooks.startLevel(ids[(index + 1) % ids.length]);
  },
};
// The input layer captures the world object it is given; when a level
// starts, the frame loop rebinds it to the new world (see below).
let detach = bindInput(canvas, world, ui, hooks);
function rebind() {
  if (detach) detach();
  detach = bindInput(canvas, world, ui, hooks);
}

function resize() {
  const scale = window.devicePixelRatio || 1;
  canvas.width = WORLD.width * scale;
  canvas.height = WORLD.height * scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// The world object changes when a level starts, so the input handlers
// are rebound lazily: the hooks swap `world` and the next frame rebinds.
let lastWorld = world;
let accumulator = 0;
let lastTime = performance.now();
let frames = 0;
let fpsTimer = 0;
let fps = 60;

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  ui.time += dt;
  frames += 1;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    fps = Math.round(frames / fpsTimer);
    frames = 0;
    fpsTimer = 0;
  }
  if (world !== lastWorld) {
    lastWorld = world;
    rebind();
  }
  if (!shotName && world.status === 'play' && !ui.paused) {
    updateGrab(ui, dt);
    accumulator += dt;
    while (accumulator >= STEP) {
      stepWorld(world, STEP, sounds);
      accumulator -= STEP;
    }
  }
  render(ctx, world, { ...ui, fps });
  if (shotName && !window.__shotReady) {
    window.__shotReady = true;
    document.title = `shot:${shotName}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
