# Implementation Plan: Auto-pick Breather

**Branch**: `014-auto-pick-breather-s1` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/014-auto-pick-breather/spec.md` (GitHub issue #72), building on specs 002, 005, 007, 009 and 010

## Summary

Each player gains a per-run `autoBreather` setting in the run state. A Breather-alone level-up offer also shows a checkbox (B, click or tap, same press-and-lift rule as the cards); taking Breather with the box ticked sends `autoBreather: true` in the same input command as the choice, and the core turns the setting on. From then on the core settles every owed Breather-alone offer of that player at once, in one function shared by the end of a tick and the decision step, applying Breather and recording `upgrade` next to `levelUp`, so the HUD level and the sounds still mark the level-up and the run never stops. Because a Breather-alone offer draws nothing from the generator and the by-hand decision step does not advance the tick, the run is the same as taking Breather by hand. A pure layout helper places title, card, checkbox and hint down to 640×280; test mode gains `autoBreather` and `offerScreen`.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4.2, Vite 8, Vitest 5; no new dependencies

**Storage**: none new (the setting lives in the run state only, FR-006)

**Testing**: Vitest for the core (equivalence, hash, guard), the layout helper at four sizes and the snapshot shape; Web QA per [quickstart.md](./quickstart.md), reaching offers by walking in real time

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: no per-frame cost: auto-pick runs once per level-up; one checkbox object on the offer screen

**Constraints**: deterministic core (no new math, plain data, input commands only); strings in `src/ui/text.ts`; layout from a pure helper; no rule depends on screen size

**Scale/Scope**: `src/core/{types,offers,run}.ts`, `src/ui/{offerLayout,text}.ts`, `src/scenes/{OfferPanel,GameScene}.ts`, `src/debug/api.ts`, tests, README.md and CLAUDE.md (debug API and controls lines)

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **One settle function** (R1): `settleOffers(state, player)` in `src/core/offers.ts` draws each owed offer and, for an auto player, applies a Breather-alone one at once; `drawOffers` and `applyChoices` both use it, covering several levels in one tick and offers owed after the enabling choice.
2. **`upgrade` in one place** (R2): `autoPick` records it; dropping the extra sound later is one line.
3. **Request in the command** (R3): `InputCommand.autoBreather?: true`, honoured only with the Breather choice of a Breather-alone offer, set before the owed offers are settled.
4. **One guard test for unreachable cases** (R4).
5. **Breather screen layout** (R5): `breatherScreen(width, height)` stacks title, card (≥ 96 px so the name and description stay inside), a 44 px checkbox row as wide as the card, and the hint, with 8 px gaps; 254 px tall at 640×280.
6. **Checkbox input** (R6): press must start on the checkbox once the offer is ready and lift inside it; a cancelled touch does nothing; B on key down after the same delay; ticked state is view state reset per offer.
7. **Test mode** (R7): `players[i].autoBreather`, top-level `offerScreen`; `step()` code unchanged.
8. **Acceptance by walking** (R8): quickstart reaches offers in real time, polls snapshots for SC-002.
9. **Reset per run** (R9): `createRun` sets false; Restart and Change hero already create a run.
10. **Pinned hashes** (R10): `tests/core/bench.test.ts` `PINNED` is re-pinned for the new player key; no balance number changes, so no `pnpm balance` table is needed.

### Spec review notes (PR #95)

The Code Reviewer's notes on [PR #95](https://github.com/dudusotero/blocky-survivors/pull/95#pullrequestreview-6271798397), each verified against `main` (338cfb4):

1. **Step vs walking** (r4865826389, fixed in the spec): confirmed, `step()` sends `emptyCommands()` (`GameScene.ts:706-711`). The quickstart walks in real time and polls snapshots (R8).
2. **Unreachable cases** (r4865826412): confirmed, the setting turns on only from a Breather-alone offer (R3) and `giveItem` never removes an item. One guard test covers both clauses SC-004 names (R4, task T004).
3. **Card text at 640×280** (r4865826419): confirmed, the card's description starts at +64 (`offerLayout.ts` `CARD_PADDING` 14 + `DESCRIPTION_TOP` 50), so `CARD_MIN_HEIGHT` 56 would clip it. The helper keeps the card ≥ 96 and budgets the checkbox with 8 px gaps; the unit test checks `offerCardParts(card).description.height ≥ 18` (R5).
4. **Press-and-lift** (r4865826424): confirmed, cards act only on a press started on a ready offer and lifted over the same card, never on a cancelled touch (`GameScene.ts:964-998`). The checkbox uses the same rule (R6).
5. **Extra upgrade sound** (r4865826437): confirmed, `upgrade` and `levelUp` map to two sound keys (`src/audio/select.ts:25-26`). Kept as specified, recorded only in `autoPick` (R2).

### Analysis fixes (`/speckit-analyze`)

- HIGH (inconsistency): tasks.md said no test pins hash values, but `tests/core/bench.test.ts` pins `PINNED` start and after-600 hashes per hero; the new player key changes them. T002 now re-pins them with the reason in the comment (R10).
- MEDIUM (underspecified): T006 now says when to compare at a level-up tick (after the by-hand run's decision step), as the spec's equivalence assumption describes.
- MEDIUM (coverage): T001 now updates hand-built player objects in tests (for example `tests/debug/api.test.ts`) for typecheck.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One checkbox on an existing screen, no new screen, option menu, storage or dependency. |
| II. Original content | PASS | Only new strings ("Auto-pick Breather from now on", "B"); no art or sound added. |
| III. Deterministic core | PASS | Rule in `src/core/offers.ts`, plain boolean in the player, request in the input command, no new math or draws; equivalence and hash unit tests. |
| IV. Spec-driven factory | PASS | Issue #72, spec merged (#95); plan, tasks and one slice follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests for core and layout; the slice is `ui` with Web QA per quickstart.md at 1280×720, 390×844 and 640×280. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario plus core unit tests; the unreachable cases get one guard test; no tests for hypothetical timing. |
| VII. Desktop and touch | PASS | B and click on desktop, tap on touch, 44 px target, fits down to 640×280. |

Post-design re-check: PASS, no violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/014-auto-pick-breather/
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
src/core/types.ts        # Player.autoBreather, InputCommand.autoBreather
src/core/offers.ts       # isBreatherAlone, autoPick, settleOffers; drawOffers and applyChoices use them
src/core/run.ts          # createRun: autoBreather false
src/ui/text.ts           # checkbox label and key
src/ui/offerLayout.ts    # breatherScreen helper and constants
src/scenes/OfferPanel.ts # checkbox objects, Breather-alone layout
src/scenes/GameScene.ts  # B key, checkbox press-and-lift, autoTicked, request in choose(), offerScreen()
src/debug/api.ts         # autoBreather, offerScreen, step() doc
tests/core/autoBreather.test.ts   # new
tests/core/run.test.ts            # createRun default
tests/ui/offerLayout.test.ts      # breatherScreen at four sizes
tests/debug/api.test.ts           # snapshot fields
```

**Structure Decision**: the existing single-project layout; no new directory.

## Complexity Tracking

No violations.
