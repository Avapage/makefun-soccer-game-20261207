// main.js — boot and the game loop for Dockside Derby. One fixed step a
// frame: read the human's input, let the AI move everyone else, move the
// players, then let the match (clock, ball, goals, set pieces) run.
import { CANVAS, PITCH, PLAYER } from './config.js';
import { createMatch, startMatch, updateMatch, doPass, doShoot, bestShootTarget, switchActive } from './match.js';
import { aiMove, steerAi } from './ai.js';
import { drawGame } from './render.js';
import { updateScoreboard, updateFeed, showBanner, showTitle, showPause, showEnd } from './hud.js';
import { initInput, moveVector, keyDown, keyPressed, consumeClick, mousePos, endFrame } from './input.js';
import { unlockAudio, toggleMute, playKick, playPass, playWhistle, playGoalCheer, playTackle } from './audio.js';
import { startTackle, moveByVector, integrate } from './players.js';
import { stageShot } from './shots.js';
import { dist } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || '20261207', 10);
let game = createMatch(seed);
game.demo = true;
game.phase = 'play';
game.clock = 0;
initInput(canvas);

// The playtest handle: the headless checks drive the game through this.
window.SOCCER = {
  game: () => game,
  start: () => startMatch(game),
  shot: (name) => stageShot(game, name),
  state: () => ({
    phase: game.phase,
    clock: game.clock,
    half: game.half,
    score: { ...game.score },
    ball: { x: game.ball.x, y: game.ball.y, owner: game.ball.owner ? `${game.ball.owner.team}#${game.ball.owner.num}` : null },
  }),
};

// Human pass: the teammate best placed in the direction the player faces,
// preferring forward runners; a click on a teammate passes to them.
function choosePassTarget(from) {
  const mates = game.players.filter((p) => p.team === 'home' && p !== from && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const d = dist(from.x, from.y, m.x, m.y);
    const a = Math.atan2(m.y - from.y, m.x - from.x);
    const facing = Math.cos(a - from.facing);
    const forward = m.x > from.x ? 1 : 0;
    const score = facing * 2 + forward * 1.5 - d / 400;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

function humanAct(kind, target) {
  const active = game.active;
  if (!active || game.phase !== 'play' || game.demo) return;
  if (kind === 'pass') {
    const t = target || choosePassTarget(active);
    if (t && doPass(game, active, t)) playPass();
  } else if (kind === 'shoot') {
    const aim = target || bestShootTarget(game, active);
    if (doShoot(game, active, aim.x, aim.y)) playKick(1);
  } else if (kind === 'tackle') {
    if (startTackle(active)) playTackle();
  }
}

function aiAct(p) {
  return (kind, target) => {
    if (kind === 'pass' && target) {
      if (doPass(game, p, target)) playPass();
    } else if (kind === 'shoot') {
      const aim = bestShootTarget(game, p);
      if (doShoot(game, p, aim.x, aim.y)) playKick(1);
    } else if (kind === 'tackle') {
      if (startTackle(p)) playTackle();
    }
  };
}

function updateHuman() {
  const active = game.active;
  if (!active) return;
  const mv = moveVector();
  moveByVector(active, mv.x, mv.y, keyDown('ShiftLeft') || keyDown('ShiftRight'));
  const hasBall = game.ball.owner === active;
  if (keyPressed('KeyX')) humanAct(hasBall ? 'pass' : 'tackle');
  if (keyPressed('KeyC') || keyPressed('Space')) humanAct(hasBall ? 'shoot' : 'tackle');
  if (keyPressed('KeyQ') || keyPressed('Tab')) switchActive(game);
  const click = consumeClick();
  if (click && hasBall) {
    const s = { x: click.x - 115, y: click.y - 20 };
    const mate = game.players.find(
      (p) => p.team === 'home' && p !== active && dist(p.x, p.y, s.x, s.y) < 42,
    );
    if (mate) humanAct('pass', mate);
    else humanAct('shoot', s);
  }
  // Aim guide for the dotted line the renderer draws (only once the mouse
  // has actually moved over the canvas).
  const m = mousePos();
  game.aimPoint = m ? { x: m.x - 115, y: m.y - 20 } : null;
}

function updateAI() {
  for (const p of game.players) {
    const humanControlled = !game.demo && game.phase === 'play' && p === game.active;
    if (humanControlled) continue;
    // Stagger decisions across frames so the AI never spikes one frame;
    // the goalkeeper decides every frame, so dives stay sharp. Steering
    // toward the stored target runs every frame either way.
    if ((game.tick + p.num) % 6 !== 0 && p.role !== 'GK') {
      steerAi(p);
      continue;
    }
    aiMove(p, game, aiAct(p));
    steerAi(p);
  }
}

function tick() {
  game.tick = (game.tick || 0) + 1;
  if (game.frozen) return;
  if (game.paused) return;
  const prevPhase = game.phase;
  const prevScore = game.score.home + game.score.away;
  if (game.phase === 'play' && !game.demo) updateHuman();
  updateAI();
  for (const p of game.players) integrate(p);
  updateMatch(game);
  if (game.score.home + game.score.away > prevScore) playGoalCheer();
  if (prevPhase === 'play' && game.phase === 'halftime') playWhistle(2);
  if (prevPhase !== 'fulltime' && game.phase === 'fulltime') playWhistle(3);
  if (prevPhase === 'kickoff' && game.phase === 'play') playWhistle(1);
  if (game.phase === 'fulltime' && game.demo) {
    // The attract demo restarts itself after the whistle.
    const g = createMatch(seed + Math.floor(Math.random() * 1000));
    g.demo = true;
    g.phase = 'play';
    game = g;
  }
}

function frame(timeMs) {
  tick();
  drawGame(ctx, game, timeMs);
  updateScoreboard(game);
  updateFeed(game);
  showBanner(game);
  showEnd(game);
  endFrame();
  requestAnimationFrame(frame);
}

function bindButtons() {
  document.getElementById('start-btn').addEventListener('click', () => {
    unlockAudio();
    titleShown = false;
    showTitle(false);
    startMatch(game);
  });
  document.getElementById('demo-btn').addEventListener('click', () => {
    unlockAudio();
    titleShown = false;
    showTitle(false);
    game.demo = true;
    game.phase = 'play';
  });
  document.getElementById('again-btn').addEventListener('click', () => {
    unlockAudio();
    startMatch(game);
  });
  document.getElementById('pause-btn').addEventListener('click', () => togglePause());
  document.getElementById('sound-btn').addEventListener('click', (e) => {
    const muted = toggleMute();
    e.target.textContent = muted ? 'Sound off' : 'Sound on';
  });
  document.getElementById('restart-btn').addEventListener('click', () => {
    unlockAudio();
    titleShown = false;
    showTitle(false);
    startMatch(game);
  });
  document.getElementById('help-btn').addEventListener('click', () => {
    document.getElementById('help-panel').classList.toggle('open');
  });
  document.getElementById('title-screen').addEventListener('click', (e) => {
    if (e.target.id === 'title-screen') {
      unlockAudio();
      titleShown = false;
      showTitle(false);
      startMatch(game);
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' && titleShown) {
      unlockAudio();
      titleShown = false;
      showTitle(false);
      startMatch(game);
    }
    if (e.code === 'KeyP') togglePause();
    if (e.code === 'KeyM') {
      const muted = toggleMute();
      document.getElementById('sound-btn').textContent = muted ? 'Sound off' : 'Sound on';
    }
    if (e.code === 'KeyR' && game.phase === 'fulltime') {
      unlockAudio();
      startMatch(game);
    }
  });
}

function togglePause() {
  if (titleShown || game.phase === 'fulltime') return;
  game.paused = !game.paused;
  showPause(!!game.paused);
}

// Boot: title over a live demo match (both teams AI, phase 'play'), or a
// staged screenshot.
let titleShown = false;
const shot = params.get('shot');
if (shot) {
  stageShot(game, shot);
  showTitle(false);
} else {
  game.phase = 'play';
  game.demo = true;
  titleShown = true;
  showTitle(true);
}
bindButtons();
requestAnimationFrame(frame);
