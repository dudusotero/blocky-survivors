# Quickstart: verifying the three new weapons

## A. Unit, CI and lab checks (every slice, no browser)

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. `pnpm test` includes each new weapon's rule tests (`tests/core/hopwire.test.ts`, `stamper.test.ts`, `skimmer.test.ts`: SC-002 and User Stories 2 to 4), the offer and level tests of SC-001 (`tests/core/offers.test.ts`, `tests/core/stats.test.ts`), the fire sound gap (`tests/audio/select.test.ts`, SC-006) and determinism (`tests/core/determinism.test.ts`); from the balance slice on, the CI pins of FR-006 (a), (b), (c) for all six weapons (`tests/lab/targets.test.ts`, `tests/lab/levels-*.test.ts`).
2. Hash pins: slices 1 and 3 re-pin `PINNED` in `tests/core/bench.test.ts` (new slot fields, then `facing`), with a comment naming the field.
3. Balance slice: `pnpm balance` prints the report of [contracts/lab-cli.md](./contracts/lab-cli.md); its `Targets`, band and spread lines read `Result: PASS`. The PR pastes the per-hero table and damage bench from before and after.

## B. Web QA (slices labeled `ui`)

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright Chromium; WebKit for B5. Desktop 1280×720 with keyboard; phone 390×844 portrait with touch. Read state with `window.__blocky.snapshot()` ([contracts/debug-api.md](./contracts/debug-api.md)). Each check once (constitution VI).

### B1. NEW card of a new weapon (User Story 1, SC-004 second half) — each weapon slice for its weapon

`/?debug=1&seed=7`, pick any hero, `resume()` and play level-ups until a NEW card of the slice's weapon is offered (or, if the seed does not offer it within a few level-ups, start with `&build=` of another item and keep playing). The card shows the weapon's icon, name and one-line description; take it: `build.weapons` lists it at level 1 and `weapons` holds its summary. Screenshot at 1280×720 and 390×844. No console error.

### B2. The weapon acts and is readable — each weapon slice for its weapon

`/?debug=1&seed=7&invulnerable=1&build=<weapon>:8`, pick Dash, `step(3600)`, then `step(60)` up to 10 times until the summary shows activity (Hopwire: `lastStrike.tick` within the last 60 ticks; Stamper: `falling` not empty; Skimmer: `active` not empty), screenshot at 1280×720 and 390×844: the links, shadow or block, or tiles are visible and told apart from enemies, gems and Bolts. Skimmer only: hold a direction key (or drag the joystick) left for 1 s, `pause()`, `step(60)`: `facing.x < 0` and the next throw's tile flies left.

### B3. All three weapons together (SC-004 first half) — balance slice

`/?debug=1&seed=<n>&invulnerable=1&build=hopwire:8,stamper:8,skimmer:8`, pick Dash, `step(7200)`; then `step(60)` at most 10 times (600 ticks), taking a screenshot after each, until it has seen a `lastStrike` whose tick lies in the last 60 ticks, at least one `falling` block and at least one `active` tile (not necessarily in the same step). Screenshots at 1280×720 with keyboard and 390×844 with touch show each weapon's look told apart from enemies, gems and Bolts. No console error.

### B4. Frame rate with all six weapons at level 8 (SC-005) — balance slice

Chromium 390×844 touch, CDP `Emulation.setCPUThrottlingRate { rate: 4 }`; `/?debug=1&seed=12345&invulnerable=1&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8,spareParts:2`, tap Dash, `step(6000)` and then `step(600)` until `run.enemies === 100` (about 29,000 to 33,000 ticks), `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals: median ≤ 18 ms and none > 50 ms.

### B5. Sound and cross-browser hash (SC-006) — balance slice

In Chromium with the B4 build (no throttling), `resume()` for 5 s: `sound.started['sound.fire']` rises by at most 10 per second and `sound.minGap['sound.fire'] === 0.1`. In Chromium and WebKit: `/?debug=1&seed=7&invulnerable=1&build=hopwire:1,stamper:1,skimmer:1`, pick Dash, `step(10800)`, read `run.hash`: equal in both browsers.

### B6. Smoke

Start a run with each hero by keyboard at 1280×720 and by touch at 390×844, play 60 seconds choosing cards, pause and resume; no console error.
