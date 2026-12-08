// Team AI for Aurora Cup: formation shifting with the ball, two-man pressing,
// support runs into space, marking, and goalkeepers who set, rush and dive.
// The controlled Comet is exempt; every other player on both teams uses this.

import { PITCH, clamp, distance, teamPlayers } from './match-state.js';

const DIFFICULTY = {
  1: { speed: 0.86, press: 16, reaction: 0.55, shotRange: 24 },
  2: { speed: 0.97, press: 22, reaction: 0.8, shotRange: 30 },
  3: { speed: 1.07, press: 30, reaction: 1.0, shotRange: 36 },
};

export function difficultySettings(state) { return DIFFICULTY[state.difficulty] || DIFFICULTY[2]; }

function moveToward(player, tx, ty, maxSpeed, dt) {
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.25) { player.vx *= 0.7; player.vy *= 0.7; return; }
  const desired = Math.min(maxSpeed, d * 2.2);
  const blend = clamp(dt * 6, 0, 1);
  player.vx += ((dx / d) * desired - player.vx) * blend;
  player.vy += ((dy / d) * desired - player.vy) * blend;
}

export function integratePlayer(player, dt) {
  player.x = clamp(player.x + player.vx * dt, -2, PITCH.width + 2);
  player.y = clamp(player.y + player.vy * dt, -1.5, PITCH.height + 1.5);
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 0.6) player.facing = Math.atan2(player.vy, player.vx);
  player.runPhase += speed * dt * 2.6;
  player.stamina = clamp(player.stamina + (speed > 8 ? -dt * 0.055 : dt * 0.03), 0.15, 1);
  if (player.celebrate > 0) player.celebrate -= dt;
  if (player.dive > 0) player.dive -= dt;
  if (player.slide > 0) player.slide -= dt;
}

function formationTarget(state, player) {
  const ball = state.ball;
  const weHaveBall = ball.owner && ball.owner.team === player.team;
  const shiftX = (ball.x - PITCH.width / 2) * (weHaveBall ? 0.34 : 0.26);
  const shiftY = (ball.y - PITCH.height / 2) * 0.22;
  let tx = player.home.x + shiftX;
  let ty = player.home.y + shiftY;
  // Attackers stretch the pitch when their team owns the ball.
  if (weHaveBall && player.role !== 'GK') {
    tx += (player.team === 0 ? 1 : -1) * (player.index >= 4 ? 5 : 2);
    ty += (player.home.y - PITCH.height / 2) * 0.18;
  }
  return { x: clamp(tx, 2, PITCH.width - 2), y: clamp(ty, 2.5, PITCH.height - 2.5) };
}

function goalkeeperTarget(state, keeper) {
  const ball = state.ball;
  const goalX = keeper.team === 0 ? 0 : PITCH.width;
  const midY = PITCH.height / 2;
  const ballDist = Math.abs(ball.x - goalX);
  const depth = clamp(2.2 + (34 - ballDist) * 0.10, 2.2, 7.5);
  const angleY = midY + (ball.y - midY) * clamp(1 - ballDist / 70, 0.25, 0.82);
  return { x: goalX + (keeper.team === 0 ? depth : -depth), y: clamp(angleY, midY - 6.5, midY + 6.5) };
}

export function nearestOpponent(state, player) {
  let best = null, bestD = Infinity;
  for (const other of state.players) {
    if (other.team === player.team) continue;
    const d = distance(player, other);
    if (d < bestD) { bestD = d; best = other; }
  }
  return { player: best, distance: bestD };
}

export function bestPassOption(state, passer, aimAngle) {
  let best = null, bestScore = -Infinity;
  for (const mate of teamPlayers(state, passer.team)) {
    if (mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x, dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    const angleDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle), Math.cos(Math.atan2(dy, dx) - aimAngle)));
    const forward = (passer.team === 0 ? dx : -dx) * 0.55;
    const openness = nearestOpponent(state, mate).distance;
    const score = -angleDiff * 26 - Math.abs(d - 16) * 0.35 + forward + openness * 0.8;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

// One AI tick for every non-controlled player. Decisions that kick the ball
// are returned as intents so main.js owns scoring, sound and statistics.
export function updateTeamAI(state, dt) {
  const intents = [];
  const ball = state.ball;
  const settings = difficultySettings(state);
  const ownerTeam = ball.owner ? ball.owner.team : -1;

  for (const teamId of [0, 1]) {
    const squad = teamPlayers(state, teamId);
    const defending = ownerTeam !== -1 && ownerTeam !== teamId;
    const sortedByBall = [...squad].filter((p) => p.role !== 'GK')
      .sort((a, b) => distance(a, ball) - distance(b, ball));

    for (const player of squad) {
      if (player === state.controlled && teamId === 0) continue;
      if (player === ball.owner) continue; // carrier handled below / by human
      const baseSpeed = 7.4 * player.pace * (teamId === 1 ? settings.speed : 0.99) * (0.72 + player.stamina * 0.28);

      if (player.role === 'GK') {
        const target = goalkeeperTarget(state, player);
        moveToward(player, target.x, target.y, baseSpeed * 1.25, dt);
        continue;
      }

      const pressRank = sortedByBall.indexOf(player);
      const looseBall = !ball.owner;
      if ((defending && pressRank < 2 && distance(player, ball) < settings.press) ||
          (looseBall && pressRank === 0)) {
        // Press the carrier's front shoulder, not the ball itself.
        const carrier = ball.owner;
        const tx = carrier ? carrier.x + Math.cos(carrier.facing) * 1.1 : ball.x;
        const ty = carrier ? carrier.y + Math.sin(carrier.facing) * 1.1 : ball.y;
        moveToward(player, tx, ty, baseSpeed * 1.12, dt);
      } else if (ownerTeam === teamId && player.index >= 4) {
        const target = formationTarget(state, player);
        const runAhead = player.role === 'ST' ? 7 : 3.5;
        moveToward(player, target.x + (teamId === 0 ? runAhead : -runAhead), target.y, baseSpeed, dt);
      } else {
        const target = formationTarget(state, player);
        moveToward(player, target.x, target.y, baseSpeed * 0.92, dt);
      }
    }
  }

  // Ruby carrier brain: dribble into space, pass under pressure, shoot in range.
  const carrier = ball.owner;
  if (carrier && carrier.team === 1) {
    const goal = { x: 0, y: PITCH.height / 2 };
    const distGoal = distance(carrier, goal);
    const pressure = nearestOpponent(state, carrier).distance;
    carrier.decisionTimer = (carrier.decisionTimer || 0) - dt;
    if (carrier.decisionTimer <= 0) {
      carrier.decisionTimer = 0.55 / settings.reaction;
      if (distGoal < settings.shotRange && Math.abs(carrier.y - PITCH.height / 2) < 17) {
        intents.push({ type: 'shoot', player: carrier });
      } else if (pressure < 5.5) {
        const mate = bestPassOption(state, carrier, Math.PI);
        if (mate) intents.push({ type: 'pass', player: carrier, target: mate });
      }
    }
    const weave = Math.sin(state.time * 1.7 + carrier.index) * 6;
    moveToward(carrier, goal.x + 4, clamp(PITCH.height / 2 + weave, 5, PITCH.height - 5),
      7.6 * carrier.pace * settings.speed, dt);
  }
  return intents;
}
