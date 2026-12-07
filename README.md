[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Avapage/makefun-soccer-game-20261207/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Avapage/makefun-soccer-game-20261207/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

# Dockside Derby — a soccer game

Five a side, two halves, one derby. **Riverside Rovers** (blue) host **Harbour Athletic** (red) at the Dockside, and the team that wants it more at full time takes the derby.

**Dockside Derby** is a complete, original 2D soccer game built for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600). It plays offline in a desktop browser from static files: no network requests, no sign-in, no sound files, no build step.

## The game

- **Move** with WASD or the arrow keys. Hold **Shift** to sprint; sprinting drains stamina and a tired player runs slower.
- **Pass** with X (best-placed teammate) or click a teammate to pass straight to them.
- **Shoot** with C or Space, or click anywhere on the pitch to shoot there. Shots rise and dip; the keeper dives at them.
- **Defend** by pressing the carrier. X or C near the carrier slides in — a tackle from behind is a foul and a free kick.
- **Switch** players with Q (nearest teammate to the ball).
- **A real match**: two 45-minute halves (45 seconds each) with a half-time whistle and a swap of ends, kickoffs after every goal, throw-ins, corners, goal kicks and free kicks, a live scoreboard and clock, possession and foul counts, a goal celebration with a roaring crowd, and a full-time screen with the result and match stats.
- **A living game**: the AI team presses, passes, shoots and guards its line; your teammates make supporting runs; the goalkeeper positions and dives. Before kickoff, an attract mode plays Rovers vs Harbour behind the title screen.
- **Sound** is synthesized in the browser (whistle, kicks, crowd): no audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Screenshots can be staged with `?shot=kickoff`, `?shot=attack`, `?shot=goal` or `?shot=fulltime` (with `&seed=N` for a repeatable stage).

## Layout

- `game/index.html` — page shell, scoreboard, title / pause / full-time panels
- `game/style.css` — interface styling
- `game/src/main.js` — boot, game loop, human input wiring
- `game/src/config.js` — every tunable number: pitch, teams, ball, stamina, AI
- `game/src/match.js` — the match: phases, clock, goals, set pieces, fouls, stats
- `game/src/ai.js` — team AI: pressing, passing, shooting, goalkeeping
- `game/src/players.js` — footballers: formations, movement, stamina, tackles
- `game/src/ball.js` — ball physics, dribbling, trapping, leaving the pitch
- `game/src/render.js` — canvas drawing: stands, crowd, pitch, goals, players, ball
- `game/src/hud.js` — scoreboard, clock, stamina meter, event feed, panels
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio cues (no audio files)
- `game/src/shots.js` — screenshot staging (`?shot=`)
- `game/src/random.js` — seeded randomness and math helpers
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
