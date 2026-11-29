// Tumbleworks physics: a small impulse-based rigid-body engine written
// for this game alone. Circles and boxes, gravity, friction, bounce,
// ropes, pins and a mouse spring — no library, no network, deterministic
// from the seed the world hands it.
import { PHYSICS, WORLD } from './config.js';

let nextBodyId = 1;

/** Make a dynamic circle body. `opts` overrides material and motion. */
export function makeCircle(x, y, radius, opts = {}) {
  const density = opts.density ?? 1.0;
  const mass = Math.PI * radius * radius * density;
  return {
    id: nextBodyId++,
    kind: 'circle',
    x, y, angle: 0,
    vx: opts.vx ?? 0, vy: opts.vy ?? 0, av: opts.av ?? 0,
    radius,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia: 0.5 * mass * radius * radius,
    invInertia: mass > 0 ? 1 / (0.5 * mass * radius * radius) : 0,
    restitution: opts.restitution ?? 0.3,
    friction: opts.friction ?? 0.5,
    static: false,
    material: opts.material ?? 'steel',
    label: opts.label ?? '',
    sleeping: false,
    sleepTimer: 0,
    userData: opts.userData ?? null,
  };
}

/** Make a dynamic box body, centred on (x, y). */
export function makeBox(x, y, width, height, opts = {}) {
  const density = opts.density ?? 1.0;
  const mass = width * height * density;
  return {
    id: nextBodyId++,
    kind: 'box',
    x, y, angle: opts.angle ?? 0,
    vx: opts.vx ?? 0, vy: opts.vy ?? 0, av: opts.av ?? 0,
    width, height,
    mass,
    invMass: mass > 0 ? 1 / mass : 0,
    inertia: (mass * (width * width + height * height)) / 12,
    invInertia: mass > 0 ? 12 / (mass * (width * width + height * height)) : 0,
    restitution: opts.restitution ?? 0.15,
    friction: opts.friction ?? 0.55,
    static: false,
    material: opts.material ?? 'wood',
    label: opts.label ?? '',
    sleeping: false,
    sleepTimer: 0,
    userData: opts.userData ?? null,
  };
}

/** Make an immovable box (ground, walls, platforms). */
export function makeStaticBox(x, y, width, height, opts = {}) {
  const body = makeBox(x, y, width, height, opts);
  body.static = true;
  body.invMass = 0;
  body.invInertia = 0;
  body.material = opts.material ?? 'stone';
  return body;
}

/** A rope: keeps two anchor points no farther apart than `length`. */
export function makeRope(bodyA, localAx, localAy, bodyB, localBx, localBy, length) {
  return {
    type: 'rope',
    bodyA, localAx, localAy,
    bodyB, localBx, localBy,
    length,
    broken: false,
  };
}

/** A pin: nails one local point of a body to one fixed world point. */
export function makePin(body, localX, localY, worldX, worldY) {
  return {
    type: 'pin',
    body, localX, localY, worldX, worldY,
    broken: false,
  };
}

/** Rotate a local offset by a body's angle into world space. */
export function toWorld(body, lx, ly) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return { x: body.x + lx * cos - ly * sin, y: body.y + lx * sin + ly * cos };
}

/** Wake a sleeping body (a push, a grab or a hard hit did it). */
export function wakeBody(body) {
  body.sleeping = false;
  body.sleepTimer = 0;
}

/** Clamp a body's speed so a wild impulse never explodes the scene. */
function clampSpeed(body) {
  const max = PHYSICS.maxSpeed;
  const speedSq = body.vx * body.vx + body.vy * body.vy;
  if (speedSq > max * max) {
    const scale = max / Math.sqrt(speedSq);
    body.vx *= scale;
    body.vy *= scale;
  }
  if (body.av > 30) body.av = 30;
  if (body.av < -30) body.av = -30;
}

function integrate(body, dt) {
  if (body.static || body.sleeping) return;
  body.vy += WORLD.gravity * dt;
  const drag = Math.max(0, 1 - WORLD.airDrag * dt);
  body.vx *= drag;
  body.vy *= drag;
  body.av *= drag;
  body.x += body.vx * dt;
  body.y += body.vy * dt;
  body.angle += body.av * dt;
  clampSpeed(body);
  const speedSq = body.vx * body.vx + body.vy * body.vy + body.av * body.av * 400;
  if (speedSq < PHYSICS.sleepSpeed * PHYSICS.sleepSpeed) {
    body.sleepTimer += 1;
    if (body.sleepTimer > PHYSICS.sleepFrames) {
      body.sleeping = true;
      body.vx = 0;
      body.vy = 0;
      body.av = 0;
    }
  } else {
    body.sleepTimer = 0;
  }
}

/** Solve one rope or pin by projecting the two ends together. */
function solveConstraint(c) {
  if (c.broken) return;
  if (c.type === 'pin') {
    if (c.body.static) return;
    wakeBody(c.body);
    const body = c.body;
    const p = toWorld(body, c.localX, c.localY);
    const ex = c.worldX - p.x;
    const ey = c.worldY - p.y;
    // Position: half the error into translation, half into rotation, so
    // two pins on one body agree on where it goes instead of fighting
    // each other — one pin alone is still a free hinge, because a body
    // turning around its nailed point leaves that point where it is.
    const rx = p.x - body.x;
    const ry = p.y - body.y;
    const rSq = rx * rx + ry * ry;
    const dAngle = rSq > 0.0001 ? (rx * ey - ry * ex) / rSq : 0;
    body.x += ex * 0.5;
    body.y += ey * 0.5;
    body.angle += dAngle * 0.5;
    // Velocity: the nailed point must stand still. Without this, gravity
    // piles speed into a pinned body step after step and the next thing
    // that touches it gets slammed. Zero the point's velocity with a
    // rigid-body impulse at the point.
    const pv = pointVelocity(body, p.x, p.y);
    const k11 = body.invMass + ry * ry * body.invInertia;
    const k12 = -rx * ry * body.invInertia;
    const k22 = body.invMass + rx * rx * body.invInertia;
    const det = k11 * k22 - k12 * k12;
    if (det > 1e-12) {
      const jx = (-pv.x * k22 + pv.y * k12) / det;
      const jy = (pv.x * k12 - pv.y * k11) / det;
      body.vx += jx * body.invMass;
      body.vy += jy * body.invMass;
      body.av += (rx * jy - ry * jx) * body.invInertia;
    }
    return;
  }
  const a = c.bodyA ? toWorld(c.bodyA, c.localAx, c.localAy) : { x: c.localAx, y: c.localAy };
  const b = c.bodyB ? toWorld(c.bodyB, c.localBx, c.localBy) : { x: c.localBx, y: c.localBy };
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= c.length || dist < 0.0001) return;
  dx /= dist;
  dy /= dist;
  const excess = dist - c.length;
  const invA = c.bodyA && !c.bodyA.static ? c.bodyA.invMass : 0;
  const invB = c.bodyB && !c.bodyB.static ? c.bodyB.invMass : 0;
  const total = invA + invB;
  if (total === 0) return;
  if (c.bodyA && !c.bodyA.static) {
    wakeBody(c.bodyA);
    c.bodyA.x += dx * excess * (invA / total);
    c.bodyA.y += dy * excess * (invA / total);
  }
  if (c.bodyB && !c.bodyB.static) {
    wakeBody(c.bodyB);
    c.bodyB.x -= dx * excess * (invB / total);
    c.bodyB.y -= dy * excess * (invB / total);
  }
  // A taut rope also stops its ends moving apart: take the separating
  // part out of the relative velocity along the rope. Without this a
  // falling ball just hangs off its rope — the position fix above drags
  // it along the arc but never gives it any swing, so it never reaches
  // anything. With it, the ball keeps only its sideways speed and the
  // rope turns a fall into a proper pendulum swing.
  const va = c.bodyA && !c.bodyA.static ? pointVelocity(c.bodyA, a.x, a.y) : { x: 0, y: 0 };
  const vb = c.bodyB && !c.bodyB.static ? pointVelocity(c.bodyB, b.x, b.y) : { x: 0, y: 0 };
  const separating = (vb.x - va.x) * dx + (vb.y - va.y) * dy;
  if (separating > 0) {
    const lambda = separating / total;
    if (c.bodyA && !c.bodyA.static) {
      c.bodyA.vx += dx * lambda * invA;
      c.bodyA.vy += dy * lambda * invA;
    }
    if (c.bodyB && !c.bodyB.static) {
      c.bodyB.vx -= dx * lambda * invB;
      c.bodyB.vy -= dy * lambda * invB;
    }
  }
}

/** A contact between two bodies, ready for the impulse solver. */
function makeContact(pointX, pointY, nx, ny, penetration, bodyA, bodyB) {
  return { pointX, pointY, nx, ny, penetration, bodyA, bodyB };
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radiusSum = a.radius + b.radius;
  if (distSq >= radiusSum * radiusSum) return null;
  const dist = Math.sqrt(distSq) || 0.0001;
  const nx = dx / dist;
  const ny = dy / dist;
  return makeContact(
    a.x + nx * a.radius, a.y + ny * a.radius,
    nx, ny, radiusSum - dist, a, b,
  );
}

function circleBox(circle, box) {
  const cos = Math.cos(-box.angle);
  const sin = Math.sin(-box.angle);
  const relX = circle.x - box.x;
  const relY = circle.y - box.y;
  const localX = relX * cos - relY * sin;
  const localY = relX * sin + relY * cos;
  const halfW = box.width / 2;
  const halfH = box.height / 2;
  const clampedX = Math.max(-halfW, Math.min(halfW, localX));
  const clampedY = Math.max(-halfH, Math.min(halfH, localY));
  let dx = localX - clampedX;
  let dy = localY - clampedY;
  const inside = dx === 0 && dy === 0;
  if (inside) {
    // Circle centre is inside the box: push out along the nearest face.
    const pushX = halfW - Math.abs(localX);
    const pushY = halfH - Math.abs(localY);
    if (pushX < pushY) {
      dx = localX > 0 ? pushX : -pushX;
      dy = 0;
    } else {
      dx = 0;
      dy = localY > 0 ? pushY : -pushY;
    }
    const dist = Math.hypot(dx, dy) || 0.0001;
    // Normal runs from the circle (body A) toward the box (body B).
    const wnx = -((dx / dist) * Math.cos(box.angle) - (dy / dist) * Math.sin(box.angle));
    const wny = -((dx / dist) * Math.sin(box.angle) + (dy / dist) * Math.cos(box.angle));
    const px = box.x + clampedX * Math.cos(box.angle) - clampedY * Math.sin(box.angle);
    const py = box.y + clampedX * Math.sin(box.angle) + clampedY * Math.cos(box.angle);
    return makeContact(px, py, wnx, wny, circle.radius + dist, circle, box);
  }
  const dist = Math.hypot(dx, dy);
  if (dist >= circle.radius) return null;
  // Normal runs from the circle (body A) toward the box (body B).
  const wnx = -((dx / dist) * Math.cos(box.angle) - (dy / dist) * Math.sin(box.angle));
  const wny = -((dx / dist) * Math.sin(box.angle) + (dy / dist) * Math.cos(box.angle));
  const px = box.x + clampedX * Math.cos(box.angle) - clampedY * Math.sin(box.angle);
  const py = box.y + clampedX * Math.sin(box.angle) + clampedY * Math.cos(box.angle);
  return makeContact(px, py, wnx, wny, circle.radius - dist, circle, box);
}

/** Corners of a box in world space, in order. */
function boxCorners(box) {
  const cos = Math.cos(box.angle);
  const sin = Math.sin(box.angle);
  const hw = box.width / 2;
  const hh = box.height / 2;
  const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return local.map(([lx, ly]) => ({
    x: box.x + lx * cos - ly * sin,
    y: box.y + lx * sin + ly * cos,
  }));
}

function projectOntoAxis(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function boxBox(a, b) {
  const axes = [
    { x: Math.cos(a.angle), y: Math.sin(a.angle) },
    { x: -Math.sin(a.angle), y: Math.cos(a.angle) },
    { x: Math.cos(b.angle), y: Math.sin(b.angle) },
    { x: -Math.sin(b.angle), y: Math.cos(b.angle) },
  ];
  const cornersA = boxCorners(a);
  const cornersB = boxCorners(b);
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectOntoAxis(cornersA, axis.x, axis.y);
    const pb = projectOntoAxis(cornersB, axis.x, axis.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Face the normal from A toward B.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if (dx * nx + dy * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: average every corner of one box that lies inside the
  // other (a box resting on the ground gets the corners on the shared
  // face, so the lever arm stays under the body instead of at some far
  // corner of a huge static slab). Falls back to the support points
  // when no corner is inside, for edge-to-edge touches.
  const insidePoints = [];
  const eps = 1.0;
  for (const p of cornersA) {
    const local = toLocal(b, p.x, p.y);
    if (Math.abs(local.x) <= b.width / 2 + eps && Math.abs(local.y) <= b.height / 2 + eps) insidePoints.push(p);
  }
  for (const p of cornersB) {
    const local = toLocal(a, p.x, p.y);
    if (Math.abs(local.x) <= a.width / 2 + eps && Math.abs(local.y) <= a.height / 2 + eps) insidePoints.push(p);
  }
  let contactX;
  let contactY;
  if (insidePoints.length > 0) {
    contactX = insidePoints.reduce((sum, p) => sum + p.x, 0) / insidePoints.length;
    contactY = insidePoints.reduce((sum, p) => sum + p.y, 0) / insidePoints.length;
  } else {
    // Support points: A's vertex furthest along the normal, B's furthest
    // against it — the closest the two faces come.
    let deepestA = cornersA[0];
    let deepestB = cornersB[0];
    let bestA = -Infinity;
    let bestB = Infinity;
    for (const p of cornersA) {
      const d = p.x * nx + p.y * ny;
      if (d > bestA) { bestA = d; deepestA = p; }
    }
    for (const p of cornersB) {
      const d = p.x * nx + p.y * ny;
      if (d < bestB) { bestB = d; deepestB = p; }
    }
    contactX = (deepestA.x + deepestB.x) / 2;
    contactY = (deepestA.y + deepestB.y) / 2;
  }
  return makeContact(contactX, contactY, nx, ny, bestOverlap, a, b);
}

/** A world point expressed in a box's local frame. */
function toLocal(box, wx, wy) {
  const cos = Math.cos(-box.angle);
  const sin = Math.sin(-box.angle);
  const relX = wx - box.x;
  const relY = wy - box.y;
  return { x: relX * cos - relY * sin, y: relX * sin + relY * cos };
}

function findContact(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return circleCircle(a, b);
  if (a.kind === 'circle' && b.kind === 'box') return circleBox(a, b);
  if (a.kind === 'box' && b.kind === 'circle') {
    const contact = circleBox(b, a);
    if (!contact) return null;
    // circleBox returns the normal from the circle toward the box; flip it
    // so the normal always runs from body A toward body B.
    contact.nx = -contact.nx;
    contact.ny = -contact.ny;
    contact.bodyA = a;
    contact.bodyB = b;
    return contact;
  }
  return boxBox(a, b);
}

/** Velocity of a body at a world point (linear + angular). */
function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.av * ry, y: body.vy + body.av * rx };
}

/** One impulse pass over a contact: push apart, bounce, rub. */
function solveContact(contact, onImpact, correctPosition) {
  const { bodyA: a, bodyB: b, nx, ny } = contact;
  const invA = a.static ? 0 : a.invMass;
  const invB = b.static ? 0 : b.invMass;
  const invIA = a.static ? 0 : a.invInertia;
  const invIB = b.static ? 0 : b.invInertia;
  const totalInv = invA + invB;
  if (totalInv === 0) return;

  // Positional correction, once per substep only: the contact list is
  // computed once and solved several times, so correcting on every pass
  // would push the pair apart by several times its real overlap and
  // blow a resting stack apart. The impulse below runs every pass.
  if (correctPosition) {
    const correction = Math.max(contact.penetration - PHYSICS.slop, 0) * PHYSICS.positionCorrection;
    if (!a.static) { a.x -= nx * correction * (invA / totalInv); a.y -= ny * correction * (invA / totalInv); }
    if (!b.static) { b.x += nx * correction * (invB / totalInv); b.y += ny * correction * (invB / totalInv); }
  }

  const raX = contact.pointX - a.x;
  const raY = contact.pointY - a.y;
  const rbX = contact.pointX - b.x;
  const rbY = contact.pointY - b.y;
  const va = pointVelocity(a, contact.pointX, contact.pointY);
  const vb = pointVelocity(b, contact.pointX, contact.pointY);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return;

  // Restitution only for a real hit: a resting stack must not bounce.
  const restitution = -velAlongNormal > 60 ? Math.min(a.restitution, b.restitution) : 0;
  const raCrossN = raX * ny - raY * nx;
  const rbCrossN = rbX * ny - rbY * nx;
  const massNormal = totalInv + invIA * raCrossN * raCrossN + invIB * rbCrossN * rbCrossN;
  let j = -(1 + restitution) * velAlongNormal / massNormal;
  if (j < 0) j = 0;
  const impulseX = j * nx;
  const impulseY = j * ny;
  if (!a.static) {
    a.vx -= impulseX * invA;
    a.vy -= impulseY * invA;
    a.av -= invIA * (raX * impulseY - raY * impulseX);
  }
  if (!b.static) {
    b.vx += impulseX * invB;
    b.vy += impulseY * invB;
    b.av += invIB * (rbX * impulseY - rbY * impulseX);
  }

  // Friction along the tangent, capped by the normal impulse.
  const tx = -ny;
  const ty = nx;
  const velAlongTangent = rvx * tx + rvy * ty;
  const raCrossT = raX * ty - raY * tx;
  const rbCrossT = rbX * ty - rbY * tx;
  const massTangent = totalInv + invIA * raCrossT * raCrossT + invIB * rbCrossT * rbCrossT;
  const friction = Math.sqrt(a.friction * b.friction);
  let jt = -velAlongTangent / massTangent;
  const maxFriction = j * friction;
  jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
  if (!a.static) {
    a.vx -= jt * tx * invA;
    a.vy -= jt * ty * invA;
    a.av -= invIA * (raX * jt * ty - raY * jt * tx);
  }
  if (!b.static) {
    b.vx += jt * tx * invB;
    b.vy += jt * ty * invB;
    b.av += invIB * (rbX * jt * ty - rbY * jt * tx);
  }

  const impactSpeed = -velAlongNormal;
  if (impactSpeed > 120 && onImpact) {
    onImpact(contact, impactSpeed);
  }
}

/**
 * Advance the world one fixed step. `bodies` and `constraints` are the
 * world's live lists; `onImpact` hears every hard hit (sound, dust).
 */
export function stepPhysics(bodies, constraints, dt, onImpact) {
  const sub = PHYSICS.substeps;
  const h = dt / sub;
  for (let s = 0; s < sub; s += 1) {
    for (const body of bodies) integrate(body, h);
    for (let i = 0; i < PHYSICS.solverIterations; i += 1) {
      for (const c of constraints) solveConstraint(c);
    }
    const contacts = [];
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (a.static && b.static) continue;
        if (a.sleeping && b.sleeping) continue;
        const contact = findContact(a, b);
        if (contact) {
          contacts.push(contact);
          if ((a.sleeping || b.sleeping) && Math.abs(contact.penetration) > 0.5) {
            // A resting sleeper stays asleep; a real hit wakes it.
            const va = pointVelocity(a, contact.pointX, contact.pointY);
            const vb = pointVelocity(b, contact.pointX, contact.pointY);
            const rel = Math.hypot(vb.x - va.x, vb.y - va.y);
            if (rel > 150) {
              wakeBody(a);
              wakeBody(b);
            }
          }
        }
      }
    }
    for (let i = 0; i < PHYSICS.solverIterations; i += 1) {
      for (const contact of contacts) solveContact(contact, i === 0 ? onImpact : null, i === 0);
    }
  }
}

/** Push every body inside a blast away from (x, y); returns bodies hit. */
export function applyBlast(bodies, x, y, radius, power) {
  const hit = [];
  for (const body of bodies) {
    if (body.static) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    if (dist > radius) continue;
    wakeBody(body);
    const falloff = 1 - dist / radius;
    const force = power * falloff;
    body.vx += (dx / dist) * force;
    body.vy += (dy / dist) * force - force * 0.35;
    // Deterministic spin from the body id, never Math.random: staged
    // screenshot scenes must replay exactly from their seed.
    body.av += ((body.id % 7) - 3) * 2 * falloff;
    hit.push(body);
  }
  return hit;
}
