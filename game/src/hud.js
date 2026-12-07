// hud.js — the DOM around the canvas: the scoreboard and clock, the stamina
// meter, the event feed, and the title, banner, pause and full-time panels.
import { TEAMS } from './config.js';

function el(id) {
  return document.getElementById(id);
}

export function clockText(game) {
  const totalSeconds = (game.half - 1) * 45 + Math.floor(game.clock);
  const mins = Math.floor(totalSeconds);
  const secs = Math.floor((game.clock % 1) * 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function halfText(game) {
  if (game.phase === 'fulltime') return 'FULL TIME';
  if (game.phase === 'halftime') return 'HALF TIME';
  return game.half === 1 ? '1ST HALF' : '2ND HALF';
}

export function updateScoreboard(game) {
  el('score-home').textContent = String(game.score.home);
  el('score-away').textContent = String(game.score.away);
  el('clock').textContent = clockText(game);
  el('half-label').textContent = halfText(game);
  el('fouls').textContent = `Fouls ${game.stats.fouls.home}–${game.stats.fouls.away}`;
  const possTotal = game.stats.possession.home + game.stats.possession.away;
  const homePoss = possTotal === 0 ? 50 : Math.round((game.stats.possession.home / possTotal) * 100);
  el('possession').textContent = `Possession ${homePoss}%–${100 - homePoss}%`;
  const active = game.active;
  const stamina = el('stamina-fill');
  if (active && !game.demo) {
    stamina.style.width = `${Math.round(active.stamina)}%`;
    stamina.style.background = active.stamina > 25 ? '#4ade80' : '#f87171';
    el('stamina-label').textContent = `Stamina — ${TEAMS.home.short} #${active.num} ${active.role}`;
  }
}

export function updateFeed(game) {
  const feed = el('event-feed');
  const html = game.events.map((e) => `<div>${e}</div>`).join('');
  if (feed.dataset.last !== html) {
    feed.innerHTML = html;
    feed.dataset.last = html;
  }
}

export function showBanner(game) {
  const b = el('banner');
  // The full-time panel carries the result; the banner would ghost behind it.
  if (game.phase === 'fulltime') {
    b.style.display = 'none';
    b.classList.remove('goal-flash');
    return;
  }
  if (game.banner && game.banner.timer > 0) {
    b.style.display = 'flex';
    el('banner-text').textContent = game.banner.text;
    el('banner-sub').textContent = game.banner.sub;
    b.classList.toggle('goal-flash', game.banner.text === 'GOAL!');
  } else {
    b.style.display = 'none';
    b.classList.remove('goal-flash');
  }
}

export function showTitle(show) {
  el('title-screen').style.display = show ? 'flex' : 'none';
}

export function showPause(show) {
  el('pause-screen').style.display = show ? 'flex' : 'none';
}

export function showEnd(game) {
  const end = el('end-screen');
  if (game.phase !== 'fulltime' || !game.result) {
    end.style.display = 'none';
    return;
  }
  end.style.display = 'flex';
  const { home, away } = game.score;
  el('end-title').textContent = game.winner === 'draw' ? 'DRAW' : `${TEAMS[game.winner].name.toUpperCase()} WIN`;
  el('end-score').textContent = `${TEAMS.home.short} ${home} — ${away} ${TEAMS.away.short}`;
  el('end-text').textContent = game.result.text;
  const possTotal = game.stats.possession.home + game.stats.possession.away;
  const homePoss = possTotal === 0 ? 50 : Math.round((game.stats.possession.home / possTotal) * 100);
  el('end-stats').innerHTML =
    `<div>Shots <b>${game.stats.shots.home} – ${game.stats.shots.away}</b></div>` +
    `<div>Passes <b>${game.stats.passes.home} – ${game.stats.passes.away}</b></div>` +
    `<div>Possession <b>${homePoss}% – ${100 - homePoss}%</b></div>` +
    `<div>Fouls <b>${game.stats.fouls.home} – ${game.stats.fouls.away}</b></div>` +
    `<div>Tackles <b>${game.stats.tackles.home} – ${game.stats.tackles.away}</b></div>`;
}
