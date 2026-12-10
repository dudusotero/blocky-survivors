# Quickstart: validating the pixel art

## Local checks (every slice)

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
git diff --stat origin/main -- src/core   # must be empty (SC-006)
```

`pnpm test` includes the hash and determinism tests unchanged; only the tests that pinned the flat size or colour of the six character keys and the item icons change.

## Web QA (production build)

`pnpm build && pnpm preview`, Playwright Chromium at 1280×720 (keyboard) and 390×844 (touch, DPR 1), console captured. Read `window.__blocky.drawn()` ([contracts/debug-api.md](./contracts/debug-api.md)) next to `snapshot()`. Pick the hero on the select by key or tap.

| ID | Slice | Scenario | Pass |
|---|---|---|---|
| Q1 | 1 | SC-001: each hero, `?debug=1&seed=12345`, hold left ~1 s, right ~1 s, left, let go; `drawn()` and a screenshot at each moment | walk mirrored, walk, walk mirrored, idle mirrored; width/height = frame × zoom ± 1; Dash's walk rate > Brick's; on the pause screen the hero is `idle` with its frame changing over real time; no green missing-texture box; no console error |
| Q2 | 1 | SC-002: `?debug=1&seed=12345&invulnerable=1` as Dash, `step(7380)` (the first tick with Cubes, Chips and Slabs on this seed; later the field sits at the 100-enemy cap and the packed Chips barely move, so their rate drops to the floor of 6), resume, walk ~2 s | Cubes, Chips, Slabs with art and shadows; two or more walk frames within a kind; median Chip rate > Slab rate; feet `y` never decreases back to front |
| Q3 | 1 | SC-005 crispness: 4× nearest-neighbour crop of each hero from Q1's screenshots; one extra 390×844 screenshot with `deviceScaleFactor: 3` (evidence only, research R7) | hard pixel steps, no halo at DPR 1 |
| Q4 | 1, 3 | SC-005 frame rate: spec 012's measure (Chromium 390×844 touch, 4× CPU throttling, `/?debug=1&seed=12345&invulnerable=1&build=swath:8,emberstep:8,tagalong:8,stamper:8,skimmer:8,spareParts:2`, Dash, 100 enemies, joystick in a circle 10 s) | median ≤ 18 ms, none > 50 ms; every character entry on texture `characters` |
| Q5 | 2 | SC-003 hits: `?debug=1&seed=12345` as Dash, `step(1)` until `events` has `hit`; then until `touching > 0` and health drops every tick; then walk away | enemy tint `hit`, null 6 ticks after its last drop; hero `hurt` and `healthBarFlash` true every tick while hit; screenshot of red hero and flashing bar; both back within 24 ticks |
| Q6 | 3 | SC-004 select: 1280×720, 390×844, 844×390, 640×280 | three heroes `idle`, width/height = frame ± 1; `select` layout fits as spec 007 |
| Q7 | 3 | SC-004 offer, HUD, pause: `?debug=1&seed=12345&build=hopwire:8,stamper:8,skimmer:8,hardEdge:5,quickStep:5,spareParts:2` at 1280×720, 390×844, 844×390 (pause also 640×280) | one `slot` icon per build item, frame `icon/<item>`, size 32; offer `card` icons of the offered items, size 32; slots hidden under the offer; `pause` layout fits as spec 010 SC-004 with the hero `idle`; screenshots without overlaps |
| Q8 | 3 | SC-006: `snapshot()` top-level and per-player keys against specs 001 to 012's contracts; README title image and text | same keys; README per FR-008 |

Smoke check in every slice: select → run → level-up choice → pause → resume → give up, at both sizes, no console error.
