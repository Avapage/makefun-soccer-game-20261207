// match.js - the match itself: phases, the clock, goals, set pieces, fouls
// and the stats. main.js calls updateMatch once a frame; everything else
// here is a verb the game performs (pass, shoot, tackle, kick off).
import { PITCH, MATCH, BALL, PLAYER, TEAMS } from './config.js';
import { clamp, dist, angleTo, mulberry32 } from './random.js';
import { createBall, placeBall, kickBall, updateBall, tryTrap, tryBlock } from './ball.js';
import { createTeam, resetPositions, startTackle, isTackling } from './players.js';

export function createMatch(seed) {
  const rng = mulberry32(seed || 20261207);
  const players = [...createTeam('home'), ...createTeam('away')];
  const game = {
    rng,
    phase: 'title',
    phaseTimer: 0,
    clock: 0,
    half: 1,
    score: { home: 0, away: 0 },
    players,
    ball: createBall(),
    active: players.find((p) => p.team === 'home' && p.role === 'MF'),
    demo: true,
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      fouls: { home: 0, away: 0 },
      possession: { home: 0, away: 0 },
      tackles: { home: 0, away: 0 },
    },
    events: [],
    banner: null,
    setPiece: null,
    result: null,
    kickoffTeam: 'home',
    winner: null,
  };
  resetPositions(players, (team) => team === 'home');
  placeBall(game.ball, PITCH.width / 2, PITCH.height / 2);
  return game;
}

export function logEvent(game, text) {
  game.events.unshift(text);
  if (game.events.length > 4) game.events.pop();
}

export function setBanner(game, text, sub, seconds) {
  game.banner = { text, sub: sub || '', timer: Math.round(seconds * 60) };
}

export function attackingRight(game, teamKey) {
  // Teams swap ends at half time, as in real football.
  const homeRight = game.half === 1;
  if (teamKey === 'home') return homeRight;
  return !homeRight;
}

export function goalTarget(game, teamKey) {
  return attackingRight(game, teamKey) ? PITCH.width : 0;
}

export function startKickoff(game, teamKey) {
  game.kickoffTeam = teamKey;
  game.phase = 'kickoff';
  game.phaseTimer = 60;
  game.setPiece = null;
  resetPositions(game.players, (team) => attackingRight(game, team));
  const fw = game.players.find((p) => p.team === teamKey && p.role === 'FW');
  placeBall(game.ball, PITCH.width / 2, PITCH.height / 2);
  game.ball.owner = fw;
  game.ball.lastTouch = teamKey;
  game.active = game.players.find((p) => p.team === 'home' && p.role === 'MF');
  logEvent(game, `${TEAMS[teamKey].name} kick off`);
}

export function startMatch(game) {
  game.demo = false;
  game.phase = 'kickoff';
  game.phaseTimer = 60;
  game.clock = 0;
  game.half = 1;
  game.score = { home: 0, away: 0 };
  game.stats = {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    fouls: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
    tackles: { home: 0, away: 0 },
  };
  game.events = [];
  game.result = null;
  game.winner = null;
  startKickoff(game, 'home');
  setBanner(game, 'KICK OFF', 'Riverside Rovers vs Harbour Athletic', 2);
}

export function doPass(game, from, target) {
  if (!from || game.ball.owner !== from) return false;
  const lead = 10;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const d = dist(from.x, from.y, tx, ty);
  const speed = clamp(BALL.passSpeed + d * 0.004, BALL.passSpeed, 12.5);
  kickBall(game.ball, tx, ty, speed, d > 260 ? 2.5 : 0);
  game.ball.lastTouch = from.team;
  game.stats.passes[from.team] += 1;
  return true;
}

export function doShoot(game, from, tx, ty) {
  if (!from || game.ball.owner !== from) return false;
  const gx = goalTarget(game, from.team);
  const cy = PITCH.height / 2;
  const aimX = tx !== undefined ? tx : gx;
  const aimY = ty !== undefined ? ty : cy + (game.rng() < 0.5 ? -1 : 1) * (PITCH.goalMouth / 2 - 16) * (0.5 + game.rng() * 0.5);
  const d = dist(from.x, from.y, aimX, aimY);
  const speed = clamp(BALL.shootSpeed - d * 0.004, 11, BALL.shootSpeed);
  kickBall(game.ball, aimX, aimY, speed, 2 + game.rng() * 2.5);
  game.ball.lastTouch = from.team;
  game.stats.shots[from.team] += 1;
  return true;
}

export function bestShootTarget(game, from) {
  const gx = goalTarget(game, from.team);
  const cy = PITCH.height / 2;
  const near = cy + (from.y < cy ? -1 : 1) * (PITCH.goalMouth / 2 - 14);
  return { x: gx, y: near };
}

// A tackle lunge that connects: steal, poke loose, or a foul from behind.
export function resolveTackle(game, tackler) {
  const ball = game.ball;
  if (!ball.owner || ball.owner.team === tackler.team) return;
  const carrier = ball.owner;
  const d = dist(tackler.x, tackler.y, carrier.x, carrier.y);
  if (d > PLAYER.tackleRange + 8) return;
  game.stats.tackles[tackler.team] += 1;
  const toTackler = angleTo(carrier.x, carrier.y, tackler.x, tackler.y);
  const behind = Math.cos(toTackler - carrier.facing) < -0.3;
  if (behind) {
    game.stats.fouls[tackler.team] += 1;
    logEvent(game, `Foul by ${TEAMS[tackler.team].short} - free kick`);
    awardFreeKick(game, carrier.team, carrier.x, carrier.y);
    return 'foul';
  }
  if (game.rng() < PLAYER.stealChance) {
    ball.owner = null;
    const a = angleTo(tackler.x, tackler.y, carrier.x, carrier.y);
    ball.vx = Math.cos(a) * 2.5;
    ball.vy = Math.sin(a) * 2.5;
    ball.x = carrier.x + Math.cos(a) * 16;
    ball.y = carrier.y + Math.sin(a) * 16;
    ball.lastTouch = tackler.team;
    return 'steal';
  }
  const a = angleTo(carrier.x, carrier.y, tackler.x, tackler.y);
  ball.owner = null;
  ball.vx = Math.cos(a) * 4;
  ball.vy = Math.sin(a) * 4;
  ball.lastTouch = tackler.team;
  return 'poke';
}

function nearestOutfield(game, teamKey, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of game.players) {
    if (p.team !== teamKey || p.role === 'GK') continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function awardSetPiece(game, kind, teamKey, x, y) {
  const taker = kind === 'goalkick'
    ? game.players.find((p) => p.team === teamKey && p.role === 'GK')
    : nearestOutfield(game, teamKey, x, y);
  game.phase = 'setpiece';
  game.phaseTimer = Math.round(MATCH.setPieceSeconds * 60);
  game.setPiece = { kind, team: teamKey, taker, x, y };
  placeBall(game.ball, x, y);
  game.ball.lastTouch = teamKey;
  const label = { throwin: 'Throw-in', corner: 'Corner', goalkick: 'Goal kick', freekick: 'Free kick' }[kind];
  logEvent(game, `${label} - ${TEAMS[teamKey].short}`);
}

export function awardFreeKick(game, teamKey, x, y) {
  awardSetPiece(game, 'freekick', teamKey, clamp(x, 40, PITCH.width - 40), clamp(y, 40, PITCH.height - 40));
}

function takeSetPiece(game) {
  const sp = game.setPiece;
  if (!sp) return;
  const taker = sp.taker;
  game.ball.owner = taker;
  taker.x = clamp(sp.x, 20, PITCH.width - 20);
  taker.y = clamp(sp.y, 20, PITCH.height - 20);
  const teammates = game.players.filter((p) => p.team === sp.team && p !== taker && p.role !== 'GK');
  teammates.sort((a, b) => dist(a.x, a.y, taker.x, taker.y) - dist(b.x, b.y, taker.x, taker.y));
  const dir = attackingRight(game, sp.team) ? 1 : -1;
  const upfield = teammates.filter((p) => (p.x - taker.x) * dir > 0);
  const target = upfield[0] || teammates[0];
  game.phase = 'play';
  game.setPiece = null;
  if (sp.kind === 'goalkick') {
    const gx = goalTarget(game, sp.team);
    kickBall(game.ball, gx * 0.5 + taker.x * 0.5, PITCH.height / 2, 11, 3);
    game.ball.lastTouch = sp.team;
  } else if (target) {
    doPass(game, taker, target);
  } else {
    game.phase = 'play';
  }
}

function onGoal(game, scoringTeam) {
  game.score[scoringTeam] += 1;
  const other = scoringTeam === 'home' ? 'away' : 'home';
  game.phase = 'goal';
  game.phaseTimer = Math.round(MATCH.goalCelebrationSeconds * 60);
  const scorer = TEAMS[scoringTeam];
  setBanner(game, 'GOAL!', `${scorer.name} ${game.score.home} - ${game.score.away} ${TEAMS[other].name}`, 3);
  logEvent(game, `GOAL - ${scorer.name} (${game.score.home}-${game.score.away})`);
  for (const p of game.players) {
    if (p.team === scoringTeam) p.celebrate = Math.round(MATCH.goalCelebrationSeconds * 60);
  }
}

function endHalf(game) {
  if (game.half === 1) {
    game.phase = 'halftime';
    game.phaseTimer = Math.round(MATCH.halftimeSeconds * 60);
    game.half = 2;
    game.clock = 0;
    setBanner(game, 'HALF TIME', `${TEAMS.home.short} ${game.score.home} - ${game.score.away} ${TEAMS.away.short}`, 4);
    logEvent(game, 'Half time');
  } else {
    game.phase = 'fulltime';
    game.phaseTimer = 0;
    const { home, away } = game.score;
    game.winner = home === away ? 'draw' : home > away ? 'home' : 'away';
    game.result = {
      home,
      away,
      winner: game.winner,
      text:
        game.winner === 'draw'
          ? 'It ends level at the Dockside.'
          : `${TEAMS[game.winner].name} take the Dockside Derby.`,
    };
    setBanner(game, 'FULL TIME', `${TEAMS.home.short} ${home} - ${away} ${TEAMS.away.short}`, 30);
    logEvent(game, `Full time: ${home}-${away}`);
  }
}

// The ball left the pitch: decide the restart from who touched it last.
function handleOut(game, kind) {
  const ball = game.ball;
  const last = ball.lastTouch || 'home';
  const other = last === 'home' ? 'away' : 'home';
  if (kind === 'out-top' || kind === 'out-bottom') {
    const y = kind === 'out-top' ? 6 : PITCH.height - 6;
    awardSetPiece(game, 'throwin', other, clamp(ball.x, 30, PITCH.width - 30), y);
    return;
  }
  const leftSide = kind === 'out-left';
  // The team whose own goal stands on the left this half defends it.
  const defendingLeft = attackingRight(game, 'home') ? 'home' : 'away';
  const defending = leftSide ? defendingLeft : defendingLeft === 'home' ? 'away' : 'home';
  const attacking = defending === 'home' ? 'away' : 'home';
  if (last === attacking) {
    // Attacker touched it last: goal kick to the defenders, from their own
    // goal area on the side the ball went out.
    const gx = defending === defendingLeft ? 60 : PITCH.width - 60;
    awardSetPiece(game, 'goalkick', defending, gx, PITCH.height / 2);
  } else {
    // Defender touched it last: corner to the attackers.
    const cx = leftSide ? 14 : PITCH.width - 14;
    const cy = ball.y < PITCH.height / 2 ? 14 : PITCH.height - 14;
    awardSetPiece(game, 'corner', attacking, cx, cy);
  }
}

// Jump straight to the full-time whistle with a given score. Used by the
// screenshot staging in shots.js and by nothing else in play.
export function forceFullTime(game, homeScore, awayScore) {
  game.score = { home: homeScore, away: awayScore };
  game.half = 2;
  game.clock = MATCH.halfSeconds;
  endHalf(game);
}

export function switchActive(game) {
  const ball = game.ball;
  const mates = game.players.filter((p) => p.team === 'home' && p.role !== 'GK');
  mates.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  const next = mates.find((p) => p !== game.active) || mates[0];
  if (next) game.active = next;
}

export function updateMatch(game) {
  if (game.banner && game.banner.timer > 0) game.banner.timer -= 1;
  for (const p of game.players) if (p.celebrate > 0) p.celebrate -= 1;

  if (game.phase === 'kickoff') {
    game.phaseTimer -= 1;
    if (game.phaseTimer <= 0) game.phase = 'play';
    return;
  }
  if (game.phase === 'goal') {
    game.phaseTimer -= 1;
    if (game.phaseTimer <= 0) {
      const conceded = game.score.home + game.score.away > 0
        ? (game.lastScorer === 'home' ? 'away' : 'home')
        : 'away';
      startKickoff(game, conceded);
    }
    return;
  }
  if (game.phase === 'setpiece') {
    game.phaseTimer -= 1;
    if (game.phaseTimer <= 0) takeSetPiece(game);
    return;
  }
  if (game.phase === 'halftime') {
    game.phaseTimer -= 1;
    if (game.phaseTimer <= 0) startKickoff(game, 'away');
    return;
  }
  if (game.phase !== 'play') return;

  game.clock += 1 / 60;
  if (game.ball.owner) game.stats.possession[game.ball.owner.team] += 1;

  const outcome = updateBall(game.ball);
  if (outcome === 'goal-left' || outcome === 'goal-right') {
    // The team attacking the side the ball crossed scores.
    const attackingLeft = attackingRight(game, 'home') ? 'away' : 'home';
    const scorer = outcome === 'goal-left' ? attackingLeft : attackingLeft === 'home' ? 'away' : 'home';
    game.lastScorer = scorer;
    onGoal(game, scorer);
    return;
  }
  if (outcome && outcome.startsWith('out-')) {
    handleOut(game, outcome);
    return;
  }
  tryBlock(game.ball, game.players);
  tryTrap(game.ball, game.players);

  // Tackles that connect are resolved here, once a frame.
  for (const p of game.players) {
    if (isTackling(p)) resolveTackle(game, p);
  }

  if (game.clock >= MATCH.halfSeconds) endHalf(game);
}
