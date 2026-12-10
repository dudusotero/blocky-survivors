# Quickstart: Merging gems — validation

Web QA plays the production build (`pnpm build`, `pnpm preview`, http://localhost:4173) with Playwright, per the repo guide. Test mode fields: [contracts/debug-api.md](./contracts/debug-api.md). Each scenario runs once (constitution VI).

Common URL: `/?debug=1&seed=1&invulnerable=1&build=pulse:8,swath:8`; choose Dash on the character select. Every run starts paused at tick 0.

## Q1 — gem sizes on the field (SC-001, US1 AS3) — 1280×720, keyboard

1. `step(7200)`. If `gemList` has no gem of value ≥ 10, `step(3600)` up to twice (seed 2 needs one, seed 1 none).
2. Expect: at least one gem of value 2 to 9 and one of value ≥ 10; `gems <= 200`; sum of `gemList[].value === kills`.
3. Screenshot: small, medium and large gems told apart at a glance. Console: no error.

## Q2 — merges and their effect (SC-002, US1 AS1, AS2) — after Q1

1. `step(n)` to the next tick count that is a multiple of 30, then `step(30)` up to 10 times until `merges` is not empty (seed 1: the 5th, tick 7350).
2. Expect: every `merges[].id` absent from `gemList`; following the records in order (an `into` absorbed by a later record leads to that record's `into`), every chain ends at a gem in `gemList`; sum of values still equals `kills`; no flying gem (`flying: true`) appears as an `id` or a final target (with `invulnerable` none fly).
3. `resume()` and record about 10 s of video: absorbed gems slide into the gem they join, which pulses. Console: no error.

## Q3 — phone (SC-003) — 390×844, touch

1. Same URL and route as Q1 (steps with the same fallback).
2. Screenshot right after the steps, before moving (the camera is still on the gems): three sizes readable. Sum of values equals `kills`.
3. Then `resume()` and the joystick for about 30 s; console: no error.

## Q4 — frame rate (SC-005) — Chromium 390×844 touch, 4× CPU throttling

Spec 012 SC-005's URL and route, with one change: `step(600)` until 100 enemies or 10 minutes (36000 ticks), and the report says which was reached (on seed 12345 with Dash standing still the core stays at about 80 enemies, also on `main`). Then `resume()`, the joystick in a circle for 10 s: median `requestAnimationFrame` interval ≤ 18 ms, none above 50 ms.

## Smoke

The project smoke check (load at both sizes without console errors, run start, keyboard and joystick movement, enemies, kills, a gem collected without `invulnerable`, a level-up offer, game over and restart).

## Developer checks

`pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; `pnpm balance` before and after the core slice (SC-006).
