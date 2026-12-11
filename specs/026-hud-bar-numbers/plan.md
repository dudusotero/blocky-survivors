# Implementation Plan: Numbers on the health and experience bars, with slightly bigger bars

**Branch**: `dudusotero/170-plan` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/026-hud-bar-numbers/spec.md` (GitHub issue #170), building on the HUD of specs 001, 002, 004, 009, 013, 019 and 021/022

## Summary

The health bar grows from 12 to 16 px and the experience bar from 8 to 14 px; the level label and the build slots move 10 px down, and the boss bar under the slots and the pause screen's side-by-side arrangement follow the new bottoms, which they now import from `hudLayout` instead of keeping their own copies. Two pure format functions in `src/ui/text.ts` give `⌈health⌉ / maxHealth` and `⌊xp⌋ / xpToNext(level)`; `GameScene` draws them as two bold Text objects (14 and 12 px, near-white with a 3 px dark outline) centred in the bars, updated with `setText` every frame, which re-renders only when the string changes. Test mode gains `snapshot().hudBars` and `run.players[i].maxHealth`. No file in `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (nothing new is saved; FR-005)

**Testing**: Vitest unit tests for the format functions (SC-001, US1 AS2, US2 AS3), the HUD layout at the five sizes (SC-002, US3 AS1) with the boss HUD, pause and offer layout tests passing at the new positions, and the snapshot fields (FR-006); Web QA per [quickstart.md](./quickstart.md) for every other acceptance scenario, once each

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: no added work per frame while the values hold: `Text.setText` returns early on an unchanged string (research R4); two Text objects in total

**Constraints**: view only (`src/scenes/`, `src/ui/`, `src/debug/`); no file under `src/core/` changes (SC-005); strings in `src/ui/text.ts`; the timer and pause button do not move

**Scale/Scope**: changes in `src/ui/{hudLayout,bossHudLayout,pauseLayout,text}.ts`, `src/scenes/GameScene.ts`, `src/debug/api.ts`, tests in `tests/ui/` and `tests/debug/`, `README.md`, `CLAUDE.md`

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **One source for the HUD's bottoms** (R1, R2): the bar heights change in `hudLayout.ts`, which already derives the level label and slots from them; it also exports `LEVEL_BOTTOM` (78) and `SLOTS_BOTTOM` (182), and `bossHudLayout.ts` and `pauseLayout.ts` import them instead of their former local 172 and 68.
2. **Format functions** (R3): `healthBarText(health, max)` and `xpBarText(xp, level)` in `src/ui/text.ts`, pure and unit-tested with SC-001's values.
3. **Two Text objects over the fills** (R4): bold 14 and 12 px, `TEXT_STYLE.color`, stroke `UI_COLORS.overlay` 3 px, origin 0.5 at the bar's centre; added to the UI camera's list right after the fills; `setText` on every `drawInterface()`. Their boxes (about 19 and 18 px, as Phaser adds the stroke to the line height) reach about 2 px into the 4 px gaps and overlap nothing; no test checks the box against the bar, only the font size against the bar height.
4. **Test mode** (R5): `GameSession.hudBars()` reads the drawn strings and the layout's bar rectangles; `snapshot().hudBars` (null off scene `game`) and `run.players[i].maxHealth`.
5. **Web QA seeds** (R6): the Sturdy Frame scenario runs on `seed=1` as the spec writes it; seed 1 never offers Sturdy Frame to a standing Dash (it dies at level 4), so it ends in the spec's `?debug=1&seed=1&build=sturdyFrame:1` fallback (`620 / 620`). Web QA then also plays `?debug=1&seed=2` (offer at tick 1887, then `531 / 620` and `0 / 9`) to see the maximum grow in the middle of a run, the issue's case.
6. **Two slices** (tasks.md): slice 1 the taller bars and the HUD shift with the boss and pause layouts following (US3 AS1); slice 2 the numbers, test mode and docs (US1, US2, US3 AS2), with the README and Roadmap update.

## Spec review notes resolved (PR #184, review 6303253663 and inline comments)

| Note | Resolution |
|---|---|
| Seed 1 never offers Sturdy Frame to a standing Dash; seed 2 offers it at the level-2 offer (tick 1887, `531 / 620`, `0 / 9`) | Quickstart B5 follows the spec on seed 1 (ending in its `?build=sturdyFrame:1` fallback) and B6 adds the seed 2 pick as an extra check (R6); the spec text stays as merged. |
| Phaser Text boxes are about 19 and 18 px tall, 2 px into the gaps | No test checks the text box inside the bar; the layout test checks bar height ≥ font size + 2 (SC-002) and the boxes' reach is recorded in R4. |
| README (how to play, Roadmap) not listed | Last slice (T020) updates `README.md` and moves #170 to Done (R7). |
| `SLOTS_BOTTOM` 172 (in `bossHudLayout.ts`) and `LEVEL_BOTTOM` 68 (in `pauseLayout.ts`) are hard-coded | Derived from `hudLayout` and imported (R2, T001 to T003). |
| Landscape screens 268 to 277 px tall at 640 to 667 px wide, and 248 to 257 px tall at 740 px and wider, lose the side-by-side pause arrangement; there the centred hint can cross the hero and the build list can show 0 rows with no "+n more" row (PR #189 review) | Recorded in R2 as a known side effect; none of the five sizes is affected; not built or tested (constitution VI). |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Two text objects and two format functions; no new screen, setting or dependency. |
| II. Original content | PASS | The game's own layout, colors and font; no new asset. |
| III. Deterministic core | PASS | No file in `src/core/` changes; the numbers are derived in the view from the run state; `maxHealth` in the snapshot is read from the existing core function. |
| IV. Spec-driven factory | PASS | Issue #170, spec merged (PR #184); plan, tasks and two slice PRs; no deploy change. |
| V. Proof of Done | PASS | Unit tests for the format, layout and snapshot; Web QA per quickstart at 1280×720, 390×844 and 844×390 for both `ui` slices. |
| VI. Proportionate rigor | PASS | Unit tests for the pure logic and one test per acceptance scenario; the 248–277 px landscape band is recorded, not built. |
| VII. Desktop and touch | PASS | Numbers at 14 and 12 px (at least 12 CSS px) at every supported size; the HUD stays clear at the five sizes; no per-frame growth. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## High-risk areas touched

None of game loop timing, collision, input, `src/core/` determinism, co-op netcode or save data changes. The only shared code touched outside the HUD is the boss HUD and pause layouts' reading of the HUD's bottoms (layout only, covered by their existing tests) and the debug snapshot (two read-only fields).

## Project Structure

### Documentation (this feature)

```text
specs/026-hud-bar-numbers/
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (Web QA)
├── contracts/
│   └── debug-api.md     # Phase 1 (test mode)
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── ui/
│   ├── hudLayout.ts       # bar heights 16/14, text sizes, LEVEL_BOTTOM, SLOTS_BOTTOM
│   ├── bossHudLayout.ts   # imports SLOTS_BOTTOM
│   ├── pauseLayout.ts     # imports LEVEL_BOTTOM
│   └── text.ts            # healthBarText, xpBarText
├── scenes/GameScene.ts    # two Text objects, layout, drawInterface, hudBars()
└── debug/api.ts           # snapshot().hudBars, run.players[i].maxHealth
tests/
├── ui/hudLayout.test.ts      # heights, positions, font vs bar, no overlap at five sizes
├── ui/bossHudLayout.test.ts  # 172 → SLOTS_BOTTOM
├── ui/text.test.ts           # SC-001 values
└── debug/api.test.ts         # hudBars null off game, maxHealth
README.md, CLAUDE.md          # last slice
```

**Structure Decision**: single project, view code only; the existing folders hold every change.

## Later (not built, not tested)

As spec.md's Later list: numbers on the boss health bar, damage numbers, numbers on other players' heroes, a setting to hide the numbers, percentages. Also the short-landscape pause fallback (R2): 268–277 px tall at 640–667 px wide and 248–257 px tall at 740 px and wider, where the centred hint can cross the hero and the build list can show 0 rows with no "+n more" row.

## Complexity Tracking

Nothing to justify.
