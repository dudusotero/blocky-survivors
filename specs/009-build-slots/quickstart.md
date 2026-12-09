# Quickstart: verifying build slots

## A. Unit, CI and lab checks (every slice, no browser)

1. `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. `pnpm test` includes the offer rule cases of SC-002 (`tests/core/offers.test.ts`), the Dash-takes-Pulse test of SC-003, the passive tests of User Story 3, the HUD and pause layout tests, and from the balance slice on the CI pins of FR-008 (a), (b), (c) and spec 008's kill band (`tests/lab/`).
2. Determinism (SC-002): `tests/core/determinism.test.ts` plays the same seed, heroes and choices twice, including a run that takes all three weapons, and gets the same offers and state hash.
3. Balance slice: `pnpm balance` prints the report of [contracts/lab-cli.md](./contracts/lab-cli.md); its `Targets` line and band line read `Result: PASS` and the spread line reads `Result: PASS` (FR-008 (d), read from the full lab only). The PR description pastes the per-hero table, the damage bench and the passive measures from before and after.

## B. Web QA (slices labeled `ui`)

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright Chromium; WebKit for B5. Desktop 1280×720 with keyboard; phone 390×844 portrait with touch and 844×390 landscape. Read state with `window.__blocky.snapshot()` ([contracts/debug-api.md](./contracts/debug-api.md)). Each check once (constitution VI).

### B1. New run and first offer (User Story 1, SC-001)

For each hero: `/?debug=1&seed=7`, pick the hero; at tick 0 `build` holds only the hero's weapon at level 1 (`weapons: [{ item: 'bolt'|'pulse'|'satellites', level: 1 }]`, `passives: []`) and the HUD shows it with 11 empty outlines. `resume()` and play until the first level-up: `offer` holds 3 cards, each `new` or `level` with its level, and the cards on screen show the same item names and labels (NEW / Level n). Screenshot at 1280×720 and 390×844.

### B2. Dash takes Pulse (User Story 2, SC-003)

`/?debug=1&seed=7`, pick Dash, play level-ups choosing the NEW Pulse card when offered (or start with `&build=pulse:1` if the seed never offers it soon). In a crowd: one screenshot shows Bolts flying and Pulse's area around Dash; `weapons` lists a Bolt and a Pulse summary.

### B3. HUD and pause (User Story 4, SC-005)

`/?debug=1&seed=7&invulnerable=1&build=pulse:3,satellites:8,hardEdge:2,wideGrid:5,spareParts:1`, pick Dash, `step(600)`. At 1280×720, 390×844 and 844×390: every HUD icon and level number readable (Satellites and Wide Grid show "MAX") and clear of the health bar, experience bar, level label, timer and pause button. Pause: the list shows the 6 items with names and levels matching `build`, clear of the buttons. Also check the short sizes 640×280 and 375×548 once. No console error.

### B4. Frame rate with the full build (SC-006, first half)

Chromium 390×844 touch, CDP `Emulation.setCPUThrottlingRate { rate: 4 }`; `/?debug=1&seed=12345&invulnerable=1&build=bolt:8,pulse:8,satellites:8,spareParts:2`, tap Dash, `step(600)` until `run.enemies === 100`, `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals: median ≤ 18 ms and none > 50 ms (as specs 001 to 005 measure it; Web QA's stand-in for a mid-range phone).

### B5. Cross-browser hash with all three weapons (SC-006, second half)

In Chromium and WebKit: `/?debug=1&seed=7&invulnerable=1&build=pulse:1,satellites:1`, pick Dash, `step(10800)`, read `run.hash`: equal in both browsers.

### B6. Smoke

Start a run with each hero by keyboard at 1280×720 and by touch at 390×844, play 60 seconds choosing cards, pause and resume; no console error.
