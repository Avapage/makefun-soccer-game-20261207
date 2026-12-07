// players.js - the footballers: formation spots, movement with stamina,
// and the tackle. A player is plain data; this file only moves it.
import { PITCH, PLAYER, TEAMS } from './config.js';
import { clamp, dist, angleTo } from './random.js';

const FORMATIONS = {
  home: [
    { role: 'GK', x: 0.05, y: 0.5 },
    { role: 'DF', x: 0.24, y: 0.24 },
    { role: 'DF', x: 0.24, y: 0.76 },
    { role: 'MF', x: 0.48, y: 0.5 },
    { role: 'FW', x: 0.68, y: 0.5 },
  ],
  away: [
    { role: 'GK', x: 0.95, y: 0.5 },
    { role: 'DF', x: 0.76, y: 0.24 },
    { role: 'DF', x: 0.76, y: 0.76 },
    { role: 'MF', x: 0.52, y: 0.5 },
    { role: 'FW', x: 0.32, y: 0.5 },
  ],
};

export function createTeam(teamKey) {
  const team = TEAMS[teamKey];
  return FORMATIONS[teamKey].map((slot, i) => ({
    team: teamKey,
    num: i + 1,
    role: slot.role,
    homeX: slot.x * PITCH.width,
    homeY: slot.y * PITCH.height,
    x: slot.x * PITCH.width,
    y: slot.y * PITCH.height,
    vx: 0,
    vy: 0,
    facing: team.attacksRight ? 0 : Math.PI,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    tackleTimer: 0,
    tackleCooldown: 0,
    lungeX: 0,
    lungeY: 0,
    celebrate: 0,
  }));
}

// Set every player on their formation spot. `attacksRight(teamKey)` tells
// which way that team attacks this half; a formation is drawn for its
// team's first-half direction, so a team attacking the other way mirrors.
export function resetPositions(players, attacksRight) {
  for (const p of players) {
    const assumeRight = p.team === 'home';
    const fx = attacksRight(p.team) === assumeRight ? p.homeX : PITCH.width - p.homeX;
    p.x = fx;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.facing = attacksRight(p.team) ? 0 : Math.PI;
    p.tackleTimer = 0;
    p.tackleCooldown = 0;
  }
}

// Steer a player toward a point at up to topSpeed. Returns true when close.
export function moveToward(p, tx, ty, topSpeed, sprint) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) {
    p.vx *= PLAYER.friction;
    p.vy *= PLAYER.friction;
    return true;
  }
  const a = angleTo(p.x, p.y, tx, ty);
  let speed = topSpeed;
  p.sprinting = false;
  if (sprint && p.stamina > PLAYER.tiredBelow) {
    speed = PLAYER.sprintSpeed;
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen);
  }
  if (p.stamina <= PLAYER.tiredBelow) speed *= 0.82;
  p.vx += Math.cos(a) * PLAYER.accel;
  p.vy += Math.sin(a) * PLAYER.accel;
  const v = Math.hypot(p.vx, p.vy);
  if (v > speed) {
    p.vx = (p.vx / v) * speed;
    p.vy = (p.vy / v) * speed;
  }
  p.facing = a;
  return false;
}

// Direct velocity control for the human player (keyboard vector).
export function moveByVector(p, vx, vy, sprint) {
  let speed = PLAYER.walkSpeed;
  p.sprinting = false;
  if (sprint && p.stamina > PLAYER.tiredBelow) {
    speed = PLAYER.sprintSpeed;
    p.sprinting = true;
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen);
  }
  if (p.stamina <= PLAYER.tiredBelow) speed *= 0.82;
  const target_vx = vx * speed;
  const target_vy = vy * speed;
  p.vx += (target_vx - p.vx) * 0.35;
  p.vy += (target_vy - p.vy) * 0.35;
  if (vx !== 0 || vy !== 0) p.facing = Math.atan2(vy, vx);
}

// Apply velocity, keep the player on the pitch (and inside the goal area).
export function integrate(p) {
  p.x += p.vx;
  p.y += p.vy;
  p.vx *= PLAYER.friction;
  p.vy *= PLAYER.friction;
  p.x = clamp(p.x, -PITCH.goalDepth + 8, PITCH.width + PITCH.goalDepth - 8);
  p.y = clamp(p.y, PLAYER.radius, PITCH.height - PLAYER.radius);
  if (p.tackleCooldown > 0) p.tackleCooldown -= 1;
  if (p.tackleTimer > 0) {
    p.tackleTimer -= 1;
    p.x += p.lungeX;
    p.y += p.lungeY;
  }
}

// Start a sliding tackle lunge in the player's facing direction.
export function startTackle(p) {
  if (p.tackleCooldown > 0 || p.tackleTimer > 0) return false;
  p.tackleTimer = 9;
  p.tackleCooldown = PLAYER.tackleCooldown;
  p.lungeX = Math.cos(p.facing) * 3.4;
  p.lungeY = Math.sin(p.facing) * 3.4;
  return true;
}

export function isTackling(p) {
  return p.tackleTimer > 0;
}
