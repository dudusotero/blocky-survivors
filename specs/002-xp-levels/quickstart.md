# Quickstart: validating experience gems, levels and upgrades

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Web QA procedure

Same setup as `specs/001-core-loop/quickstart.md`: production build, Playwright, Chromium at 1280×720 with keyboard and at 390×844 with touch (`hasTouch`, `isMobile`); each check runs once. With `?debug=1` every run starts paused at tick 0. Snapshot fields are in [contracts/debug-api.md](./contracts/debug-api.md).

**Reaching a level-up in test mode**: `/?debug=1&seed=12345`, start the run, then call `step(60)` repeatedly until `run.players[0].offer !== null` (the tick stops advancing there), or play in real time and walk Dash to the gems. Choosing needs `resume()` first; the offer accepts input 0.5 s after it appears or after `resume()`.

| # | Check | Steps | Pass |
|---|---|---|---|
| Smoke | loads | open `/` at both sizes, play a few seconds | no console errors; HUD shows the health bar, the experience bar and `Lv 1` |
| US1-1 / SC-001 | gem drop and pickup | desktop, `/?debug=1&seed=12345`, Enter, `resume()`; when `kills` first goes up, `pause()`, read the gem position from the screen and `players[0].xp`; `resume()` and walk Dash to the gem | a green gem appears where the Cube died; within about 1 s of Dash coming near it flies to Dash and disappears; `xp` grows by 1 and the experience bar fills |
| US1-2 | level up | continue collecting until `level` changes (or use the test-mode recipe above) | `Lv 2` in the HUD; `xp` equals the leftover; `xpToNext` is larger than before (5 → 9) |
| SC-002 | first minute | desktop, `/` without debug: walk to the gems for 60 s | level 2 reached within the first minute (also a unit test) |
| US2-1 / SC-003 | choose by keyboard | desktop, reach an offer, record `tick`; wait 2 s; `resume()`; press `2` after 0.5 s | while the offer shows nothing moves and `tick` is unchanged; three different cards with name, `Level n` and description; after `2`, `offer === null`, the upgrade of the second card is one level higher in `upgrades`, and `tick` advances again. Repeat at the next offer with Down, Down, Up, Enter: the second card is chosen |
| US2-1b | held key | desktop, hold D while the offer appears | nothing is chosen by the held key; the offer stays until a fresh press |
| US2-2 / SC-003 | choose by tap | phone 390×844 portrait: reach an offer, `resume()`, wait 0.5 s, tap the third card; at the next offer switch to 844×390 landscape and tap the first card | cards stacked in portrait and side by side in landscape; each tap applies that card (`upgrades` and `offer === null`) and the run resumes |
| Note a | tap rule | phone, keep a finger on the joystick when the offer appears, lift it; then press on card 1, slide to card 2 and lift | neither action chooses; a clean tap on a card does |
| Note b | hidden page | phone or desktop, live run with an offer shown (not paused): hide the page, wait 3 s, show it | the offer screen is shown as before (no paused screen), `tick` unchanged; a choice after 0.5 s applies and the run resumes |
| US3-1 / SC-004 | same seed same offers | unit test `tests/core/determinism.test.ts` | — |
| US4-1 / SC-005 | level at game over | desktop, `/?debug=1&seed=12345`, Enter, `resume()`; walk Dash to the gems, choosing card 1 at each offer, until `players[0].level >= 3`; then `pause()` and repeat `step(600)` (answering any further offer the same way) until `phase === 'over'`; wait 0.5 s, press Enter | the game-over screen shows `Level reached` equal to `players[0].level`, next to the time survived; after Restart `level === 1`, `xp === 0`, all `upgrades` 0, `gems === 0` |
| SC-006 | frame rate | Chromium 390×844 touch, CDP `Emulation.setCPUThrottlingRate { rate: 4 }`; `/?debug=1&seed=12345&invulnerable=1`, tap Play, call `step(600)` until `run.enemies === 100` and `run.gems === 200`; `resume()`; drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals | median interval ≤ 18 ms and no interval > 50 ms (measured once) |

SC-004 and US3-1 (same seed and choices give the same offers and hash), the experience curve, the upgrade effects and the offer rules are unit tests in `tests/core/`.
