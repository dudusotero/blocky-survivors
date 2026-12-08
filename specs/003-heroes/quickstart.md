# Quickstart: validating heroes, passives and character select

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Web QA procedure

Same setup as `specs/001-core-loop/quickstart.md`: production build, Playwright, Chromium at 1280×720 with keyboard and at 390×844 with touch (`hasTouch`, `isMobile`), plus 844×390 for landscape; WebKit only for the SC-006 hash check. Each check runs once. With `?debug=1` every run starts paused at tick 0. Snapshot fields are in [contracts/debug-api.md](./contracts/debug-api.md). Each slice runs only the rows its PR names.

| # | Check | Steps | Pass |
|---|---|---|---|
| Smoke | loads | open `/` at both sizes, start a run, play a few seconds | no console errors; the select shows three cards (Dash, Brick, Orbit) with name, weapon line and passive line, readable at 390×844 |
| US1-1 / SC-001 | select by keyboard | desktop `/?debug=1&seed=12345`: press Right then Enter (Brick); read `snapshot()`; reload, press Right, Right, Enter (Orbit); reload, press Enter (Dash) | each run shows the chosen hero's square, `players[0].hero` matches, at most three key presses each; after `resume()` Brick's Pulse and Orbit's satellites are visible |
| US1-2 / SC-001 | select by tap | 390×844 portrait: tap Orbit's card; reload at 844×390 landscape: tap Brick's card | cards stacked in portrait, side by side in landscape; one tap starts the run with that hero (`hero` in the snapshot) |
| US1-3 / SC-001 | speeds | unit test (equal held direction, equal ticks: Brick < Orbit < Dash; Dash above base speed and pickup radius) | — |
| US2-1 / SC-002 | Pulse | desktop, `/?debug=1&seed=12345`, choose Brick, `step(600)` repeatedly without input until `kills ≥ 1` (at most 1800 ticks; if `step` stops at an offer, `resume()`, press 1, `pause()` and go on) | a red square wave grows around Brick every ~2.5 s; Cubes reached are pushed back; `kills ≥ 1` by tick 1800 (also a unit test, which covers Cubes on Brick's centre) |
| US2-2 / SC-003 | armor and regeneration | unit tests; in play, Brick's health bar climbs back slowly after Cubes are cleared | — |
| US3-1 / SC-002 | Satellites | desktop, `/?debug=1&seed=12345`, choose Orbit, `resume()`, stand still for 30 s, then move in a circle | two satellites circle Orbit about once per second and follow it; `kills ≥ 1` within 30 s; Cubes that reach Orbit's centre are still hit (also unit tests) |
| US3-2 / SC-003 | Orbit's passive | unit tests (1.5 experience per gem; re-hit interval 24 < 32) | — |
| US4-1 / SC-004 | per-weapon offers | as Brick and as Orbit, play to the first two level-ups (`step` until `offer !== null`, `resume()`, choose with a key) | every offered card is Quick Step, Sturdy Frame, Gem Pull or an upgrade of the hero's own weapon; choosing Extra Satellite shows a third satellite (also a unit test over many level-ups) |
| US5-1 / SC-005 | Restart and Change hero | desktop: choose Brick, `resume()`, `step` to game over (`invulnerable` off); after 0.5 s press Enter | new run at tick 0 with `hero === 'brick'`; at the next game over press Right, then Enter: the select shows Brick highlighted; press Right, Enter: the run is Orbit. Phone: repeat with taps on Restart and Change hero |
| Note c | fresh press after Change hero | desktop: at game over highlight Change hero and **hold** Enter for 1 s (Playwright sends no auto-repeat: also dispatch a few `keydown` events with `repeat: true`, `keyCode: 13`); phone: put one finger down on the game-over screen away from the buttons, tap Change hero with a second finger, then slide the first finger over a card and lift it; on the select, press a card and cancel the touch (`touchcancel`) | the select stays up in every case (no run starts, `scene === 'title'`); a fresh Enter or a clean tap then starts the run |
| SC-006 hash | cross-browser | Chromium and WebKit, `/?debug=1&seed=12345&invulnerable=1` (no gems collected, so no offer stops the run), choose Orbit, `step(600)` six times | `snapshot().run.tick === 3600` and equal `hash` in both browsers |
| SC-006 fps | frame rate | as spec 002 (Chromium 390×844, 4× CPU throttling, `invulnerable=1`, fill to 100 Cubes and 200 gems), once per hero | median frame interval ≤ 18 ms and none > 50 ms |

Determinism (same seed, heroes and inputs give the same hash), the push direction fallback, the satellites' reach on Orbit's centre, the bounded re-hit memory, `GEM_SPEED` above every hero's top speed and the per-weapon pool are unit tests in `tests/core/`.
