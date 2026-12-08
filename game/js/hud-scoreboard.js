// Broadcast HUD: scoreboard with clock, stamina and shot-power meters, live
// match statistics, a tactical radar, banners and the full-time panel that
// proves the match can end.

import { TEAMS, clamp, formatClock, possessionPercent } from './match-state.js';
import { roundedRect, toScreen } from './pitch-renderer.js';
import { CONTROL_HELP } from './input-controls.js';

const FONT = '"Segoe UI", Arial, sans-serif';

export function drawScoreboard(ctx, state) {
  // Title block on the left.
  ctx.fillStyle = 'rgba(4,18,40,0.92)';
  roundedRect(ctx, 14, 10, 252, 46, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(56,189,248,0.8)'; ctx.lineWidth = 1.6;
  roundedRect(ctx, 14, 10, 252, 46, 10); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `900 23px ${FONT}`;
  ctx.fillText('AURORA CUP', 28, 34);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('NEON DERBY · AZURE v RUBY', 28, 50);

  // Central score bug: kits, score, half and clock.
  ctx.fillStyle = 'rgba(4,18,40,0.94)';
  roundedRect(ctx, 408, 8, 464, 50, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
  roundedRect(ctx, 408, 8, 464, 50, 12); ctx.stroke();
  drawKitChip(ctx, 424, 18, TEAMS[0]);
  drawKitChip(ctx, 812, 18, TEAMS[1]);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 30px ${FONT}`;
  ctx.fillText(`${TEAMS[0].code}  ${state.score[0]} — ${state.score[1]}  ${TEAMS[1].code}`, 640, 38);
  ctx.fillStyle = '#fde047';
  ctx.font = `800 15px ${FONT}`;
  const phaseLabel = state.phase === 'fulltime' ? 'FULL TIME'
    : state.phase === 'halftime' ? 'HALF TIME'
    : state.phase === 'paused' ? 'PAUSED'
    : `${state.half === 1 ? '1ST' : '2ND'} HALF`;
  ctx.fillText(`${phaseLabel}   ${formatClock(state.clockSeconds)}`, 640, 55);

  // Difficulty and sound state on the right.
  ctx.fillStyle = 'rgba(4,18,40,0.92)';
  roundedRect(ctx, 1014, 10, 252, 46, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(244,114,182,0.7)'; ctx.lineWidth = 1.6;
  roundedRect(ctx, 1014, 10, 252, 46, 10); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fda4af';
  ctx.font = `900 17px ${FONT}`;
  ctx.fillText(['', 'AMATEUR', 'PRO', 'LEGEND'][state.difficulty], 1140, 32);
  ctx.fillStyle = '#ffe4e6';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('1 / 2 / 3 difficulty · M sound', 1140, 50);
}

function drawKitChip(ctx, x, y, team) {
  ctx.fillStyle = team.shirt;
  roundedRect(ctx, x, y, 34, 30, 6); ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(x, y + 12, 34, 5);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.4;
  roundedRect(ctx, x, y, 34, 30, 6); ctx.stroke();
}

export function drawMeters(ctx, state) {
  const controlled = state.controlled;
  // Stamina of the controlled player, bottom-left over the near stand.
  ctx.fillStyle = 'rgba(4,18,40,0.88)';
  roundedRect(ctx, 16, 652, 230, 54, 10); ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bae6fd';
  ctx.font = `800 12px ${FONT}`;
  ctx.fillText(`STAMINA · ${controlled.role} ${controlled.number}`, 28, 670);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundedRect(ctx, 28, 677, 206, 12, 6); ctx.fill();
  const stamina = clamp(controlled.stamina, 0, 1);
  ctx.fillStyle = stamina > 0.35 ? '#34d399' : '#f87171';
  if (stamina > 0.02) { roundedRect(ctx, 28, 677, 206 * stamina, 12, 6); ctx.fill(); }

  // Shot power while charging, with a sweet-spot marker.
  ctx.fillStyle = 'rgba(4,18,40,0.88)';
  roundedRect(ctx, 1034, 652, 230, 54, 10); ctx.fill();
  ctx.fillStyle = '#fecdd3';
  ctx.font = `800 12px ${FONT}`;
  ctx.fillText(state.charging ? 'SHOT POWER — RELEASE K!' : 'SHOT POWER · HOLD K', 1046, 670);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundedRect(ctx, 1046, 677, 206, 12, 6); ctx.fill();
  const power = clamp(state.shotPower, 0, 1);
  if (power > 0.02) {
    const grad = ctx.createLinearGradient(1046, 0, 1252, 0);
    grad.addColorStop(0, '#facc15'); grad.addColorStop(0.72, '#fb923c'); grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    roundedRect(ctx, 1046, 677, 206 * power, 12, 6); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(1046 + 206 * 0.72 - 1, 674, 3, 18);
}

export function drawLiveStats(ctx, state) {
  const [possA, possB] = possessionPercent(state);
  ctx.fillStyle = 'rgba(4,18,40,0.82)';
  roundedRect(ctx, 262, 652, 756, 54, 10); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText(
    `Possession ${possA}%–${possB}%   ·   Shots ${state.stats.shots[0]}–${state.stats.shots[1]}   ·   Passes ${state.stats.passes[0]}–${state.stats.passes[1]}   ·   Tackles ${state.stats.tackles[0]}–${state.stats.tackles[1]}`,
    640, 674);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillText(CONTROL_HELP, 640, 694);
}

export function drawRadar(ctx, state) {
  const x = 1092, y = 470, w = 172, h = 92;
  ctx.fillStyle = 'rgba(4,40,24,0.78)';
  roundedRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  roundedRect(ctx, x, y, w, h, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 14, 0, Math.PI * 2); ctx.stroke();
  for (const player of state.players) {
    const px = x + (player.x / 105) * w;
    const py = y + (player.y / 54) * h;
    ctx.fillStyle = TEAMS[player.team].shirt;
    ctx.beginPath(); ctx.arc(px, py, player === state.controlled ? 4.4 : 3.2, 0, Math.PI * 2); ctx.fill();
    if (player === state.controlled) {
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + (state.ball.x / 105) * w, y + (state.ball.y / 54) * h, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `800 10px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TACTICAL RADAR', x + 6, y + 13);
}

export function drawBanner(ctx, state) {
  if (state.time > state.banner.until || !state.banner.title) return;
  const age = state.time - (state.banner.born ?? state.time);
  const scale = age < 0.28 ? 1 + (0.28 - age) * 1.1 : 1;
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(4,18,40,0.82)';
  roundedRect(ctx, -330, -74, 660, 148, 20); ctx.fill();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
  roundedRect(ctx, -330, -74, 660, 148, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = `900 72px ${FONT}`;
  ctx.fillText(state.banner.title, 0, 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText(state.banner.sub, 0, 52);
  ctx.restore();
}

export function drawMessage(ctx, state) {
  if (state.time > state.messageUntil || !state.message) return;
  ctx.fillStyle = 'rgba(4,18,40,0.88)';
  const width = Math.max(300, state.message.length * 11 + 48);
  roundedRect(ctx, 640 - width / 2, 596, width, 38, 19); ctx.fill();
  ctx.strokeStyle = 'rgba(125,211,252,0.85)'; ctx.lineWidth = 1.6;
  roundedRect(ctx, 640 - width / 2, 596, width, 38, 19); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(state.message, 640, 621);
}

export function drawFullTimePanel(ctx, state) {
  const [possA, possB] = possessionPercent(state);
  const winner = state.score[0] === state.score[1] ? 'HONOURS EVEN'
    : state.score[0] > state.score[1] ? 'AZURE COMETS WIN THE CUP' : 'RUBY ROVERS WIN THE CUP';
  ctx.fillStyle = 'rgba(2,10,28,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = 'rgba(4,18,40,0.96)';
  roundedRect(ctx, 340, 150, 600, 420, 24); ctx.fill();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5;
  roundedRect(ctx, 340, 150, 600, 420, 24); ctx.stroke();
  ctx.textAlign = 'center';
  drawTrophy(ctx, 640, 238);
  ctx.fillStyle = '#fde047';
  ctx.font = `900 44px ${FONT}`;
  ctx.fillText('FULL TIME', 640, 322);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 54px ${FONT}`;
  ctx.fillText(`${TEAMS[0].code} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].code}`, 640, 382);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = `800 21px ${FONT}`;
  ctx.fillText(winner, 640, 416);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText(`Possession ${possA}%–${possB}%    Shots ${state.stats.shots[0]}–${state.stats.shots[1]}`, 640, 458);
  ctx.fillText(`Passes ${state.stats.passes[0]}–${state.stats.passes[1]}    Tackles ${state.stats.tackles[0]}–${state.stats.tackles[1]}`, 640, 488);
  ctx.fillStyle = '#facc15';
  roundedRect(ctx, 500, 508, 280, 44, 22); ctx.fill();
  ctx.fillStyle = '#422006';
  ctx.font = `900 20px ${FONT}`;
  ctx.fillText('PRESS R · REMATCH', 640, 537);
}

function drawTrophy(ctx, cx, cy) {
  const gold = ctx.createLinearGradient(cx - 34, cy - 40, cx + 34, cy + 40);
  gold.addColorStop(0, '#fef08a'); gold.addColorStop(0.55, '#facc15'); gold.addColorStop(1, '#b45309');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy - 42);
  ctx.lineTo(cx + 32, cy - 42);
  ctx.quadraticCurveTo(cx + 30, cy + 4, cx + 10, cy + 14);
  ctx.lineTo(cx + 7, cy + 30);
  ctx.lineTo(cx + 22, cy + 30);
  ctx.lineTo(cx + 22, cy + 42);
  ctx.lineTo(cx - 22, cy + 42);
  ctx.lineTo(cx - 22, cy + 30);
  ctx.lineTo(cx - 7, cy + 30);
  ctx.lineTo(cx - 10, cy + 14);
  ctx.quadraticCurveTo(cx - 30, cy + 4, cx - 32, cy - 42);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + dir * 38, cy - 24, 15, dir < 0 ? Math.PI * 0.4 : Math.PI * 1.1, dir < 0 ? Math.PI * 1.5 : Math.PI * 0.6, dir > 0);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff7ed';
  ctx.font = `900 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('★', cx, cy - 8);
}

export function drawShotTrail(ctx, trail) {
  trail.forEach((point, index) => {
    const alpha = (index / Math.max(1, trail.length)) * 0.55;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3 + index * 0.35, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function screenPointOf(entity) { return toScreen(entity.x, entity.y); }
