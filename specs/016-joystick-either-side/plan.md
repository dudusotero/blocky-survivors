# Implementation Plan: Touch joystick on either side

**Branch**: `016-joystick-either-side` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/016-joystick-either-side/spec.md` (GitHub issue #102), changing the touch joystick of spec 001 (FR-002) and keeping the touch handling of specs 001, 002, 009, 010 and 014

## Summary

The touch joystick may start anywhere on the screen during a running run. The only rule that changes is one condition in `TouchJoystick.press` (`src/input/joystick.ts`), which today rejects a touch at `x >= screenWidth / 2`; it is dropped together with the now unused `screenWidth` parameter. `GameScene.onPointerDown` already routes a press to the results screen, the give-up confirmation, the pause screen, the offer screen and the pause button before the joystick, and `activePointers: 2` (`src/main.ts:53`) already lets a second finger tap the pause button while a thumb steers, so FR-002 to FR-005 hold with no new scene logic. Test mode gains a top-level `snapshot().joystick` (`{ baseX, baseY, knobX, knobY }` or null) built from the same visibility rule the scene draws with. The left-half wording leaves the README Controls line, the adapter and HUD comments, and the repo guide gains the new snapshot field. No core rule, input command or run state changes (FR-008).

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4.2, Vite 8, Vitest 5; no new dependencies

**Storage**: none

**Testing**: Vitest for the joystick adapter (SC-001) and the snapshot field (`tests/debug/api.test.ts`); the existing determinism and hash tests unchanged (SC-006); Web QA per [quickstart.md](./quickstart.md) with CDP `Input.dispatchTouchEvent` for held drags and the second finger

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: no per-frame cost added: one fewer comparison per press; the snapshot field is read only in test mode

**Constraints**: input adapter and scene only (FR-008); joystick radius 64 and dead zone 8 unchanged; pause button place and size unchanged

**Scale/Scope**: `src/input/joystick.ts`, `src/scenes/GameScene.ts`, `src/ui/hudLayout.ts` (comment only), `src/debug/api.ts`, `tests/input/joystick.test.ts`, `tests/debug/api.test.ts`, `README.md`, `CLAUDE.md`

**Risk**: high. Input is a high-risk area for this project: a mistake here makes the game unplayable on phones (no steering, or no way to pause), and it is only visible on a real touch device or with CDP touch events, not with Playwright's mouse or `page.touchscreen.tap`.

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Drop the half check in the adapter** (R1): `press(pointer)` takes any touch pointer when no other touch steers; the `screenWidth` parameter goes, and the one call site (`GameScene.ts:1085`) follows. The mouse check (`wasTouch`) and the one-steering-touch rule stay in the adapter, unit-tested.
2. **Scene routing unchanged** (R2): the existing order in `onPointerDown` (results, confirmation, pause screen, offer, pause button, joystick) already gives FR-002 and FR-005; no new exclusion zone is needed because the pause button is the only touch control of a running screen.
3. **Second finger pauses** (R3): already works with `activePointers: 2`; `pause()` calls `joystick.reset()`. Kept as is and checked by Web QA (SC-004).
4. **Snapshot field `baseX/baseY`** (R4): the spec's FR-006 names the base centre `x, y`; every other `x, y` in the snapshot is a `Rect` top-left corner (`src/debug/api.ts`, `Rect`), so the field is `{ baseX, baseY, knobX, knobY }` (centres, CSS px), as the Code Reviewer asked on PR #106. SC-002's "`x`, `y` within 1 px" reads `baseX`, `baseY`.
5. **One visibility rule** (R5): a private `joystickShown()` in `GameScene` (`joystick.active && !paused && phase !== 'over' && shownOffer === null`) drives both the drawn base and knob (today's inline `steering` at `GameScene.ts:1614`) and `joystickView()` on `GameSession`, so the snapshot cannot disagree with the screen.
6. **Wording outside specs** (R6): `README.md:22` (Controls), `src/input/joystick.ts:15,36`, `src/ui/hudLayout.ts:51`, `src/scenes/GameScene.ts:1834-1835` comments, the `tests/input/joystick.test.ts:11` title and the assertion at `:36` that flips; `CLAUDE.md`'s `snapshot()` paragraph names `joystick` and adds this spec's contract to the list.
7. **Roadmap** (R7): the last slice moves #102 from Next to Done in the README Roadmap and renumbers Next.
8. **Web QA touch** (R8): Playwright's `page.touchscreen` only taps; held drags and a second finger use a CDP session and `Input.dispatchTouchEvent` (`touchStart`, `touchMove`, `touchEnd` with explicit `touchPoints` ids) in Chromium.

### Review notes (PR #106 and PR #107)

From the Code Reviewer on [PR #106](https://github.com/dudusotero/blocky-survivors/pull/106#pullrequestreview-6272949782) and the review of PR #107, each verified against `main` (27b1f82):

1. **Snapshot names** (spec.md:93): confirmed, `Rect` has a top-left origin (`src/debug/api.ts`, "A rectangle in CSS px with a top-left origin"). Decision 4.
2. **CLAUDE.md and the test that flips** (spec.md:18): confirmed, `CLAUDE.md:70` lists the snapshot fields and `tests/input/joystick.test.ts:36` asserts a touch at `WIDTH / 2` is rejected. Tasks T003, T009.
3. **Left-half wording** (PR #107): confirmed at `README.md:22`, `src/input/joystick.ts:15,36`, `src/ui/hudLayout.ts:51` and `src/scenes/GameScene.ts:1834-1835` ("the joystick's half"). Decision 6.
4. **CDP touch for Web QA** (spec.md:104): confirmed, Decision 8 and [quickstart.md](./quickstart.md).
5. **Constitution VII**: v1.0.1 (PR #107, merged by the owner) reads "under the thumb, anywhere on the screen"; the spec's precondition for the Constitution Check is met.

### Analysis fixes (`/speckit-analyze`)

No CRITICAL or HIGH findings. Fixed anyway:

- MEDIUM (inconsistency): the T007 checkpoint no longer greps every "left half", since `src/ui/hudLayout.ts:103` and `src/scenes/GameScene.ts:1602` describe the give-up confirmation, not the joystick.
- MEDIUM (underspecified): T003 also retitles the test at `tests/input/joystick.test.ts:33`.
- MEDIUM (underspecified): the quickstart's CDP snippet lifts one finger with a `touchMove` that leaves it out; `touchEnd` carries no touch points.

Left as is: the spec's FR-006 and SC-002 call the base `x`, `y`; this plan names them `baseX`, `baseY` (Decision 4), and the spec wording can follow in the next PR that touches spec.md.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Removes a rule; no new screen, setting or dependency. |
| II. Original content | PASS | Only the README Controls wording changes; no new player-facing string, art or sound. |
| III. Deterministic core | PASS | Nothing in `src/core/` changes; input commands and run state are the same, so hashes are unchanged (FR-008, SC-006). The snapshot field is view data, not run state. |
| IV. Spec-driven factory | PASS | Issue #102, spec merged (#106), constitution amended by the owner (#107); plan, tasks and slices follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests for the adapter and the snapshot field; the slice is `ui` with Web QA at 1280×720 and 390×844 plus 844×390 per quickstart.md. |
| VI. Proportionate rigor | PASS | SC-001 unit tests and one Web QA check per acceptance scenario; no tests for timing that cannot happen. |
| VII. Desktop and touch | PASS | v1.0.1: joystick "under the thumb, anywhere on the screen", only on touch (FR-004); portrait and landscape checked (SC-002, SC-003). |

Post-design re-check: PASS, no violations; Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/016-joystick-either-side/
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
src/input/joystick.ts         # press(pointer): no half check, no screenWidth; doc comments
src/scenes/GameScene.ts       # press call site, joystickShown(), joystickView(), HUD comment
src/ui/hudLayout.ts           # comment only ("out of the joystick's half")
src/debug/api.ts              # JoystickSnapshot, DebugSnapshot.joystick, GameSession.joystickView use
tests/input/joystick.test.ts  # SC-001: right half, x = 389, left half, mouse, second touch
tests/debug/api.test.ts       # joystick field: null off scene game, frozen values while shown
README.md                     # Controls line; Roadmap #102 to Done (last slice)
CLAUDE.md                     # snapshot() paragraph: joystick field and contract link
```

**Structure Decision**: the existing single-project layout; no new directory.

## Complexity Tracking

No violations.
