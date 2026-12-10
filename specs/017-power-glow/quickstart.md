# Quickstart: validating light and glow for the powers

Web QA builds with `pnpm build`, serves with `pnpm preview` (http://localhost:4173) and drives Chromium with Playwright at 1280×720 with the keyboard and 390×844 with touch. Pick the hero on the character select (scene `title`) with a key or a tap; in test mode every run starts paused at tick 0. Read `window.__blocky.snapshot().effects` per [contracts/debug-api.md](./contracts/debug-api.md). Each check runs once (constitution VI); every check also confirms no console error.

## Q0. Lighting cost first (slice 1, research.md R10)

Spec 012 SC-005's setup: Chromium 390×844 touch, 4× CPU throttling (CDP `Emulation.setCPUThrottlingRate`), `/?debug=1&seed=12345&invulnerable=1&build=swath:8,emberstep:8,tagalong:8,stamper:8,skimmer:8,spareParts:2`, pick Dash, `step(600)` until `run.enemies` is 100, `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals. Measure on `main`, then on the slice-1 build with lighting and all 12 lights on, then with the fake-light fallback. Record median and max in research.md R10.

## Q1. Mood (SC-003, slice 1)

For each hero, at 1280×720 and 390×844, `/?debug=1&seed=7`, pick the hero, `step(300)`, screenshot. Expected: the floor around the hero lit in its colour (Dash cyan, Brick red-orange, Orbit gold), the rest of the field darker than the same screenshot on `main`; the HUD with the same colours as on `main`. Open the pause screen and a level-up offer (step without `invulnerable` until `run.players[0].offer` is set) and screenshot: no light or glow on them.

## Q2. Weapon effects (SC-001, slice 2)

As Dash, `/?debug=1&seed=7&invulnerable=1&build=pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8`, `step(7200)`, `resume()`, walk about 2 s (keyboard or joystick), `pause()`, screenshot at both sizes; then `/?debug=1&seed=7&invulnerable=1&build=swath:8,emberstep:8,tagalong:8` the same way. Expected: each weapon's FR-002 effect visible in the crowd; `effects.started` above 0 for `boltSparks`, `pulseWave`, `hopwireArc`, `stamperImpact` (first load) and `boltSparks`, `swathSweep`, `tagalongTracer` (second load); every enemy and gem can be told apart.

## Q3. Shared moments (SC-002, slice 3)

As Dash, `/?debug=1&seed=7` (not invulnerable), `step(1)` repeatedly:

- after the step whose `run.kills` rose: screenshot the fragments; `effects.started.shatter` rose at that step;
- after the step in which a gem in `run.gemList` turned `flying`: screenshot the streak; `effects.started.gemStreak` rose;
- at a level-up offer, choose a card, `step(3)`: screenshot the beam and ring; `effects.started.levelUpBeam` rose.

Then as Brick, `/?debug=1&seed=7&invulnerable=1&build=pulse:8`, `step(10800)`, then `step(1)` until a Slab's health drops on a tick with a pulse: screenshot; the Slab keeps its outline and colours under the glow, and `drawn()` reports tint `hit` for that Slab for 6 ticks after its last health drop.

## Q4. Reduce effects (SC-004, slice 4)

- Keyboard, 1280×720: start a run, pause (P), open Options (O), move Down to Reduce effects, Enter: `effects.reduce` is true; Enter again: false.
- Touch, 390×844: on the character select tap Options, tap Reduce effects: true; tap again: false.
- Screenshots of Options at 1280×720, 390×844, 844×390, 640×280 (and 375×548): every element inside the screen, nothing overlapping.
- Turn it on before the run, then as Brick `/?debug=1&invulnerable=1&build=stamper:8`, step to a crowd, play about 10 s: `started.shake` and `started.flash` unchanged, `stamperImpact` and `pulseWave` rising, `peak.particles ≤ caps.particles` (64); screenshot the field.
- Reload: the switch is still on. Set `localStorage['blocky-survivors.effects'] = '{bad'`, reload: switch off, no console error; with storage blocked (Playwright context with `localStorage` throwing) the game loads with the switch off.

## Q5. Frame rate with every effect on (SC-005, slice 5)

Q0's measure on the final build with Reduce effects off: median ≤ 18 ms, none above 50 ms; afterwards each `effects.peak` value at or under its `effects.caps` value. Record the result and the final caps in research.md R10.

## Q6. Core untouched (SC-006, slice 5)

`git diff --stat origin/main...HEAD -- src/core` is empty for every slice PR. `/?debug=1&seed=7&invulnerable=1&build=swath:1,emberstep:1,tagalong:1` as Dash, `step(10800)`: `snapshot().run.hash` is the same with Reduce effects off, with it on, and on the production build of `main` before slice 1 (record that hash once in slice 1's PR).
