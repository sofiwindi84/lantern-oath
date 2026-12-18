# Lantern Oath 🏮

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sofiwindi84/lantern-oath/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sofiwindi84/lantern-oath/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A card duel of four elements, built for the make.fun bounty
[Make the best card game](https://make.fun/c/best-card-game-20261218-0000).

## The duel

You and the Keeper each guard a lantern of 24 light. Every round you spend
energy to play creature cards into four lanes, read the Keeper's telegraphed
stance (SURGE, GUARD or MEND), then end the turn: the Keeper answers and
every lane clashes at once. The stronger card in a lane survives and the
excess power snuffs the loser's lantern; unopposed cards hit in full.

- **Counter cycle (+2 power):** Ember burns Grove, Grove roots Gale,
  Gale scatters Tide, Tide quenches Ember — a cheap counter beats a dear prey.
- **Kindred:** same-suit allies rally, +1 power each.
- **Rainbow Oath:** three different suits on your board heal 3 at the clash.
- **Sacrifice:** burn a hand card once per round for +1 energy and a draw.
- **The Keeper telegraphs** its stance every round, so you can bait a guard,
  race a surge, or burst through a mend.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`,
or simply open the file in a desktop browser. Mouse or keys `1`–`5` play a
card, `Enter` ends the turn, `D` sacrifices, `H` shows help. No network,
no build step, no dependencies; sound is procedural WebAudio.

## Layout

- `game/index.html` — the table
- `game/src/cards.js` — suits, creatures, counter cycle, power maths
- `game/src/state.js` — game state, turn rules, clash resolution
- `game/src/ai.js` — the Keeper's stance-driven brain and board forecast
- `game/src/render.js` — card/table rendering and effects
- `game/src/audio.js` — procedural sound
- `game/src/main.js` — turn flow, input, title/win/loss screens
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the dossier)
