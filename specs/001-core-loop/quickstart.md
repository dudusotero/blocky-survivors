# Quickstart: validating the core loop

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Web QA procedure

Production build (`pnpm build`, `pnpm preview`), Playwright. Desktop: Chromium at 1280×720 with keyboard. Phone: Chromium at 390×844 with touch (`hasTouch`, `isMobile`). Each check runs once.

**Test mode rule**: with `?debug=1`, every run starts **paused at tick 0**. Start it with `__blocky.resume()` (or press P) when a check needs real-time play. Without `?debug=1` runs start immediately. A `seed` that is not an unsigned 32-bit integer is ignored and the run gets a random seed, so check that `snapshot().seed` equals the requested seed.

| # | Check | Steps | Pass |
|---|---|---|---|
| Smoke | loads | open `/` at both sizes | title and Play visible, no console errors |
| US1-1 | start | `/`, press Enter | game scene, Dash centred, camera follows |
| US1-2 | move | hold D for 1 s, then W+D | Dash moves right, then diagonally (with `?debug=1`: `players[0].x` grows, then x and y change by equal amounts) |
| US1-3 | Cubes and Bolt | `/?debug=1&seed=12345`, Enter, `resume()`, no input for 30 s | Cubes enter from screen edges and walk toward Dash; `kills ≥ 1` within 30 s; Bolts fly only at Cubes already on screen |
| US2-1 | game over | `/?debug=1&seed=12345`, Enter, `step(10800)` | health bar dropped as Cubes touched Dash; `phase: 'over'` with `tick < 10800`; the game-over screen shows the time survived as `m:ss` equal to `floor(tick / 60)` seconds |
| US2-2 | restart | on game over, wait 0.5 s, press Enter | `run.tick === 0`, full health, `enemies === 0`, `kills === 0` (paused at 0 in test mode) |
| US3-1 | joystick | phone size, tap Play, touch left half and drag right, release | joystick under the thumb, Dash moves right; joystick hides and Dash stops on release |
| US3-2 | no joystick on desktop | desktop, play with keys and click | no joystick, no pause button |
| US4-1 | hidden page | live run, hide the page (new tab or `visibilitychange`), wait 5 s, show it | `phase: 'paused'`, tick unchanged; resume continues from that tick |
| US4-2 | pause key | live run, press P, then P | pauses, then resumes; Escape the same; on phone the pause button does it |
| US5-2 / SC-005 | cross-browser hash | Chromium and WebKit at 1280×720: `/?debug=1&seed=12345`, Enter, wait for `run.phase === 'paused' && run.tick === 0`, `step(3600)`, read `run.hash` | same `tick` and same `hash` in both browsers |
| SC-002 | rotation | phone size, live run, when `run.tick > 300` record `tick` and `kills`; set viewport to 844×390, then back to 390×844 | run not reset: `tick` ≥ recorded tick, `kills` ≥ recorded kills, `phase` not a fresh run; Dash still playable with the joystick in landscape |
| SC-006 | frame rate | Chromium 390×844 touch, CDP `Emulation.setCPUThrottlingRate { rate: 4 }`; `/?debug=1&seed=12345&invulnerable=1`, tap Play, `step(600)` until `run.enemies === 100`, `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals | median interval ≤ 18 ms and no interval > 50 ms |

US5-1 (same seed and inputs give the same hash) is a unit test (`tests/core/determinism.test.ts`).
