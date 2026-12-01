# ASHWOOD — Survive the Night

A complete, original survival game that plays offline in a desktop browser
from its own static files. No network request, no library, no build step.

## How to play

You are the last survivor on Ashwood island. Survive **3 nights**.

- **Move** — WASD or arrow keys. **Aim** with the mouse.
- **Click / E** — swing the axe: chop trees, mine rocks, pick berries and
  fibre, and fight wolves.
- **1 / 2 / 3** — build a **campfire** (5 wood + 3 stone), a **shelter**
  (8 wood + 4 fibre), or **spikes** (4 wood + 2 stone) 52px ahead of you,
  where you aim. Campfire light keeps wolves away and heals 2.5/s; a
  shelter heals fastest at 3.0/s but does not scare wolves; spikes hurt
  wolves that step on them and break after 3 uses.
- **Q** — eat a berry (+26 hunger). **R** — eat meat (raw meat costs health).
  **F** — cook meat at a campfire (+38 hunger, no risk).
- **P** — pause. **M** — mute.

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

## Files

- `game/` — the playable game (ES modules, canvas, WebAudio blips)
- `screenshots/` — 4 real renders of the game's own code
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
