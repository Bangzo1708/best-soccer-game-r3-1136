// Aurora Cup — Neon Derby Soccer. Main loop and match direction: human
// control of the Azure Comets, passing / through-balls / charged shots,
// tackling, goals, halves, full time, and deterministic screenshot scenes
// (?shot=cover|attack|goal|fulltime) that render the game's own code.

import {
  PITCH, TEAMS, clamp, createMatch, distance, resetKickoff, seededRandom,
  showBanner, showMessage, teamPlayers,
} from './match-state.js';
import { ballSpeed, kickBall, stepFreeBall } from './ball-physics.js';
import { bestPassOption, difficultySettings, integratePlayer, nearestOpponent, updateTeamAI } from './players-ai.js';
import { createInput } from './input-controls.js';
import { drawBall, drawPassIndicator, drawPitch, drawPlayer, drawStadium, toScreen, toWorld } from './pitch-renderer.js';
import {
  drawBanner, drawFullTimePanel, drawLiveStats, drawMessage, drawMeters,
  drawRadar, drawScoreboard, drawShotTrail,
} from './hud-scoreboard.js';
import { buildCrowd, burstConfetti, createEffects, drawEffects, kickUpGrass, updateEffects } from './crowd-effects.js';
import { createAudio } from './audio-synth.js';

const canvas = document.getElementById('match-canvas');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotScene = params.get('shot');

const state = createMatch(seed);
const input = createInput(canvas);
const audio = createAudio();
const fans = buildCrowd(99);
const effects = createEffects();
state.ball.kickCooldown = 0;
state.ball.lastKicker = null;
state.keeperTimer = 0;
state.stealCooldown = 0;

resetKickoff(state, 0);
showBanner(state, 'KICK OFF', 'Azure Comets v Ruby Rovers — first to glory', 2.4);

function aimAngle(from) {
  if (input.mouse.seen) {
    const target = toWorld(input.mouse.x, input.mouse.y);
    return Math.atan2(target.y - from.y, target.x - from.x);
  }
  return from.team === 0 ? 0 : Math.PI;
}

function executePass(passer, target, throughBall = false) {
  if (!target) return;
  const lead = throughBall ? 7.5 : 1.6;
  const tx = target.x + (passer.team === 0 ? lead : -lead) + target.vx * 0.35;
  const ty = target.y + target.vy * 0.35;
  const angle = Math.atan2(ty - passer.y, tx - passer.x);
  const dist = Math.hypot(tx - passer.x, ty - passer.y);
  kickBall(state, passer, angle, clamp(13 + dist * 0.85, 15, 34), throughBall ? 1.6 : 0.4);
  state.ball.kickCooldown = 0.38;
  state.ball.lastKicker = passer;
  state.stats.passes[passer.team] += 1;
  audio.kick(0.35);
  const spot = toScreen(passer.x, passer.y);
  kickUpGrass(effects, state.rng, spot.x, spot.y + 12, 6);
  if (throughBall) showMessage(state, 'Through-ball released — chase it down!');
}

function executeShot(shooter, power01) {
  const goalX = shooter.team === 0 ? PITCH.width : 0;
  let targetY = PITCH.height / 2;
  if (shooter.team === 0 && input.mouse.seen) {
    targetY = clamp(toWorld(input.mouse.x, input.mouse.y).y, PITCH.height / 2 - 4.2, PITCH.height / 2 + 4.2);
  } else {
    const keeper = teamPlayers(state, 1 - shooter.team)[0];
    targetY = PITCH.height / 2 + (keeper.y < PITCH.height / 2 ? 3.4 : -3.4);
  }
  const angle = Math.atan2(targetY - shooter.y, goalX - shooter.x);
  const wobble = power01 > 0.86 ? (state.rng() - 0.5) * 0.05 : 0;
  kickBall(state, shooter, angle + wobble, 24 + power01 * 26, 2.2 + power01 * 5.2);
  state.ball.kickCooldown = 0.45;
  state.ball.lastKicker = shooter;
  state.stats.shots[shooter.team] += 1;
  state.crowdExcitement = Math.min(1, state.crowdExcitement + 0.35);
  audio.kick(0.55 + power01 * 0.45);
  const spot = toScreen(shooter.x, shooter.y);
  kickUpGrass(effects, state.rng, spot.x, spot.y + 12, 14);
  effects.rings.push({ x: spot.x, y: spot.y + 12, r: 6, life: 0.55 });
}

function switchControlled() {
  const candidates = teamPlayers(state, 0).filter((p) => p.role !== 'GK');
  candidates.sort((a, b) => distance(a, state.ball) - distance(b, state.ball));
  state.controlled = candidates[0] === state.controlled ? candidates[1] : candidates[0];
}

function attemptTackle() {
  const tackler = state.controlled;
  tackler.slide = 0.55;
  audio.tackle();
  const spot = toScreen(tackler.x, tackler.y);
  kickUpGrass(effects, state.rng, spot.x, spot.y + 12, 16);
  const carrier = state.ball.owner;
  if (carrier && carrier.team === 1 && distance(tackler, carrier) < 3.1) {
    state.ball.owner = tackler;
    state.ball.lastTouch = 0;
    state.stats.tackles[0] += 1;
    state.stealCooldown = 1.2;
    showMessage(state, 'Crunching tackle — Comets ball!');
  } else if (!carrier && distance(tackler, state.ball) < 2.4) {
    state.ball.owner = tackler;
    state.ball.lastTouch = 0;
  }
}

function handleHumanInput(dt, pressed) {
  const me = state.controlled;
  const axis = input.axis();
  const sprinting = (input.keys.has('shift')) && me.stamina > 0.18;
  const carrier = state.ball.owner;
  const iHaveBall = carrier === me;
  const topSpeed = (sprinting ? 11.4 : 8.1) * me.pace * (iHaveBall ? 0.92 : 1) * (0.72 + me.stamina * 0.28);
  const blend = clamp(dt * 8, 0, 1);
  me.vx += (axis.x * topSpeed - me.vx) * blend;
  me.vy += (axis.y * topSpeed - me.vy) * blend;
  if (sprinting && (axis.x || axis.y)) me.stamina = clamp(me.stamina - dt * 0.16, 0, 1);

  if (pressed.has('q')) switchControlled();
  if ((pressed.has('j') || pressed.has('mouse')) && carrier && carrier.team === 0) {
    executePass(carrier, bestPassOption(state, carrier, aimAngle(carrier)));
  }
  if (pressed.has('l')) {
    if (carrier && carrier.team === 0) {
      executePass(carrier, bestPassOption(state, carrier, aimAngle(carrier)), true);
    } else {
      attemptTackle();
    }
  }
  if (input.keys.has('k') && carrier && carrier.team === 0) {
    state.charging = true;
    state.shotPower = clamp(state.shotPower + dt * 1.15, 0, 1);
  } else if (state.charging) {
    state.charging = false;
    if (carrier && carrier.team === 0 && state.shotPower > 0.08) executeShot(carrier, state.shotPower);
    state.shotPower = 0;
  }
}

function receiveFreeBall(dt) {
  const ball = state.ball;
  if (ball.owner || ball.kickCooldown > 0) return;
  const speed = ballSpeed(state);
  for (const player of state.players) {
    const reach = player.role === 'GK' ? 2.5 : 1.55;
    if (distance(player, ball) > reach || ball.z > 2.5) continue;
    if (player.role === 'GK' && speed > 21) {
      // Full-stretch save: parry wide, crowd gasps, rebound stays live.
      player.dive = 0.85;
      player.diveDir = ball.y < player.y ? -1 : 1;
      const away = player.team === 0 ? 1 : -1;
      ball.vx = away * (7 + state.rng() * 6);
      ball.vy = (ball.y < PITCH.height / 2 ? -1 : 1) * (8 + state.rng() * 7);
      ball.vz = 3.2;
      ball.lastTouch = player.team;
      ball.kickCooldown = 0.5;
      state.crowdExcitement = 1;
      audio.crowdGasp();
      showMessage(state, `Saved! ${TEAMS[player.team].code} keeper at full stretch!`);
      return;
    }
    if (speed > 30 && player.role !== 'GK') continue; // too hot to control
    ball.owner = player;
    ball.lastTouch = player.team;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    if (player.team === 0 && player.role !== 'GK') state.controlled = player;
    if (player.role === 'GK') state.keeperTimer = 1.1;
    return;
  }
}

function updateSteals(dt) {
  state.stealCooldown = Math.max(0, state.stealCooldown - dt);
  const carrier = state.ball.owner;
  if (!carrier || state.stealCooldown > 0 || carrier.role === 'GK') return;
  const settings = difficultySettings(state);
  for (const hunter of state.players) {
    if (hunter.team === carrier.team || hunter.role === 'GK') continue;
    if (hunter === state.controlled) continue; // human must press L
    if (distance(hunter, carrier) < 1.7 && state.rng() < dt * 0.85 * settings.reaction) {
      state.ball.owner = hunter;
      state.ball.lastTouch = hunter.team;
      state.stats.tackles[hunter.team] += 1;
      state.stealCooldown = 1.4;
      if (hunter.team === 0) { state.controlled = hunter; showMessage(state, 'Won it back — counter-attack!'); }
      else showMessage(state, 'Pressed and robbed — Ruby break!');
      audio.tackle();
      return;
    }
  }
}

function awardGoal(scoringTeam) {
  state.score[scoringTeam] += 1;
  state.phase = 'goal';
  state.phaseTimer = 3.4;
  state.crowdExcitement = 1;
  state.shake = 0.7;
  const scorer = state.ball.lastKicker;
  state.lastScorer = scorer;
  for (const player of teamPlayers(state, scoringTeam)) {
    if (player.role !== 'GK') player.celebrate = 3.2;
  }
  showBanner(state, 'GOAL!', `${TEAMS[scoringTeam].name}  ${state.score[0]} — ${state.score[1]}`, 3.2);
  burstConfetti(effects, state.rng, scoringTeam === 0 ? 1010 : 270, 180, 170);
  audio.goalCrowd();
  audio.whistle();
}

function restartFromOut() {
  const ball = state.ball;
  const lastTouch = ball.lastTouch;
  let receiver = null;
  let label = 'Throw-in';
  if (ball.y < 0 || ball.y > PITCH.height) {
    const team = 1 - lastTouch;
    receiver = teamPlayers(state, team).filter((p) => p.role !== 'GK')
      .sort((a, b) => distance(a, ball) - distance(b, ball))[0];
    receiver.x = clamp(ball.x, 3, PITCH.width - 3);
    receiver.y = ball.y < 0 ? 1.6 : PITCH.height - 1.6;
    label = `Throw-in · ${TEAMS[team].code}`;
  } else {
    const atLeft = ball.x < PITCH.width / 2;
    const defendingTeam = atLeft ? 0 : 1;
    if (lastTouch === defendingTeam) {
      const team = 1 - defendingTeam;
      receiver = teamPlayers(state, team)[6];
      receiver.x = atLeft ? 2.2 : PITCH.width - 2.2;
      receiver.y = ball.y < PITCH.height / 2 ? 2.2 : PITCH.height - 2.2;
      label = `Corner kick · ${TEAMS[team].code}`;
    } else {
      receiver = teamPlayers(state, defendingTeam)[0];
      label = `Goal kick · ${TEAMS[defendingTeam].code}`;
      state.keeperTimer = 0.9;
    }
  }
  ball.x = receiver.x; ball.y = receiver.y; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = receiver;
  ball.lastTouch = receiver.team;
  if (receiver.team === 0 && receiver.role !== 'GK') state.controlled = receiver;
  showMessage(state, label);
  audio.whistle();
}

function updateClock(dt) {
  state.clockSeconds += dt * 30; // three real minutes make a full ninety
  if (state.half === 1 && state.clockSeconds >= 2700) {
    state.clockSeconds = 2700;
    state.phase = 'halftime';
    state.phaseTimer = 3.2;
    showBanner(state, 'HALF TIME', `${TEAMS[0].code} ${state.score[0]} — ${state.score[1]} ${TEAMS[1].code} · oranges all round`, 3.1);
    audio.whistle(true);
  } else if (state.half === 2 && state.clockSeconds >= 5400) {
    state.clockSeconds = 5400;
    state.phase = 'fulltime';
    state.crowdExcitement = 1;
    burstConfetti(effects, state.rng, 640, 170, 220);
    audio.whistle(true);
    audio.goalCrowd();
  }
}

function updateMatch(dt) {
  const pressed = input.consumePressed();
  if (pressed.size) audio.unlock();
  if (pressed.has('m')) showMessage(state, audio.toggleMute() ? 'Sound off' : 'Sound on');
  if (['1', '2', '3'].includes([...pressed][0]) || pressed.has('1') || pressed.has('2') || pressed.has('3')) {
    state.difficulty = pressed.has('1') ? 1 : pressed.has('3') ? 3 : 2;
    showMessage(state, `Difficulty: ${['', 'Amateur', 'Pro', 'Legend'][state.difficulty]}`);
  }
  if (pressed.has('r')) {
    const difficulty = state.difficulty;
    Object.assign(state, createMatch(seed));
    state.difficulty = difficulty;
    state.ball.kickCooldown = 0; state.keeperTimer = 0; state.stealCooldown = 0;
    effects.confetti = []; effects.grass = []; effects.trail = [];
    resetKickoff(state, 0);
    showBanner(state, 'KICK OFF', 'Rematch — Azure Comets v Ruby Rovers', 2.2);
    return;
  }
  if (pressed.has('p') || pressed.has('escape')) {
    if (state.phase === 'paused') state.phase = state.phaseBeforePause;
    else if (state.phase === 'play' || state.phase === 'kickoff') {
      state.phaseBeforePause = state.phase;
      state.phase = 'paused';
      showBanner(state, 'PAUSED', 'Press P to resume · R to restart', 999);
    }
  }
  if (state.phase === 'paused' || state.phase === 'fulltime') return;

  state.time += dt;
  state.shake = Math.max(0, state.shake - dt * 1.8);
  state.ball.kickCooldown = Math.max(0, (state.ball.kickCooldown || 0) - dt);
  const nearGoal = Math.min(state.ball.x, PITCH.width - state.ball.x) < 24;
  const targetExcitement = state.phase === 'goal' ? 1 : nearGoal ? 0.82 : 0.42;
  state.crowdExcitement += (targetExcitement - state.crowdExcitement) * clamp(dt * 2.2, 0, 1);

  if (state.phase === 'kickoff' || state.phase === 'goal' || state.phase === 'halftime') {
    state.phaseTimer -= dt;
    for (const player of state.players) integratePlayer(player, dt);
    if (state.phase === 'goal') stepFreeBall(state, dt);
    if (state.phaseTimer <= 0) {
      if (state.phase === 'goal') {
        const conceding = state.lastScorer ? 1 - state.lastScorer.team : 1;
        resetKickoff(state, conceding);
        showBanner(state, 'KICK OFF', `${TEAMS[conceding].name} to restart`, 1.6);
      } else if (state.phase === 'halftime') {
        state.half = 2;
        resetKickoff(state, 1);
        showBanner(state, 'SECOND HALF', 'Ruby Rovers kick off', 1.8);
      } else {
        state.phase = 'play';
        audio.whistle();
      }
    }
    updateEffects(effects, dt);
    return;
  }

  // Live play.
  updateClock(dt);
  if (state.phase !== 'play') return;
  if (state.ball.owner) state.stats.possession[state.ball.owner.team] += dt;

  handleHumanInput(dt, pressed);
  for (const intent of updateTeamAI(state, dt)) {
    if (state.ball.owner !== intent.player) continue;
    if (intent.type === 'pass') executePass(intent.player, intent.target);
    if (intent.type === 'shoot') executeShot(intent.player, 0.55 + state.rng() * 0.35);
  }
  if (state.ball.owner && state.ball.owner.role === 'GK') {
    state.keeperTimer -= dt;
    if (state.keeperTimer <= 0) {
      const keeper = state.ball.owner;
      const mate = bestPassOption(state, keeper, keeper.team === 0 ? 0 : Math.PI);
      executePass(keeper, mate);
    }
  }
  for (const player of state.players) integratePlayer(player, dt);
  updateSteals(dt);

  const event = stepFreeBall(state, dt);
  if (event === 'goal-left') awardGoal(1);
  else if (event === 'goal-right') awardGoal(0);
  else if (event === 'out') restartFromOut();
  else receiveFreeBall(dt);

  // Shot trail in screen space.
  if (!state.ball.owner && ballSpeed(state) > 17) {
    const spot = toScreen(state.ball.x, state.ball.y);
    effects.trail.push({ x: spot.x, y: spot.y - state.ball.z * 13 });
    if (effects.trail.length > 18) effects.trail.shift();
  } else if (effects.trail.length) effects.trail.shift();

  // Pass indicator target for the human carrier.
  const carrier = state.ball.owner;
  state.passTarget = carrier && carrier.team === 0
    ? bestPassOption(state, carrier, aimAngle(carrier)) : null;
  updateEffects(effects, dt);
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    const rng = seededRandom(Math.floor(state.time * 60) + 5);
    ctx.translate((rng() - 0.5) * state.shake * 9, (rng() - 0.5) * state.shake * 7);
  }
  drawStadium(ctx, state, fans);
  drawPitch(ctx, state);
  drawPassIndicator(ctx, state);
  drawShotTrail(ctx, effects.trail);
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, player, state);
  drawBall(ctx, state);
  drawEffects(ctx, effects);
  ctx.restore();
  drawScoreboard(ctx, state);
  drawRadar(ctx, state);
  drawMeters(ctx, state);
  drawLiveStats(ctx, state);
  drawMessage(ctx, state);
  if (state.phase === 'fulltime') drawFullTimePanel(ctx, state);
  else drawBanner(ctx, state);
}

// ---- Deterministic screenshot scenes: the game's own renderer, posed. ----
function posePlayer(index, x, y, facing, extra = {}) {
  const player = state.players[index];
  player.x = x; player.y = y; player.facing = facing;
  player.vx = Math.cos(facing) * (extra.speed || 0);
  player.vy = Math.sin(facing) * (extra.speed || 0);
  Object.assign(player, extra);
  return player;
}

function setupShotScene(name) {
  state.frozen = true;
  state.phase = 'play';
  state.time = 12.35;
  state.banner.until = 0;
  state.score = [2, 1];
  state.half = 2;
  state.clockSeconds = 67 * 60 + 24;
  state.stats = { possession: [58, 42], shots: [9, 6], passes: [214, 167], tackles: [11, 9] };
  state.crowdExcitement = 0.88;
  // Azure (0-7) attacking right, Ruby (8-15) defending the right goal.
  posePlayer(0, 5, 27, 0);
  posePlayer(1, 34, 10, 0.2, { speed: 4 });
  posePlayer(2, 30, 28, 0.1, { speed: 3 });
  posePlayer(3, 36, 45, -0.2, { speed: 4 });
  posePlayer(4, 55, 8, 0.15, { speed: 7 });
  posePlayer(5, 52, 31, 0, { speed: 6 });
  posePlayer(6, 76, 12, 0.1, { speed: 8 });
  const striker = posePlayer(7, 67, 25, 0.05, { speed: 8.5 });
  posePlayer(8, 100.5, 26, Math.PI);
  posePlayer(9, 84, 13, Math.PI - 0.3, { speed: 6 });
  posePlayer(10, 86, 30, Math.PI + 0.2, { speed: 5 });
  posePlayer(11, 82, 44, Math.PI + 0.3, { speed: 6 });
  posePlayer(12, 62, 16, Math.PI - 0.5, { speed: 7.5 });
  posePlayer(13, 60, 38, Math.PI + 0.4, { speed: 7 });
  posePlayer(14, 46, 47, Math.PI + 0.2, { speed: 5 });
  posePlayer(15, 44, 24, Math.PI, { speed: 6 });
  state.controlled = striker;
  state.ball.owner = striker;
  state.ball.x = 68.4; state.ball.y = 25.1; state.ball.z = 0;
  state.ball.lastTouch = 0;
  state.ball.lastKicker = striker;
  state.passTarget = state.players[6];
  state.charging = true;
  state.shotPower = 0.46;
  striker.stamina = 0.78;
  showMessage(state, 'Through-ball on! Press L to release the runner', 999);

  if (name === 'attack') {
    state.clockSeconds = 78 * 60 + 10;
    state.stats.shots = [11, 6];
    posePlayer(7, 84, 31, -0.25, { speed: 7 });
    posePlayer(8, 101.5, 22.5, Math.PI, { dive: 0.72, diveDir: -1 });
    posePlayer(10, 88, 26, Math.PI, { slide: 0.4, speed: 4 });
    state.ball.owner = null;
    state.ball.x = 94.5; state.ball.y = 22.8; state.ball.z = 1.7;
    state.ball.vx = 34; state.ball.vy = -3; state.ball.spin = 4.2;
    state.passTarget = null;
    state.shotPower = 0.92;
    for (let i = 0; i < 14; i++) {
      const bx = 84.8 + i * 0.72, by = 30.6 - i * 0.58;
      const spot = toScreen(bx, by);
      effects.trail.push({ x: spot.x, y: spot.y - (0.2 + i * 0.11) * 13 });
    }
    showMessage(state, 'Top-corner effort — keeper at full stretch!', 999);
  }
  if (name === 'goal') {
    state.score = [3, 1];
    state.clockSeconds = 78 * 60 + 14;
    state.phase = 'goal';
    state.ball.owner = null;
    state.ball.x = 106.6; state.ball.y = 21.5; state.ball.z = 0.8;
    state.charging = false; state.shotPower = 0;
    state.passTarget = null;
    posePlayer(7, 90, 33, 2.6, { celebrate: 3 });
    posePlayer(6, 84, 15, 2.9, { celebrate: 3 });
    posePlayer(4, 58, 10, 0.4, { celebrate: 3 });
    posePlayer(5, 64, 36, 0.2, { celebrate: 3 });
    posePlayer(8, 102, 31, Math.PI, { dive: 0.25, diveDir: 1 });
    state.crowdExcitement = 1;
    const rng = seededRandom(4242);
    burstConfetti(effects, rng, 980, 190, 190);
    for (let i = 0; i < 26; i++) updateEffects(effects, 0.045);
    showBanner(state, 'GOAL!', 'Azure Comets  3 — 1  Ruby Rovers', 999);
    state.banner.born = state.time - 0.6;
    showMessage(state, 'Striker wheels away — the Neon Derby is rocking!', 999);
  }
  if (name === 'fulltime') {
    state.score = [3, 1];
    state.clockSeconds = 5400;
    state.phase = 'fulltime';
    state.stats = { possession: [57, 43], shots: [13, 8], passes: [286, 219], tackles: [16, 13] };
    state.charging = false; state.shotPower = 0;
    state.passTarget = null;
    state.ball.owner = null;
    state.ball.x = 52.5; state.ball.y = 27;
    for (const index of [4, 5, 6, 7]) state.players[index].celebrate = 3;
    const rng = seededRandom(777);
    burstConfetti(effects, rng, 640, 180, 210);
    for (let i = 0; i < 20; i++) updateEffects(effects, 0.045);
    showMessage(state, '', 0);
  }
}

if (shotScene) setupShotScene(shotScene);

let lastTimestamp = performance.now();
function frame(now) {
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  if (!state.frozen) updateMatch(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
