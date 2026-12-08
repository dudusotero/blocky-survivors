---
description: "Task list for enemy variety, growing waves, a run timer and a results screen"
---

# Tasks: Enemy variety, growing waves, a run timer and a results screen

**Input**: Design documents from `specs/004-waves/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core game logic and pure helpers (constitution III and VI), one per rule and per unit-testable acceptance scenario (data-model.md "Tests by rule"); scenarios that need a browser are verified once by Web QA following [quickstart.md](./quickstart.md). No tests for hypothetical timing or ordering.

**Organization**: phases map onto slice PRs (see "Slices" at the end): **Phase 1 = slice 1** (enemy kinds in the core, no visible change), **Phase 2 = slice 2** (US1: wave schedule and drawing the kinds), **Phases 3–5 = slice 3** (US2 and US3: run timer, results screen, best times, polish).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1–US3)

---

## Phase 1: Foundational (one enemy list, enemy kinds) — slice 1

**Purpose**: every Cube rule becomes an enemy rule that reads its kind's numbers (review note a); Chips and Slabs exist in the core but are not spawned yet, so the game plays exactly as before.

- [x] T001 Rename in src/core/types.ts per data-model.md: `Cube` → `Enemy` with the new field `Enemy.kind: EnemyKind` (after `id`), `RunState.cubes` → `RunState.enemies`, `Rehit.cube` → `Rehit.enemy`; add `EnemyKind` (`cube | chip | slab`)
- [x] T002 In src/core/balance.ts rename `CUBE_CAP` → `ENEMY_CAP` (100) and add `CHIP_HALF` 10, `CHIP_SPEED` 2.4, `CHIP_HEALTH` 1, `CHIP_CONTACT_DAMAGE` 0.5, `SLAB_HALF` 22, `SLAB_SPEED` 0.6, `SLAB_HEALTH` 6, `SLAB_CONTACT_DAMAGE` 2 with the comment on Chip's half and Orbit's satellites (research.md R1); create src/core/enemies.ts with `ENEMY_KINDS` and `ENEMY_STATS` (contracts/core-api.md)
- [x] T003 Apply the rename through the code: `spawnCubes`/`recycleCubes` → `spawnEnemies`/`recycleEnemies` in src/core/spawn.ts (spawned enemies get `kind: 'cube'` and `ENEMY_STATS.cube.health` for now), `moveCubes`/`defeatCube` → `moveEnemies`/`defeatEnemy` and `findTargets` returning `Enemy[]` in src/core/combat.ts, `rehits` keyed by `enemy` in src/core/weapons.ts, src/core/run.ts, `state.enemies` and `ENEMY_CAP` in src/scenes/GameScene.ts and `enemies: state.enemies.length` in src/debug/api.ts; update every test in tests/ (no behaviour change: all existing tests pass with renamed fields)
- [x] T004 Per-kind rules in src/core/combat.ts and src/core/weapons.ts: `moveEnemies` walks at `ENEMY_STATS[kind].speed` (snap within one step); Bolt hits, Pulse reach, Satellites overlap and contact use `ENEMY_STATS[kind].half`; contact damage is `ENEMY_STATS[kind].contactDamage × contactFactor` per touching enemy (data-model.md tick order steps 4–7, `Enemy.kind`)
- [x] T005 [P] Add `enemy.chip` (`0xf2994a`, size 20) and `enemy.slab` (`0x3a6fd8`, size 44) to src/assets/manifest.ts; extend tests/core/balance.test.ts so each kind's manifest size equals `2 × ENEMY_STATS[kind].half`
- [x] T006 [P] Unit tests in tests/core/enemies.test.ts (new): over 60 ticks a Chip covers more distance than a Cube and a Slab less; a Chip is defeated by one base Bolt, a Slab survives five; a hero touched by one Chip, one Cube, one Slab loses 0.5, 1 and 2 per tick (Brick ×0.625); a Slab touches a hero from farther away than a Cube (US1-2)
- [x] T007 [P] Unit tests for earlier Cube rules on the new kinds (review note a, research.md R2 table): in tests/core/pulse.test.ts a Pulse kills a Chip (kill counted, gem dropped) and pushes a Slab away from Brick; in tests/core/satellites.test.ts a Chip on Orbit's centre is hit within one turn at every Swift Orbit level and satellite count, and a Slab is not re-hit before the re-hit interval; in tests/core/combat.test.ts a Bolt kill of a Chip counts and drops one gem
- [x] T008 [P] Extend tests/core/determinism.test.ts: changing an enemy's `kind` changes the hash (each enemy's kind is in the state, review note c)

**Checkpoint (slice 1)**: CI green; the game still spawns only Cubes and plays as in spec 003.

---

## Phase 2: User Story 1 — runs get harder over time (Priority: P1) — slice 2

**Goal**: the wave schedule spawns Chips and Slabs, more each minute, within the cap; each kind is drawn with its own look.

**Independent Test**: quickstart.md rows US1-1, US1-2 and SC-002 fps; unit tests below.

- [x] T009 [US1] Create src/core/waves.ts: `WAVE_TICKS` (3600), the ten `WAVES` entries of research.md R3, `waveAt(tick)` (last entry after minute 9) and `drawKind(rng, weights)` (`nextInt` over the weight sum, walked in `ENEMY_KINDS` order); remove `SPAWN_INTERVAL_START`, `SPAWN_INTERVAL_MIN`, `SPAWN_RAMP_TICKS` from src/core/balance.ts (no stored wave index, review note c)
- [x] T010 [US1] Rework `spawnEnemies` in src/core/spawn.ts per data-model.md tick order step 3: up to `group` enemies per spawn, each drawing its kind and then its own spawn point, stopping at `ENEMY_CAP`; `RunState.nextSpawnTick` (data-model.md) `= tick + waveAt(tick).interval`; remove `spawnInterval`; `recycleEnemies` keeps id, kind and health
- [x] T011 [P] [US1] Unit tests in tests/core/waves.test.ts (new): only Cubes have weight in minute 0, Chips have weight by minute 1 and Slabs by minute 2; `group / interval` grows strictly each minute; `waveAt` past 10 minutes returns the last entry (SC-001 unit part, edge case)
- [x] T012 [P] [US1] Update tests/core/spawn.test.ts: replace the old ramp test with "the spawn interval follows `waveAt`" and "a spawn adds `group` enemies, all on the spawn square"; the cap test becomes a 20-minute invulnerable run that never has more than `ENEMY_CAP` enemies while the schedule asks for more (US1-3, SC-002); an invulnerable run without input has a Chip alive before tick 7200, a Slab before tick 10800, and more enemies at tick 10800 than at tick 3600 (US1-1, SC-001)
- [x] T013 [P] [US1] Extend tests/core/balance.test.ts: for every hero, a run without input reaches game over before tick 10800 (spec 001 SC-003 with the new schedule); tune `WAVES` or the Chip/Slab constants only if it fails, recording the change in research.md R3; extend tests/core/determinism.test.ts so 10800 ticks with the schedule give equal hashes after every tick for the same seed (SC-006 unit part)
- [x] T014 [US1] Add `enemiesByKind` (`{ cube, chip, slab }`) to `RunSnapshot` in src/debug/api.ts and extend tests/debug/api.test.ts (contracts/debug-api.md)
- [x] T015 [US1] In src/scenes/GameScene.ts replace the Cube pool with one `VisualPool` per kind (`enemy.cube`, `enemy.chip`, `enemy.slab`, each sized `ENEMY_CAP`), synced every frame with the enemies of that kind; keep hero visuals created after the enemy pools (research.md R7)
- [x] T016 [US1] Web QA per quickstart.md rows Smoke, US1-1, US1-2, SC-002 fps and SC-006 hash

**Checkpoint (slice 2)**: Chips and Slabs appear on schedule and look distinct on desktop and phone.

---

## Phase 3: User Story 2 — see how long you survive (Priority: P1) — slice 3

**Goal**: HUD run timer and the results screen.

**Independent Test**: quickstart.md rows US2-1, US2-2 and Note b.

- [ ] T017 [P] [US2] Add `hero`, `enemiesDefeated`, `bestTime` and `newBest` to `TEXT` in src/ui/text.ts (contracts/core-api.md); extend tests/ui/text.test.ts
- [ ] T018 [P] [US2] Create src/ui/resultsLayout.ts with `resultsLayout(width, height, buttonWidth)` per research.md R5 (heading, five label/value rows in a centred block `min(360, width − 2 × 16)` wide, Restart and Change hero stacked when the height allows, side by side otherwise)
- [ ] T019 [P] [US2] Unit test in tests/ui/resultsLayout.test.ts (new): at 1280×720, 390×844 and 844×390 the heading, every row and both buttons lie inside the screen with the 16 px margin, nothing overlaps, buttons are at least 56 px tall (review note b)
- [ ] T020 [US2] HUD timer in src/scenes/GameScene.ts: a text right-aligned under the pause button (`x = width − MARGIN`, `y = MARGIN + THUMB + 8`, 20 px bold) set to `formatTime(state.tick)` every frame, hidden on the results screen (research.md R4)
- [ ] T021 [US2] Results screen in src/scenes/GameScene.ts: rebuild the game-over overlay with the heading, rows (hero name from `HERO_TEXT`, time survived `formatTime(tick)`, level reached, enemies defeated `kills`, best time with a `New best` tag in `UI_COLORS.cardHighlight`) and the existing Restart and Change hero buttons, positioned by `resultsLayout` on every layout; button keys, taps, highlight and the 500 ms delay unchanged

**Checkpoint**: the timer counts and the results screen shows the run's numbers (the best-time row shows this run's time with "New best" until Phase 4 lands in the same slice).

---

## Phase 4: User Story 3 — beat your best time (Priority: P2) — slice 3

**Goal**: one best time per hero, saved in the browser, shown on the results screen.

**Independent Test**: quickstart.md rows US3-1, US3-2 and SC-006 storage.

- [ ] T022 [P] [US3] Create src/save/bestTimes.ts per contracts/core-api.md and data-model.md "Best times": `BEST_TIMES_KEY`, `parseBestTimes`, `recordRun`, `createBestTimeStore(storage)` with an in-memory copy and every storage access in `try/catch` without logging, `browserStorage()` reading `window.localStorage` inside `try/catch`
- [ ] T023 [P] [US3] Unit tests in tests/save/bestTimes.test.ts (new): first run with a hero is a new best; a longer run is, an equal or shorter one is not and leaves the best unchanged; other heroes' bests are kept (US3-1, US3-2); `parseBestTimes` of `null`, `'{bad'`, `'[]'` and `'{"dash":"x","zzz":3,"orbit":61}'` keeps only `orbit: 61`; a store over a storage whose `getItem`/`setItem` throw still returns the last written best and never throws; the stored text holds only hero keys and integers (SC-006)
- [ ] T024 [US3] In src/scenes/GameScene.ts: create the store once with `browserStorage()`; on the first frame the results screen appears, compute `seconds = floor(tick / TICKS_PER_SECOND)`, read the hero's best, `recordRun`, `write` when new, and keep `{ best, isNew }` for the best-time row and the `New best` tag (data-model.md "Results"); reset it on Restart and Change hero

---

## Phase 5: Polish & cross-cutting — slice 3

- [ ] T025 [P] Update CLAUDE.md "Debug and test mode" (snapshot also returns `enemiesByKind`; best times are kept in `localStorage['blocky-survivors.best']`) and README.md "how to play" (three enemy kinds, growing waves, timer, results and best time per hero)
- [ ] T026 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` and the quickstart.md Smoke row
- [ ] T027 Web QA per quickstart.md rows Smoke, US2-1, US2-2, Note b, US3-1, US3-2 and SC-006 storage

---

## Dependencies & Execution Order

- Phase 1 (slice 1) → Phase 2 (slice 2) → Phases 3–5 (slice 3). Phase 3 and Phase 4 code depends only on Phase 1 being merged (the timer and results do not need the schedule), but slice 3 follows slice 2 to keep one open UI slice at a time.
- Phase 1: T001 first; T002 after T001 (`enemies.ts` uses `EnemyKind`); T003 after T001–T002; T004 after T003; T005 any time; T006, T007, T008 in parallel after T004.
- Phase 2: T009 then T010 (same feature, spawn uses waves); T011 after T009; T012, T013 after T010; T014 and T015 after T010 (different files, can run together); T016 last.
- Phases 3–4: T017, T018, T022 in parallel; T019 after T018; T023 after T022; T020 then T021 then T024 (same file, GameScene.ts).
- Phase 5: T025 any time; T026 then T027.

## Parallel Examples

- Phase 1: T005 alongside T001–T004; then T006, T007, T008 together.
- Phase 2: T011, T012, T013 together; T014 with T015.
- Phases 3–4: T017, T018, T022 together; then T019 with T023.

## Implementation Strategy

Core first: slice 1 turns Cubes into enemies of a kind with no visible change, fully unit-tested; slice 2 turns on the schedule and draws the kinds together (so no enemy is ever invisible); slice 3 adds the timer, the results screen and the best times, all view and adapter work, with one Web QA pass. Slices merge to `main` in order; no release is cut before slice 3.

## Slices

Each slice is one PR, in this order. Slice 1 also carries these design docs.

| Slice | Tasks | Count | Risk | Player-visible (`ui`) | Content |
|---|---|---|---|---|---|
| 1. Enemy kinds in the core | T001–T008 | 8 | high (determinism of `src/core`, collision, state shape and hash) | no: only Cubes spawn, play unchanged; unit tests and CI only | `Enemy` with `kind`, `ENEMY_STATS`, per-kind rules, manifest keys |
| 2. Growing waves (US1) | T009–T016 | 8 | high (game loop: spawning and RNG draw order, determinism of `src/core`) | yes (`ui`): Web QA rows Smoke, US1-1, US1-2, SC-002 fps, SC-006 hash | wave schedule, groups, cap for all kinds, kind pools, `enemiesByKind` |
| 3. Timer, results screen, best times (US2, US3) | T017–T027 | 11 | high (save data in local storage) | yes (`ui`): Web QA rows Smoke, US2-1, US2-2, Note b, US3-1, US3-2, SC-006 storage | HUD timer, results screen, best time per hero, docs |
