// Crowd and celebration effects: seeded supporters who bounce harder as the
// ball nears a goal, confetti cannons, grass kick-up and shot trails.

import { seededRandom } from './match-state.js';

const CROWD_COLOURS = ['#f8fafc', '#38bdf8', '#fda4af', '#fde68a', '#a7f3d0', '#c4b5fd', '#fca5a5', '#93c5fd'];

export function buildCrowd(seed = 99) {
  const rng = seededRandom(seed);
  const fans = [];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 150; i++) {
      fans.push({
        x: 8 + rng() * 1264,
        row,
        colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)],
        phase: rng() * Math.PI * 2,
        skin: ['#f1c27d', '#c68642', '#8d5524', '#ffdbac'][Math.floor(rng() * 4)],
      });
    }
  }
  return fans;
}

export function drawCrowdBand(ctx, fans, topY, time, excitement, flip = false) {
  for (const fan of fans) {
    const bounce = Math.abs(Math.sin(time * (2 + excitement * 5) + fan.phase)) * (1 + excitement * 5);
    const y = topY + fan.row * 11 - bounce * (flip ? -0.4 : 1);
    ctx.fillStyle = fan.colour;
    ctx.fillRect(fan.x, y + 4, 5, 6);
    ctx.fillStyle = fan.skin;
    ctx.beginPath();
    ctx.arc(fan.x + 2.5, y + 2.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (excitement > 0.72) {
      ctx.strokeStyle = fan.colour;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fan.x, y + 5); ctx.lineTo(fan.x - 3, y - 2);
      ctx.moveTo(fan.x + 5, y + 5); ctx.lineTo(fan.x + 8, y - 2);
      ctx.stroke();
    }
  }
}

export function createEffects() {
  return { confetti: [], grass: [], trail: [], rings: [] };
}

export function burstConfetti(effects, rng, originX, originY, count = 130) {
  const colours = ['#22d3ee', '#f43f5e', '#facc15', '#ffffff', '#34d399', '#a78bfa'];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (rng() - 0.5) * 1.9;
    const speed = 160 + rng() * 340;
    effects.confetti.push({
      x: originX + (rng() - 0.5) * 260,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 5 + rng() * 6,
      h: 3 + rng() * 5,
      rot: rng() * Math.PI,
      vr: (rng() - 0.5) * 14,
      colour: colours[Math.floor(rng() * colours.length)],
      life: 2.6 + rng() * 1.6,
    });
  }
}

export function kickUpGrass(effects, rng, x, y, count = 10) {
  for (let i = 0; i < count; i++) {
    effects.grass.push({
      x, y,
      vx: (rng() - 0.5) * 130,
      vy: -40 - rng() * 130,
      life: 0.45 + rng() * 0.4,
      size: 2 + rng() * 3,
    });
  }
}

export function updateEffects(effects, dt) {
  for (const piece of effects.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 300 * dt;
    piece.vx *= Math.pow(0.35, dt);
    piece.rot += piece.vr * dt;
    piece.life -= dt;
  }
  effects.confetti = effects.confetti.filter((p) => p.life > 0 && p.y < 740);
  for (const blade of effects.grass) {
    blade.x += blade.vx * dt;
    blade.y += blade.vy * dt;
    blade.vy += 520 * dt;
    blade.life -= dt;
  }
  effects.grass = effects.grass.filter((p) => p.life > 0);
  for (const ring of effects.rings) { ring.r += 90 * dt; ring.life -= dt; }
  effects.rings = effects.rings.filter((r) => r.life > 0);
}

export function drawEffects(ctx, effects) {
  for (const blade of effects.grass) {
    ctx.fillStyle = 'rgba(74,222,128,0.85)';
    ctx.fillRect(blade.x, blade.y, blade.size, blade.size * 0.6);
  }
  for (const ring of effects.rings) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, ring.life)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const piece of effects.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rot);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    ctx.restore();
  }
}
