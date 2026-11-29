// Tumbleworks rendering: everything on one canvas — the sky, the hills,
// the bodies with their materials, the particles, the toolbar and the
// title screen. No images are loaded; every texture is drawn.
import { COLORS, LEVELS, TOOLS, WORLD } from './config.js';

const TOOLBAR_HEIGHT = 76;
const TOOLBAR_Y = WORLD.height - TOOLBAR_HEIGHT;

/** The toolbar buttons, laid out left to right. */
export function toolbarButtons() {
  const width = 108;
  const gap = 8;
  const total = TOOLS.length * (width + gap) + 3 * (64 + gap);
  let x = (WORLD.width - total) / 2;
  const buttons = [];
  for (const tool of TOOLS) {
    buttons.push({ id: tool.id, label: tool.name, key: tool.key, x, y: TOOLBAR_Y + 8, width, height: 60 });
    x += width + gap;
  }
  const actions = [
    { id: 'launch', label: 'LAUNCH', x, y: TOOLBAR_Y + 8, width: 64, height: 60 },
    { id: 'pause', label: 'II', x: x + 72, y: TOOLBAR_Y + 8, width: 64, height: 60 },
    { id: 'reset', label: 'RESET', x: x + 144, y: TOOLBAR_Y + 8, width: 64, height: 60 },
  ];
  return { tools: buttons, actions };
}

/** Which button, if any, covers a canvas point. */
export function buttonAt(x, y) {
  const { tools, actions } = toolbarButtons();
  for (const button of [...tools, ...actions]) {
    if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) return button;
  }
  return null;
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function drawSky(ctx, world, time) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  gradient.addColorStop(0, COLORS.skyTop);
  gradient.addColorStop(0.65, COLORS.skyBottom);
  gradient.addColorStop(1, '#ffe9b0');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sun with soft rays.
  ctx.save();
  ctx.translate(1120, 110);
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 176, 0.55)';
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + time * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 58, Math.sin(angle) * 58);
    ctx.lineTo(Math.cos(angle) * 76, Math.sin(angle) * 76);
    ctx.stroke();
  }
  ctx.restore();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const cloud of world.clouds) {
    ctx.beginPath();
    ctx.arc(cloud.x, cloud.y, 26 * cloud.scale, 0, Math.PI * 2);
    ctx.arc(cloud.x + 28 * cloud.scale, cloud.y + 6, 20 * cloud.scale, 0, Math.PI * 2);
    ctx.arc(cloud.x - 28 * cloud.scale, cloud.y + 8, 18 * cloud.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rolling hills, far and near.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 640);
  for (let x = 0; x <= WORLD.width; x += 40) {
    ctx.lineTo(x, 640 - Math.sin((x + 200) * 0.004) * 46 - 20);
  }
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.lineTo(0, WORLD.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 690);
  for (let x = 0; x <= WORLD.width; x += 40) {
    ctx.lineTo(x, 690 - Math.sin(x * 0.006 + 2) * 30 - 8);
  }
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.lineTo(0, WORLD.height);
  ctx.closePath();
  ctx.fill();
}

function drawStatic(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  const w = body.width;
  const h = body.height;
  ctx.fillStyle = COLORS.groundFill;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = COLORS.groundDark;
  for (let i = 0; i < w / 46; i += 1) {
    const px = -w / 2 + 18 + i * 46;
    ctx.fillRect(px, -h / 2 + 14, 10, 8);
    ctx.fillRect(px + 22, h / 2 - 26, 12, 8);
  }
  // Grass on the top face.
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(-w / 2, -h / 2, w, 12);
  ctx.fillStyle = '#57a047';
  for (let x = -w / 2 + 6; x < w / 2 - 6; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, -h / 2 + 12);
    ctx.lineTo(x + 5, -h / 2 - 2);
    ctx.lineTo(x + 10, -h / 2 + 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.restore();
}

function drawWoodGrain(ctx, w, h) {
  ctx.strokeStyle = 'rgba(90, 50, 10, 0.35)';
  ctx.lineWidth = 1.5;
  for (const offset of [-h / 4, 0, h / 4]) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, offset);
    ctx.bezierCurveTo(-w / 6, offset - 3, w / 6, offset + 3, w / 2 - 6, offset);
    ctx.stroke();
  }
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.kind === 'circle') {
    const r = body.radius;
    if (body.material === 'steel') {
      const gradient = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
      gradient.addColorStop(0, '#e8eef4');
      gradient.addColorStop(0.55, '#9aa7b5');
      gradient.addColorStop(1, '#5d6b7a');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3d4a58';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, -r * 0.42, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
      ctx.fill();
      if (body.label === 'wrecking') {
        ctx.fillStyle = '#3d4a58';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (body.material === 'rubber') {
      ctx.fillStyle = '#2e3138';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#191b20';
      ctx.lineWidth = 5;
      for (let i = 0; i < 10; i += 1) {
        const angle = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * (r - 3), Math.sin(angle) * (r - 3));
        ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        ctx.stroke();
      }
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b7280';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4b5563';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(angle) * r * 0.42, Math.sin(angle) * r * 0.42);
        ctx.stroke();
      }
    } else if (body.material === 'bomb') {
      ctx.fillStyle = '#22242a';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#555a66';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r - 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#8a6d3b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.5, -r * 1.5, r * 0.7, -r * 1.1);
      ctx.stroke();
      ctx.fillStyle = '#ffb703';
      ctx.beginPath();
      ctx.arc(r * 0.7, -r * 1.1, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#8d99a8';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const w = body.width;
    const h = body.height;
    if (body.material === 'wood') {
      ctx.fillStyle = '#b5772f';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#cd8f43';
      ctx.fillRect(-w / 2, -h / 2, w, Math.min(6, h / 3));
      drawWoodGrain(ctx, w, h);
      ctx.strokeStyle = '#6e4514';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#5d3a10';
      for (const sx of [-w / 2 + 8, w / 2 - 8]) {
        for (const sy of [-h / 2 + 8, h / 2 - 8]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (body.material === 'steel') {
      ctx.fillStyle = '#9aa7b5';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#c3ceda';
      ctx.fillRect(-w / 2, -h / 2, w, 5);
      ctx.strokeStyle = '#5d6b7a';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    } else {
      ctx.fillStyle = '#7d7a72';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#55524c';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
  }
  ctx.restore();
}

function drawStarShape(ctx, x, y, radius, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawConstraints(ctx, world) {
  for (const c of world.constraints) {
    if (c.broken) continue;
    if (c.type === 'pin') {
      const p = { x: c.worldX, y: c.worldY };
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // Rope: a slightly sagging line between its two anchors.
    const a = c.bodyA
      ? { x: c.bodyA.x + c.localAx * Math.cos(c.bodyA.angle) - c.localAy * Math.sin(c.bodyA.angle),
          y: c.bodyA.y + c.localAx * Math.sin(c.bodyA.angle) + c.localAy * Math.cos(c.bodyA.angle) }
      : { x: c.localAx, y: c.localAy };
    const b = c.bodyB
      ? { x: c.bodyB.x + c.localBx * Math.cos(c.bodyB.angle) - c.localBy * Math.sin(c.bodyB.angle),
          y: c.bodyB.y + c.localBx * Math.sin(c.bodyB.angle) + c.localBy * Math.cos(c.bodyB.angle) }
      : { x: c.localBx, y: c.localBy };
    const sag = Math.min(18, Math.hypot(b.x - a.x, b.y - a.y) * 0.06);
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + sag, b.x, b.y);
    ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    if (p.shape === 'rect') {
      ctx.rotate(p.spin * (p.maxLife - p.life));
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawHud(ctx, world, ui) {
  // Top bar: level name, stars, score, parts, mute.
  ctx.fillStyle = 'rgba(20, 26, 38, 0.72)';
  roundRect(ctx, 12, 12, 460, 52, 12);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.level.name, 28, 30);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(world.level.goal, 28, 52);
  // Stars collected.
  for (let i = 0; i < 3; i += 1) {
    drawStarShape(ctx, 500 + i * 34, 38, 13, i < world.starsGot ? '#ffd60a' : 'rgba(255,255,255,0.25)');
  }
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  // A dark pill behind the score so it stays readable over the sun.
  ctx.fillStyle = 'rgba(20, 26, 38, 0.72)';
  roundRect(ctx, WORLD.width - 240, 12, 228, 52, 12);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`Score ${world.score}`, WORLD.width - 40, 30);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(`Parts ${world.partsUsed}  •  Tries ${world.tries}`, WORLD.width - 40, 52);
  // The golden ring pulses.
  if (world.ring) {
    const pulse = 1 + Math.sin(ui.time * 3) * 0.06;
    ctx.save();
    ctx.translate(world.ring.x, world.ring.y);
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, world.ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 214, 10, 0.35)';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(0, 0, world.ring.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Stars to collect, gently bobbing.
  for (const star of world.stars) {
    if (star.taken) continue;
    const bob = Math.sin(ui.time * 2 + star.x) * 5;
    drawStarShape(ctx, star.x, star.y + bob, star.radius, '#ffd60a');
  }
  // Floating score popups.
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    const alpha = 1 - f.life / f.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = f.color;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(f.text, f.x, f.y - f.life * 40);
    ctx.restore();
  }
  // Banner (GOAL!, level name on start).
  if (world.bannerTimer > 0 && world.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.bannerTimer);
    ctx.fillStyle = 'rgba(20, 26, 38, 0.8)';
    roundRect(ctx, WORLD.width / 2 - 260, 150, 520, 74, 16);
    ctx.fill();
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.banner, WORLD.width / 2, 188);
    ctx.restore();
  }
  // Pause veil.
  if (ui.paused && world.status === 'play') {
    ctx.fillStyle = 'rgba(20, 26, 38, 0.45)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — Space to resume', WORLD.width / 2, WORLD.height / 2);
  }
}

function drawToolbar(ctx, world, ui) {
  ctx.fillStyle = COLORS.toolbar;
  ctx.fillRect(0, TOOLBAR_Y, WORLD.width, TOOLBAR_HEIGHT);
  ctx.fillStyle = COLORS.toolbarEdge;
  ctx.fillRect(0, TOOLBAR_Y, WORLD.width, 2);
  const { tools, actions } = toolbarButtons();
  for (const button of tools) {
    const selected = ui.tool === button.id;
    ctx.fillStyle = selected ? '#ffb703' : '#2b3648';
    roundRect(ctx, button.x, button.y, button.width, button.height, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd60a' : '#46587a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = selected ? '#1d2733' : COLORS.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.width / 2, button.y + 26);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#1d2733' : COLORS.textDim;
    const tool = TOOLS.find((entry) => entry.id === button.id);
    ctx.fillText(`${tool.hint}  [${tool.key}]`, button.x + button.width / 2, button.y + 46);
  }
  for (const button of actions) {
    const highlighted = button.id === 'launch' && world.level.id === 'cart' && world.status === 'play';
    ctx.fillStyle = highlighted ? '#06d6a0' : '#2b3648';
    roundRect(ctx, button.x, button.y, button.width, button.height, 10);
    ctx.fill();
    ctx.strokeStyle = highlighted ? '#06d6a0' : '#46587a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = highlighted ? '#06231c' : COLORS.text;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(button.label, button.x + button.width / 2, button.y + 36);
  }
  // Hint line under the top bar, so it never covers the ground where
  // the player builds.
  ctx.fillStyle = 'rgba(20, 26, 38, 0.6)';
  roundRect(ctx, WORLD.width / 2 - 330, 76, 660, 24, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Click to place  •  Drag bodies with Grab  •  Scroll to tilt planks  •  Space pauses  •  L switches level', WORLD.width / 2, 89);
  // Rope preview while aiming the second anchor.
  if (ui.ropeStart) {
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(ui.ropeStart.x, ui.ropeStart.y);
    ctx.lineTo(ui.mouse.x, ui.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffb703';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Click a second point to tie the rope', ui.mouse.x, ui.mouse.y - 16);
  }
  // Ghost of the part about to be placed.
  if (ui.ghost && world.status === 'play') {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.translate(ui.ghost.x, ui.ghost.y);
    ctx.rotate(ui.ghost.angle);
    ctx.fillStyle = '#ffffff';
    if (ui.ghost.kind === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, ui.ghost.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-ui.ghost.width / 2, -ui.ghost.height / 2, ui.ghost.width, ui.ghost.height);
    }
    ctx.restore();
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(15, 22, 34, 0.55)';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('TUMBLEWORKS', WORLD.width / 2, 250);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffd60a';
  ctx.fillText('A physics sandbox — build it, break it, fly it.', WORLD.width / 2, 300);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#e8eef4';
  ctx.fillText('Place blocks, planks, balls and wheels. Tie ropes, pin parts down,', WORLD.width / 2, 350);
  ctx.fillText('then smash towers, bridge gaps and launch carts into the golden ring.', WORLD.width / 2, 378);
  // Level buttons: the name big, a short tagline under it, both inside
  // the button — the full goal lives in the HUD once you are playing.
  const buttons = levelButtons();
  for (const button of buttons) {
    ctx.fillStyle = '#ffb703';
    roundRect(ctx, button.x, button.y, button.width, button.height, 12);
    ctx.fill();
    ctx.fillStyle = '#1d2733';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(button.label, button.x + button.width / 2, button.y + 30);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(button.tag, button.x + button.width / 2, button.y + 52);
  }
  ctx.fillStyle = '#c7d2e0';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Click a level to play  •  1–9 pick a tool  •  Space pauses', WORLD.width / 2, 640);
}

/** The level buttons on the title screen. */
export function levelButtons() {
  const width = 250;
  const height = 66;
  const gap = 18;
  const total = LEVELS.length * width + (LEVELS.length - 1) * gap;
  let x = (WORLD.width - total) / 2;
  const buttons = [];
  for (const level of LEVELS) {
    buttons.push({ id: level.id, label: level.name, tag: level.tag, x, y: 430, width, height });
    x += width + gap;
  }
  return buttons;
}

/** Draw one frame of the game. */
export function render(ctx, world, ui) {
  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, world, ui.time);
  for (const body of world.statics) drawStatic(ctx, body);
  drawConstraints(ctx, world);
  for (const body of world.bodies) {
    if (body.static) continue;
    drawBody(ctx, body);
  }
  drawParticles(ctx, world);
  drawHud(ctx, world, ui);
  drawToolbar(ctx, world, ui);
  if (world.status === 'title') drawTitle(ctx, world);
  ctx.restore();
}
