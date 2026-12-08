# Implementation Plan: Enemy variety, growing waves, a run timer and a results screen

**Branch**: `004-waves-plan` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-waves/spec.md` (GitHub issue #4), building on `specs/001-core-loop/`, `specs/002-xp-levels/` and `specs/003-heroes/`

## Summary

Chips (small, fast, one hit) and Slabs (big, slow, six hits) join the Cubes. The core's `Cube` becomes an `Enemy` with a `kind`, every rule reads the kind's numbers from a constant table (`src/core/enemies.ts`), and a ten-minute wave table (`src/core/waves.ts`) read from the tick replaces the old spawn ramp: Chips from 1:00, Slabs from 2:00, more enemies every minute, the last minute repeating, at most 100 enemies of all kinds alive. The HUD gains a run timer drawn from the tick. The game-over overlay becomes the results screen (hero, time, level, enemies defeated, best time, "New best"), laid out by a pure helper that fits a phone in landscape. A small adapter outside the core keeps one best time per hero in `localStorage`, tolerating blocked or damaged storage. The snapshot gains the count of enemies per kind.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8; no new dependencies

**Storage**: browser `localStorage`, one entry (`blocky-survivors.best`) with one whole-second best time per hero; adapter outside the core, in-memory fallback

**Testing**: Vitest unit tests for `src/core/`, `src/save/` and the results layout helper; Web QA plays the production build with Playwright following [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS; portrait and landscape)

**Project Type**: static single-page browser game

**Performance Goals**: steady 60 fps on a mid-range phone with 100 enemies of mixed kinds and 200 gems (SC-002); per-tick work unchanged in size (the cap still bounds every enemy loop)

**Constraints**: deterministic core (lint-enforced; integer weights for the kind draw, no new math); schedule progress derived from the tick; the core never touches storage; nothing sent over the network

**Scale/Scope**: 2 new enemy kinds, a 10-entry wave table, 1 HUD element, 1 reworked overlay, 1 storage adapter; about 5 new source files and changes in about 12 existing ones

## Key Decisions

Details and alternatives are in [research.md](./research.md); fields and tick order in [data-model.md](./data-model.md); interfaces in [contracts/](./contracts/).

1. **Enemy kinds** (R1): `ENEMY_STATS` — Cube half 12, speed 1.2, health 2, contact 1; Chip half 10, speed 2.4, health 1, contact 0.5; Slab half 22, speed 0.6, health 6, contact 2. Chip's half is chosen so Orbit's satellites still hit a Chip sitting on Orbit's centre at every Swift Orbit speed.
2. **One enemy list** (R2): `Cube`/`cubes`/`CUBE_CAP` become `Enemy`/`enemies`/`ENEMY_CAP` with a `kind` field, done first as a pure rename with the existing tests green; then every rule reads its kind's half, speed, health and contact damage.
3. **Wave schedule** (R3): `WAVES[min(floor(tick / 3600), 9)]` gives interval, group size and integer kind weights; each spawned enemy draws its kind and then its own spawn point; a group stops at the cap. Enemies per minute: 48, 72, 200, 240, 300, 360, 450, 540, 600, 720.
4. **Run timer** (R4): `formatTime(state.tick)` right-aligned under the pause button, redrawn each frame, so it stops with the core.
5. **Results screen** (R5): heading, five label/value rows (hero, time survived, level reached, enemies defeated, best time with the "New best" tag) and the two existing buttons, positioned by the pure `resultsLayout` helper.
6. **Best times** (R6): `src/save/bestTimes.ts` with pure `parseBestTimes` and `recordRun` and a `try/catch` store with an in-memory copy; recorded once when the results screen first appears.
7. **Rendering** (R7): one visual pool per kind; new manifest keys `enemy.chip` (orange, 20) and `enemy.slab` (deep blue, 44).
8. **Test mode** (R8): `snapshot().run.enemiesByKind`; no new flags.

### Spec review notes (PR #28)

| Note | Where it is handled |
|---|---|
| (a) The other Cube-only rules of specs 001 to 003 (001 FR-004, FR-005; 003 FR-008, SC-002) apply to the new kinds too | research.md R2 "Cube-only rules of specs 001 to 003" maps every earlier Cube rule to all kinds; the rename (tasks T001–T003) and the per-kind rules (T004) make each rule apply to every enemy by construction, with the kind's own numbers; tests in T006 and T007 cover a Chip and a Slab under each weapon, contact and the re-hit memory. A one-sentence catch-all is added to spec.md "Changes to earlier specs" as a wording fix. |
| (b) Check that the larger results screen fits at 390×844 in landscape | research.md R5 "Fit at phone sizes": the pure `resultsLayout` helper with a unit test at 1280×720, 390×844 and 844×390 (T018, T019), and the quickstart "Note b" row (screenshots at the three sizes). SC-004 itself is not amended. |
| (c) The cap is a constant and schedule progress can be derived from the tick | research.md R3 "Schedule progress and the cap": no wave index or cap in the state; `waveAt(tick)` and the constant `ENEMY_CAP`; the only schedule state is the existing `nextSpawnTick`; each enemy's `kind` enters the hash as a field. FR-007 and the "Wave schedule" key entity in spec.md get a wording fix to match. |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen (the results replace the game-over overlay), no new dependency or URL flag; one storage entry. |
| II. Original content | PASS | Enemy names, numbers, colors, the schedule and all text are original; placeholder shapes behind `src/assets/manifest.ts` (`enemy.chip`, `enemy.slab`). |
| III. Deterministic core | PASS | Kinds, schedule and cap in `src/core/` with `+ − × /`, `Math.floor`, `Math.sqrt` and the seeded RNG in a fixed draw order; state stays plain data (kind as a field, no derived counters); storage stays in an adapter outside the core; snapshot extended. |
| IV. Spec-driven factory | PASS | Issue #4, spec merged (#28); plan, tasks and slices follow. |
| V. Proof of Done | PASS | Unit tests per rule and per unit-testable scenario; slices a player sees carry `ui` and Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One test per rule and scenario; storage failure checked once (it happens in normal play in private windows); no tests for two-tab races (Later in the spec). |
| VII. Desktop and touch | PASS | Timer and results laid out for portrait and landscape, checked by a layout unit test and Web QA at three sizes; per-frame work bounded by the unchanged cap of 100 and fixed pools. |
| Technical constraints (saved data) | PASS | Only one best time per hero in local storage; nothing personal, nothing sent. |

Post-design re-check (after data-model and contracts): PASS, nothing to add to Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/004-waves/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1: Web QA and local validation
├── contracts/
│   ├── core-api.md      # core, save and layout interfaces, visual keys, strings
│   └── debug-api.md     # snapshot enemiesByKind
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── balance.ts       # changed: ENEMY_CAP, CHIP_* and SLAB_* constants, old spawn ramp removed
│   ├── types.ts         # changed: EnemyKind, Enemy (was Cube), RunState.enemies, Rehit.enemy
│   ├── enemies.ts       # new: ENEMY_KINDS, ENEMY_STATS
│   ├── waves.ts         # new: WAVES, waveAt, kind draw
│   ├── spawn.ts         # changed: wave-driven groups, recycle every kind
│   ├── combat.ts        # changed: per-kind speed, half and contact damage; defeatEnemy
│   ├── weapons.ts       # changed: per-kind half; re-hit memory by enemy id
│   └── run.ts           # changed: renamed steps
├── save/bestTimes.ts    # new: best time per hero in localStorage
├── ui/
│   ├── text.ts          # extended: results labels, New best
│   └── resultsLayout.ts # new: results screen layout
├── render/visuals.ts    # unchanged API (addVisual reads the new keys)
├── scenes/GameScene.ts  # changed: pools per kind, HUD timer, results screen, best time
├── assets/manifest.ts   # extended: enemy.chip, enemy.slab
└── debug/api.ts         # extended: enemiesByKind

tests/
├── core/                # enemies, waves (new); spawn, combat, pulse, satellites, balance, determinism, run, gems (updated)
├── save/bestTimes.test.ts   # new
├── ui/resultsLayout.test.ts # new; text.test.ts extended
└── debug/api.test.ts    # extended
```

**Structure Decision**: same single static web project; the two new tables get their own small core modules, storage its own adapter folder (`src/save/`, the first code that touches storage), and the results layout a pure helper next to `offerLayout.ts`.

## Complexity Tracking

No violations to justify.
