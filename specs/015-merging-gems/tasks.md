---
description: "Task list for merging gems"
---

# Tasks: Merging gems

**Input**: Design documents from `specs/015-merging-gems/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rules (SC-004: waiting, merge pass, cap merge with both branches, value collection, the sum invariant over a seeded run with and without `invulnerable`, same-seed hash), one test per acceptance scenario that can run without Phaser, the pure view helpers and the snapshot shape. Drawing, slides and pulses are checked once by Web QA per [quickstart.md](./quickstart.md). No tests for the view effects' timing or for cases under Later.

**Organization**: two slices, two PRs (see Slices); the plan docs ride with slice 1. Tasks marked **⚠ high-risk** touch the deterministic core or the game loop.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 gems join into bigger ones, US2 no experience lost, US3 same merges on every browser)

---

## Phase 1: Foundational — gem data and step data (blocking, slice 1)

**Goal**: gems carry a value and a waiting time, and the run state carries the step's merges.

- [x] T001 ⚠ high-risk (determinism) In src/core/balance.ts add `GEM_REST_TICKS` = 300, `MERGE_RADIUS` = 40, `MERGE_INTERVAL` = 30 with doc comments (data-model.md Constants); in src/core/types.ts add `Gem.value` and `Gem.waited` after `target` (data-model.md `Gem.value`, `Gem.waited`), the `MergeRecord` interface (data-model.md `MergeRecord.id`, `MergeRecord.x`, `MergeRecord.y`, `MergeRecord.into`) and `RunState.merges` after `events` (data-model.md `RunState.merges`); in src/core/events.ts add `resetStepData(state)` that sets `events` and `merges` to `[]`, and use it at the three places that set `state.events = []` (src/core/run.ts give-up step and tick, src/core/offers.ts `applyChoices`) (research.md R5); `createRun` in src/core/run.ts sets `merges: []`; update hand-built gems and run states in tests so `pnpm typecheck` passes
- [x] T002 ⚠ high-risk (determinism) In src/core/gems.ts `dropGem` pushes `value: 1, waited: 0` and, at `GEM_CAP`, first calls a new `capMerge(state)`: the oldest waiting gem (`target === -1`) is absorbed into the waiting gem nearest to it (squared distance, strict `<` in id order so ties go to the lowest id), else `gems[1]` into `gems[0]`; the absorber keeps id, position and `waited`, adds the value; push a merge record and remove the absorbed gem (FR-004, research.md R4). Rewrite the `GEM_CAP` comments in src/core/balance.ts, src/core/types.ts (`gems`) and `dropGem`'s JSDoc
- [x] T003 ⚠ high-risk (determinism, game loop) In src/core/gems.ts `updateGems`: count waiting first, outside the `invulnerable` return (with `invulnerable` every gem's `waited` += 1 and nothing flies); otherwise a gem ending the tick without a target gets `waited` += 1 and a gem that gets a target while it had none gets `waited` = 0; a collected gem calls `gainXp` `gem.value` times and records one `gem` event (FR-002, FR-005, research.md R1, R9; data-model.md `Gem.waited`)
- [x] T004 ⚠ high-risk (determinism, game loop) In src/core/gems.ts add `mergeGems(state)`: ripe (`waited >= GEM_REST_TICKS`) waiting gems in id order, each not yet absorbed absorbs every later ripe one not yet absorbed within `MERGE_RADIUS` (squared, inclusive), recording each merge, then one filter of `state.gems` (FR-003, research.md R3); call it in `stepRun` (src/core/run.ts) right after `state.tick += 1` when `state.tick % MERGE_INTERVAL === 0`, and update `stepRun`'s doc comment (research.md R2, data-model.md Step order)

**Checkpoint**: `pnpm typecheck` passes; `pnpm test` fails only on the pinned hashes (T009) and the two gem tests T007 rewrites (the old cap test and the Cube drop's exact gem).

---

## Phase 2: User Story 1 — gems join into bigger ones, core (P1, slice 1)

**Independent Test**: tests/core/merging.test.ts.

- [x] T005 [P] [US1] In tests/core/merging.test.ts (new): a gem dropped in a tick has `waited` 1 after that `stepRun` (drop tick counts) and is ripe after its 300th tick; with `invulnerable` gems still wait and ripen; a gem that starts flying has `waited` 0 (FR-002, research.md R1)
- [x] T006 [P] [US1] In tests/core/merging.test.ts: US1 AS1 — ripe gems within 40 units (one exactly at 40) merge at the next multiple of 30 into the lowest id, which keeps id, position and `waited`, the others leave and `merges` lists each `{ id, x, y, into }`; one at 41 units stays; no chaining (a gem within 40 of an absorbed gem but not of the absorber stays); unripe gems never merge; US1 AS2 — a flying gem never merges and keeps its value; no merge pass on ticks that are not multiples of 30; a decision step leaves `merges` empty

---

## Phase 3: User Story 2 — no experience is ever lost (P1, slice 1)

**Independent Test**: tests/core/gems.test.ts and tests/core/merging.test.ts.

- [x] T007 [P] [US2] In tests/core/gems.test.ts replace "removes the oldest gem when a drop would exceed the cap" (lines 30-33) with US2 AS1: at 200 gems a drop merges the oldest waiting gem into its nearest waiting gem (and a tie goes to the lowest id), the new gem lies where the enemy died, the field holds 200 and the value sum grows by 1; add one test for the fewer-than-two-waiting rule (`gems[1]` into `gems[0]`, a flying oldest gem keeps flying with the sum) (FR-004); extend "drops a gem where a Cube is killed" with `value: 1, waited: 0`
- [x] T008 [P] [US2] In tests/core/merging.test.ts: US2 AS2 — collecting a gem of value v (for example 7) gives the same `xp`, `level`, `offersOwed` and `levelUp` count as collecting 7 gems of value 1 in one tick, for Dash, for Orbit, and for Dash with Fast Learner at each level (`giveItem`); one `gem` event per collected gem; SC-004 invariant — over a seeded run of 6 minutes with Dash and `walkToGems` (tests/core/scripts.ts), taking the first card of each offer that is not Fast Learner (so one gem stays worth exactly 1 experience), the sum of values on the field plus the experience collected (`sum of xpToNext` over passed levels + `xp`, exact for Dash without Fast Learner) equals `kills` at every tick; and with `invulnerable` the sum on the field equals `kills` at every tick

---

## Phase 4: User Story 3 — same merges on every browser (P2, slice 1)

- [x] T009 [US3] In tests/core/determinism.test.ts: US3 AS1 — the same seed, hero and commands played twice give equal `gems`, `merges` and `hashState` at every tick to 6 minutes with merges happening; re-pin `PINNED` in tests/core/bench.test.ts and extend its comment with the reason (gem `value`, `waited` and `merges` in the state, research.md R10)

---

## Phase 5: Test mode, docs and balance (slice 1)

- [x] T010 [P] [US1] In src/debug/api.ts add `gemList` and `merges` to `snapshot().run` per contracts/debug-api.md (frozen copies, `flying` = `target >= 0`), extend tests/debug/api.test.ts for both fields; in CLAUDE.md update the `snapshot()` paragraph (`gemList`, `merges`, gems still wait and merge with `?invulnerable=1`) and add `specs/015-merging-gems/contracts/debug-api.md` to the contract list (FR-007)
- [ ] T011 Run `pnpm balance` on `main` before and on the branch after; paste the per-hero table and damage bench in the PR description (SC-006); if a CI band test in tests/lab/kills-*.test.ts fails only because a seed no longer reaches minute 5 for every hero, re-pick `BAND_SEEDS` in tests/lab/kills.ts by its rule and extend its comment (research.md R11)
- [x] T012 Spec wording fixes in specs/015-merging-gems/spec.md (research.md R13): FR-006 gains "a later record of the same step may absorb the gem an earlier record joined; the view follows the records in order to the gem that remains"; SC-002 checks each `into` after following the records; SC-003 takes the screenshot right after the steps and then uses the joystick for the console check; SC-005 steps "until 100 enemies or 10 minutes"; the Assumption on the SC-001 build reads "kills many enemies, so many gems pile up near Dash"; the Clarification and the Assumption on the cap drop the repeated fewer-than-two-waiting rule (FR-004 and SC-004 keep it); the Assumption's guide sizes become 10, 16 and 22 units (research.md R7)

**Checkpoint (slice 1)**: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. Gems merge on the field but are all drawn small; Web QA runs the smoke check and the value parts of quickstart Q1 and Q2 (snapshot only, no size screenshot yet).

---

## Phase 6: User Story 1 — look, slide and pulse (P1, slice 2)

**Independent Test**: tests/render/gems.test.ts; quickstart Q1 to Q4.

- [ ] T013 [P] [US1] In src/assets/manifest.ts add `pickup.xpMedium` `{ rect, 0xb0ff8a, 16 }` and `pickup.xpLarge` `{ rect, 0xe2ffd2, 22 }` next to `pickup.xp`, with a comment (FR-006, research.md R7); in tests/assets/manifest.test.ts assert the three gem keys are rects with growing size and luminance and none equals a weapon key's colour
- [ ] T014 [P] [US1] Add src/render/gems.ts with `gemVisual(value)` (1 → `pickup.xp`, 2-9 → `pickup.xpMedium`, ≥ 10 → `pickup.xpLarge`) and src/render/gemMerges.ts with `resolveMerges(records, liveIds)` returning one slide per record whose chain (records in order, absorbed id → into) ends at a live gem (research.md R6); tests in tests/render/gems.test.ts: thresholds 1, 2, 9, 10; a cap merge `{X into Y}` followed by `{Y into Z}` resolves X to Z; a chain ending at a collected gem gives no slide
- [ ] T015 [US1] In src/scenes/GameScene.ts draw gems from three `VisualPool`s (one per key, capacity `GEM_CAP`), partitioning `state.gems` by `gemVisual` each draw as enemies are by kind, and keep the id → key map of the last draw (data-model.md View state); include the new pools in the existing object lists (depth and camera ignore lists)
- [ ] T016 [US1] ⚠ high-risk (game loop) Add src/scenes/GemMergeEffects.ts (slides at most `GEM_CAP`, a new one replacing the oldest; pulses per target id; `MERGE_EFFECT_MS` = 200; three hidden slide pools of `GEM_CAP` objects; `clear()`) (research.md R8, data-model.md View state); in `GameScene.update` append each tick's `state.merges` to a frame list right after `stepRun` (as events are played) and after the loop resolve it with `resolveMerges` against the live gem ids and start the slides and pulses at `this.time.now`; the decision-step paths that play events do the same; `step()` starts no effects; Restart and Change hero clear them
- [ ] T017 [US1] In the gem draw of src/scenes/GameScene.ts draw each active slide linearly from its start to the target gem's current drawn position over 200 ms with the absorbed gem's key, and scale a pulsing gem 1 → 1.4 → 1 over 200 ms; expired slides and pulses are dropped (FR-006)

---

## Phase 7: Polish (slice 2)

- [ ] T018 Update README.md: how gems work (gems left on the ground join into medium and large gems, nothing is lost at the cap), the title image if the field's look changed noticeably, and move "merging gems" from Next to Done in the Roadmap (RULES.md, README)
- [ ] T019 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then quickstart.md Q1 to Q4 and the smoke check locally on `pnpm preview` before the PR

---

## Dependencies & execution order

- T001 → T002, T003 → T004 → T005-T009 (tests, [P] across files once the core exists) → T010, T011, T012.
- Slice 2 depends on slice 1 merged: T013 and T014 in parallel → T015 → T016 → T017 → T018 → T019.
- Within slice 1, T005/T006/T008 share tests/core/merging.test.ts: write them in one pass, or in order.

## Parallel example

```text
Slice 1 after T004: T005+T006+T008 (merging.test.ts), T007 (gems.test.ts), T009 (determinism/bench), T010 (debug api) in parallel.
Slice 2: T013 (manifest) and T014 (render helpers) in parallel.
```

## Implementation strategy

MVP is slice 1: no experience is lost and the field holds fewer gems; slice 2 makes values visible. Each slice is a complete, reviewable PR.

## Slices

| Slice | Name | Tasks | Risk | `ui` | Depends on |
|---|---|---|---|---|---|
| 1 | Core merging, cap without loss, test mode (+ plan docs and spec wording fixes) | T001–T012 (12) | high (determinism of `src/core`, game loop) | yes: gems visibly join and stop vanishing at the cap | spec merged (#101) |
| 2 | Gem sizes, slide and pulse, README | T013–T019 (7) | high (T016 touches the game loop's per-tick handling in `GameScene.update`) | yes: three gem sizes and the merge effects | slice 1 |

Slice 2's only game-loop change is collecting each tick's records next to the event playback; if the Coordinator judges that view-only, it may run slice 2 as `normal`. The last slice updates README.md (T018).

## Analysis

Findings of `/speckit-analyze` and their fixes are listed in [plan.md](./plan.md) under "Analysis fixes": one HIGH (slide bound vs FR-006) fixed, three MEDIUM and one LOW handled; the re-run found no CRITICAL or HIGH.
