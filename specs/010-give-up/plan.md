# Implementation Plan: Give up from the pause screen

**Branch**: `010-plan` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/010-give-up/spec.md` (GitHub issue #62, also fixing #50), building on `specs/001-core-loop/` to `specs/009-build-slots/`

## Summary

The pause screen gains a Give up button and the Q key, which open a confirmation ("Give up this run?", Give up / Back, Back highlighted, 0.5 s input delay). Confirming sends the local player's give-up request into the core as part of its input command; `stepRun` handles it as a decision step before the level-up offer branch, ends the run without advancing the tick, clears any pending offer and records `endReason: 'gaveUp'` and the usual `gameOver` event. The results screen is unchanged except its heading ("You gave up"), so the best time and the game-over sound work as after a death. The pause layout is redone for three buttons and keeps its hint (and the confirmation's text) off the hero square at the four Web QA sizes, which fixes #50. Test mode reports the end reason and the pause/confirmation layout.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: unchanged (`blocky-survivors.best`, written by the existing `recordRun` path for any over run)

**Testing**: Vitest unit tests for the core give-up step, the pause and confirmation layouts, the confirmation key mapping, `heroScreenRect` and the snapshot; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: no per-frame cost: the confirmation is a few static objects shown while the run is paused

**Constraints**: the give-up enters only as an input command (constitution III); `src/core/` keeps its deterministic-math rules; every string in `src/ui/text.ts`; layouts are pure helpers in `src/ui/` (and `heroScreenRect` in `src/render/view.ts`) with no rule depending on screen size in the core

**Scale/Scope**: changes in `src/core/{types,run}.ts`, `src/ui/{pauseLayout,optionsLayout,text}.ts`, `src/render/view.ts`, `src/scenes/GameScene.ts`, `src/debug/api.ts`; new `src/ui/giveUpInput.ts`, `src/scenes/GiveUpPanel.ts`; tests in `tests/{core,ui,render,debug}`; CLAUDE.md debug section

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Command** (R1): `InputCommand.giveUp?: true`, sent only for the local player in one decision step on confirm.
2. **Step order** (R2): `stepRun` checks `phase === 'over'` first, then the give-up (every player's command has `giveUp`), then the offer branch, then the tick. The give-up step clears every pending offer, sets `phase = 'over'`, `endReason = 'gaveUp'`, records `gameOver`, leaves the tick and everything else unchanged.
3. **End reason** (R3): `RunState.endReason: 'died' | 'gaveUp' | null`, in the hash; deaths set `'died'`.
4. **Results** (R4): heading from `endReason`; best time, sound, buttons and delays unchanged.
5. **Pause layout** (R5, R6): three buttons (one row when 512 px fit, else Options/Mute then Give up; in the short-landscape side frame Give up goes top right, left of the pause button); `pauseLayout` takes the hero's screen rectangle and accepts a centred arrangement only when the hint is clear of it, so 640×280 uses the side frame (#50).
6. **Confirmation** (R7, R8, R11): same frame as the pause screen (centred, or the left half when the centred text would cover the hero); a pure key mapping (`giveUpInput.ts`); a `GiveUpPanel` class for its objects; 0.5 s delay on every input, press-and-lift on the same button, taps outside do nothing, delay restarts after a hidden page.
7. **Snapshot** (R10): `run.endReason` and top-level `pause` (screen, rectangles of label/heading, hint, buttons, list, hero, highlight).

### Spec review notes (PR #64)

The Code Reviewer's seven non-blocking notes on [PR #64](https://github.com/dudusotero/blocky-survivors/pull/64#pullrequestreview-6263295584), each checked against `main` and resolved:

1. **`stepRun` runs the offer branch before the over check** (`src/core/run.ts:122-126`): confirmed. The over check moves to the top and the give-up is handled before `applyChoices`; the give-up step sets every `offer` to `null`. Unit tests: give-up with an offer pending ends the run with `offer === null`, and a later `choice` changes nothing (R2; tasks T003, T004).
2. **SC-001's Q on a level-up offer in test mode**: confirmed: with a `step()`-paused offer, any key calls `resume()` (`GameScene.ts:507-509`). Kept as is (test-mode-only); quickstart B1.5 calls `resume()` before pressing Q (R8).
3. **"No two overlapping" vs the hero square, and the HUD**: the contract and quickstart B4 set the hero rectangle aside; the unit tests also keep every pause element clear of the HUD rectangles (health, experience, level, pause button, timer), which the snapshot does not report (R5).
4. **6-weapon case of FR-006 only checkable by unit tests**: the layout tests cover the pause screen and the confirmation at the four sizes with builds 1 + 0 and 6 + 6, for every hero's rectangle (R12; task T009).
5. **Spec 005's event rule**: the give-up step is a new decision step that records `gameOver`; its sound plays once the run is over, not while paused. Recorded in R4 rather than amending spec 005 (wording only, constitution VI).
6. **0.5 s delay also blocks Back; O on the confirmation**: the delay stays on every input as FR-002 states; O (and Q) do nothing on the confirmation (R8; task T010).
7. **QA tip for 0:10**: quickstart B3 uses `?invulnerable=1` so `step()` is never stopped by a level-up.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One button, one confirmation, one key; no new screen beyond the confirmation the spec requires; no dependency. |
| II. Original content | PASS | Text and layout are the game's own. |
| III. Deterministic core | PASS | Give-up is a per-player input command; `endReason` is plain data in the hash; no rule depends on screen size; layouts stay in `src/ui/` and `src/render/`. |
| IV. Spec-driven factory | PASS | Issue #62 (and #50), spec merged in #64; plan → tasks → implement; no deploy change. |
| V. Proof of Done | PASS | Unit tests for the core and layouts; Web QA per quickstart at 1280×720, 390×844, 844×390 and 640×280 (`ui`). |
| VI. Proportionate rigor | PASS | Core unit tests, one check per acceptance scenario, layout tests at the spec's sizes; no timing tests; multi-player give-up left under Later. |
| VII. Desktop and touch | PASS | Q/Y/N and arrows on desktop, 56 px buttons by touch and mouse, portrait and landscape and the short landscape size. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/010-give-up/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (CI and Web QA guide)
├── contracts/
│   └── debug-api.md     # run.endReason, snapshot().pause
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/
├── types.ts       # InputCommand.giveUp, RunState.endReason
└── run.ts         # createRun endReason null; stepRun order and give-up step; death sets 'died'
src/render/view.ts # heroScreenRect
src/ui/
├── text.ts        # giveUp, giveUpHeading, giveUpHint, gaveUp, resumeHint naming Q
├── optionsLayout.ts  # pauseButtons with Give up
├── pauseLayout.ts # pauseLayout with Give up and the hero rule; giveUpLayout
└── giveUpInput.ts # NEW: confirmation key → action
src/scenes/
├── GiveUpPanel.ts # NEW: the confirmation's objects, layout and highlight
└── GameScene.ts   # Give up button, Q, confirmation routing, give-up step, results heading, pauseView
src/debug/api.ts   # run.endReason, pause snapshot
tests/core, tests/ui, tests/render, tests/debug
CLAUDE.md          # debug section: endReason, pause, contract link
```

**Structure Decision**: single project as in earlier features; one new pure helper in `src/ui/` and one view class in `src/scenes/`.

## Slices

Two slices (`ui`): slice 1 (PR #67) delivered the core give-up step, `RunState.endReason`, `InputCommand.giveUp`, the confirmation key mapping and these plan docs; slice 2 delivers the strings, the layouts, the confirmation panel, the scene wiring, the snapshot fields and the CLAUDE.md update. Tasks are grouped so the core and layout work can run in parallel before the scene wiring.

## Verification

- Unit: SC-005 core cases, layouts at the four sizes with 1 + 0 and 6 + 6, key mapping, snapshot fields.
- Web QA: [quickstart.md](./quickstart.md) B1 to B5.

## Complexity Tracking

None.
