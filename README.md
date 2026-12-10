# When the Mountain Calls

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fulede9394/makefun-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fulede9394/makefun-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for the desktop browser. One seeded mountain
pass of nine connected regions, one adventurer (`@`), one quest per seed —
recover the Sun Relic, break the Hollow Curse, or drive out the pass beast —
and then the walk home through a pass that has changed behind you: snow
falls, the river rises, the bridge is gone.

## How it plays

- **Keyboard turns.** Arrows, WASD or vi keys move and bump-attack; `.` waits,
  `F` throws a salt pouch, `Q` drinks an ember tonic, `R` retries the seed,
  `N` rolls a new mountain. `?seed=42` in the URL shares a pass.
- **A true clue.** The clue stone in Clue Hollow (region 5) names where the
  quest waits and what gear earns its weight.
- **Gear gates danger.** Crampons grip the Glass Icefall, a rope crosses the
  chasm and the risen river, a storm lantern opens the Lanternless Cleft, an
  iron bell keeps mist wraiths solid.
- **Ordinary encounters ask questions.** Scree hounds run two strides to your
  one; stone rams telegraph a charge down a `!` line you must step off (a
  missed charge stuns them, and stunned hits count double); mist wraiths are
  solid only every other turn. Salt stuns and stings, but pouches are few.
- **Death ends the run**, and the outcome is reported either way.

## Layout

- `game/` — the game as static files, no build step, no network requests.
  Source split by job: `rng.js` (seeded randomness), `worldgen.js` (the nine
  regions), `combat.js` (the inhabitants and their tells), `engine.js` (state
  and turns, DOM-free), `render.js` (map, panel, minimap), `input.js`
  (keyboard), `shots.js` (screenshot staging), `main.js` (browser shell).
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library in `vendor/`.
- `serve.ts` — tiny static server for local play (`node serve.ts`).
- `screenshots/` — four real renders of the game (seed 42); `shots.json`
  lists the URLs that stage them.

Original work, drawn in ASCII. No external art, fonts or libraries.
