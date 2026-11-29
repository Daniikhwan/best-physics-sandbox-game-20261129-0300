// Tumbleworks screenshot scenes behind ?shot=cover|build|flight|result.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a scripted player (place parts, pull the
// wrecking ball, launch the cart), so the frame is what a short game
// really looks like — and the same seed always gives the same frame.
import { STEP, createWorld, launchCart, spawnPart, stepWorld } from './world.js';
import { makePin, toWorld, wakeBody } from './physics.js';
import { WORLD } from './config.js';

const SILENT = { thud: () => {}, star: () => {}, win: () => {}, click: () => {} };

/** Pull the wrecking ball back and let it go, then step the world. */
function swingWreckingBall(world, seconds) {
  const ball = world.ball;
  if (!ball) return;
  // 65 degrees off vertical, exactly one rope-length (480) from the
  // anchor at (780, 180): the ball swings down and smashes the tower's
  // lower crates head-on.
  ball.x = 345;
  ball.y = 383;
  ball.vx = 0;
  ball.vy = 0;
  ball.av = 0;
  ball.angle = 0;
  wakeBody(ball);
  for (let i = 0; i < seconds / STEP; i += 1) stepWorld(world, STEP, SILENT);
}

/** Build a plank bridge across the gap the way a player would: two planks
 * pinned at BOTH ends — one pin is a hinge, two pins hold a plank still —
 * tilted into a gentle ramp. The planks start just inside the gap with
 * their outer ends below the ground line, so the ball drops onto the
 * slope instead of smashing into a plank end. */
function buildBridge(world) {
  for (const [x, angle] of [[590, -0.143], [690, 0.143]]) {
    const plank = spawnPart(world, 'plank', x, 708, angle);
    if (!plank) continue;
    for (const lx of [-70, 70]) {
      const p = toWorld(plank, lx, 0);
      world.constraints.push(makePin(plank, lx, 0, p.x, p.y));
    }
  }
  // Move the ball past the starter crate so it can roll onto the bridge.
  const ball = world.ball;
  if (ball) {
    ball.x = 470;
    ball.y = WORLD.height - WORLD.groundHeight - 26;
    ball.vx = 0;
    ball.vy = 0;
    wakeBody(ball);
  }
  for (let i = 0; i < 0.3 / STEP; i += 1) stepWorld(world, STEP, SILENT);
}

/** Roll the bridge ball toward the ring, step by step. */
function rollBallAcross(world, seconds) {
  const ball = world.ball;
  if (ball) {
    ball.vx = 320;
    wakeBody(ball);
  }
  for (let i = 0; i < seconds / STEP; i += 1) stepWorld(world, STEP, SILENT);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any unknown name stages the cover.
 */
export function stageShot(name, seed) {
  if (name === 'build') {
    const world = createWorld('bridge', seed);
    world.status = 'play';
    buildBridge(world);
    rollBallAcross(world, 0.65);
    return { world, screen: 'play', tool: 'plank' };
  }
  if (name === 'flight') {
    const world = createWorld('cart', seed);
    world.status = 'play';
    launchCart(world);
    // Catch the cart just as it leaves the ramp: airborne, ball riding.
    for (let i = 0; i < 0.85 / STEP; i += 1) stepWorld(world, STEP, SILENT);
    return { world, screen: 'play', tool: 'grab' };
  }
  if (name === 'result') {
    const world = createWorld('bridge', seed);
    world.status = 'play';
    buildBridge(world);
    const ball = world.ball;
    if (ball && world.ring) {
      ball.x = world.ring.x;
      ball.y = world.ring.y;
      ball.vx = 0;
      ball.vy = 0;
      wakeBody(ball);
    }
    for (let i = 0; i < 0.4 / STEP; i += 1) stepWorld(world, STEP, SILENT);
    return { world, screen: 'play', tool: 'grab' };
  }
  // Cover: the tower, mid-collapse, wrecking ball still swinging.
  const world = createWorld('tower', seed);
  world.status = 'play';
  swingWreckingBall(world, 1.4);
  return { world, screen: 'play', tool: 'grab' };
}
