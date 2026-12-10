# Implementation Plan: Pulse growth moment

**Branch**: `020-pulse-growth-plan` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/020-pulse-growth/spec.md` (GitHub issue #128), building on `specs/017-power-glow/` (effects engine, Reduce effects, `snapshot().effects`) and `specs/018-fusions/` (Plateshock)

## Summary

When a player's Pulse or Plateshock half side grows, the effects engine plays a view-only moment: a bright copy of the area's edge expands from the old size to the new one over 18 ticks, then the edge glows brighter for 30 ticks and settles into spec 017's faint glow. A new module `src/render/effects/growth.ts` holds the pure start rule (`pulseGrowths`), a detector that runs on every processed step, including the offer-choice step that `detectWeaponEffects` skips, and the painter. The engine memory remembers each player's half side; `reset(state)` seeds it so a run's first step and `?build=` items start nothing. Under Reduce effects the moment plays its brighter edge only and still counts in `started.pulseGrowth`, never in `flash`. No file under `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests for the start rule and the engine path in `tests/render/effects/growth.test.ts`; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: at most one live moment per player (a later growth replaces it, research.md R4); two or four outline strokes per moment per frame; no particles, trails or lights, so spec 017's caps and `effects.peak` are unaffected

**Constraints**: no change under `src/core/` and no new game event (FR-005); the renderer reads the core only through `pulseHalf` and `weaponSlot`; colors in `src/assets/manifest.ts` `EFFECT_STYLE`; the moment ages on run ticks and holds while the run holds (spec 017)

**Scale/Scope**: new `src/render/effects/growth.ts`; changes in `src/render/effects/{engine,service}.ts`, `src/render/visuals.ts` (export `PLATE_GAP`), `src/assets/manifest.ts`, `src/scenes/{GameScene,EffectsLayer}.ts`; new `tests/render/effects/growth.test.ts`; `README.md`, `CLAUDE.md`

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Own detector, every step** (R1): `detectPulseGrowth` is registered after `detectWeaponEffects`; it does not use the weapons detector's once-per-tick guard, so the offer-choice step (same run tick) starts the moment. `pulseGrowth` joins `STARTED_KEYS` before `flash`; the snapshot copies it with no API code change.
2. **Remembered sizes in the engine memory** (R2): `pulseHalves` by player, refreshed by `remember(state)`, cleared by `reset()`, seeded by `reset(state)` in `startRun`. Strict `after > before`, no tolerance: the same build gives identical floats.
3. **Pure rule** (R3): `pulseGrowths(before, after)` returns `{ player, from, to }` for each player with both sizes defined and `after > before`. Tests build sizes with `pulseHalf` and assert grown values with `toBeCloseTo` (review note: `60 * 1.08` is `64.80000000000001`); the fusion case is "66 to 66 today", built from the current rows.
4. **Replacement** (R4): a growth while the player's moment is live starts a new moment with `replaces: true` from the size the old copy shows now; both count.
5. **Look** (R5): 48 ticks, shape only, painted on the floor painter centred on the drawn hero each frame; Plateshock draws a double outline `PLATE_GAP` apart; new `EFFECT_STYLE.pulseGrowth` and `plateshockGrowth`. The copy is thicker and brighter than the faint glow, so it reads in a screenshot even when the growth is 3 px per side (review note 2).
6. **Reduce effects** (R6): `reducedDuration` 30 and `Effect.reduced`, decided in `begin`; never `reducible`, so the count is kept (review note on FR-004: `begin` returns before counting for a `reducible` start under Reduce), never a flash.
7. **Test-mode procedure** (R8): quickstart.md has Web QA `pause()` right after the choice and count ticks from the choice's tick, check `flash` +1 exactly on the choice step with Reduce off, and use a Pulse level 2, 4 or 6 card as the no-area card when offered (review notes 1, 3, 4, 7).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One effect in the existing engine; no screen, option, sound or dependency. |
| II. Original content | PASS | The moment's look and colors are original, inside spec 017's style. |
| III. Deterministic core | PASS | No file under `src/core/` changes; the view only reads `pulseHalf`; state hash unchanged with Reduce on or off (SC-005). |
| IV. Spec-driven factory | PASS | Issue #128, spec merged (#136); plan, tasks and one slice follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests for the rule and scenarios; the slice is `ui` and carries Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | Unit tests for the start rule plus one test per acceptance scenario; QA once per scenario; nothing from "Later". |
| VII. Desktop and touch | PASS | Played at 1280×720 with keys and 390×844 with touch; per-frame work is bounded by one moment per player with no particles or lights. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/020-pulse-growth/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI and Web QA guide)
├── contracts/
│   └── debug-api.md     # effects.started.pulseGrowth
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/render/effects/
├── growth.ts      # NEW: pulseHalfOf, pulseGrowths, growthCopyHalf, detectPulseGrowth, paintPulseGrowth
├── engine.ts      # EngineMemory.pulseHalves/growing; EffectStart.growth/reducedDuration/replaces; Effect.growth/reduced
└── service.ts     # STARTED_KEYS gains pulseGrowth
src/render/visuals.ts         # export PLATE_GAP
src/assets/manifest.ts        # EFFECT_STYLE.pulseGrowth, plateshockGrowth
src/scenes/GameScene.ts       # register detectPulseGrowth
src/scenes/EffectsLayer.ts    # call paintPulseGrowth in draw
tests/render/effects/growth.test.ts   # NEW
README.md, CLAUDE.md
```

**Structure Decision**: single project as in earlier features; the moment is one more module of the effects engine.

## Slices

One slice: the feature is small (one effect, about 9 tasks) and every part is needed for the first visible result. tasks.md gives the task IDs and order.

| Slice | Content | Visible to the player | Risk | Web QA |
|---|---|---|---|---|
| 1. Pulse growth moment | Rule, detector, engine fields, look, Reduce, counter, tests, README, CLAUDE.md | Yes (`ui`) | normal (view-only effects code; no `src/core/` change) | Q1 to Q4 |

## Verification

- Unit: the start rule (SC-001) and one test per acceptance scenario through the engine (US1 1 and 2, US2 1 and 2).
- CI: existing state hash, determinism and engine tests unchanged; no diff under `src/core/` (SC-005).
- Web QA: [quickstart.md](./quickstart.md) Q1 to Q4 (SC-002 to SC-005).

## Complexity Tracking

None.
