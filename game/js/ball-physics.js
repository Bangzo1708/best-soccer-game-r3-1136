// Ball physics: rolling friction, lofted shots with height, post rebounds and
// goal / out-of-bounds detection. The ball is owned while dribbled and free
// while a pass or shot travels, which is what makes passes readable.

import { PITCH, clamp } from './match-state.js';

export function kickBall(state, from, angle, power, loft = 0) {
  const ball = state.ball;
  ball.owner = null;
  ball.lastTouch = from.team;
  ball.x = from.x + Math.cos(angle) * 0.9;
  ball.y = from.y + Math.sin(angle) * 0.9;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = loft;
  ball.z = Math.max(ball.z, 0.05);
}

export function dribbleBall(state, dt) {
  const ball = state.ball;
  const owner = ball.owner;
  if (!owner) return;
  const lead = 0.85 + Math.hypot(owner.vx, owner.vy) * 0.06;
  const tx = owner.x + Math.cos(owner.facing) * lead;
  const ty = owner.y + Math.sin(owner.facing) * lead;
  const blend = clamp(dt * 14, 0, 1);
  ball.x += (tx - ball.x) * blend;
  ball.y += (ty - ball.y) * blend;
  ball.z = 0;
  ball.vx = owner.vx; ball.vy = owner.vy; ball.vz = 0;
  ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 2.4;
}

// Returns 'goal-left' | 'goal-right' | 'out' | null for the main loop to act on.
export function stepFreeBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) { dribbleBall(state, dt); return null; }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 22 * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    ball.vz = ball.vz < -4 ? -ball.vz * 0.42 : 0;
    const friction = Math.pow(0.42, dt); // rolling resistance per second
    ball.vx *= friction;
    ball.vy *= friction;
  } else {
    const drag = Math.pow(0.86, dt);
    ball.vx *= drag; ball.vy *= drag;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 2.2;

  const midY = PITCH.height / 2;
  const inGoalMouth = Math.abs(ball.y - midY) < PITCH.goalHalf && ball.z < 2.6;

  // Posts: small circles at each end of both goal mouths.
  for (const postX of [0, PITCH.width]) {
    for (const postY of [midY - PITCH.goalHalf, midY + PITCH.goalHalf]) {
      const dx = ball.x - postX, dy = ball.y - postY;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 0.42 && ball.z < 2.6) {
        ball.x = postX + (dx / d) * 0.42;
        ball.y = postY + (dy / d) * 0.42;
        const dot = (ball.vx * dx + ball.vy * dy) / d;
        ball.vx -= 1.7 * dot * (dx / d);
        ball.vy -= 1.7 * dot * (dy / d);
        state.shake = Math.max(state.shake, 0.25);
        state.postFlash = state.time;
      }
    }
  }

  if (ball.x < -1.2 && inGoalMouth) return 'goal-left';
  if (ball.x > PITCH.width + 1.2 && inGoalMouth) return 'goal-right';
  if (ball.x < -0.4 || ball.x > PITCH.width + 0.4 || ball.y < -0.4 || ball.y > PITCH.height + 0.4) {
    if (!inGoalMouth || ball.z >= 2.6) return 'out';
  }
  return null;
}

export function ballSpeed(state) {
  return Math.hypot(state.ball.vx, state.ball.vy);
}
