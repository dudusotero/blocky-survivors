# Quickstart: validating waves, the run timer and the results screen

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Web QA procedure

Same setup as `specs/003-heroes/quickstart.md`: production build, Playwright, Chromium at 1280×720 with keyboard and at 390×844 with touch (`hasTouch`, `isMobile`), plus 844×390 for landscape; WebKit only for the SC-006 hash check. Each check runs once, each in a fresh browser context (empty storage) unless the row says otherwise. With `?debug=1` every run starts paused at tick 0; choose the hero on the select with a key or a tap. Snapshot fields are in [contracts/debug-api.md](./contracts/debug-api.md). Each slice runs only the rows its PR names.

| # | Check | Steps | Pass |
|---|---|---|---|
| Smoke | loads | open `/` at both sizes, start a run as Dash, play a few seconds | no console errors; the HUD shows the timer counting up |
| US1-1 / SC-001 | waves | desktop `/?debug=1&seed=12345&invulnerable=1`, Enter (Dash), then `step(600)` eighteen times, reading `snapshot().run` after each | some `enemiesByKind.chip ≥ 1` by tick 7200, some `enemiesByKind.slab ≥ 1` by tick 10800, `enemies` at tick 10800 greater than at tick 3600 (also a unit test) |
| US1-2 / SC-001 | kinds look and move differently | continue the run above: `resume()` and watch for 20 s, then take a screenshot | three visibly different enemies: small orange Chips moving faster than the purple Cubes, big blue Slabs moving slower; Slabs survive several Bolts |
| US1-3 / SC-002 | cap | unit test (20 simulated minutes, never above 100 enemies) | — |
| SC-002 fps | frame rate | Chromium 390×844, 4× CPU throttling, `/?debug=1&seed=12345&invulnerable=1`, Dash, `step(600)` until tick ≥ 14400 (cap reached with all three kinds), `resume()` and record frame intervals for 10 s while moving with the joystick | median frame interval ≤ 18 ms and none > 50 ms |
| US2-1 / SC-003 | timer | desktop `/?debug=1&seed=12345`, Enter, `resume()`; read the HUD timer at about 5 s and 65 s; press P, wait 3 s, compare; hide the page (`document.visibilityState` via a new tab), come back; at the first level-up offer wait 3 s | the timer reads `0:05`, then `1:05` and equals `formatTime(snapshot().run.tick)`; it does not change while paused, hidden or while the offer is shown; at 1280×720, 390×844 and 844×390 it is readable and overlaps no bar, level or pause button (screenshots) |
| US2-2 / SC-004 | results screen | desktop `/?debug=1&seed=12345`, Enter, `step(600)` to game over (choose with a key at each offer after `resume()`), note the HUD time just before; compare the results screen with `snapshot()` | time survived equals the last HUD time and `formatTime(tick)`, level equals `players[0].level`, enemies defeated equals `kills`, hero name matches `players[0].hero`; after 0.5 s Enter restarts and Right + Enter changes hero; on the phone, taps on Restart and Change hero do the same |
| Note b | results fit | reach the results screen at 1280×720, 390×844 and 844×390 (rotate the phone context or resize) | heading, five rows, the "New best" tag and both buttons are fully visible and readable, nothing overlaps, buttons thumb-sized (screenshots; also a unit test of `resultsLayout`) |
| US3-1 / SC-005 | new best survives reload | fresh context, desktop `/?debug=1&seed=12345`: Dash, play to game over; then reload, Dash, play to game over moving away from enemies with the keyboard so it survives longer | first results screen shows "New best" with its time as the best; after reload the results screen of the next Dash run shows the saved best (and "New best" again only if it was beaten); `localStorage` holds only `blocky-survivors.best` with one integer per hero played |
| US3-2 / SC-005 | no new best, other heroes kept | same context: a shorter Dash run, then a Brick run | the Dash results show the saved best unchanged and no "New best"; the Brick run shows "New best" and leaves Dash's best unchanged in storage |
| SC-006 storage | blocked or damaged storage | (1) a context where `localStorage.setItem` and `getItem` throw (init script overriding `Storage.prototype`), play a run to game over; (2) a context with `localStorage['blocky-survivors.best'] = '{bad'` and another with `'{"dash":"x","zzz":3}'`, play a Dash run to game over | the game loads, plays and shows the results screen in every case, with "New best" for the run; no console error; no network request during play other than the page's own assets |
| SC-006 hash | cross-browser | Chromium and WebKit, `/?debug=1&seed=12345&invulnerable=1`, Enter (Dash), `step(600)` eighteen times | `snapshot().run.tick === 10800` and equal `hash` in both browsers |

Determinism of spawns and kinds, the schedule's growth, the cap, the kind numbers, every earlier Cube rule applied to Chips and Slabs, the balance test for every hero, the best-time parse and record rules and the results layout fit are unit tests in `tests/`.
