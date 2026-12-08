---
description: "Task list for the core loop as Dash"
---

# Tasks: Core loop as Dash (move, auto-attack, survive)

**Input**: Design documents from `specs/001-core-loop/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core game logic and pure helpers (constitution III and VI); acceptance scenarios that need a browser are verified once by Web QA following [quickstart.md](./quickstart.md). No timing or stress test suites.

**Organization**: grouped by user story; slices for PRs are proposed at the end.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1–US5)

---

## Phase 1: Setup (shared definitions)

**Purpose**: constants, types, visual keys and strings every later task uses.

- [x] T001 [P] Add balance and area constants (`TICKS_PER_SECOND`, `TARGET_HALF`, `VIEW_MAX_HALF`, `SPAWN_HALF`, `RECYCLE_DISTANCE`, hero/Cube/Bolt values and spawn interval parameters from research.md R5) in src/core/balance.ts
- [x] T002 [P] Define `RunConfig`, `RunState`, `Player`, `Cube`, `Bolt`, `InputCommand` and `EMPTY_COMMAND` as plain types in src/core/types.ts, per data-model.md (`RunConfig.seed`, `RunConfig.playerCount`, `RunConfig.invulnerable`, `RunState.phase`, `RunState.nextId`, `RunState.cubes` length ≤ `CUBE_CAP`, `Player.id`, `Player.health`, `Player.cooldown`, `Cube.health`, `Bolt.owner`, `Bolt.travelled`, `InputCommand.moveX`, `InputCommand.moveY`)
- [x] T003 [P] Add visual keys `enemy.cube` (original color distinct from cyan and the background) and `projectile.bolt`, plus grid, health bar, joystick and button colors, in src/assets/manifest.ts (contracts/core-api.md)
- [x] T004 [P] Add strings `play`, `paused`, `resumeHint`, `gameOver`, `timeSurvived`, `restart` and `formatTime(ticks)` (`m:ss` from `floor(ticks / 60)`) in src/ui/text.ts, with a unit test for `formatTime` in tests/ui/text.test.ts

---

## Phase 2: Foundational (deterministic core)

**Purpose**: the complete rule set in `src/core/`; every user story draws or drives it. No player-visible change yet.

- [x] T005 Implement `createRun(config)` per data-model.md (`RunState.seed` and `RunState.rng` from `RunConfig.seed`; `RunState.players` ordered by `Player.id`, one per `RunConfig.playerCount`, each with `Player.hero` `'dash'`, `Player.x`/`Player.y`/`Player.px`/`Player.py` at (0, 0) and `Player.health` `HERO_MAX_HEALTH`; `RunState.tick` 0; `RunState.phase` `'running'`; `RunState.nextId` 1; `RunState.nextSpawnTick` 30; `RunState.kills` 0) and the `stepRun(state, commands)` skeleton following the tick order in data-model.md, calling the spawn and combat functions of T007/T008 (stubs until they land), in src/core/run.ts
- [x] T006 Implement hero movement from `InputCommand.moveX`/`InputCommand.moveY` (data-model.md) scaled by `HERO_SPEED / max(127, length)`, only for living players, and the previous-position copy for `Player.px`/`Player.py`, `Cube.px`/`Cube.py` and `Bolt.px`/`Bolt.py` (data-model.md) in src/core/run.ts
- [x] T007 [P] Implement spawn scheduling with `RunState.nextSpawnTick` (data-model.md; interval `max(12, 90 - floor(tick / 120))`, wait while `RunState.cubes` is at `CUBE_CAP`) and new Cubes per data-model.md (`Cube.id` from `RunState.nextId`, `Cube.x`/`Cube.y` on the spawn-square perimeter around a random living player drawn from `RunState.rng`, `Cube.health` `CUBE_HEALTH`), and recycling (a Cube farther than `RECYCLE_DISTANCE` (1400) from every living player moves to a fresh spawn-square point, keeping id and health; data-model.md tick order step 4); each spawn and each recycle makes two RNG draws in a fixed order (player index with `nextInt`, then the perimeter point with `nextFloat`), in src/core/spawn.ts, called from the `stepRun` skeleton of T005 (no edit to src/core/run.ts)
- [x] T008 [P] Implement Cube movement toward the nearest living player, Bolt targeting restricted to the owner's target square (nearest by squared distance, ties lowest id; no fire and `Player.cooldown` (data-model.md) held at 0 without a target), new Bolts per data-model.md (`Bolt.id` from `RunState.nextId`, `Bolt.owner`, `Bolt.x`/`Bolt.y` at the owner's position, `Bolt.dx`/`Bolt.dy` unit direction to the target, appended so `RunState.bolts` stays in id order), Bolt flight and removal (hit, `Bolt.travelled` ≥ `BOLT_RANGE`, or outside the owner's target square), hits, `Cube.health` and `RunState.kills` (data-model.md), and contact damage per overlapping Cube unless `RunState.invulnerable` in src/core/combat.ts, called from the `stepRun` skeleton of T005 (no edit to src/core/run.ts)
- [x] T009 Implement game over: `Player.health` floored at 0, `RunState.phase` becomes `'over'` when no player is living, and `stepRun` is a no-op after that, in src/core/run.ts
- [x] T010 [P] Implement `hashState` (FNV-1a 32-bit over `JSON.stringify(state)`, unsigned) in src/core/hash.ts
- [x] T011 [P] Unit tests for movement (each direction, equal diagonal speed, opposite axes cancel) in tests/core/run.test.ts
- [x] T012 [P] Unit tests for spawning (outside the area `VIEW_MAX_HALF` from the hero, rate grows, cap of 100 and waiting, recycling keeps Cubes arriving near a hero running one way) in tests/core/spawn.test.ts
- [x] T013 [P] Unit tests for combat (no target → no Bolt; never targets a Cube outside the target square; Bolt removed on leaving the target square or at range; two hits kill a Cube and count a kill; several touching Cubes each cost health; invulnerable takes no damage) in tests/core/combat.test.ts
- [x] T014 [P] Unit tests for the success-criteria pins with no input and a fixed seed: a Cube inside the player's target square (`TARGET_HALF`, visible on every screen) by tick 600, at least one kill by tick 1800, `phase === 'over'` before tick 10800 (SC-001, SC-003) in tests/core/balance.test.ts
- [x] T015 [P] Unit test US5 scenario 1: same seed and same command sequence run twice give equal `hashState` after every tick; a different seed gives a different hash, in tests/core/determinism.test.ts

**Checkpoint**: `pnpm test` covers the whole rule set; `pnpm lint` passes the core determinism rules.

---

## Phase 3: User Story 1 - Play a run on desktop (Priority: P1) 🎯 MVP

**Goal**: Play from the title starts a run; Dash moves with the keyboard; Cubes come in and Bolt kills them.

**Independent Test**: quickstart.md checks US1-1, US1-2, US1-3.

- [x] T016 [P] [US1] Implement `axesFromKeys` and `axesFromJoystick` (contracts/core-api.md, research.md R6) in src/input/command.ts, with unit tests in tests/input/command.test.ts
- [x] T017 [P] [US1] Implement `cameraZoom(width, height)` (plan.md decision 2) in src/render/view.ts, with unit tests for 1280×720, 390×844 and 844×390 in tests/render/view.test.ts
- [x] T018 [P] [US1] Implement the pure fixed-step accumulator (`min(delta, 250)`, at most 5 ticks per frame, returns ticks to run and `alpha`) in src/scenes/fixedStep.ts, with unit tests in tests/scenes/fixedStep.test.ts
- [x] T019 [P] [US1] Implement the keyboard adapter (WASD and arrows → `axesFromKeys`) in src/input/keyboard.ts
- [x] T020 [P] [US1] Extend src/render/visuals.ts with fixed pools (100 Cubes, 16 Bolts) that are created once and matched to entities by id each frame, and an interpolated position helper (`px/py` → `x/y` by `alpha`)
- [x] T021 [US1] Create `GameScene` (key `game`): creates a run (seed from the page flags or a new random seed in the adapter), steps it with the fixed-step helper and the keyboard command, draws the grid TileSprite, Dash, Cubes and Bolts through visual keys, main camera follows Dash at `cameraZoom` and updates on resize, a UI camera for the HUD, in src/scenes/GameScene.ts
- [x] T022 [US1] Change `TitleScene` to show Play (from src/ui/text.ts) and start `GameScene` on Enter, Space or a click/tap, and register `GameScene` in src/main.ts (src/scenes/TitleScene.ts, src/main.ts)

**Checkpoint**: a desktop run is playable, Cubes die to Bolt.

---

## Phase 4: User Story 5 - Reproducible runs, test mode (Priority: P1)

**Goal**: `window.__blocky` exposes the run and controls it exactly, and test-mode runs start paused at tick 0.

**Independent Test**: quickstart.md check US5-2 / SC-005 in Chromium and WebKit; US5-1 is T015.

- [x] T023 [P] [US5] Parse `invulnerable=1` (only honoured with `debug=1`) in src/debug/flags.ts, with tests in tests/debug/flags.test.ts
- [x] T024 [US5] Expose a small game-session interface from `GameScene` (current `RunState`, `paused`, `pause()`, `resume()`, `step(ticks)` running exact ticks with `EMPTY_COMMAND` per player and stopping at `'over'`) and make every run start paused at tick 0 when `?debug=1`, passing `RunConfig.invulnerable` (data-model.md) from the flags, in src/scenes/GameScene.ts
- [x] T025 [US5] Extend `DebugSnapshot` with `run: RunSnapshot | null` (tick, phase incl. `'paused'`, players' id/x/y/health, enemies, kills, `hashState`) and add `pause()`, `resume()`, `step(ticks)` per contracts/debug-api.md (frozen; `step` throws without a paused run or with a non-positive-integer argument; `seed` is the current run's seed, read from the session rather than fixed at load) in src/debug/api.ts and src/main.ts

**Checkpoint**: the SC-005 cross-browser procedure can run.

---

## Phase 5: User Story 2 - Game over and restart (Priority: P1)

**Goal**: a health bar, a game-over screen with time survived, and Restart.

**Independent Test**: quickstart.md checks US2-1, US2-2.

- [x] T026 [P] [US2] Draw the health bar for `Player.health` (data-model.md) on the UI camera in src/scenes/GameScene.ts
- [x] T027 [US2] Show the game-over overlay when `RunState.phase` is `'over'`: "Game over", time survived via `formatTime(tick)`, a Restart button large enough for a thumb, in src/scenes/GameScene.ts
- [x] T028 [US2] Accept Restart (Enter, Space or tap on the button) only after 500 ms of real time on the overlay; Restart creates a fresh run (same `?seed` when given, otherwise a new random seed; paused at tick 0 in test mode) and resets pools, in src/scenes/GameScene.ts

**Checkpoint**: the core loop is complete on desktop.

---

## Phase 6: User Story 4 - Pause without losing the run (Priority: P2)

**Goal**: pause on hidden page, P/Escape and a touch pause button; resume without a time jump.

**Independent Test**: quickstart.md checks US4-1, US4-2.

- [x] T029 [US4] Pause on Phaser's `HIDDEN` event and on P/Escape; resume only with P, Escape, Enter, Space or a tap on the paused overlay or pause button; reset the fixed-step accumulator on pause and resume so no ticks are caught up, in src/scenes/GameScene.ts
- [x] T030 [US4] Draw the paused overlay ("Paused" and the resume hint from src/ui/text.ts) on the UI camera in src/scenes/GameScene.ts

Note for slice 3 (T028–T030): extend the existing `keydown-P` handler in src/scenes/GameScene.ts instead of adding a second P handler (two toggles would cancel out), and ignore `event.repeat` for Escape, Enter and Space too (an Enter still held from the title must not resume a test-mode run or trigger Restart).

**Checkpoint**: hidden and paused time never advances the tick.

---

## Phase 7: User Story 3 - Play on a phone by touch (Priority: P2)

**Goal**: touch joystick on the left half, pause button on touch screens only, portrait and landscape.

**Independent Test**: quickstart.md checks US3-1, US3-2, SC-002.

- [x] T031 [US3] Implement the touch joystick adapter: only pointers with `wasTouch`, appears under the first touch on the left half, offset → `axesFromJoystick` (radius 64 px, dead zone 8 px), hides and returns `EMPTY_COMMAND` on release, in src/input/joystick.ts
- [x] T032 [US3] Wire the joystick into `GameScene` (joystick command takes precedence while active, otherwise keyboard) and draw it on the UI camera via manifest colors in src/scenes/GameScene.ts
- [x] T033 [US3] Track "touch seen" from the first touch pointer in the page (the Play tap counts) and show the pause button (right half, top, at least 56 px) only then, in src/scenes/TitleScene.ts and src/scenes/GameScene.ts
- [x] T034 [US3] Relayout the HUD, overlays and camera zoom on resize and orientation change without touching the run state (SC-002: run not reset), in src/scenes/GameScene.ts

**Checkpoint**: all user stories playable on desktop and phone.

---

## Phase 8: Polish & cross-cutting

- [x] T035 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and the quickstart.md Smoke row locally with `pnpm preview`, plus one local try of the SC-006 procedure to catch an obvious frame-rate problem before Web QA; tune balance constants in src/core/balance.ts if T014 or play shows the success criteria missed
- [x] T036 [P] Update README.md (how to play: keys, touch, pause) and confirm `CLAUDE.md` debug section matches contracts/debug-api.md (test-mode runs start paused at tick 0, `invulnerable=1`)

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → (US5, US2 in either order) → US4 → US3 → Polish.
- US5 needs `GameScene` from US1; US2 and US4 extend `GameScene`; US3 needs the HUD camera and the pause button from US4.
- Within Phase 2, T005/T006 come first; T007, T008, T010 run in parallel after T005; tests T011–T015 in parallel once their code exists.

## Parallel Examples

- Phase 1: T001, T002, T003, T004 together.
- Phase 2: T007, T008, T010 together after T005; then T011–T015 together.
- US1: T016, T017, T018, T019, T020 together, then T021, T022.

## Implementation Strategy

MVP is Phases 1–3 plus US5 (a desktop run that Web QA can verify exactly); then game over, pause and touch, each a playable increment.

## Slices

Each slice is one PR, in this order. Slice 1 also carries these design docs.

| Slice | Tasks | Count | Risk | Player-visible (`ui`) | Content |
|---|---|---|---|---|---|
| 1. Deterministic core | T001–T015 | 15 | high (determinism of `src/core`, collision, game rules) | no: nothing a player sees changes (new manifest keys and strings stay unused until slice 2); verified by unit tests and CI | rule set, state hash and all core unit tests |
| 2. Desktop run with test mode | T016–T025 | 10 | high (game loop and timing, keyboard input, determinism checks) | yes (`ui`): Web QA runs Smoke, US1-1..3 and SC-005 (Chromium and WebKit) | first playable run on desktop and the `window.__blocky` run API |
| 3. Game over, pause and touch | T026–T036 | 11 | high (game loop and timing: pause, hidden page, restart; touch input) | yes (`ui`): Web QA runs US2-1, US2-2, US4-1, US4-2, US3-1, US3-2, SC-002, SC-006 and the full smoke at both sizes | completes the loop: health bar, game over and Restart, pause, joystick, rotation, README |

Game over/pause (T026–T030, 5 tasks) was merged into the touch slice instead of standing alone, to keep every slice at 6 or more tasks; slice 3 can be split back into "game over and pause" and "touch" if its review gets too large.
