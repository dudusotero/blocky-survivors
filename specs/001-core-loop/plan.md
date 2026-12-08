# Implementation Plan: Core loop as Dash (move, auto-attack, survive)

**Branch**: `001-core-loop-plan` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-core-loop/spec.md` (GitHub issue #1)

## Summary

The first playable run: Dash moves on an open field, Cubes spawn off-screen and walk toward the nearest living hero, Bolt auto-fires at the nearest Cube inside the core's target area, contact costs health, and game over offers Restart. The rules are a deterministic fixed-tick simulation in `src/core/` (60 ticks per second, a list of players, one input command per player per tick, plain serializable state, a state hash). Phaser scenes only step the core with a fixed-timestep accumulator, draw the state through visual keys with interpolation, and collect keyboard and touch-joystick input as quantized integer commands. Test mode (`?debug=1`) starts every run paused at tick 0 and extends `window.__blocky` with the run state, `pause()`, `resume()` and `step(ticks)`.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4 (rendering, input, scale), Vite 8; no new dependencies

**Storage**: N/A (no saved data in this feature)

**Testing**: Vitest unit tests for `src/core/` and other pure modules; Web QA plays the production build with Playwright (Chromium and WebKit) following [quickstart.md](./quickstart.md)

**Target Platform**: current desktop browsers (Chrome, Edge, Firefox, Safari) and phones (Chrome on Android, Safari on iOS), portrait and landscape

**Project Type**: static single-page browser game

**Performance Goals**: steady 60 fps with 100 Cubes and their Bolts on a mid-range phone (approximated by Chromium with 4x CPU throttling, see SC-006 check below); simulation at 60 ticks per second

**Constraints**: deterministic core (lint-enforced: no clock, randomness, DOM or engine-dependent math); no rule depends on screen size or frame rate; work per frame bounded (100 Cubes cap, pooled game objects, at most 5 simulation ticks per frame)

**Scale/Scope**: one hero, one enemy type, one weapon; about 12 new source files

## Key Decisions

Details and alternatives are in [research.md](./research.md); entity fields in [data-model.md](./data-model.md); interfaces in [contracts/](./contracts/).

1. **Fixed tick**: `TICKS_PER_SECOND = 60`. `GameScene.update(delta)` adds `min(delta, 250)` ms to an accumulator and runs at most 5 core ticks per frame; drawing interpolates each entity between its previous and current position (`px/py` → `x/y`) with `alpha = accumulator / tickMs`.
2. **Core area constants (no screen dependence)**: around each hero the core defines a *target square* (half side `TARGET_HALF = 300`), the largest area guaranteed visible on every screen shape, and a *spawn square* (half side `SPAWN_HALF = 760`). The view adapter picks the camera zoom so the shorter screen side shows exactly the target square (`zoom = min(w, h) / (2 * TARGET_HALF)`), and if the longer side would then show more than `VIEW_MAX_HALF = 720` from the hero, it zooms in to cap it (`zoom = max(zoom, max(w, h) / (2 * VIEW_MAX_HALF))`). For every aspect ratio up to 2.4:1 (all common phones and desktop monitors), the target square is fully on screen and nothing beyond the spawn square is ever shown, so Cubes always enter from off-screen. A Cube farther than `RECYCLE_DISTANCE = 1400` from every living hero is moved to a fresh point on the spawn-square perimeter, keeping its id and health, so a hero who keeps running one way still meets Cubes (research.md R5, data-model.md tick order step 4).
3. **Bolt never kills off-screen Cubes (FR-004, review note b)**: Bolt targets only the nearest Cube whose centre lies inside its owner's target square (ties: lowest id); with no such Cube it does not fire and its cooldown waits. A fired Bolt flies straight and is removed when it hits a Cube, when its travelled distance reaches `BOLT_RANGE`, or when it leaves its owner's target square, so a Bolt (even a missed one) only ever hits Cubes inside the visible area.
4. **Determinism**: positions are JavaScript numbers updated only with `+ - * /` and `Math.sqrt` (IEEE-exact on every engine); random choices use `src/core/rng.ts` stored in the state; iteration is over arrays in id order; spawning on the spawn square's perimeter needs no trigonometry; each spawn and each recycle makes two RNG draws in a fixed order (the player index with `nextInt`, then the point along the perimeter with `nextFloat`). `hashState` is 32-bit FNV-1a over `JSON.stringify(state)` (key order fixed by construction; number formatting follows ECMAScript's shortest round-trip rule, which the major engines implement alike, and the Web QA cross-browser hash check (SC-005) is the real proof).
5. **Input commands**: `{ moveX, moveY }`, integers in `[-127, 127]`. Keyboard gives `-127 | 0 | 127` per axis (opposite keys cancel); the joystick quantizes its offset to integers. The core moves a hero by `HERO_SPEED * (moveX, moveY) / max(127, length)`, so all directions (diagonals included) share one top speed.
6. **Pause is outside the core**: pausing means the scene stops stepping the core. The core phase is `running | over`; the snapshot reports `paused` from the scene. Time survived is `tick / 60`, so paused and hidden time never counts (SC-004).
7. **Test mode starts paused at tick 0 (review note a)**: with `?debug=1`, every run (the first and each Restart) starts paused at tick 0, showing the paused overlay, until `resume()`, `step(ticks)` or the player resumes (P, Escape, Enter, Space or a tap). Real-time play never advances a run before the check takes control, so the Chromium and WebKit runs are compared at the same tick by construction. Outside test mode runs start immediately, as the spec requires.
8. **Scenes**: `TitleScene` (key `title`, Play) and `GameScene` (key `game`: world on the main camera, which follows the hero at the computed zoom; HUD, pause button, joystick, paused and game-over overlays on a second, unzoomed UI camera). One scene key during a run keeps `snapshot().scene` simple.
9. **Rendering bounded per frame**: Cube and Bolt rectangles come from fixed pools created once (100 Cubes, 16 Bolts) and are matched to entities by id each frame; the grid is one TileSprite repositioned to the camera.
10. **Touch**: the joystick and pause button react only to pointers with `wasTouch`; the joystick appears under the first touch on the left half of the screen; the pause button (right half, top, at least 56 px) appears once touch input has been seen in the page (the Play tap counts), so it never appears on desktop.

### Web QA procedures for the review notes

- **SC-005 / US5 scenario 2 (note a)**: open `/?debug=1&seed=12345` in Chromium and in WebKit at 1280×720, press Enter on the title, wait until `__blocky.snapshot().run` shows `phase: 'paused'` and `tick: 0`, call `__blocky.step(3600)`, then read `__blocky.snapshot().run.hash`; the two hashes MUST be equal (and `tick` is 3600, or the game-over tick if the run ended earlier, in both browsers).
- **SC-002 rotation (note c)**: "tick count unchanged" means the run was not reset. Check: in a live run at 390×844 (touch), wait until `snapshot().run.tick > 300` and record `tick` and `kills`; switch the viewport to 844×390 and back; then `snapshot().run.tick` is greater than or equal to the recorded tick, `kills` is greater than or equal to the recorded kills, and `phase` is still `running` or `paused` (never a fresh run at tick 0).
- **SC-006 frame rate (note d)**: one check in Chromium at 390×844 with touch emulation and 4x CPU throttling (CDP `Emulation.setCPUThrottlingRate { rate: 4 }`): open `/?debug=1&seed=12345&invulnerable=1`, press Play, call `step(600)` until `snapshot().run.enemies` reaches 100, `resume()`, drag the joystick in a circle for 10 seconds while recording `requestAnimationFrame` intervals in the page; pass when the median frame interval is at most 18 ms and no interval exceeds 50 ms.
- **FR-004 (note b)**: covered by core unit tests (no target outside the target square; Bolt removed on leaving it) plus the US1 scenario 3 Web QA check that Cubes are killed only after they are on screen.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Title → one key → run; no menus, accounts or new dependencies. |
| II. Original content | PASS | Dash, Cubes, Bolt and all balance numbers are original; shapes come from `src/assets/manifest.ts` keys `hero.dash`, `enemy.cube`, `projectile.bolt`. |
| III. Deterministic core | PASS | Rules only in `src/core/`; seeded RNG in state; fixed ticks; per-player integer commands; list of players; plain data with id counter; `hashState`; area constants in the core; no trig. Test mode extends `window.__blocky` with run state, `pause`, `resume`, `step`. |
| IV. Spec-driven factory | PASS | Issue #1 labeled `factory`; spec merged; this plan, tasks, slices follow. |
| V. Proof of Done | PASS | Unit tests for core logic; playable slices carry `ui` and get Web QA following [quickstart.md](./quickstart.md). |
| VI. Proportionate rigor | PASS | One unit test per core rule and one Web QA check per acceptance scenario; no timing or stress test suites; SC-006 is one measured run. |
| VII. Desktop and touch | PASS | WASD/arrows; touch joystick only on touch input; portrait and landscape via the zoom rule; pause button only on touch; bounded per-frame work (cap, pools, max 5 ticks per frame). |

Post-design re-check (after data-model and contracts): PASS, with the one addition in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-core-loop/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1: Web QA and local validation procedure
├── contracts/
│   ├── debug-api.md     # window.__blocky in test mode
│   └── core-api.md      # core functions, input command, visual keys
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── rng.ts           # existing seeded RNG
│   ├── balance.ts       # new: tick rate, area squares, speeds, health, damage, spawn rate
│   ├── types.ts         # new: RunState, Player, Cube, Bolt, InputCommand, RunConfig
│   ├── run.ts           # new: createRun, stepRun (movement, spawn, weapon, contact, game over)
│   ├── spawn.ts         # new: spawn interval and spawn position on the spawn square
│   ├── combat.ts        # new: targeting, Bolt flight and hits, contact damage
│   └── hash.ts          # new: hashState (FNV-1a)
├── input/
│   ├── command.ts       # new: pure quantization (keys → axes, joystick offset → axes)
│   ├── keyboard.ts      # new: Phaser keyboard adapter
│   └── joystick.ts      # new: touch joystick adapter (left half, touch only)
├── render/
│   ├── visuals.ts       # extended: pooled visuals
│   └── view.ts          # new: pure camera zoom rule from screen size
├── scenes/
│   ├── TitleScene.ts    # changed: Play action
│   ├── GameScene.ts     # new: fixed-step loop, drawing, HUD, pause, game over
│   └── fixedStep.ts     # new: pure accumulator helper
├── assets/manifest.ts   # extended: enemy.cube, projectile.bolt, grid and HUD colors
├── debug/api.ts         # extended: run snapshot, pause/resume/step
├── debug/flags.ts       # extended: invulnerable flag
├── ui/text.ts           # extended: Play, Paused, Game over, Restart, time format
└── main.ts              # changed: register GameScene, wire debug API to the game session

tests/
├── core/                # run, spawn, combat, hash, determinism
├── input/command.test.ts
├── render/view.test.ts
├── scenes/fixedStep.test.ts
├── ui/text.test.ts
└── debug/flags.test.ts  # extended
```

**Structure Decision**: single static web project as bootstrapped; the feature fills the layout described in `CLAUDE.md` (`src/core`, `src/input`, `src/render`, `src/scenes`, `src/debug`, `src/ui`).

## Complexity Tracking

| Addition | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Test-mode flag `?debug=1&invulnerable=1` (core `RunConfig.invulnerable`: heroes take no contact damage) | SC-006 must be checked "with the maximum number of Cubes alive"; a hero without input dies long before 100 Cubes are alive, so Web QA cannot reach the cap otherwise. | Kiting by hand is not reproducible; a separate stress scene would not measure the real game. The flag is only read with `?debug=1`, is plain data in the state (covered by the hash) and is one condition in the contact rule. |
