# Quickstart: verifying bosses (part 2)

## A. Unit, CI and lab checks (every slice, no browser)

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. `pnpm test` includes `tests/core/bosses.test.ts` (schedule by kind and round, health, pauses, Streak's and Glyph's movement, Glyph's lack of contact damage, determinism: SC-001), `tests/core/attacks.test.ts` (areas, warning times, fairness, walk-out, hit rule, burns, dash: SC-002), `tests/core/areas.test.ts` (path lanes), `tests/debug/flags.test.ts` (`?boss=<kind>[:<round>]`), `tests/net/protocol.test.ts` (the setup's first boss), `tests/render/warningShape.test.ts` and `tests/render/runeTiles.test.ts`.
2. Hash pins: slice 1 re-pins `PINNED` in `tests/core/bench.test.ts` and any pinned determinism hash once, naming the new state fields.
3. CI lab tests stay green in every slice (they run to minute 5, before the 6:00 Streak): `tests/lab/kills-*.test.ts`, `bosses-*.test.ts` (3:00 Anvil), `targets.test.ts`, `levels-*.test.ts`, `fusions.test.ts`.
4. Slices 1 and 2: an informative full `pnpm balance` in the PR description (Bosses table, band, spread); it may read FAIL until slice 4.
5. Slice 4: the full `pnpm balance` before and after tuning; the `Boss targets` line ((a) and (c)) and spec 008's band and spread lines read `Result: PASS`; the PR pastes the per-hero table, the Bosses table and the damage bench before and after ([contracts/lab-cli.md](./contracts/lab-cli.md)).

## B. Web QA (slices labeled `ui`)

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright Chromium. Desktop 1280×720 with keyboard; phone 390×844 portrait with touch. State from `window.__blocky.snapshot()` and `drawn()` ([contracts/debug-api.md](./contracts/debug-api.md)). Each check once (constitution VI). Pick the hero on the character select; runs start paused at tick 0. `step()` sends no input, so a stepped hero stands still: to walk, `resume()` and hold keys (or drag the joystick), then `pause()` (research.md R17). Take no Thick Plating card at level-ups.

### B1. Streak (SC-003 first part) — slices 1 and 3

`/?debug=1&seed=1&boss=streak`, pick Dash. Step to 300: the banner "BOSS · STREAK" and edge pulse (screenshot); step to 600: Streak arrives, `bossHud.arrow` while out of view, `bossHud.bar.name` "STREAK" (screenshots); `drawn().characters` has `boss.streak` with an `angle` that changes while it circles. Step until `warnings` holds a `'path'`; step to `start + 30`: screenshot of the path half filled, its contour matching `warnings[0].points`. **Inside**: keep stepping with the hero standing on lane 1 to `land`: health drops by at least 120; step 1 more tick and screenshot the afterimages (`effects.started.streakDash` grown) and the burning path (`run.burns` not empty); then `resume()` and walk off the burning path with the keys, `pause()`. **Outside**: at the next path's start, `resume()` and walk sideways out of lane 1 into the space between the lines before `land`, `pause()` at or after `land`: health dropped by less than 120 at `land` (contact damage aside). Screenshot each impact. In slice 3: `sound` shows `sound.streakWarn` and `sound.streakImpact` started. No console error.

### B2. Glyph (SC-003 second part) — slices 2 and 3

`/?debug=1&seed=1&boss=glyph`, pick Dash. As B1 for the banner, arrow and bar ("GLYPH"); `drawn().runes` is 4 while Glyph walks (screenshot). Step to the Runes warning's `start + 33`: four circles half filled, matching `warnings` (screenshot); hero standing inside the centre circle at `land` loses at least 120 once. Step to the Beam warning, `start + 33` (screenshot of the lane and the eye glow); `resume()`, walk out sideways before `land`, `pause()`: health dropped by less than 120 at `land`. Screenshot each impact and the beam. In slice 3: `sound.glyphWarn` and `sound.glyphImpact` started. No console error.

### B3. Pairs and phone (SC-004, SC-005 first part) — slice 3

- `/?debug=1&seed=1&boss=glyph:2` and `/?debug=1&seed=1&boss=anvil:2`, pick Dash: step to each boss's third attack (`bosses[0].attack` `'runes+beam'` or `'charge+slam'` while warning); `warnings` holds both attacks' areas with one `start` and one `land`; screenshot half filled; `resume()` and walk into a gap before `land`, `pause()`: health dropped by less than 120 at `land`.
- 390×844 by touch as Brick: B1's and B2's warnings, impacts and inside/outside checks (a hit inside costs 75).
- At 1280×720, 390×844, 844×390 and 640×280 with Streak living and then Glyph living: `bossHud.bar.rect` lies inside the screen and overlaps neither `bossHud.timer` nor `bossHud.pauseButton`; screenshots.

### B4. Frame rate (SC-005 last part) — slice 4

Spec 012 SC-005's measure at 390×844 touch with 4× CPU throttling, as Dash, `/?debug=1&seed=12345&invulnerable=1&boss=streak` (no `build=`): the 0:10 Streak falls to Bolt while waves are thin; with a boss living a standing Bolt-only hero never meets 100 enemies (review of PR #173). Step on to tick 21600, then in steps of at most 10 ticks until the snapshot shows 100 enemies and `warnings` not empty (the 6:00 Streak's first warning); `resume()` and drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals: median at most 18 ms, none above 50 ms. If the 0:10 Streak still lives at tick 19800, reload with `&build=bolt:3` added and repeat.
