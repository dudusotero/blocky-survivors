# Quickstart: validating collisions

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Web QA procedure

Same setup as `specs/005-sound/quickstart.md`: production build, Playwright, Chromium at 1280×720 with the keyboard and at 390×844 with touch (`hasTouch`, `isMobile`), and WebKit only for the hash row. Each check runs once in a fresh browser context. With `?debug=1` every run starts paused at tick 0. Choose **Dash** on the select (Enter on desktop, a tap on its card on the phone). Dash is the hero the success criteria name: its Bolts leave a crowd around it and reach the enemy cap, while Orbit's Satellites clear the first ring (plan.md, review notes 1 and 8). Under `?invulnerable=1` no gems are collected, so `step()` is never stopped by a level-up. Snapshot fields are in [contracts/debug-api.md](./contracts/debug-api.md). Each slice runs only the rows its PR names.

| # | Check | Steps | Pass |
|---|---|---|---|
| Smoke | loads and plays | open `/` at both sizes, start a run as Dash, play 10 s | no console errors; enemies chase the hero and form a group instead of one square; walking into enemies slows the hero, and the enemies it meets head-on slide aside out of its path instead of being pushed ahead of it (research.md R2) |
| US1-1 / SC-001 | a crowd, not a stack | 1280×720 `/?debug=1&seed=12345&invulnerable=1`, Enter (Dash), `step(600)` eighteen times | `run.tick === 10800`; `run.overlapPairs === 0`; screenshot shows enemies spread around the hero, not stacked on one spot |
| US2-1 / SC-002 | the hero is never moved | same page as the row above; read `players[0].x`, `y` after each `step(600)` | `x` and `y` stay 0 at every read; at the end `players[0].overlapping === 0` and `players[0].touching ≥ 1`; `crowdFactor === 1` |
| US3 / SC-003 | a crowd slows but never traps | 1280×720 `/?debug=1&seed=12345&invulnerable=1`, Enter (Dash), `step(600)` six times (a crowd forms), then `resume()`, hold the arrow key toward the enemy nearest the hero in the snapshot for 5 s, polling `snapshot()` every 50 ms | every snapshot whose `run.tick` is later than the previous one shows a different `players[0]` position; at least one shows `crowdFactor < 1`; none shows `crowdFactor < 0.4`; `overlapping` is 0 at every poll |
| US4 / SC-004 | frame rate at the cap on a phone | Chromium 390×844 touch, `/?debug=1&seed=12345&invulnerable=1`, tap Dash, `step(600)` until `run.enemies === 100`, `resume()`, drag the joystick through the crowd for 10 s while the page counts `requestAnimationFrame` callbacks over the window | average ≥ 55 fps over the 10 s; no visible stutter; screenshot of the crowd; no console errors |
| SC-006 | same hash in two browsers | Chromium and WebKit, `/?debug=1&seed=12345&invulnerable=1`, Enter (Dash), `step(600)` eighteen times | `run.tick === 10800` and equal `hash` in both browsers |

Separation by weight (US1-2), Pulse propagation (US1-3, SC-005), contact damage with the margin and Brick's armor (US2-2, SC-005), the speed rule and a surrounded hero (US3-1, US3-2, SC-003), 50 Cubes settling (SC-001), a still hero among enemies (SC-002), the grid against brute force and determinism (SC-006), and spec 001 SC-003 for every hero are unit tests in `tests/`.
