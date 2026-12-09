---
description: "Task list for collisions between enemies and crowds slowing the hero"
---

# Tasks: Collisions between enemies and crowds slowing the hero

**Input**: Design documents from `specs/006-collisions/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core collision rules (constitution III) and one test per acceptance scenario (constitution VI). Scenarios that need a browser (SC-001 to SC-004 test-mode parts, SC-006 cross-browser) are verified once by Web QA following [quickstart.md](./quickstart.md). There are no tests for co-op, timing or performance.

**Organization**: phases map onto slice PRs (see "Slices" at the end). **Phase 1 = slice 1**: the collision module, its unit tests and the snapshot fields. Nothing is wired into the tick yet, so the game plays as in spec 005 (pure core and test mode). **Phase 2 = slice 2**: US1 and US2, where enemies collide, press against the hero and Pulse propagates (player-visible). **Phases 3–4 = slice 3**: US3 and US4, the crowd slowing the hero, the frame rate and the final checks (player-visible).

Each task is tagged **(visible)** when it changes something a player sees or plays, so its slice gets Web QA, or **(core)** when it is pure core logic, tests or test mode only.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1–US4)

---

## Phase 1: Foundational (collision module, not yet in the tick) — slice 1

**Purpose**: every collision rule exists as a pure, tested function, and test mode can read the collision counts. `stepRun` does not call any of them yet, so play is unchanged. Only the hash changes, because of the new `Player.crowd` field.

- [x] T001 (core) Add `COLLISION_PASSES` (12), `COLLISION_CELL` (48), `CONTACT_MARGIN` (1), `CROWD_STEP_PERCENT` (15), `CROWD_MIN_PERCENT` (40) and `PULSE_PUSH_STEPS` (4) with doc comments to src/core/balance.ts (data-model.md "New constants"). Rewrite the `CHIP_HALF`, `SLAB_HALF` and `SATELLITE_*` comments for a crowd pressed against Orbit, with no numbers changed (research.md R9, review note 5).
- [x] T002 (core) Add `crowd: number` to `Player` in src/core/types.ts after `py` (data-model.md `Player.crowd`), and set `crowd: 1` in `createRun` in src/core/run.ts.
- [x] T003 (core) Create src/core/collision.ts with `enemyWeight`, `touches`, `separatePair` and `resolveCollisions(state, passes = COLLISION_PASSES)` per contracts/core-api.md. Separation follows research.md R1. Heroes are immovable bodies, processed after each enemy pass, living heroes only (R2). The spatial grid of R4 is local to each pass: cells of `COLLISION_CELL`, key `cx × 2^26 + cy`, 3×3 neighbours in a fixed order, only `j > i`, and the map is only looked up, never iterated. Use only lint-allowed math.
- [x] T004 (core) Add `crowdFactor(state, player, moveX, moveY)` (research.md R5: touching enemies with a positive dot product, `max(CROWD_MIN_PERCENT, 100 − CROWD_STEP_PERCENT × n) / 100`, and 1 for a zero move) and `collisionStats(state)` (R8: per-player `touching` and `overlapping`, 0 for a fallen hero, plus `overlapPairs` through the grid, ignoring `state.invulnerable`) to src/core/collision.ts.
- [x] T005 [P] (core) [US1] Unit tests of the pair rule in tests/core/collision.test.ts (new). Cover a Slab and a Cube overlapping: after `separatePair` they no longer overlap, and the Cube moved farther than the Slab, in the ratio 484 : 144 (US1-2). Cover two Cubes on exactly the same spot: they separate along x, in the direction their ids give, and the result is the same on a second run. Cover one `resolveCollisions` pass with an enemy inside a still hero: the enemy is pushed out to exactly the reach, and the hero's `x`/`y` are unchanged. Cover a fallen hero: it is not an obstacle. Cover the grid: for 100 enemies placed by the seeded RNG (`src/core/rng.ts`), the `overlapPairs` count via the grid equals a brute-force count.
- [x] T006 [P] (core) [US3] Unit tests of the speed rule in tests/core/collision.test.ts. With 0, 1, 2, 3, 4 and 6 enemies touching the front of a hero moving right, `crowdFactor` is 1, 0.85, 0.7, 0.55, 0.4 and 0.4 (US3-1, SC-003 unit part). Enemies behind the hero, exactly beside it (dot product 0) or one unit beyond the margin do not count. A zero move gives 1. Also test `collisionStats` on a run created with `invulnerable: true`: it counts a touching enemy and an overlapping one (review note 6).
- [x] T007 (core) Add `crowdFactor` (from `Player.crowd`), `touching` and `overlapping` per player, and `overlapPairs` per run (both from `collisionStats`) to `RunSnapshot` in src/debug/api.ts per contracts/debug-api.md. Extend tests/debug/api.test.ts with these fields on a fresh run (factor 1, counts 0) and on an invulnerable run with an enemy placed against the hero (touching 1). Update the snapshot line of CLAUDE.md ("Debug and test mode") to list the collision fields and `specs/006-collisions/contracts/debug-api.md`.

**Checkpoint (slice 1)**: CI green; `pnpm test` covers every rule in research.md R1, R2, R4, R5 and R8; the game plays as in spec 005; `snapshot()` shows the new fields.

---

## Phase 2: User Story 1 — enemies form a crowd (P1) and User Story 2 — enemies press against a hero but never move it (P1) — slice 2

**Goal**: in play, enemies push each other apart, stop against the hero's body, still hurt it through the contact margin, and pass a Pulse push on.

**Independent Test**: quickstart.md rows Smoke, US1-1 / SC-001, US2-1 / SC-002 and SC-006, plus the unit tests below.

- [x] T008 (visible) [US1] In `stepRun` in src/core/run.ts, call `resolveCollisions(state)` after `recycleEnemies` and before `updateBolts` (data-model.md "Tick order", step 6). Update the doc comment of `moveEnemies` in src/core/combat.ts to say that enemies stop against a hero's body through collisions.
- [x] T009 (visible) [US2] In `applyContactDamage` in src/core/combat.ts, count enemies with `touches` (contact margin) instead of `overlaps`. Keep the `invulnerable` early return, Brick's armor and the `hurt` event (research.md R6).
- [x] T010 (visible) [US1] In `firePulse` in src/core/weapons.ts, keep damage, defeats and push directions as they are. Collect the survivors and their directions, then apply the push in `PULSE_PUSH_STEPS` steps of `PULSE_PUSH / PULSE_PUSH_STEPS`, with `resolveCollisions(state, 1)` after each step (research.md R7, review note 4). Update the function's doc comment.
- [x] T011 [P] (core) [US1] Acceptance tests in tests/core/collision.test.ts. For US1-1 / SC-001: 50 Cubes in a tight group (3 units apart) chase a still Dash through `stepRun` with spawning held off (`state.nextSpawnTick` set beyond the test), and after 600 ticks `collisionStats(state).overlapPairs` is 0. Extend tests/core/pulse.test.ts with US1-3 / SC-005: a pulse pushes a reached Cube into an out-of-reach Cube behind it, and that Cube moves away from Brick; afterwards no pair overlaps beyond the tolerance. Keep the existing assertion that each reached enemy ends farther from Brick (spec 003 SC-002).
- [x] T012 [P] (core) [US2] Acceptance tests. For US2-1 / SC-002 in tests/core/collision.test.ts: a still Dash among 30 placed Cubes and Slabs, given a large health so its Bolts cannot clear them, is stepped for 600 ticks with spawning held off and `invulnerable: true`; its position stays exactly (0, 0) on every tick, `overlapping` is 0 at the end, and `touching` is at least 1. For US2-2 / SC-005 in tests/core/combat.test.ts: three Cubes pressed against a hero at exactly the reach, plus one 0.5 units beyond it, cost 4 × the Cube's contact damage in one tick; for Brick, the same multiplied by its armor factor.
- [x] T013 (core) Update the existing tests that assumed enemies stack or stop on the hero's centre (tests/core/pulse.test.ts, tests/core/combat.test.ts, tests/core/enemies.test.ts and any other that fails), changing setups, not the rules they check. Confirm that tests/core/balance.test.ts (spec 001 SC-003 for Dash, Brick and Orbit) and tests/core/determinism.test.ts pass unchanged. If the balance test fails, apply research.md R9's escape hatch (contact damage, not the cap) and record it in research.md.

**Checkpoint (slice 2)**: CI green; Web QA rows Smoke, SC-001, SC-002 and SC-006 at desktop and phone sizes.

---

## Phase 3: User Story 3 — a crowd slows the hero but never traps it (P1) — slice 3

**Goal**: a hero walking into enemies slows down by the crowd factor and pushes through; it never stops.

**Independent Test**: quickstart.md row US3 / SC-003, plus the unit tests below.

- [ ] T014 (visible) [US3] In `movePlayers` in src/core/run.ts, set `player.crowd = crowdFactor(state, player, moveX, moveY)` before the move and move by `heroSpeed(player) × player.crowd`. A fallen or still player gets `crowd = 1` (data-model.md `Player.crowd`, research.md R5).
- [ ] T015 [P] (core) [US3] Acceptance test for US3-1 in tests/core/collision.test.ts through `stepRun`: a hero moving right with 0, 1 and 4 Cubes placed touching its front (they may overlap each other, since the factor is counted before collisions run) advances 1, 0.85 and 0.4 × its speed in that tick, and never less than 0.4 ×.
- [ ] T016 [P] (core) [US3] Acceptance test for US3-2 / SC-003 in tests/core/collision.test.ts: Brick, surrounded on every side by a ring of placed Cubes given a large health, with spawning held off and `invulnerable: true`, moves in each of the eight directions for 60 ticks each. Its position changes on every tick, and at the end of every tick no enemy overlaps it beyond the tolerance (the enemies were moved aside).
- [ ] T017 [P] (core) Extend tests/core/determinism.test.ts (SC-006): two runs with the same seed and a command sequence that walks into the crowd give equal `hashState` after every tick, and `players[0].crowd` is part of the hash (changing it changes the hash).

---

## Phase 4: User Story 4 — a full crowd stays smooth on a phone (P2) and polish — slice 3

**Goal**: the cap of 100 enemies plays smoothly with collisions; the feature is consistent and documented.

**Independent Test**: quickstart.md row US4 / SC-004 (Web QA, once).

- [ ] T018 (core) Review src/core/collision.ts against plan.md's bound: a fixed number of passes, a grid rebuilt per pass and no allocation that grows with the run's length. Make sure `collisionStats` runs only inside `snapshot()` and never per frame in src/scenes/GameScene.ts or src/debug/api.ts.
- [ ] T019 [US4] (QA hand-off for the visible slice) Run the local checks of quickstart.md (`pnpm lint && pnpm typecheck && pnpm test && pnpm build`). Hand the slice to Web QA with quickstart.md rows Smoke, US3 / SC-003, US4 / SC-004 and SC-006.

**Checkpoint (slice 3)**: CI green; Web QA rows Smoke, SC-003, SC-004 and SC-006 at desktop and phone sizes.

---

## Dependencies & Execution Order

- T001 → T002 → T003 → T004 (same module chain); T005 and T006 need T003/T004; T007 needs T004.
- Slice 2 (T008–T013) needs slice 1 merged: T008, T009 and T010 use `resolveCollisions` and `touches`. T011 needs T008 and T010, T012 needs T008 and T009, and T013 comes last in the slice.
- Slice 3 (T014–T019) needs slice 2 merged: T014 uses `crowdFactor` in a tick that already resolves collisions. T015, T016 and T017 need T014, and T019 comes last.
- User stories: US1 and US2 share the tick wiring (slice 2); US3 needs it (a hero pushing through needs enemies that are moved aside); US4 is measured on the finished feature.

## Parallel Opportunities

- Slice 1: T005 and T006 (same new file, separate `describe` blocks; write them after T004), in parallel with T007 (src/debug/api.ts).
- Slice 2: T011 and T012 after T008–T010 (different describe blocks and files).
- Slice 3: T015, T016 and T017 after T014.

## Implementation Strategy

MVP is slices 1 and 2. Enemies form a crowd and never stack on or move the hero, which is the change a player notices most. Slice 3 adds the speed rule and the phone frame-rate check. Each slice is a PR with its own Code Reviewer verdict. Slices 2 and 3 are labeled `ui` and get Web QA, because they change what a player sees and plays.

## Slices

| Slice | Tasks | Kind | Web QA | Risk |
|---|---|---|---|---|
| 1. Collision module and test-mode counts | T001–T007 (7) | pure core, unit tests, test mode; play unchanged | no | high (collision rules, grid, determinism) |
| 2. Enemies collide and press against the hero; Pulse propagates (US1, US2) | T008–T013 (6) | player-visible: tick wiring, contact, Pulse | yes: Smoke, SC-001, SC-002, SC-006 | high (game loop, balance) |
| 3. Crowds slow the hero; frame rate at the cap (US3, US4) | T014–T019 (6) | player-visible: hero movement, final checks | yes: Smoke, SC-003, SC-004, SC-006 | high (game loop, hero movement) |
