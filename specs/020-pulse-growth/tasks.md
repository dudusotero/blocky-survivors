# Tasks: Pulse growth moment

**Input**: Design documents from `specs/020-pulse-growth/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the start rule and one test per acceptance scenario (constitution VI, MVP mode); no other tests. Web QA follows quickstart.md. Engine tests follow `tests/render/effects/moments.test.ts` (AS3): a choice is simulated by changing the run state's build (adding Wide Grid, raising a level) and calling `fx.tick(state)` again at the same run tick, as the decision step does; no core change is needed.

**Slices**: one slice (plan.md "Slices"): all tasks below, labelled `ui`, risk normal. No file under `src/core/` changes in any task (FR-005).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story of spec.md the task serves

## Phase 1: Setup

None: no new dependency or configuration.

## Phase 2: Foundational (blocks both stories)

- [ ] T001 [P] Add `pulseGrowth` and `plateshockGrowth` to `EFFECT_STYLE` in `src/assets/manifest.ts` (values in data-model.md "Styles") and export `PLATE_GAP` from `src/render/visuals.ts` (research.md R5)
- [ ] T002 Extend the effects engine in `src/render/effects/engine.ts` and `src/render/effects/service.ts`: add `pulseGrowth` to `STARTED_KEYS` just before `flash` (contracts/debug-api.md); add `EngineMemory.pulseHalves` and `EngineMemory.growing` (data-model.md "Remembered Pulse size", "Live moment by player"), filled by `remember(state)` with each player's Pulse or Plateshock half side (or `undefined`) and cleared by `reset()`, so `reset(state)` seeds `pulseHalves` from the new run's first state; add `EffectStart.growth`, `EffectStart.reducedDuration`, `EffectStart.replaces`, `Effect.growth` and `Effect.reduced` (data-model.md "Growth moment" and "Start"): under Reduce effects `begin` uses `reducedDuration` when set and records `reduced: true`; with `replaces` it first removes the same player's live effects of the same kind (research.md R4, R6, R7). Existing effects keep their behaviour (`reduced` false, no `growth`)

## Phase 3: User Story 1 — The Wide Grid pick pays off (P1) 🎯 MVP

**Goal**: choosing Wide Grid while Pulse is held plays the moment once; a card that adds no area plays none.

**Independent test**: quickstart.md Q1 and Q2; unit tests of T006.

- [ ] T003 [US1] Create `src/render/effects/growth.ts` with `pulseHalfOf(player)`, the pure rule `pulseGrowths(before, after)` (data-model.md "Growth", research.md R3: strict `after > before`, both defined, player id order), `growthCopyHalf(from, to, age)` (research.md R5 easing) and the detector `detectPulseGrowth`: compares `memory.pulseHalves` with the step's sizes on every processed step (no once-per-tick guard, so the offer-choice step counts), starts one `pulseGrowth` per growth centred on the hero with `growth` (`plated` when the slot item is `plateshock`), `duration` 48, `reducedDuration` 30, no burst, trail, light or flash, not `reducible`; when `memory.growing` holds a live moment of that player it sets `replaces: true` and `from` = `growthCopyHalf` of the live moment at this tick, and records the new moment in `memory.growing` (research.md R4)
- [ ] T004 [US1] Add `paintPulseGrowth(floor, frame, heroAt)` in `src/render/effects/growth.ts` (research.md R5: copy at ages 0 to 17, brighter edge at ages 18 to 47 fading from 0.9 to 0.22; edge only from age 0 when `reduced`; a double outline `PLATE_GAP` apart when `plated`; `EFFECT_STYLE.pulseGrowth` or `plateshockGrowth`; nothing when the hero is not drawn) and call it from `EffectsLayer.draw` in `src/scenes/EffectsLayer.ts` next to `paintWeaponEffects`
- [ ] T005 [US1] Register `detectPulseGrowth` in `GameScene`'s constructor right after `detectWeaponEffects` in `src/scenes/GameScene.ts`
- [ ] T006 [US1] Write `tests/render/effects/growth.test.ts`: (a) SC-001 rule cases on sizes built with `pulseHalf` on real builds, grown sizes checked with `toBeCloseTo` (Pulse level 1 with Wide Grid NEW: 60 to about 64.8; Pulse level 2 to 3: 60 to 62; none for Pulse level 1 to 2, Pulse level 8 to Plateshock (66 to 66 today, from the current rows), a Hard Edge pick, Breather, Pulse taken NEW, a run's first state); (b) US1 scenario 1 through a real `EffectsEngine` with `detectPulseGrowth` on a Brick run: apply a Wide Grid choice as a decision step that keeps the run tick, `started.pulseGrowth` rises by exactly 1 and `started.flash` is not raised by the moment, and with Reduce effects on it still rises by 1 and the live moment is `reduced` with duration 30; (c) US1 scenario 2: a Pulse level 2 choice leaves `pulseGrowth` unchanged

## Phase 4: User Story 2 — Every growth, and only growth (P2)

**Goal**: Plateshock and every player's growth play the moment; a run's start with `?build=` items plays none.

**Independent test**: quickstart.md Q3; unit tests of T007.

- [ ] T007 [US2] Add to `tests/render/effects/growth.test.ts`: (a) US2 scenario 1: a Brick run created with `startItems` Plateshock 1 and Wide Grid 1, engine `reset(state)` then a step starts no moment; a Wide Grid level applied after it starts one with `plated: true`; (b) US2 scenario 2: `pulseGrowths` with two players returns only the one that grew, both when both grew, each with its own sizes; (c) the replacement of research.md R4: two growths of one player on the same tick count 2 and leave one live moment whose `from` is the first moment's shown size and `to` the newest size

## Phase 5: Polish & cross-cutting

- [ ] T008 [P] Docs: add `pulseGrowth` to the `effects.started` kinds in `CLAUDE.md` ("Debug and test mode") and the `specs/020-pulse-growth/contracts/debug-api.md` link to its list of contracts; update `README.md` per FR-006 (the effects description names Pulse's growth moment; the Roadmap moves #128 from Next to Done)
- [ ] T009 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm `git diff --stat origin/main -- src/core` is empty and the existing state hash, determinism and engine tests pass unchanged (SC-005)

## Dependencies

- T001 and T002 before T003 to T007; T001 is independent of T002.
- T003 before T004, T005, T006 and T007; T004 and T005 in either order.
- US2 (T007) needs only T002 and T003; it does not need US1's painter.
- T008 any time; T009 last.

## Parallel opportunities

- T001 ∥ T002 (different files).
- After T003: T004 ∥ T005 ∥ T006 (different files); T008 ∥ anything.

## Implementation strategy

One slice, one PR: build T001 to T006 (US1, the MVP visible to the player), then T007, T008 and T009. Web QA plays quickstart.md Q1 to Q4 on the slice's head.
