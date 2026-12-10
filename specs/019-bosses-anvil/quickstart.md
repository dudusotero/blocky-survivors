# Quickstart: verifying bosses (part 1)

## A. Unit, CI and lab checks (every slice, no browser)

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. `pnpm test` includes `tests/core/bosses.test.ts` (schedule, arrival, health, pause, half spawn rate, Pulse, determinism: SC-001), `tests/core/attacks.test.ts` (areas, warning times, fairness, hit rule, enemies in the area, defeat during a warning: SC-002), `tests/core/areas.test.ts` and `tests/core/trig.test.ts` (`turnAngle`), and from slice 2 on the red band test (`tests/assets/manifest.test.ts`) and `tests/ui/bossHudLayout.test.ts`, from slice 3 on `tests/core/chest.test.ts` (SC-003).
2. Hash pins: slice 1 re-pins `PINNED` in `tests/core/bench.test.ts` and any pinned determinism hash once, with a comment naming the new state fields.
3. Lab tests stay green in every slice: spec 008's kill band (`tests/lab/kills-*.test.ts`), spec 009 FR-008 (`tests/lab/targets.test.ts`, `levels-*.test.ts`), spec 018 (`tests/lab/fusions.test.ts`). The boss arrives at 3:00 in those runs from slice 1 on, so slice 1 brings the bot's dodge.
4. Slice 4: the full `pnpm balance` before and after tuning; the `Boss targets` line and spec 008's band and spread lines read `Result: PASS`; `tests/lab/bosses-*.test.ts` check FR-007 (a) on `BAND_SEEDS` (SC-006); the PR pastes the per-hero table, the Bosses table and the damage bench before and after.

## B. Web QA (slices labeled `ui`)

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright Chromium. Desktop 1280×720 with keyboard; phone 390×844 portrait with touch. Read state with `window.__blocky.snapshot()` and `drawn()` ([contracts/debug-api.md](./contracts/debug-api.md)). Each check once (constitution VI). Pick the hero on the character select; runs start paused at tick 0.

### B1. Arrival, warnings and hits by keyboard (SC-004 first run) — slices 1 and 2

`/?debug=1&seed=1&boss=anvil`, pick Dash. `step` to tick 300: `bossNext.alarm` is 300; screenshot of the banner and the edge pulse (`bossHud.banner` set, slice 2). Step to 600: `bosses` has Anvil; while it is out of view `bossHud.arrow` is set (screenshot, slice 2); screenshot of Anvil and the bar (slice 2). Step until `warnings` is not empty; step to half the warning (`start + 33`); screenshot of the Charge lane half filled, matching `warnings[0]`. Hold the hero inside: at `land` its health drops by at least 120. Step to the Slam; half-filled screenshot; walk out before `land` and check the health drops by less than 120. Screenshot each impact. Take no Thick Plating card at level-ups. No console error.

### B2. Chest and results (SC-004 second run) — slice 3

`/?debug=1&seed=1&boss=anvil&build=bolt:8,tightSpring:5`, pick Dash; at level-ups take a card other than the fusion card. Step until `bossesDefeated` is 1 and `chests` has one entry; walk onto it: the offer screen shows "Boss chest!", `players[0].offerSource` is `'chest'` and `offer[0]` is Rivetstorm's fusion card; screenshot. Give up: the results show "Bosses defeated 1"; screenshot.

### B3. Phone by touch (SC-005) — slices 1 and 2

At 390×844 by touch, B1 as Brick: a hit inside costs 75. At 1280×720, 390×844, 844×390 and 640×280 with a boss living: `bossHud.bar.rect` is inside the screen and overlaps neither `bossHud.timer` nor `bossHud.pauseButton` (null on desktop); screenshots.

### B4. Frame rate (SC-005 last part) — slice 4

Spec 012 SC-005's measure at 390×844 with 4× CPU throttling and 100 enemies, as Dash, with `?debug=1&seed=12345&invulnerable=1&boss=anvil&build=…` (spec 012's six level-8 weapons): step until `warnings` is not empty, then record 10 s; median frame ≤ 18 ms, none > 50 ms. If Anvil dies before the recording, step to the 6:00 boss instead (review note).
