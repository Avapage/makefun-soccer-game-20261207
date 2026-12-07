// render.js — everything the eye sees: the stands and crowd, the marked
// pitch, the goals and nets, the players in their kits, and the ball.
// World coordinates put the pitch top-left at (0, 0); this file maps them
// onto the 1280x720 canvas with a margin for the stands.
import { CANVAS, PITCH, TEAMS, CROWD } from './config.js';
import { mulberry32, clamp } from './random.js';

export const OX = 115;
export const OY = 20;

export function worldToScreen(x, y) {
  return { x: OX + x, y: OY + y };
}

function crowdDots(seed) {
  const rng = mulberry32(seed);
  const dots = [];
  for (let row = 0; row < CROWD.rows; row++) {
    for (let i = 0; i < CROWD.dotsPerRow; i++) {
      dots.push({
        top: row === 0,
        x: 20 + (i + rng() * 0.6) * ((CANVAS.width - 40) / CROWD.dotsPerRow),
        y: row * 7,
        c: ['#f87171', '#fbbf24', '#93c5fd', '#fde68a', '#e5e7eb', '#86efac'][Math.floor(rng() * 6)],
        ph: rng() * Math.PI * 2,
      });
    }
  }
  return dots;
}

let crowd = null;

export function drawGame(ctx, game, timeMs) {
  if (!crowd) crowd = crowdDots(7);
  const excited = game.phase === 'goal';
  drawStands(ctx, timeMs, excited);
  drawPitch(ctx);
  drawGoals(ctx);
  drawSetPieceMarker(ctx, game);
  for (const p of game.players) drawPlayer(ctx, game, p, timeMs);
  drawBall(ctx, game);
  drawAimGuide(ctx, game);
}

function drawStands(ctx, timeMs, excited) {
  ctx.fillStyle = '#0f2b1a';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const jump = excited ? Math.sin(timeMs / 90) * 2.2 : 0;
  for (const d of crowd) {
    const y = d.top ? 4 + d.y + (excited ? Math.abs(Math.sin(timeMs / 120 + d.ph)) * -4 : 0) : CANVAS.height - 18 + d.y + jump * 0.3;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, y, 4, 4);
  }
  // Advertising boards around the pitch.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(OX - 14, OY - 14, PITCH.width + 28, 10);
  ctx.fillRect(OX - 14, OY + PITCH.height + 4, PITCH.width + 28, 10);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RIVERSIDE ROVERS  •  DOCKSIDE DERBY  •  HARBOUR ATHLETIC', OX + PITCH.width / 2, OY - 5);
  ctx.fillStyle = '#b91c1c';
  ctx.fillText('MAKE.FUN  •  PLAYED OFFLINE  •  NO SIGN-IN', OX + PITCH.width / 2, OY + PITCH.height + 12);
}

function drawPitch(ctx) {
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(OX + (i * PITCH.width) / stripes, OY, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(OX, OY, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(OX + PITCH.width / 2, OY);
  ctx.lineTo(OX + PITCH.width / 2, OY + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(OX + PITCH.width / 2, OY + PITCH.height / 2, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(OX + PITCH.width / 2, OY + PITCH.height / 2, PITCH.centreSpotRadius, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? OX : OX + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, OY + PITCH.height / 2 - 200, dir * 150, 400);
    ctx.strokeRect(x0, OY + PITCH.height / 2 - 110, dir * 62, 220);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, OY + PITCH.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, OY + PITCH.height / 2 - 200, 26, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, OY + PITCH.height / 2 + 200, 26, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [OX, OY, 0, Math.PI / 2],
    [OX + PITCH.width, OY, Math.PI / 2, Math.PI],
    [OX, OY + PITCH.height, -Math.PI / 2, 0],
    [OX + PITCH.width, OY + PITCH.height, Math.PI, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? OX : OX + PITCH.width;
    const depth = side === 0 ? -PITCH.goalDepth : PITCH.goalDepth;
    const top = OY + PITCH.height / 2 - PITCH.goalMouth / 2;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + depth), top, Math.abs(depth), PITCH.goalMouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (depth * i) / 5, top);
      ctx.lineTo(gx + (depth * i) / 5, top + PITCH.goalMouth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, gx + depth), top + (PITCH.goalMouth * i) / 6);
      ctx.lineTo(Math.max(gx, gx + depth), top + (PITCH.goalMouth * i) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + depth, top);
    ctx.lineTo(gx + depth, top + PITCH.goalMouth);
    ctx.lineTo(gx, top + PITCH.goalMouth);
    ctx.stroke();
  }
}

function drawSetPieceMarker(ctx, game) {
  if (game.phase !== 'setpiece' || !game.setPiece) return;
  const sp = game.setPiece;
  const s = worldToScreen(sp.x, sp.y);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    { throwin: 'THROW-IN', corner: 'CORNER', goalkick: 'GOAL KICK', freekick: 'FREE KICK' }[sp.kind],
    s.x,
    s.y - 34,
  );
}

function drawPlayer(ctx, game, p, timeMs) {
  const team = TEAMS[p.team];
  const jump = p.celebrate > 0 ? Math.abs(Math.sin(timeMs / 130)) * -9 : 0;
  const s = worldToScreen(p.x, p.y + jump);
  const tackling = p.tackleTimer > 0;
  const isActive = !game.demo && game.active === p && game.phase === 'play';

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(OX + p.x, OY + p.y + 10, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isActive) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    const pulse = 20 + Math.sin(timeMs / 200) * 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Body: kit circle, trim ring, shorts wedge, number.
  ctx.save();
  ctx.translate(s.x, s.y);
  if (tackling) ctx.rotate(p.facing);
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(0, 5, 9, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(p.facing) * 15, Math.sin(p.facing) * 15);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), s.x, s.y - 0.5);
  ctx.textBaseline = 'alphabetic';

  // Stamina bar over the active player when tired.
  if (isActive && p.stamina < 60) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(s.x - 16, s.y - 26, 32, 5);
    ctx.fillStyle = p.stamina > 25 ? '#4ade80' : '#f87171';
    ctx.fillRect(s.x - 15, s.y - 25, 30 * clamp(p.stamina / 100, 0, 1), 3);
  }
}

function drawBall(ctx, game) {
  const ball = game.ball;
  const s = worldToScreen(ball.x, ball.y);
  // Shadow shrinks as the ball rises.
  const shadowScale = clamp(1 - ball.z / 90, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 6, 8 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion ghosts when it travels fast.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 7) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(s.x - ball.vx * 1.2, s.y - ball.vy * 1.2 - ball.z, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const by = s.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s.x, by, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon dots, spinning with the ball.
  ctx.fillStyle = '#111827';
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 3.6, by + Math.sin(a) * 3.6, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAimGuide(ctx, game) {
  if (game.demo || game.phase !== 'play' || !game.ball.owner) return;
  if (game.ball.owner.team !== 'home') return;
  const target = game.aimPoint;
  if (!target) return;
  const from = worldToScreen(game.ball.x, game.ball.y - game.ball.z);
  const to = worldToScreen(target.x, target.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
}
