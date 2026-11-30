# ASHWOOD — Survive the Night

A complete, original survival game that plays offline in a desktop browser
from its own static files. No network request, no library, no build step.

## How to play

You are the last survivor on Ashwood island. Survive **3 nights**.

- **Move** — WASD or arrow keys. **Aim** with the mouse.
- **Click / E** — swing the axe: chop trees, mine rocks, pick berries and
  fibre, and fight wolves.
- **1 / 2 / 3** — build a **campfire** (5 wood + 3 stone), a **shelter**
  (8 wood + 4 fibre), or **spikes** (4 wood + 2 stone) at your feet.
  Wolves will not charge through campfire light; resting by a fire or a
  shelter slowly heals you.
- **Q** — eat a berry (+26 hunger). **R** — eat meat (raw meat costs health).
  **F** — cook meat at a campfire (+38 hunger, no risk).
- **P** — pause. **M** — mute.

Health falls when wolves bite or when hunger hits zero. Hunger drains all
day, so keep gathering. At dawn the island regrows: trees, rocks, bushes
and grass come back, and the wolves flee. Survive 3 nights and the run is
won — then keep playing for score.

## The island

Day and night run on a 96-second clock with a sun/moon dial in the HUD.
Wolves hunt at dusk and night (up to 3 at once); one stray may appear in
the afternoon. A pond, a dirt clearing, nine trees, six rocks, six berry
bushes and six fibre grasses are placed by a seeded generator, so
`?seed=N` always builds the same island.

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
