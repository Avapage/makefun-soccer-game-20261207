// shots.js - screenshot staging. ?shot=kickoff|attack|goal|fulltime freezes
// the game in a real state built with the match's own functions, so each
// screenshot is a true render of the game's code at its best.
// ?seed=N re-seeds the match so a staged shot repeats exactly.
import { PITCH } from './config.js';
import { startMatch, forceFullTime, setBanner, logEvent } from './match.js';
import { placeBall } from './ball.js';

export function stageShot(game, name) {
  startMatch(game);
  game.frozen = true;
  if (name === 'kickoff') {
    game.clock = 0;
    game.phase = 'kickoff';
    game.phaseTimer = 45;
    setBanner(game, 'KICK OFF', 'Riverside Rovers vs Harbour Athletic', 30);
    return true;
  }
  if (name === 'attack') {
    game.clock = 34.2;
    game.phase = 'play';
    const home = game.players.filter((p) => p.team === 'home');
    const away = game.players.filter((p) => p.team === 'away');
    const fw = home.find((p) => p.role === 'FW');
    const mf = home.find((p) => p.role === 'MF');
    const df = home.find((p) => p.role === 'DF');
    fw.x = 830;
    fw.y = 300;
    fw.facing = 0;
    mf.x = 640;
    mf.y = 430;
    mf.facing = 0;
    df.x = 560;
    df.y = 220;
    const adf = away.find((p) => p.role === 'DF');
    const amf = away.find((p) => p.role === 'MF');
    const agk = away.find((p) => p.role === 'GK');
    adf.x = 880;
    adf.y = 320;
    amf.x = 800;
    amf.y = 470;
    agk.x = PITCH.width - 34;
    agk.y = PITCH.height / 2 + 20;
    placeBall(game.ball, 852, 300);
    game.ball.owner = fw;
    game.ball.lastTouch = 'home';
    game.active = fw;
    logEvent(game, 'Rovers build down the right');
    game.banner = null;
    return true;
  }
  if (name === 'goal') {
    game.clock = 23.4;
    game.phase = 'goal';
    game.phaseTimer = 150;
    game.score = { home: 1, away: 0 };
    game.lastScorer = 'home';
    setBanner(game, 'GOAL!', 'Riverside Rovers 1 - 0 Harbour Athletic', 30);
    logEvent(game, 'GOAL - Riverside Rovers (1-0)');
    placeBall(game.ball, PITCH.width - 18, PITCH.height / 2 - 10);
    game.ball.lastTouch = 'home';
    for (const p of game.players) {
      if (p.team === 'home') {
        p.celebrate = 150;
        p.x = PITCH.width - 160 - (p.num * 36) % 260;
        p.y = PITCH.height / 2 - 120 + (p.num * 47) % 240;
      }
    }
    const gk = game.players.find((p) => p.team === 'away' && p.role === 'GK');
    gk.x = PITCH.width - 30;
    gk.y = PITCH.height / 2 + 60;
    return true;
  }
  if (name === 'fulltime') {
    game.clock = 45;
    forceFullTime(game, 2, 1);
    game.stats.shots = { home: 9, away: 6 };
    game.stats.passes = { home: 64, away: 51 };
    game.stats.possession = { home: 3120, away: 2280 };
    game.stats.fouls = { home: 2, away: 3 };
    game.stats.tackles = { home: 11, away: 9 };
    return true;
  }
  return false;
}
