# Quickstart: verifying the three more weapons

## A. Unit, CI and lab checks (every slice, no browser)

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. `pnpm test` includes each new weapon's rule tests (`tests/core/swath.test.ts`, `emberstep.test.ts`, `tagalong.test.ts`: SC-002 and User Stories 2 to 4), the offer and level tests of SC-001 (`tests/core/offers.test.ts`, `tests/core/stats.test.ts`), the pulse sound gap (`tests/audio/select.test.ts`, SC-006), determinism (`tests/core/determinism.test.ts`) and, from each weapon's slice on, the CI pins of FR-006 (a), (b), (c) with that weapon (`tests/lab/targets.test.ts`, `tests/lab/levels-<weapon>.test.ts`), spec 008's kill band (`tests/lab/kills-*.test.ts`) and spec 001 SC-003's idle test (`tests/core/balance.test.ts`).
2. Hash pins: slice 1 re-pins `PINNED` in `tests/core/bench.test.ts` (new slot fields `swipe`, `embers`, `volley`), with a comment naming them.
3. Each weapon slice: `pnpm balance` prints the bench of [contracts/lab-cli.md](./contracts/lab-cli.md) with the weapon's rows and a `Targets` line reading `Result: PASS`; the PR pastes the weapon's bench rows and the full-lab band (which need not pass before slice 4).
4. Slice 4: the full `pnpm balance` before and after; its `Targets`, band and spread lines read `Result: PASS`; the PR pastes the per-hero table and damage bench from before and after.

## B. Web QA (slices labeled `ui`)

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright Chromium; WebKit for B5. Desktop 1280×720 with keyboard; phone 390×844 portrait with touch. Read state with `window.__blocky.snapshot()` ([contracts/debug-api.md](./contracts/debug-api.md)). Each check once (constitution VI).

### B1. NEW card of a new weapon (User Story 1, SC-004 last part) — each weapon slice for its weapon

`/?debug=1&seed=7`, pick any hero, `resume()` and play level-ups until a NEW card of the slice's weapon is offered (if the seed does not offer it within a few level-ups, try another seed). The card shows the weapon's icon, name and one-line description; take it: `build.weapons` lists it at level 1 and `weapons` holds its summary. Screenshot at 1280×720 and 390×844. No console error.

### B2. The weapon acts and is readable — each weapon slice for its weapon

`/?debug=1&seed=7&invulnerable=1&build=<weapon>:8`, pick Dash, `step(3600)`, then:

- Swath: `step(1)` at most 30 times until `lastSwipe.tick` is within the last 10 ticks; screenshot: the bar lies in front of the hero along `facing`. Hold a direction key (or drag the joystick) left for 1 s, `pause()`, step to the next swipe: `lastSwipe.directions[0].x < 0`.
- Emberstep: `resume()`, walk for 2 s, `pause()`: `tiles` holds a trail (at least 2), drawn under enemies; stand still for 3 s: one tile stays under the hero.
- Tagalong: `step(60)` at most 10 times until `lastVolley.tick` is within the last 60 ticks; screenshot: drones beside the hero, tracers to targets.

Screenshots at 1280×720 and 390×844 show the look told apart from enemies, gems and Bolts.

### B3. All three weapons together (SC-004) — slice 4

`/?debug=1&seed=7&invulnerable=1&build=swath:8,emberstep:8,tagalong:8`, pick Dash, `step(7200)`, `resume()` while holding a direction for about 2 s, `pause()`; step one tick at a time (at most 60) until `lastSwipe.tick` is within the last 10 ticks, then screenshot at 1280×720 (keyboard) and 390×844 (touch): Swath's bar, Emberstep's tiles and Tagalong's drones and tracers are each visible and told apart from enemies, gems and Bolts. Within those 60 ticks the snapshot shows a `lastSwipe` from those ticks, at least 2 `tiles` and a `lastVolley` from those ticks with at least one shot. No console error.

### B4. Frame rate (SC-005) — slice 4

Chromium 390×844 touch, CDP `Emulation.setCPUThrottlingRate { rate: 4 }`; `/?debug=1&seed=12345&invulnerable=1&build=swath:8,emberstep:8,tagalong:8,stamper:8,skimmer:8,spareParts:2`, tap Dash, `step(6000)` and then `step(600)` until `run.enemies === 100` (about 29,000 to 33,000 ticks), `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals: median ≤ 18 ms and none > 50 ms.

### B5. Sound and cross-browser hash (SC-006) — slice 4

In Chromium, `/?debug=1&invulnerable=1&build=emberstep:8,tightSpring:5`, pick Brick, `step(3600)`, `resume()` for 10 s in the crowd: `sound.started['sound.pulse']` rises by at most 10 per second and `sound.minGap['sound.pulse'] === 0.1`. In Chromium and WebKit: `/?debug=1&seed=7&invulnerable=1&build=swath:1,emberstep:1,tagalong:1`, pick Dash, `step(10800)`, read `run.hash`: equal in both browsers.

### B6. Smoke

Start a run with each hero by keyboard at 1280×720 and by touch at 390×844, play 60 seconds choosing cards, pause and resume; no console error.
