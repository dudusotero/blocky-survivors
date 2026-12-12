# Quickstart: checking harder runs

Prerequisites: `pnpm install`; for part C also `pnpm exec playwright install chromium` once. Lab times are for about 12 threads.

## A. Rules (unit tests, SC-005)

`pnpm test` passes, with `tests/core/growth.test.ts` and `tests/lab/rooms.test.ts` among the files.

## B. Lab (SC-001 to SC-004)

| Command | Takes about | Expected |
|---|---|---|
| `pnpm balance --cap 20` | 1 minute | `Difficulty`, `Band (cap shares at 10:00)`, `Spread` and `Boss targets` say PASS; the solo table shows medians 11.22, 11.20 and 9.32, 0, 0 and 2 runs at the cap, and 6, 5 and 7 ended before 3:00 |
| `pnpm balance --cap 20 --players 2` | 2 minutes | `Rooms` says PASS |
| `pnpm balance --cap 20 --players 3` | 2 minutes | `Rooms` says PASS (the owner's decision of 2026-12-12, beyond SC-004) |
| `pnpm balance --cap 20 --players 4` | 2 minutes | `Rooms` says PASS |

Formats and rules: [contracts/lab-cli.md](./contracts/lab-cli.md). Final numbers: [data-model.md](./data-model.md).

## C. Web QA (SC-006, once each)

On `pnpm build` and `pnpm preview`, with `?debug=1&seed=7&invulnerable=1`, Dash, at 1280×720 with the keyboard and at 390×844 with touch:

1. Choose Dash; the run starts paused at tick 0. Call `__blocky.step(39600)` (in parts if the page needs it) and read `snapshot().run`: tick 39600, at most 100 enemies without the bosses.
2. The state hash is the same at both sizes.
3. `resume()` and play 10 seconds: a steady frame rate and no console error.

Smoke check with it: a normal run opens as before, with Cubes only in the first minute.
