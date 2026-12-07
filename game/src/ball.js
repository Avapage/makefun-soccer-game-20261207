// ball.js - the ball: free physics, dribbling, trapping, and what happens
// when it leaves the pitch. The pitch lives in world coordinates with its
// top-left at (0, 0); render.js maps world to screen.
import { PITCH, BALL } from './config.js';
import { clamp, dist } from './random.js';

export function createBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,
    lastTouch: null,
    spin: 0,
  };
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
}

// Kick the ball toward a point. lift puts it in the air (a chip or a shot
// that rises); power scales the speed.
export function kickBall(ball, tx, ty, speed, lift) {
  const a = Math.atan2(ty - ball.y, tx - ball.x);
  ball.vx = Math.cos(a) * speed;
  ball.vy = Math.sin(a) * speed;
  ball.vz = lift || 0;
  ball.owner = null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

// One physics step. Returns 'goal-home', 'goal-away', 'out-left',
// 'out-right', 'out-top', 'out-bottom' when the ball leaves the pitch, or
// null while it stays in play.
export function updateBall(ball) {
  if (ball.owner) {
    const o = ball.owner;
    const a = o.facing || 0;
    ball.x = o.x + Math.cos(a) * BALL.dribbleGap;
    ball.y = o.y + Math.sin(a) * BALL.dribbleGap;
    ball.z = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    return null;
  }
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.z += ball.vz;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 0.28;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.vx *= ball.z > 0 ? BALL.airFriction : BALL.friction;
  ball.vy *= ball.z > 0 ? BALL.airFriction : BALL.friction;
  if (Math.abs(ball.vx) < 0.02) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.02) ball.vy = 0;
  ball.spin += Math.hypot(ball.vx, ball.vy) * 0.06;

  const halfMouth = PITCH.goalMouth / 2;
  const midY = PITCH.height / 2;
  const inMouth = Math.abs(ball.y - midY) < halfMouth;

  // A low ball crossing the goal line inside the mouth is a goal, the moment
  // it crosses: the celebration covers the net, and a slow ball can never
  // get stuck behind the line. Which team it credits depends on the half
  // (teams swap ends), so the outcome only names the side.
  if (ball.x <= 0 && inMouth && ball.z < 26) return 'goal-left';
  if (ball.x >= PITCH.width && inMouth && ball.z < 26) return 'goal-right';
  // Any ball crossing the goal line outside the mouth is out of play.
  if (ball.x < 0) return 'out-left';
  if (ball.x > PITCH.width) return 'out-right';
  if (ball.y < 0) {
    if (ball.z > 26) return 'out-top';
    ball.y = 0;
    ball.vy = Math.abs(ball.vy) * 0.65;
  }
  if (ball.y > PITCH.height) {
    if (ball.z > 26) return 'out-bottom';
    ball.y = PITCH.height;
    ball.vy = -Math.abs(ball.vy) * 0.65;
  }
}

// A fast ball that runs into a player is blocked: the goalkeeper parries it
// wide, an outfield player takes the pace off it. Without this, a shot at
// full pace would fly straight through a keeper standing on its line.
export function tryBlock(ball, players) {
  if (ball.owner || ball.z > 14) return null;
  const speed = ballSpeed(ball);
  if (speed <= BALL.trapSpeed) return null;
  for (const p of players) {
    const d = dist(ball.x, ball.y, p.x, p.y);
    const reach = p.role === 'GK' ? 26 : 20;
    if (d >= reach) continue;
    const wobble = ((ball.spin % 1) - 0.5) * 0.9;
    const a = Math.atan2(ball.vy, ball.vx) + Math.PI + wobble;
    const ns = Math.max(2.5, speed * 0.35);
    ball.vx = Math.cos(a) * ns;
    ball.vy = Math.sin(a) * ns;
    ball.vz = 2;
    ball.lastTouch = p.team;
    return p;
  }
  return null;
}

// A loose ball that slows near a player is trapped by them.
export function tryTrap(ball, players) {
  if (ball.owner || ball.z > 14) return null;
  const speed = ballSpeed(ball);
  if (speed > BALL.trapSpeed) return null;
  let best = null;
  let bestD = BALL.trapRadius;
  for (const p of players) {
    const d = dist(ball.x, ball.y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    ball.owner = best;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = best.team;
  }
  return best;
}
