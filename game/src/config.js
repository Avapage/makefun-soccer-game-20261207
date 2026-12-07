// config.js - every tunable number for Dockside Derby lives here, so the
// rest of the game reads plain words (PITCH.width, MATCH.halfSeconds) instead
// of magic numbers.
export const CANVAS = { width: 1280, height: 720 };

export const PITCH = {
  width: 1050,
  height: 680,
  goalMouth: 176,
  goalDepth: 52,
  lineWidth: 4,
  centreSpotRadius: 5,
};

// A half lasts 45 real seconds; the clock reads them as 45 match minutes.
export const MATCH = {
  halfSeconds: 45,
  halves: 2,
  playersPerTeam: 5,
  goalCelebrationSeconds: 3,
  halftimeSeconds: 4,
  setPieceSeconds: 1.2,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Riverside Rovers',
    short: 'RIV',
    kit: '#2563eb',
    trim: '#ffffff',
    shorts: '#172554',
    socks: '#2563eb',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'Harbour Athletic',
    short: 'HAR',
    kit: '#dc2626',
    trim: '#fde68a',
    shorts: '#450a0a',
    socks: '#dc2626',
    attacksRight: false,
  },
};

export const BALL = {
  radius: 7,
  friction: 0.986,
  airFriction: 0.992,
  maxSpeed: 16,
  passSpeed: 9.5,
  shootSpeed: 15.5,
  dribbleGap: 20,
  trapRadius: 18,
  trapSpeed: 4.2,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 3.05,
  sprintSpeed: 4.7,
  accel: 0.55,
  friction: 0.82,
  staminaMax: 100,
  sprintDrain: 0.55,
  staminaRegen: 0.28,
  tiredBelow: 25,
  tackleRange: 30,
  tackleCooldown: 45,
  stealChance: 0.55,
};

export const AI = {
  thinkEvery: 6,
  shootRange: 300,
  shootAngle: 0.55,
  passWhenPressed: 42,
  pressDistance: 150,
  keeperRange: 120,
  keeperDive: 7.5,
  supportSpread: 130,
};

export const CROWD = { rows: 3, dotsPerRow: 46 };
