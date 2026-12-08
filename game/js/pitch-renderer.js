// Stadium renderer: floodlit night arena, striped pitch with every marking,
// netted goals, animated players in readable kits and a ball that reads at
// speed. World metres convert to screen pixels through toScreen().

import { PITCH, TEAMS, clamp } from './match-state.js';
import { drawCrowdBand } from './crowd-effects.js';

export const VIEW = { left: 112, top: 112, width: 1056, height: 528 };
export const CANVAS = { width: 1280, height: 720 };

export function toScreen(x, y) {
  return {
    x: VIEW.left + (x / PITCH.width) * VIEW.width,
    y: VIEW.top + (y / PITCH.height) * VIEW.height,
  };
}
export function toWorld(px, py) {
  return {
    x: ((px - VIEW.left) / VIEW.width) * PITCH.width,
    y: ((py - VIEW.top) / VIEW.height) * PITCH.height,
  };
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundedRect };

export function drawStadium(ctx, state, fans) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#071633');
  sky.addColorStop(0.16, '#0b2a52');
  sky.addColorStop(0.2, '#14532d');
  sky.addColorStop(1, '#052e16');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  // Roof arc and light rigs behind the far stand.
  ctx.strokeStyle = 'rgba(125,211,252,0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(640, -330, 470, Math.PI * 0.18, Math.PI * 0.82);
  ctx.stroke();
  for (const fx of [70, 420, 860, 1210]) drawFloodlight(ctx, fx, 58);

  // Far stand full of supporters, then the advertising hoardings.
  ctx.fillStyle = '#0f2447';
  ctx.fillRect(0, 62, 1280, 42);
  drawCrowdBand(ctx, fans, 66, state.time, state.crowdExcitement);
  drawHoardings(ctx, 100, ['AURORA CUP', 'NEON DERBY', 'AZURE v RUBY', 'AURORA CUP', 'NEON DERBY', 'AZURE v RUBY']);

  // Near stand below the pitch.
  drawHoardings(ctx, 646, ['NEON DERBY', 'AURORA CUP', 'PLAY BOLD', 'NEON DERBY', 'AURORA CUP', 'PLAY BOLD']);
  ctx.fillStyle = '#0c1e3d';
  ctx.fillRect(0, 664, 1280, 56);
  drawCrowdBand(ctx, fans, 670, state.time + 2.1, state.crowdExcitement, true);
}

function drawFloodlight(ctx, x, y) {
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 90);
  glow.addColorStop(0, 'rgba(224,242,254,0.85)');
  glow.addColorStop(1, 'rgba(224,242,254,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0f2fe';
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    ctx.beginPath(); ctx.arc(x - 18 + c * 12, y - 7 + r * 13, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(148,197,255,0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x, y + 34); ctx.stroke();
}

function drawHoardings(ctx, y, words) {
  const colours = ['#082f49', '#4c0519', '#172554', '#082f49', '#4c0519', '#172554'];
  words.forEach((word, i) => {
    const x = i * (1280 / words.length);
    ctx.fillStyle = colours[i];
    ctx.fillRect(x, y, 1280 / words.length - 2, 17);
    ctx.fillStyle = i % 2 ? '#fda4af' : '#7dd3fc';
    ctx.font = '800 12px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(word, x + 1280 / words.length / 2, y + 13);
  });
}

export function drawPitch(ctx, state) {
  const { left, top, width, height } = VIEW;
  // Mowing stripes, brighter toward the centre under the lights.
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    const x = left + (i / stripes) * width;
    ctx.fillStyle = i % 2 ? '#15803d' : '#16a34a';
    ctx.fillRect(x, top, width / stripes + 1, height);
  }
  const sheen = ctx.createRadialGradient(640, 376, 80, 640, 376, 720);
  sheen.addColorStop(0, 'rgba(255,255,220,0.16)');
  sheen.addColorStop(1, 'rgba(0,40,10,0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(left, top, width, height);
  // Apron around the playing surface.
  ctx.strokeStyle = '#166534';
  ctx.lineWidth = 26;
  ctx.strokeRect(left - 13, top - 13, width + 26, height + 26);

  ctx.strokeStyle = 'rgba(255,255,255,0.94)';
  ctx.lineWidth = 3;
  ctx.strokeRect(left, top, width, height);
  // Halfway line and centre circle.
  ctx.beginPath(); ctx.moveTo(left + width / 2, top); ctx.lineTo(left + width / 2, top + height); ctx.stroke();
  ctx.beginPath(); ctx.arc(left + width / 2, top + height / 2, 82, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(left + width / 2, top + height / 2, 4.5, 0, Math.PI * 2); ctx.fill();
  // Aurora Cup crest painted at the centre spot.
  ctx.fillStyle = 'rgba(34,211,238,0.30)';
  ctx.beginPath(); ctx.arc(left + width / 2, top + height / 2, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 17px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AC', left + width / 2, top + height / 2 + 6);

  for (const side of [0, 1]) drawPenaltyArea(ctx, side);
  // Corner arcs and flags.
  for (const [cx, cy] of [[left, top], [left + width, top], [left, top + height], [left + width, top + height]]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 22); ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath(); ctx.moveTo(cx, cy - 22); ctx.lineTo(cx + 13, cy - 17); ctx.lineTo(cx, cy - 12); ctx.closePath(); ctx.fill();
  }
  drawGoal(ctx, 0, state);
  drawGoal(ctx, 1, state);
}

function drawPenaltyArea(ctx, side) {
  const { left, top, width, height } = VIEW;
  const midY = top + height / 2;
  const sx = width / PITCH.width, sy = height / PITCH.height;
  const dir = side === 0 ? 1 : -1;
  const goalX = side === 0 ? left : left + width;
  ctx.strokeStyle = 'rgba(255,255,255,0.94)';
  ctx.lineWidth = 3;
  ctx.strokeRect(Math.min(goalX, goalX + dir * PITCH.boxDepth * sx), midY - PITCH.boxHalf * sy,
    PITCH.boxDepth * sx, PITCH.boxHalf * 2 * sy);
  ctx.strokeRect(Math.min(goalX, goalX + dir * PITCH.sixDepth * sx), midY - PITCH.sixHalf * sy,
    PITCH.sixDepth * sx, PITCH.sixHalf * 2 * sy);
  const spotX = goalX + dir * 9.5 * sx;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(spotX, midY, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.arc(spotX, midY, 74, side === 0 ? -0.93 : Math.PI - 0.93, side === 0 ? 0.93 : Math.PI + 0.93);
  ctx.stroke();
}

function drawGoal(ctx, side, state) {
  const mid = toScreen(side === 0 ? 0 : PITCH.width, PITCH.height / 2);
  const halfPx = (PITCH.goalHalf / PITCH.height) * VIEW.height;
  const depth = 34;
  const dir = side === 0 ? -1 : 1;
  const backX = mid.x + dir * depth;
  // Net box with a diamond mesh.
  ctx.fillStyle = 'rgba(226,246,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(mid.x, mid.y - halfPx);
  ctx.lineTo(backX, mid.y - halfPx + 12);
  ctx.lineTo(backX, mid.y + halfPx - 12);
  ctx.lineTo(mid.x, mid.y + halfPx);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    ctx.beginPath();
    ctx.moveTo(mid.x, mid.y - halfPx + t * halfPx * 2);
    ctx.lineTo(backX, mid.y - halfPx + 12 + t * (halfPx * 2 - 24));
    ctx.stroke();
  }
  for (let i = 1; i < 4; i++) {
    const x = mid.x + dir * depth * (i / 4);
    ctx.beginPath(); ctx.moveTo(x, mid.y - halfPx + 3 * i); ctx.lineTo(x, mid.y + halfPx - 3 * i); ctx.stroke();
  }
  const flash = state.postFlash && state.time - state.postFlash < 0.35;
  ctx.strokeStyle = flash ? '#fde047' : '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mid.x, mid.y - halfPx);
  ctx.lineTo(mid.x, mid.y + halfPx);
  ctx.stroke();
  ctx.fillStyle = flash ? '#fde047' : '#ffffff';
  for (const py of [mid.y - halfPx, mid.y + halfPx]) {
    ctx.beginPath(); ctx.arc(mid.x, py, 5, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawPlayer(ctx, player, state) {
  const pos = toScreen(player.x, player.y);
  const team = TEAMS[player.team];
  const speed = Math.hypot(player.vx, player.vy);
  const stride = Math.sin(player.runPhase * 3.2) * clamp(speed / 7, 0, 1);
  const bob = Math.abs(Math.sin(player.runPhase * 3.2)) * clamp(speed / 7, 0, 1) * 2.2;
  const celebrateLift = player.celebrate > 0 ? Math.abs(Math.sin(state.time * 9 + player.index)) * 9 : 0;
  const diveShift = player.dive > 0 ? Math.sin(clamp(player.dive, 0, 1) * Math.PI) * 16 : 0;
  const diveDir = player.diveDir || 1;
  const x = pos.x;
  const y = pos.y - bob - celebrateLift;

  // Ground shadow stays on the turf while the body bobs.
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath(); ctx.ellipse(pos.x + 3, pos.y + 13, 13, 4.6, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.24, 1.24);
  if (player.slide > 0) ctx.rotate(player.facing * 0.12);
  if (player.dive > 0) ctx.translate(0, diveShift * diveDir);

  const shirt = player.role === 'GK' ? team.keeper : team.shirt;
  const shirtDark = player.role === 'GK' ? '#a16207' : team.shirtDark;
  // Legs with socks and boots, swinging against the arm swing.
  for (const sideSign of [-1, 1]) {
    const swing = stride * 8 * sideSign;
    ctx.strokeStyle = player.skin;
    ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sideSign * 4, 4); ctx.lineTo(sideSign * 4 + swing * 0.5, 10); ctx.stroke();
    ctx.strokeStyle = team.socks;
    ctx.beginPath(); ctx.moveTo(sideSign * 4 + swing * 0.5, 10); ctx.lineTo(sideSign * 4 + swing, 15); ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.fillRect(sideSign * 4 + swing - 3, 14, 7, 3.4);
  }
  // Shorts.
  ctx.fillStyle = team.shorts;
  roundedRect(ctx, -8.5, -1, 17, 8, 3); ctx.fill();
  // Arms: raised in celebration, spread for a keeper, swinging while running.
  ctx.strokeStyle = player.skin;
  ctx.lineWidth = 4.6;
  for (const sideSign of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sideSign * 8, -11);
    if (player.celebrate > 0) ctx.lineTo(sideSign * 14, -24);
    else if (player.role === 'GK') ctx.lineTo(sideSign * 15, -6 + stride * 2);
    else ctx.lineTo(sideSign * 11, -2 - stride * 6 * sideSign);
    ctx.stroke();
    if (player.role === 'GK') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(sideSign * 15, -6 + stride * 2, 3.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Shirt with a chest band and the squad number.
  const gradient = ctx.createLinearGradient(0, -16, 0, 2);
  gradient.addColorStop(0, shirt);
  gradient.addColorStop(1, shirtDark);
  ctx.fillStyle = gradient;
  roundedRect(ctx, -9.5, -16, 19, 17, 5); ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(-9.5, -9, 19, 3.4);
  ctx.fillStyle = player.role === 'GK' ? '#422006' : '#ffffff';
  ctx.font = '900 10px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(player.number), 0, -10.5);
  // Head and hair.
  ctx.fillStyle = player.skin;
  ctx.beginPath(); ctx.arc(0, -21, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath(); ctx.arc(0, -23.4, 6.2, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-6.2, -23.4, 12.4, 2.6);
  ctx.restore();

  // Selection ring and name plate for the controlled Comet.
  if (player === state.controlled && state.phase === 'play') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(pos.x, pos.y + 13, 17, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(8,47,73,0.88)';
    roundedRect(ctx, pos.x - 34, pos.y - 52, 68, 17, 8); ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.font = '800 11px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`YOU · ${player.role} ${player.number}`, pos.x, pos.y - 40);
  }
}

export function drawBall(ctx, state) {
  const ball = state.ball;
  const pos = toScreen(ball.x, ball.y);
  const lift = ball.z * 13;
  const radius = 7.5 + ball.z * 1.7;
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(pos.x + ball.z * 4, pos.y + 5, radius * 0.95, radius * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  const y = pos.y - lift;
  const body = ctx.createRadialGradient(pos.x - 3, y - 3, 1, pos.x, y, radius);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.75, '#e2e8f0');
  body.addColorStop(1, '#94a3b8');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(pos.x, y, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Pentagons rotate with the spin so the ball reads at speed.
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 5; i++) {
    const angle = ball.spin + (i / 5) * Math.PI * 2;
    const px = pos.x + Math.cos(angle) * radius * 0.58;
    const py = y + Math.sin(angle) * radius * 0.58;
    ctx.beginPath(); ctx.arc(px, py, radius * 0.24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(pos.x, y, radius * 0.30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath(); ctx.arc(pos.x, y, radius * 0.13, 0, Math.PI * 2); ctx.fill();
}

export function drawPassIndicator(ctx, state) {
  if (!state.passTarget || !state.ball.owner || state.ball.owner.team !== 0) return;
  const from = toScreen(state.ball.x, state.ball.y);
  const to = toScreen(state.passTarget.x, state.passTarget.y);
  ctx.strokeStyle = 'rgba(253,224,71,0.75)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#fde047';
  ctx.beginPath(); ctx.ellipse(to.x, to.y + 13, 15, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
}
