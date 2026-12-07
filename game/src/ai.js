// ai.js - how a computer-controlled player decides what to do: keep shape,
// press the carrier, pass when pressed, shoot in range, and a goalkeeper
// who guards the line, dives at shots and distributes the ball.
// Decisions are made on staggered think frames; the steering toward the
// stored target runs every frame (see steerAi), so AI movement is smooth.
import { PITCH, AI, PLAYER } from './config.js';
import { dist, angleTo, clamp } from './random.js';
import { moveToward } from './players.js';
import { goalTarget, attackingRight } from './match.js';

function otherTeam(teamKey) {
  return teamKey === 'home' ? 'away' : 'home';
}

function goalCentreY() {
  return PITCH.height / 2;
}

// Remember where this player is steering, at what speed; steerAi applies it.
function steer(p, x, y, speed, sprint) {
  p.aiTarget = { x, y, speed, sprint: !!sprint };
}

export function steerAi(p) {
  const t = p.aiTarget;
  if (!t) return;
  moveToward(p, t.x, t.y, t.speed, t.sprint);
}

// Where a player stands when their team does not have the ball: their
// formation spot, shifted toward the ball so the shape follows play.
export function defensiveSpot(p, ball) {
  const shift = 0.22;
  const sx = p.homeX + (ball.x - p.homeX) * shift;
  const sy = p.homeY + (ball.y - p.homeY) * shift;
  return { x: sx, y: sy };
}

// Where a supporting player stands when their team has the ball: ahead of
// the carrier, spread wide, ready for a pass.
export function supportSpot(game, p, ball, carrier) {
  const dir = attackingRight(game, carrier.team) ? 1 : -1;
  const ahead = clamp(ball.x + dir * 150, 60, PITCH.width - 60);
  const lane = p.role === 'DF' ? 0.3 : p.role === 'MF' ? 0.55 : 0.8;
  const tx = p.homeX * (1 - lane) + ahead * lane;
  const ty = clamp(p.homeY + (ball.y - p.homeY) * 0.35, 50, PITCH.height - 50);
  return { x: tx, y: ty };
}

function nearestOpponent(p, opponents) {
  let best = null;
  let bestD = Infinity;
  for (const o of opponents) {
    const d = dist(p.x, p.y, o.x, o.y);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return { player: best, dist: bestD };
}

function bestPassTarget(carrier, teammates) {
  // The teammate furthest upfield who is not the goalkeeper.
  let best = null;
  let bestScore = -Infinity;
  const dir = carrier.team === 'home' ? 1 : -1;
  for (const t of teammates) {
    if (t === carrier || t.role === 'GK') continue;
    const progress = (t.x - carrier.x) * dir;
    const score = progress * 1.2 + (t.y < PITCH.height / 2 ? 8 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

export function goalkeeperSpot(game, p, ball) {
  const ownGoal = goalTarget(game, otherTeam(p.team));
  const lineX = ownGoal === 0 ? 34 : PITCH.width - 34;
  const ballThreat = clamp((ball.x - ownGoal) / (PITCH.width / 2), -1, 1);
  const x = lineX + (ownGoal === 0 ? ballThreat * 26 : -ballThreat * 26);
  const y = clamp(
    goalCentreY() + (ball.y - goalCentreY()) * 0.42,
    goalCentreY() - 78,
    goalCentreY() + 78,
  );
  return { x, y };
}

function ballSpeedToward(ball, x, y) {
  const d = dist(ball.x, ball.y, x, y);
  if (d < 1) return 0;
  return ((x - ball.x) / d) * ball.vx + ((y - ball.y) / d) * ball.vy;
}

// Decide one AI player's movement this tick. `act` is a callback the caller
// passes for ball actions: act('pass', target) / act('shoot') / act('tackle').
export function aiMove(p, game, act) {
  const { ball, players } = game;
  const teammates = players.filter((q) => q.team === p.team);
  const opponents = players.filter((q) => q.team !== p.team);
  const myGoal = goalTarget(game, p.team);
  const ownGoal = goalTarget(game, otherTeam(p.team));

  if (p.role === 'GK') {
    // A goalkeeper who ends up with the ball distributes it upfield
    // instead of standing on it.
    if (ball.owner === p) {
      p.holdTimer = (p.holdTimer || 0) + 1;
      if (p.holdTimer > 30) {
        p.holdTimer = 0;
        const out = teammates.find((q) => q.role === 'DF') || teammates.find((q) => q.role !== 'GK');
        if (out) act('pass', out);
      }
      return;
    }
    p.holdTimer = 0;
    const spot = goalkeeperSpot(game, p, ball);
    const shotComing =
      !ball.owner &&
      ballSpeedToward(ball, ownGoal, goalCentreY()) > 6 &&
      dist(ball.x, ball.y, ownGoal, goalCentreY()) < AI.keeperRange * 2.4;
    if (shotComing) {
      // Dive at the ball's line: burst toward where it will cross.
      const t = Math.abs(ball.vx) > 0.1 ? (ownGoal - ball.x) / ball.vx : 0;
      const iy = clamp(ball.y + ball.vy * clamp(t, 0, 40), 0, PITCH.height);
      steer(p, ownGoal + (ownGoal === 0 ? 6 : -6), iy, AI.keeperDive, false);
    } else if (ball.owner && ball.owner.team !== p.team && dist(ball.x, ball.y, ownGoal, goalCentreY()) < AI.keeperRange) {
      steer(p, ball.x, ball.y, PLAYER.walkSpeed * 1.15, false);
    } else {
      steer(p, spot.x, spot.y, PLAYER.walkSpeed, false);
    }
    return;
  }

  const hasBall = ball.owner === p;
  const teamHasBall = ball.owner && ball.owner.team === p.team;
  const oppHasBall = ball.owner && ball.owner.team !== p.team;

  if (hasBall) {
    const dGoal = dist(p.x, p.y, myGoal, goalCentreY());
    const nearest = nearestOpponent(p, opponents);
    const angle = Math.abs(angleTo(p.x, p.y, myGoal, goalCentreY()) - p.facing);
    if (dGoal < AI.shootRange && angle < 1.1) {
      act('shoot');
      return;
    }
    if (nearest.dist < AI.passWhenPressed) {
      const target = bestPassTarget(p, teammates);
      if (target) {
        act('pass', target);
        return;
      }
    }
    // Dribble toward goal, veering away from the nearest marker.
    let tx = myGoal;
    let ty = goalCentreY() + (p.y < goalCentreY() ? -40 : 40) * 0.4;
    if (nearest.player && nearest.dist < 60) {
      const away = angleTo(nearest.player.x, nearest.player.y, p.x, p.y);
      tx = p.x + Math.cos(away) * 90 + (myGoal - p.x) * 0.4;
      ty = p.y + Math.sin(away) * 90;
    }
    steer(p, tx, clamp(ty, 30, PITCH.height - 30), PLAYER.walkSpeed * 0.95, false);
    return;
  }

  if (teamHasBall) {
    const spot = supportSpot(game, p, ball, ball.owner);
    steer(p, spot.x, spot.y, PLAYER.walkSpeed, false);
    return;
  }

  if (oppHasBall) {
    const carrier = ball.owner;
    const dCarrier = dist(p.x, p.y, carrier.x, carrier.y);
    const pressers = teammates
      .filter((q) => q.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    const iAmPresser = pressers[0] === p || pressers[1] === p;
    if (iAmPresser && dCarrier < AI.pressDistance) {
      steer(p, carrier.x, carrier.y, PLAYER.sprintSpeed * 0.92, dCarrier > 60);
      if (dCarrier < PLAYER.tackleRange + 6 && p.tackleCooldown <= 0) act('tackle');
    } else {
      const spot = defensiveSpot(p, ball);
      steer(p, spot.x, spot.y, PLAYER.walkSpeed, false);
    }
    return;
  }

  // Loose ball: the closest outfield player on each side chases it.
  const chasers = teammates
    .filter((q) => q.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
  if (chasers[0] === p) {
    steer(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.9, dist(p.x, p.y, ball.x, ball.y) > 80);
  } else {
    const spot = defensiveSpot(p, ball);
    steer(p, spot.x, spot.y, PLAYER.walkSpeed, false);
  }
}
