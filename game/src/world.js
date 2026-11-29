// Tumbleworks world: the levels, the build tools, the goals. This file
// owns every body that is not pure physics — what the player builds,
// what they have to achieve, and what a finished scene looks like.
import { LEVELS, MATERIALS, WORLD } from './config.js';
import { makeBox, makeCircle, makePin, makeRope, makeStaticBox, stepPhysics, wakeBody } from './physics.js';
import { makeRng } from './random.js';

export const STEP = 1 / 60;
const GROUND_TOP = WORLD.height - WORLD.groundHeight;

/** A fresh world for a level, seeded so staged scenes replay exactly. */
export function createWorld(levelId, seed = 1) {
  const rng = makeRng(seed);
  const level = LEVELS.find((entry) => entry.id === levelId) ?? LEVELS[0];
  const world = {
    level,
    rng,
    seed,
    bodies: [],
    constraints: [],
    statics: [],
    stars: [],
    ring: null,
    ball: null, // the steel ball the goals watch, when a level has one
    towerCrates: [], // crates the Tower Down win condition watches
    towerStarts: [],
    partsUsed: 0,
    starsGot: 0,
    score: 0,
    status: 'title', // title | play | won
    wonAt: 0,
    time: 0,
    tries: 0,
    shake: 0,
    banner: '',
    bannerTimer: 0,
    particles: [],
    floaters: [], // floating hint texts
    clouds: [],
    cartBodies: [],
  };
  for (let i = 0; i < 6; i += 1) {
    world.clouds.push({
      x: rng() * WORLD.width,
      y: 40 + rng() * 140,
      scale: 0.7 + rng() * 0.9,
      speed: 6 + rng() * 10,
    });
  }
  setupLevel(world);
  return world;
}

/** Flat ground slab across the whole floor. */
function addGround(world, x0, x1) {
  const width = x1 - x0;
  const slab = makeStaticBox(x0 + width / 2, GROUND_TOP + WORLD.groundHeight / 2, width, WORLD.groundHeight, { material: 'stone' });
  world.statics.push(slab);
  world.bodies.push(slab);
  return slab;
}

/** A wooden crate, the tower's building block. */
function addCrate(world, x, y) {
  const crate = makeBox(x, y, 64, 64, {
    material: 'wood',
    density: MATERIALS.wood.density,
    restitution: MATERIALS.wood.restitution,
    friction: MATERIALS.wood.friction,
    label: 'crate',
  });
  world.bodies.push(crate);
  return crate;
}

/** A golden star pickup that any moving body can collect. */
function addStar(world, x, y) {
  world.stars.push({ x, y, radius: 22, taken: false });
}

/** The golden ring a steel ball must roll into. */
function setRing(world, x, y) {
  world.ring = { x, y, radius: 46 };
}

/** The steel ball the level's goal watches. */
function addBall(world, x, y) {
  const ball = makeCircle(x, y, 26, {
    material: 'steel',
    density: MATERIALS.steel.density,
    restitution: MATERIALS.steel.restitution,
    friction: MATERIALS.steel.friction,
    label: 'ball',
  });
  world.ball = ball;
  world.bodies.push(ball);
  return ball;
}

/** A rubber wheel with a hub, for carts and contraptions. */
function addWheel(world, x, y) {
  const wheel = makeCircle(x, y, 30, {
    material: 'rubber',
    density: MATERIALS.rubber.density,
    restitution: MATERIALS.rubber.restitution,
    friction: MATERIALS.rubber.friction,
    label: 'wheel',
  });
  world.bodies.push(wheel);
  return wheel;
}

/** A wooden plank, optionally tilted. */
function addPlank(world, x, y, angle = 0) {
  const plank = makeBox(x, y, 140, 16, {
    material: 'wood',
    density: MATERIALS.wood.density,
    restitution: MATERIALS.wood.restitution,
    friction: MATERIALS.wood.friction,
    angle,
    label: 'plank',
  });
  world.bodies.push(plank);
  return plank;
}

/** Tie two bodies together with stiff rods, like a cart chassis. */
function linkCart(world, plank, wheelA, wheelB) {
  const links = [
    makeRope(plank, -50, 0, wheelA, 0, 0, 52),
    makeRope(plank, 50, 0, wheelB, 0, 0, 52),
    makeRope(wheelA, 0, 0, wheelB, 0, 0, 100),
  ];
  for (const link of links) world.constraints.push(link);
  return links;
}

/** Build the level's fixed scenery and starting parts. */
function setupLevel(world) {
  const id = world.level.id;
  if (id === 'bridge') {
    addGround(world, 0, 520);
    addGround(world, 760, WORLD.width);
    addBall(world, 300, GROUND_TOP - 26);
    setRing(world, 1080, GROUND_TOP - 46);
    addStar(world, 640, 470);
    addPlank(world, 180, GROUND_TOP - 8, 0);
    addCrate(world, 420, GROUND_TOP - 32);
    return;
  }
  if (id === 'tower') {
    addGround(world, 0, WORLD.width);
    // Crane: a post and a long arm for the wrecking ball to hang from.
    // The post stands well left of the swing circle, so the ball's arc
    // to the tower never runs into it.
    const post = makeStaticBox(280, GROUND_TOP - 150, 26, 300, { material: 'stone' });
    const arm = makeStaticBox(540, 168, 520, 24, { material: 'stone' });
    world.statics.push(post, arm);
    world.bodies.push(post, arm);
    const wrecking = makeCircle(780, 660, 36, {
      material: 'steel',
      density: 4,
      restitution: 0.2,
      friction: 0.4,
      label: 'wrecking',
    });
    world.bodies.push(wrecking);
    world.ball = wrecking;
    world.constraints.push(makeRope(wrecking, 0, 0, null, 780, 180, 480));
    // The tower: two crates wide, four tall, at the right — narrow
    // enough that a good wrecking-ball swing can bring it down.
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 2; col += 1) {
        const crate = addCrate(world, 950 + col * 66, GROUND_TOP - 32 - row * 64);
        world.towerCrates.push(crate);
        world.towerStarts.push({ x: crate.x, y: crate.y });
      }
    }
    addStar(world, 920, 380);
    addStar(world, 1050, 300);
    addStar(world, 1150, 470);
    return;
  }
  if (id === 'cart') {
    addGround(world, 0, WORLD.width);
    // A tall platform on the left and a ramp rolling down from it.
    const platform = makeStaticBox(180, GROUND_TOP - 150, 360, 300, { material: 'stone' });
    const ramp = makeStaticBox(560, 560, 460, 24, { material: 'stone', angle: 0.42 });
    world.statics.push(platform, ramp);
    world.bodies.push(platform, ramp);
    // The cart, parked on the platform: two wheels, a plank, a ball.
    const wheelA = addWheel(world, 140, GROUND_TOP - 330);
    const wheelB = addWheel(world, 240, GROUND_TOP - 330);
    const chassis = addPlank(world, 190, GROUND_TOP - 364, 0);
    linkCart(world, chassis, wheelA, wheelB);
    world.cartBodies = [wheelA, wheelB, chassis];
    const ball = addBall(world, 190, GROUND_TOP - 398);
    world.cartBodies.push(ball);
    setRing(world, 1080, GROUND_TOP - 46);
    addStar(world, 820, 360);
    return;
  }
  // Free sandbox: a starter scene that is already fun to poke at.
  addGround(world, 0, WORLD.width);
  const post = makeStaticBox(280, GROUND_TOP - 150, 26, 300, { material: 'stone' });
  const arm = makeStaticBox(540, 168, 520, 24, { material: 'stone' });
  world.statics.push(post, arm);
  world.bodies.push(post, arm);
  const wrecking = makeCircle(780, 660, 36, {
    material: 'steel',
    density: 4,
    restitution: 0.2,
    friction: 0.4,
    label: 'wrecking',
  });
  world.bodies.push(wrecking);
  world.constraints.push(makeRope(wrecking, 0, 0, null, 780, 180, 480));
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      addCrate(world, 920 + col * 66, GROUND_TOP - 32 - row * 64);
    }
  }
  addPlank(world, 700, GROUND_TOP - 8, 0.1);
  addBall(world, 620, GROUND_TOP - 26);
  addStar(world, 640, 300);
  addStar(world, 1000, 380);
  addStar(world, 180, 420);
}

/** Place one part with a tool. Returns the body made, or null. */
export function spawnPart(world, tool, x, y, angle = 0) {
  if (world.bodies.length >= WORLD.maxBodies) return null;
  let body = null;
  if (tool === 'block') body = addCrate(world, x, y);
  else if (tool === 'plank') body = addPlank(world, x, y, angle);
  else if (tool === 'ball') body = addBall(world, x, y);
  else if (tool === 'wheel') body = addWheel(world, x, y);
  else if (tool === 'bomb') {
    body = makeCircle(x, y, 18, {
      material: 'bomb',
      density: MATERIALS.bomb.density,
      restitution: MATERIALS.bomb.restitution,
      friction: MATERIALS.bomb.friction,
      label: 'bomb',
    });
    world.bodies.push(body);
  }
  if (body) {
    body.angle = angle;
    world.partsUsed += 1;
    wakeBody(body);
  }
  return body;
}

/** Remove a body (and the ropes and pins holding it). */
export function removeBody(world, body) {
  if (!body || body.static) return false;
  world.bodies = world.bodies.filter((entry) => entry !== body);
  world.constraints = world.constraints.filter(
    (c) => c.bodyA !== body && c.bodyB !== body && c.body !== body,
  );
  if (world.ball === body) world.ball = null;
  return true;
}

/** The topmost dynamic body whose shape covers (x, y), or null. */
export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i -= 1) {
    const body = world.bodies[i];
    if (body.static) continue;
    if (body.kind === 'circle') {
      if (Math.hypot(x - body.x, y - body.y) <= body.radius + 4) return body;
    } else {
      const cos = Math.cos(-body.angle);
      const sin = Math.sin(-body.angle);
      const lx = (x - body.x) * cos - (y - body.y) * sin;
      const ly = (x - body.x) * sin + (y - body.y) * cos;
      if (Math.abs(lx) <= body.width / 2 + 4 && Math.abs(ly) <= body.height / 2 + 4) return body;
    }
  }
  return null;
}

/** Local coordinates of a world point on a body (for ropes and pins). */
export function toLocal(body, wx, wy) {
  const cos = Math.cos(-body.angle);
  const sin = Math.sin(-body.angle);
  const relX = wx - body.x;
  const relY = wy - body.y;
  return { x: relX * cos - relY * sin, y: relX * sin + relY * cos };
}

/** Blow a bomb up: a blast, sparks, a shake and a bang. */
export function detonateBomb(world, bomb, onBlast) {
  if (!bomb || bomb.label !== 'bomb') return;
  removeBody(world, bomb);
  world.shake = Math.max(world.shake, 14);
  burstParticles(world, bomb.x, bomb.y, 26, '#ff9f1c', 260);
  burstParticles(world, bomb.x, bomb.y, 14, '#3a3f4a', 160);
  if (onBlast) onBlast(bomb.x, bomb.y);
}

/** A burst of particles from one point. */
export function burstParticles(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const velocity = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - speed * 0.4,
      life: 0.5 + world.rng() * 0.6,
      maxLife: 1.1,
      size: 2 + world.rng() * 5,
      color,
      gravity: 500,
      shape: world.rng() < 0.5 ? 'circle' : 'rect',
      spin: (world.rng() - 0.5) * 12,
    });
  }
}

/** Confetti for a win: bright rectangles that flutter down. */
export function burstConfetti(world, x, y) {
  const colors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ffb703'];
  for (let i = 0; i < 90; i += 1) {
    world.particles.push({
      x: x + (world.rng() - 0.5) * 120,
      y: y + (world.rng() - 0.5) * 40,
      vx: (world.rng() - 0.5) * 320,
      vy: -80 - world.rng() * 320,
      life: 1.2 + world.rng() * 1.2,
      maxLife: 2.4,
      size: 4 + world.rng() * 6,
      color: colors[Math.floor(world.rng() * colors.length)],
      gravity: 320,
      shape: 'rect',
      spin: (world.rng() - 0.5) * 16,
    });
  }
}

/** A floating text that rises and fades (score popups, hints). */
export function addFloater(world, x, y, text, color = '#ffffff') {
  world.floaters.push({ x, y, text, color, life: 0, maxLife: 1.6 });
}

/** Launch the cart: a shove to the right for everything in it. */
export function launchCart(world) {
  for (const body of world.cartBodies) {
    if (!body) continue;
    wakeBody(body);
    body.vx += 520;
    body.vy -= 60;
  }
  world.shake = Math.max(world.shake, 6);
}

/** Has the level's goal been met? */
function checkWin(world) {
  if (world.status !== 'play') return false;
  if (world.level.id === 'bridge' || world.level.id === 'cart') {
    if (!world.ball || !world.ring) return false;
    const dist = Math.hypot(world.ball.x - world.ring.x, world.ball.y - world.ring.y);
    return dist < world.ring.radius - 6;
  }
  if (world.level.id === 'tower') {
    let smashed = 0;
    for (let i = 0; i < world.towerCrates.length; i += 1) {
      const crate = world.towerCrates[i];
      const start = world.towerStarts[i];
      if (Math.hypot(crate.x - start.x, crate.y - start.y) > 80) smashed += 1;
    }
    return smashed >= 5;
  }
  return false;
}

/** One fixed step of the world: physics, pickups, the goal, particles. */
export function stepWorld(world, dt, sounds) {
  if (world.status === 'play') world.time += dt;
  const impacts = [];
  stepPhysics(world.bodies, world.constraints, dt, (contact, speed) => {
    impacts.push({ contact, speed });
  });
  for (const { contact, speed } of impacts) {
    const { pointX, pointY } = contact;
    if (speed > 500 && contact.bodyA.label === 'bomb') detonateBomb(world, contact.bodyA);
    if (speed > 500 && contact.bodyB.label === 'bomb') detonateBomb(world, contact.bodyB);
    if (speed > 220) {
      burstParticles(world, pointX, pointY, Math.min(10, Math.floor(speed / 90)), '#d8c9a3', speed * 0.35);
      world.shake = Math.max(world.shake, Math.min(8, speed / 160));
      if (sounds) sounds.thud(Math.min(1, speed / 900));
    }
  }
  // The ball fell in the pit: put it back at the start, count the try.
  if (world.ball && world.ball.y > WORLD.height + 120 && world.level.id === 'bridge') {
    world.ball.x = 300;
    world.ball.y = GROUND_TOP - 26;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.av = 0;
    world.ball.angle = 0;
    world.tries += 1;
    addFloater(world, 300, GROUND_TOP - 90, 'Back to the start!', '#ffd166');
  }
  // Stars: any moving body that touches one collects it.
  for (const star of world.stars) {
    if (star.taken) continue;
    for (const body of world.bodies) {
      if (body.static) continue;
      const reach = (body.kind === 'circle' ? body.radius : 30) + star.radius;
      if (Math.hypot(body.x - star.x, body.y - star.y) < reach) {
        star.taken = true;
        world.starsGot += 1;
        world.score += 100;
        burstParticles(world, star.x, star.y, 18, '#ffd60a', 220);
        addFloater(world, star.x, star.y - 30, '+100', '#ffd60a');
        if (sounds) sounds.star();
        break;
      }
    }
  }
  // Particles and floaters age.
  for (const p of world.particles) {
    p.life -= dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.99;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floaters) f.life += dt;
  world.floaters = world.floaters.filter((f) => f.life < f.maxLife);
  for (const cloud of world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > WORLD.width + 120) cloud.x = -120;
  }
  world.shake = Math.max(0, world.shake - dt * 22);
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  // The win, once.
  if (checkWin(world)) {
    world.status = 'won';
    world.wonAt = world.time;
    const bonus = Math.max(0, 500 - Math.floor(world.time) * 5 - world.partsUsed * 10);
    world.score += 500 + bonus;
    world.banner = 'GOAL!  +' + (500 + bonus);
    world.bannerTimer = 3;
    burstConfetti(world, world.ring ? world.ring.x : 640, 300);
    if (sounds) sounds.win();
  }
}

/** Rebuild the current level from scratch. */
export function resetWorld(world) {
  const fresh = createWorld(world.level.id, world.seed);
  fresh.status = 'play';
  return fresh;
}
