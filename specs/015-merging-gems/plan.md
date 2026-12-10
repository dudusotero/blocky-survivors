# Implementation Plan: Merging gems

**Branch**: `015-plan` (docs ship in the first slice PR) | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/015-merging-gems/spec.md` (GitHub issue #89), building on specs 002, 003, 008, 009 and 012

## Summary

Each gem gains a `value` (dropped gems it stands for) and a `waited` count. `updateGems` counts waiting for every gem, also with `invulnerable`, and a collected gem of value v gives one gem's experience v times. Every 30 ticks a merge pass in `stepRun` lets each ripe gem (waited 300 ticks), in id order, absorb the later ripe gems within 40 units; at `GEM_CAP` a drop first merges the oldest waiting gem into its nearest waiting gem, so no experience is ever removed. Each merge is a plain record in `state.merges`, replaced with the step's events. The view draws three gem sizes from three manifest keys and, following the records in order, slides each absorbed gem into the gem that remains and pulses it for 0.2 s. Test mode adds `gemList` and `merges`.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4.2, Vite 8, Vitest 5; no new dependencies

**Storage**: none new

**Testing**: Vitest for the core (waiting, merge pass, cap merge, value collection, sum invariant, determinism), the pure view helpers (`gemVisual`, `resolveMerges`) and the snapshot shape; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: merge pass ≤ 19,900 squared-distance checks every 30 ticks; capped drop O(200); view work per frame bounded by `GEM_CAP` gems, `GEM_CAP` slides and one pulse per gem; spec 012 SC-005 still met (FR-008)

**Constraints**: deterministic core (integer `%`, squared distances, no new math functions), plain data, no rule reads `merges`; visuals only through manifest keys; no rule depends on screen size

**Scale/Scope**: `src/core/{balance,types,gems,run,offers,events}.ts`, `src/debug/api.ts`, `src/assets/manifest.ts`, `src/render/{gems,gemMerges}.ts` (new), `src/scenes/{GameScene,GemMergeEffects}.ts`, tests, CLAUDE.md, README.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Waiting outside the invulnerable return, drop tick counts** (R1).
2. **Merge pass after `tick += 1` when `tick % 30 === 0`** (R2), O(n²) over ripe gems in id order with no chaining (R3).
3. **Cap merge in `dropGem`** (R4): oldest waiting into its nearest waiting (ties lowest id); fewer than two waiting → `gems[1]` into `gems[0]`.
4. **`state.merges` reset with `events` by one helper** (R5).
5. **The view follows the records in order and collects them over every tick of a frame** (R6).
6. **Sizes 10/16/22 units, lighter greens, away from Skimmer's lime** (R7): about 5.9/9.4/12.9 CSS px on a phone.
7. **Slide and pulse are view-time only, bounded, skipped by `step()`** (R8).
8. **v × `gainXp`, one `gem` event** (R9).
9. **Re-pin `PINNED`, replace the cap-removal test, rewrite `GEM_CAP` comments** (R10).
10. **`pnpm balance` before and after; re-pick the CI band seeds by their rule only if needed** (R11).
11. **Web QA timing and spec wording fixes riding in the first slice PR** (R13).

### Spec review notes (PR #101)

The Code Reviewer's 8 inline notes on [PR #101](https://github.com/dudusotero/blocky-survivors/pull/101#pullrequestreview-6272572545), each verified against `main` (4f30f85):

1. **Dangling `into`** (r4866489486, spec line 93): confirmed, `dropGem` runs inside `defeatEnemy` during `updateBolts`/`fireWeapons`, before the merge pass, and the cap is still reached in normal play. The view resolves records in order through a map and collects them from each of the up to 5 ticks of a frame, as it plays events (`GameScene.update`); a pure `resolveMerges` is unit-tested with a cap merge whose `into` is absorbed by the pass (R6, T014, T016). The contract documents it; the suggested FR-006 sentence rides in slice 1 (R13).
2. **SC-002 "every `into` is present"** (r4866489492, line 108): holds in the SC-002 setup (≤ 75 gems, no cap merge); the quickstart checks it on the resolved chain (Q2), and SC-002's wording follows (R13).
3. **SC-001 build wording** (r4866489495, line 125): kept the build (it meets SC-001; seed 2 needs the first fallback); the Assumption's "so gems fall close together" becomes "so many gems pile up near Dash" (R13); the quickstart notes the fallback.
4. **SC-003 screenshot timing** (r4866489503, line 109): the phone screenshot is taken right after the steps, before the joystick moves the camera away; the 30 s of joystick only check the console (R13, quickstart Q3).
5. **Phone gem sizes and Skimmer's lime** (r4866489510, line 122): confirmed zoom ≈ 0.59 at 390×844 (`viewZoom`, `VIEW_MAX_HALF` 720). Sizes become 10/16/22 units (≈ 5.9/9.4/12.9 CSS px), colours lighter greens with the large one a pale mint, away from `weapon.skimmerTile` `0xd0ff00` (R7, T013).
6. **Drop tick and the invulnerable early return** (r4866489523, line 89): confirmed `src/core/gems.ts:54`. The waiting count runs before that return for every gem; the drop tick counts (a gem dropped in tick T has `waited` 1 after it), pinned by a unit test (R1, T003, T005).
7. **Spec 012 frame-rate route** (r4866489525, line 111): quickstart Q4 steps until 100 enemies or 10 minutes and the report says which; the merge pass is bounded (R3, R13).
8. **Repeated fewer-than-two-waiting rule** (r4866489530, line 91): the Clarification and the Assumption drop the repetition in slice 1's spec wording fixes; FR-004 and SC-004 keep it, with one unit test (R13, T007, T012).

Reviewer summary reminders: `GEM_CAP` comments, `tests/core/gems.test.ts:30-33` and CLAUDE.md's `snapshot()` paragraph and contract list are tasks T002, T007 and T010 (R10).

### Analysis fixes (`/speckit-analyze`)

First run (spec, plan, tasks, data model, constitution); no CRITICAL findings.

- HIGH (inconsistency, FR-006): research R8 and T016 kept at most 64 slides with the oldest replaced, so a merge pass absorbing more than 64 gems would not show "each absorbed gem sliding". Fixed: slides are bounded by `GEM_CAP` with three hidden slide pools of `GEM_CAP` objects (R8, data-model View state, T016); FR-008 still holds.
- MEDIUM (inconsistency): the Phase 1 checkpoint omitted that "drops a gem where a Cube is killed" also fails until T007. Fixed in the checkpoint.
- MEDIUM (format): T016 sits in a US1 phase without the `[US1]` label. Fixed.
- MEDIUM (FR-006 distinctness): the pale large gem (`0xe2ffd2`) is near Bolt's white and Satellites' pale yellow in colour, though not in size or motion. Kept; Web QA judges it on the Q1 screenshot and R7 lets the slice adjust within lighter greens.
- LOW (terminology): the spec's guide sizes (about 14 and 18) differ from the plan's 16 and 22, as the spec allows. T012's wording fixes now update the guide.

Re-run after the fixes: no CRITICAL or HIGH findings; FR-001 to FR-008 and SC-001 to SC-006 each map to at least one task (100% coverage); every constrained field of data-model.md (`Gem.value`, `Gem.waited`, `MergeRecord.*`, `RunState.merges`) is cited by an implementing task (T001, T003).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No screen, menu, storage or dependency; three manifest keys and one view helper. |
| II. Original content | PASS | Flat shapes and original colours, no art, sound or text copied. |
| III. Deterministic core | PASS | Rules in `src/core/gems.ts`/`run.ts`; integer `%` and squared distances only; fixed id order; plain data in the state and hash; same-seed hash test and the sum invariant over a seeded run. |
| IV. Spec-driven factory | PASS | Issue #89, spec merged (#101); plan, tasks and two slices; no deploy change. |
| V. Proof of Done | PASS | Core unit tests; both slices `ui` with Web QA per quickstart.md at 1280×720 and 390×844. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario plus core unit tests; the fewer-than-two-waiting rule gets one unit test only; no timing tests for the view effects. |
| VII. Desktop and touch | PASS | Sizes chosen for the phone zoom; bounded per-frame work; SC-005 re-checked. |

Post-design re-check: PASS, no violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/015-merging-gems/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/debug-api.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/core/balance.ts        # GEM_REST_TICKS, MERGE_RADIUS, MERGE_INTERVAL; GEM_CAP comment
src/core/types.ts          # Gem.value, Gem.waited, MergeRecord, RunState.merges
src/core/events.ts         # resetStepData (events and merges)
src/core/gems.ts           # dropGem + capMerge, updateGems (waiting, v × gainXp), mergeGems
src/core/run.ts            # createRun merges []; stepRun resets and merge pass
src/core/offers.ts         # applyChoices uses resetStepData
src/debug/api.ts           # gemList, merges
src/assets/manifest.ts     # pickup.xpMedium, pickup.xpLarge
src/render/gems.ts         # gemVisual(value) (new)
src/render/gemMerges.ts    # resolveMerges(records, liveIds) (new)
src/scenes/GemMergeEffects.ts  # slides and pulses (new)
src/scenes/GameScene.ts    # three gem pools, frame merge list, effects
tests/core/gems.test.ts, tests/core/merging.test.ts (new), tests/core/bench.test.ts, tests/debug/api.test.ts, tests/render/gems.test.ts (new), tests/assets/manifest.test.ts
```

**Structure Decision**: the existing single-project layout; no new directory.

## Complexity Tracking

No violations.
