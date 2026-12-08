// Match state for Aurora Cup: teams, formations, clock, score and statistics.
// World units are metres on a 105 x 54 pitch; x runs goal to goal, y touchline
// to touchline. Everything visual converts through pitch-renderer.js.

export const PITCH = { width: 105, height: 54, goalHalf: 4.6, boxDepth: 14, boxHalf: 17, sixDepth: 5.5, sixHalf: 9 };

export const TEAMS = [
  { id: 0, code: 'AZU', name: 'Azure Comets', shirt: '#0ea5e9', shirtDark: '#0369a1', trim: '#e0f2fe', shorts: '#082f49', socks: '#38bdf8', keeper: '#facc15' },
  { id: 1, code: 'RUB', name: 'Ruby Rovers', shirt: '#e11d48', shirtDark: '#881337', trim: '#ffe4e6', shorts: '#1f1025', socks: '#fb7185', keeper: '#22c55e' },
];

// 8-a-side keeps every shirt readable at screenshot size while still giving a
// real shape: keeper, three defenders, three midfielders, one striker.
const FORMATION = [
  { role: 'GK', x: 0.035, y: 0.50, pace: 0.82 },
  { role: 'LB', x: 0.20, y: 0.16, pace: 0.96 },
  { role: 'CB', x: 0.16, y: 0.50, pace: 0.90 },
  { role: 'RB', x: 0.20, y: 0.84, pace: 0.96 },
  { role: 'LM', x: 0.40, y: 0.14, pace: 1.02 },
  { role: 'CM', x: 0.36, y: 0.50, pace: 0.98 },
  { role: 'RM', x: 0.40, y: 0.86, pace: 1.02 },
  { role: 'ST', x: 0.47, y: 0.50, pace: 1.08 },
];

const SKIN_TONES = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#a0663a'];
const HAIR_TONES = ['#1c1917', '#44403c', '#78350f', '#b45309', '#111827', '#57534e'];

export function seededRandom(seed) {
  let t = (seed >>> 0) || 1;
  return function next() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
export function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function lerp(a, b, t) { return a + (b - a) * t; }

function buildSquad(teamId, rng) {
  return FORMATION.map((slot, index) => {
    const attackingRight = teamId === 0;
    const homeX = (attackingRight ? slot.x : 1 - slot.x) * PITCH.width;
    return {
      team: teamId,
      index,
      role: slot.role,
      number: [1, 3, 4, 2, 11, 8, 7, 9][index],
      pace: slot.pace,
      home: { x: homeX, y: slot.y * PITCH.height },
      x: homeX,
      y: slot.y * PITCH.height,
      vx: 0, vy: 0,
      facing: attackingRight ? 0 : Math.PI,
      runPhase: rng() * Math.PI * 2,
      stamina: 1,
      celebrate: 0,
      dive: 0,
      slide: 0,
      skin: SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)],
      hair: HAIR_TONES[Math.floor(rng() * HAIR_TONES.length)],
    };
  });
}

export function createMatch(seed = 7) {
  const rng = seededRandom(seed);
  const state = {
    rng,
    phase: 'kickoff',           // kickoff | play | goal | halftime | fulltime | paused
    phaseBeforePause: 'play',
    phaseTimer: 1.6,
    clockSeconds: 0,            // match clock, 0..5400 shown as mm:ss
    half: 1,
    score: [0, 0],
    players: [...buildSquad(0, rng), ...buildSquad(1, rng)],
    ball: { x: PITCH.width / 2, y: PITCH.height / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 0, spin: 0 },
    controlled: null,
    difficulty: 2,              // 1 amateur, 2 pro, 3 legend
    banner: { title: 'KICK OFF', sub: 'Azure Comets vs Ruby Rovers', until: 0 },
    message: '',
    messageUntil: 0,
    time: 0,
    stats: { possession: [0, 0], shots: [0, 0], passes: [0, 0], tackles: [0, 0] },
    shotPower: 0,
    charging: false,
    passTarget: null,
    lastScorer: null,
    crowdExcitement: 0.35,
    shake: 0,
    frozen: false,
  };
  state.controlled = state.players[7];
  return state;
}

export function teamPlayers(state, teamId) {
  return state.players.filter((p) => p.team === teamId);
}

export function resetKickoff(state, concedingTeam) {
  for (const p of state.players) {
    p.x = p.home.x; p.y = p.home.y; p.vx = 0; p.vy = 0;
    p.celebrate = 0; p.dive = 0; p.slide = 0;
    p.facing = p.team === 0 ? 0 : Math.PI;
  }
  const striker = teamPlayers(state, concedingTeam)[7];
  striker.x = PITCH.width / 2 + (concedingTeam === 0 ? -0.8 : 0.8);
  striker.y = PITCH.height / 2;
  state.ball.x = PITCH.width / 2;
  state.ball.y = PITCH.height / 2;
  state.ball.z = 0; state.ball.vx = 0; state.ball.vy = 0; state.ball.vz = 0;
  state.ball.owner = striker;
  state.ball.lastTouch = concedingTeam;
  state.controlled = teamPlayers(state, 0)[7];
  state.phase = 'kickoff';
  state.phaseTimer = 1.4;
}

export function formatClock(clockSeconds) {
  const total = Math.floor(clockSeconds);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function possessionPercent(state) {
  const [a, b] = state.stats.possession;
  if (a + b < 0.001) return [50, 50];
  const pct = Math.round((a / (a + b)) * 100);
  return [pct, 100 - pct];
}

export function showBanner(state, title, sub, seconds = 2.2) {
  state.banner = { title, sub, until: state.time + seconds, born: state.time };
}

export function showMessage(state, text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}
