# Quickstart: verifying the balance lab and the new Pulse and Satellites

## A. Lab and CI checks (every slice, no browser)

1. `pnpm install`, then `pnpm balance`. A Markdown report prints in the format of [contracts/lab-cli.md](./contracts/lab-cli.md) (settings, per-hero table, band line, damage bench) within about 15 minutes (about 3 with worker threads). Run it twice and compare: the two outputs are identical (`pnpm balance > a.md`, `pnpm balance > b.md`, `git diff --no-index a.md b.md` prints nothing; delete both files after).
2. `pnpm balance --threads 1 --seeds 1-3 --cap 5 --no-bench` prints the same rows as with the default thread count.
3. `pnpm test` runs the CI balance tests in `tests/lab/` (kill band on seeds 2, 3, 5, 7, 9 and 10 to minute 5; bench floors) in under about 3 minutes.
4. `pnpm build`, then search `dist/` for `balance lab` (for example `grep -ri "balance lab" dist`): no match (SC-006).
5. Slice 1: the report before the weapon changes has Dash capped in 5 to 13 of 20 runs (11 expected, research.md R2). Slice 3: the band line reads `Result: PASS`; Dash's rows are byte-identical to slice 1's report (SC-001).
6. Each slice PR pastes the before and after per-hero table and damage bench in its description (FR-008).

## B. Web QA (slices 2 and 3)

Production build: `pnpm build`, `pnpm preview` (http://localhost:4173), Playwright in Chromium; WebKit for step B4. Desktop 1280×720 with keyboard; phone 390×844 with touch. Read state with `window.__blocky.snapshot()` ([contracts/debug-api.md](./contracts/debug-api.md)).

### B1. Brick's area (slice 2; User Story 1, SC-002, SC-004)

1. Open `/?debug=1&seed=7&invulnerable=1`, pick Brick on the select. The run starts paused at tick 0.
2. `step(60)`: `run.players[0].weapon` is `{ kind: 'pulse', half: 60, interval: 15, damage: 0.21, push: 8, nextPulse: 15 }` (at tick 60 a pulse just fired, so the next is 15 ticks away).
3. `step(7200)` (2 minutes), screenshot at 1280×720 and at 390×844: a faint square around Brick, the enemies inside it readable. Step 1 tick at a time for 15 ticks and screenshot the tick after a pulse: the area flashes, and the flash is gone 6 ticks later.
4. `resume()` for about 10 seconds in the crowd: `sound.started['sound.pulse']` rises, `sound.started['sound.hit']` does not (SC-005).
5. Console: no errors; frame rate steady with the maximum number of enemies (as spec 006's QA measures it).

### B2. Orbit's satellites and tethers (slice 3; User Story 2, SC-003, SC-004)

1. Open `/?debug=1&seed=7&invulnerable=1`, pick Orbit, `step(7200)`.
2. `run.players[0].weapon`: `kind: 'satellites'`, `count: 2`, `ring: 60`, `gap ≥ 12`, two satellite positions 60 units from the hero.
3. Screenshots at 1280×720 and 390×844: satellites well away from Orbit's body, each joined to Orbit's centre by a thin tether, enemies still readable.
4. `resume()` for about 10 seconds: `sound.started['sound.hit']` rises by at most 10 per second of play (SC-005).
5. Console: no errors; frame rate steady with the maximum number of enemies.

### B3. Smoke (both slices)

Start a run with each hero by keyboard at 1280×720 and by touch at 390×844; play 30 seconds; no console error. Brick's select card shows the new weapon line in full.

### B4. Cross-browser hash (slice 3; SC-006)

In Chromium and in WebKit: `/?debug=1&seed=7&invulnerable=1`, pick Brick, `step(10800)`, read `run.hash`; the same for Orbit. Each hero's hash is equal in both browsers.
