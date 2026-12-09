# Quickstart: validating sound effects and the Options screen

## Local checks

```sh
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm preview   # http://localhost:4173
```

## Web QA procedure

Same setup as `specs/004-waves/quickstart.md`: production build, Playwright, Chromium at 1280×720 with keyboard and at 390×844 with touch (`hasTouch`, `isMobile`); WebKit where a row says so. Each check runs once, in a fresh browser context (empty storage) unless the row says otherwise. Sound is checked only through `snapshot().sound` and `snapshot().run.events` ([contracts/debug-api.md](./contracts/debug-api.md)); nobody listens. With `?debug=1` every run starts paused at tick 0 and plays no run-start sound. Read `started` before and after each step of a row and compare. Each slice runs only the rows its PR names.

| # | Check | Steps | Pass |
|---|---|---|---|
| Smoke | loads | open `/` at both sizes, start a run as Dash, play a few seconds; open Options from the select and go back | no console errors; `snapshot().sound` is `{ volume: 6, muted: false, level: 0.36, … }` in a fresh context |
| US1-1 / SC-001 | sounds on desktop | 1280×720 `/?debug=1&seed=12345`, Enter (Dash), `resume()`, play with the keyboard until a level-up (choose with 1) and on to game over (stand still), reading `snapshot()` every second | `started['sound.fire']`, `['sound.defeat']`, `['sound.hurt']`, `['sound.levelUp']`, `['sound.upgrade']` and `['sound.gameOver']` each rise when `run.events` shows that kind; then press P, wait 3 s: no count rises while `phase` is `paused`; hide the page (switch to a new tab) for 3 s with the run resumed: no count rises |
| US1-2 / SC-002 | sounds by touch, Chromium and WebKit | 390×844 touch, `/?debug=1&seed=12345`; read `started` before any input; tap the Dash card, `resume()`, let the run play (no input) to game over | before the tap every count is 0; after it, the counts of `sound.fire`, `sound.defeat`, `sound.hurt`, `sound.levelUp` (choose by tap) and `sound.gameOver` rise; no console error in either browser |
| US2-1 / SC-003 keyboard | Options from the pause screen | 1280×720 `/?debug=1&seed=12345`, Enter, `resume()`, play 5 s, P, O; Left ×2, Right ×1 reading `sound.level` after each; Down, Enter (mute); M; Down, Enter (Back); then P again, O, Escape | level falls, falls, rises; Enter on Mute makes `muted: true`, `level: 0`; M makes `muted: false` and the level before; `scene` back to `game`, `run.phase` still `paused` and `run.tick` unchanged after Enter on Back and after Escape; `sound.sample` rose on each volume change while unmuted; press M again (mute on), `resume()` 5 s: no count rises; screenshot of Options |
| US2-1 / SC-003 touch | Options from the select | 390×844 touch, `/?debug=1`: tap Options, tap −, −, + reading `sound.level`; tap Mute; tap Back | levels fall, fall, rise; Mute gives `level: 0`; Back returns to `scene: 'title'` with no run (`run` null); Enter/Space in Options (keyboard on the same page) never starts a run; screenshot |
| US2-2 / SC-003 | quick mute and M | 390×844 touch: tap a hero, `resume()`, tap the pause button, tap the quick mute; tap it again; at 1280×720: P, then M, M | each toggle flips `muted` and the label ("Sound: Off"/"Sound: On"), `run.phase` stays `paused` and `run.tick` unchanged; the level returns to its previous value on unmute |
| SC-003 reload | settings kept | after the touch row above (volume 5, mute on): reload; then a fresh context | after reload `sound` is `{ volume: 5, muted: true, level: 0 }`; fresh context gives the defaults |
| SC-003 landscape | layout | Options from the select and from the pause screen, and the pause screen itself, at 844×390 and at 640×280 | title, volume with − and +, Mute and Back fully visible, readable, buttons thumb-sized, nothing overlapping (screenshots; also a unit test of `optionsLayout`) |
| SC-005 storage | blocked or damaged storage | (1) a context where `localStorage` `getItem`/`setItem` throw, play a run and open Options, change volume; (2) `localStorage['blocky-survivors.sound'] = '{bad'`; (3) `'{"volume":"x","muted":1}'` | the game loads, plays, opens Options with no console error, defaults used for unreadable fields; `localStorage` keys are only `blocky-survivors.best` and `blocky-survivors.sound`; no network request when changing settings |
| SC-006 hash | cross-browser | Chromium and WebKit, `/?debug=1&seed=12345&invulnerable=1`, Enter (Dash), `step(600)` eighteen times | `snapshot().run.tick === 10800` and equal `hash` in both browsers |
| SC-006 fps | frame rate with sound | Chromium 390×844, 4× CPU throttling, `/?debug=1&seed=12345&invulnerable=1`, tap Dash, `step(600)` until tick ≥ 14400, `resume()` and record frame intervals for 10 s | median ≤ 18 ms and none > 50 ms (as spec 004); `started` counts rise during the 10 s |

The voice limit (SC-004, US3-1), the event recording, the settings parse and the layout fit are unit tests in `tests/`.
