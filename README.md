# ASHWOOD — Survive the Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/ljy13392272268-wq/ashwood-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/ljy13392272268-wq/ashwood-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete, original survival game that plays offline in a desktop browser
from its own static files. No network request, no library, no build step.

[Play the bounty on make.fun](https://make.fun/bounty/best-survival-game-20261130-2200)

## How to play

You are the last survivor on Ashwood island. Survive **3 nights**.

- **Move** — WASD or arrow keys. **Aim** with the mouse.
- **Click / E** — swing the axe: chop trees, mine rocks, pick berries and
  fibre, and fight wolves.
- **1 / 2 / 3** — build a **campfire** (5 wood + 3 stone), a **shelter**
  (8 wood + 4 fibre), or **spikes** (4 wood + 2 stone) 52px ahead of you,
  where you aim. Campfire light keeps wolves away and heals 2.5/s; a
  shelter heals fastest at 4.0/s but does not scare wolves; spikes hurt
  wolves that step on them (each use kills one wolf) and break after 3 uses.
  Rest heals at the faster rate only — a fire and a shelter together still
  heal 4.0/s, never 6.5/s. A shelter is a solid building: you rest beside
  it to heal, you cannot walk into it.
- **Q** — eat a berry (+26 hunger). **R** — eat meat (raw meat costs health).
  **F** — cook meat at a campfire (+38 hunger, no risk).
- **P** — pause. **M** — mute.

### Controls (the one table)

| Key | Does |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Aim (the axe, the build spot) |
| Click / E | Swing the axe: chop, mine, pick, fight |
| 1 | Build campfire — 5 wood + 3 stone, heals 2.5/s, wolves keep away |
| 2 | Build shelter — 8 wood + 4 fibre, heals 4.0/s, does not scare wolves |
| 3 | Build spikes — 4 wood + 2 stone, kills 1 wolf per use, 3 uses |
| Q | Eat a berry (+26 hunger) |
| R | Eat meat (cooked +38, raw +12 and −6 health) |
| F | Cook meat by a campfire |
| P / Esc | Pause |
| M | Mute |
| Space | Start / resume / keep playing after the win |
| R (on the win screen) | Start a new run |

Health falls when wolves bite or when hunger hits zero. Hunger drains all
day (0.65/s, so a full run costs about 177 hunger against a 100-point bar),
so keep gathering: berries, cooked meat, and dawn regrowth are the only way
through. At dawn the island regrows: trees, rocks, bushes and grass come
back, and the wolves flee. Survive 3 nights and the run is won — press
Space to keep playing for score, or R to start a new run.

## The island

Day and night run on a 96-second clock with a sun/moon dial in the HUD.
Wolves hunt at dusk and night (up to 3 at once); from day 2, one stray may
appear in the afternoon, and from the second night one wolf in each night
charges straight through campfire light, so a fire is a base, not a win.
A pond, a dirt clearing, nine trees, six rocks, six berry bushes and six
fibre grasses are placed by a seeded generator, so `?seed=N` always builds
the same island.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static server. Screenshots are
staged by the game's own rules: `?shot=cover|title|night|end&seed=1`
plays a scripted survivor forward from a fresh world and paints the frame.
The scripted survivor drives the game through the real input module
(`input.inject` → the same queue a keyboard press fills); only the final
composition — where the fire, the survivor and the wolves stand for the
frame — is posed.

## Files

- `game/` — the playable game (ES modules, canvas, WebAudio blips)
- `screenshots/` — 4 real renders of the game's own code
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
