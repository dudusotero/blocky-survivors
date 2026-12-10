---
description: "Task list for touch joystick on either side"
---

# Tasks: Touch joystick on either side

**Input**: Design documents from `specs/016-joystick-either-side/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: MVP rigor (constitution VI). Unit tests for the joystick adapter (SC-001) and the snapshot field; the existing determinism, hash and bench tests pass unchanged (SC-006). Each acceptance scenario is checked once by Web QA per [quickstart.md](./quickstart.md), with CDP `Input.dispatchTouchEvent` for held drags and the second finger (research.md R8). No tests for cases under Later or for hypothetical timing.

**Organization**: one slice, one PR (11 tasks, label `ui`). Tasks marked **⚠ high-risk** touch the input handling; input is a Risk: high area for this project (plan.md Technical Context).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 steer with the right thumb, US2 the pause button still pauses, US3 nothing changes on desktop)

---

## Phase 1: Foundational — the adapter rule (blocking)

**Goal**: the touch adapter takes a touch anywhere; the scene's only call site follows.

- [x] T001 ⚠ high-risk (input) In src/input/joystick.ts change `press(pointer, screenWidth)` to `press(pointer)`, removing the `pointer.x >= screenWidth / 2` check and the parameter; keep the `wasTouch` and one-steering-touch checks; rewrite the class comment (line 15) and the `press` comment (line 36) to say a touch anywhere on the screen (data-model.md `TouchJoystick.press`, research.md R1, FR-001, FR-004)
- [x] T002 ⚠ high-risk (input) In src/scenes/GameScene.ts call `this.joystick.press(pointer)` in `onPointerDown` (today `GameScene.ts:1085`), leaving the order of the results, confirmation, pause screen, offer and pause button checks before it unchanged (research.md R2, R3, FR-002, FR-005)

**Checkpoint**: `pnpm typecheck` passes; `pnpm test` fails only at tests/input/joystick.test.ts:36 (the right-half rejection), fixed in T003.

---

## Phase 2: User Story 1 — steer with the right thumb (P1)

**Goal**: a touch on either half steers; a second touch never takes over; Web QA can see the joystick.

**Independent Test**: tests/input/joystick.test.ts, tests/debug/api.test.ts; quickstart.md checks 1 to 3.

- [x] T003 [P] [US1] In tests/input/joystick.test.ts drop the `WIDTH` argument from every `press` call; retitle the first test (line 11) to "appears under a touch on either half…" and the test at line 33 to "never reacts to the mouse, anywhere on the screen"; replace the right-half rejection at line 36 with SC-001's cases on a 390 px screen: touches at x = 300 and x = 389 are taken with `originX`, `originY` under them, a touch at x = 100 still is, and a mouse pointer (`wasTouch: false`) at x = 100, 300 and 389 never is (US1 AS1, AS2, US3 AS1)
- [x] T004 [P] [US1] In tests/input/joystick.test.ts extend "follows only the touch that opened it" for SC-001 and US1 AS3: with a first touch at x = 300 steering and dragged, a second touch at x = 100 is not taken, and its move and release leave `originX`, `originY`, `knobX`, `knobY` and `command()` exactly as before
- [x] T005 ⚠ high-risk (input) [US1] In src/scenes/GameScene.ts add a private `joystickShown()` (`joystick.active && !paused && state.phase !== 'over' && shownOffer === null`), use it in `draw` for the base and knob visibility instead of the inline `steering` (today `GameScene.ts:1614`), and add `joystickView(): JoystickSnapshot | null` to `GameSession` and `GameScene` returning `{ baseX: originX, baseY: originY, knobX, knobY }` while `joystickShown()` and null otherwise (data-model.md `JoystickSnapshot.baseX`, `JoystickSnapshot.baseY`, `JoystickSnapshot.knobX`, `JoystickSnapshot.knobY`; research.md R4, R5; FR-006)
- [x] T006 [US1] In src/debug/api.ts add the `JoystickSnapshot` interface (doc: centres in CSS px, not a `Rect`) and `DebugSnapshot.joystick`, filled from `session.joystickView()` only while scene `game` is on top and frozen; in tests/debug/api.test.ts add `joystickView` to the fake session and test that `joystick` is null off scene `game` and when the session reports none, and the session's frozen values otherwise (contracts/debug-api.md, FR-006)

**Checkpoint**: `pnpm lint`, `pnpm typecheck` and `pnpm test` pass; a touch on either half steers in `pnpm dev`.

---

## Phase 3: User Story 2 — the pause button still pauses (P1)

**Goal**: the pause button stays the one touch control of a running screen, also for a second finger. No new logic (research.md R2, R3); only the comments that describe the old layout change.

**Independent Test**: quickstart.md check 4 (SC-004).

- [x] T007 [P] [US2] Rewrite the HUD comments that say the pause button sits "out of the joystick's half" in src/ui/hudLayout.ts (line 51) and src/scenes/GameScene.ts (lines 1834-1835): the pause button is the only touch control of a running screen, and a touch anywhere else steers (research.md R6)

**Checkpoint**: grep finds no "joystick's half" in src/ and no joystick comment or test title that says "left half" or "right half" (the "left half" comments at src/ui/hudLayout.ts:103 and src/scenes/GameScene.ts:1602 describe the give-up confirmation's layout and stay).

---

## Phase 4: User Story 3 — nothing changes on desktop (P2)

**Goal**: a mouse never shows the joystick. Covered by the adapter's `wasTouch` check, unit-tested in T003; no code task.

**Independent Test**: quickstart.md check 5 (SC-005).

---

## Phase 5: Polish

- [x] T008 [P] In README.md replace the Controls line "touch the left half of the screen and drag" with "touch anywhere on the screen and drag; a virtual joystick appears under your thumb and hides when you let go" (FR-007, SC-006)
- [x] T009 [P] In CLAUDE.md's `?debug=1` paragraph add `joystick` (the touch joystick as drawn: base and knob centres in CSS px as `baseX`, `baseY`, `knobX`, `knobY`, only while it is drawn and scene `game` is on top) and append `specs/016-joystick-either-side/contracts/debug-api.md` to the contract list (research.md R6)
- [x] T010 [P] In README.md's Roadmap move "Steering with a touch on either side of the screen…" ([#102]) from Next to the end of Done as "Steering with a touch anywhere on the screen, with either thumb." and renumber Next starting with #77 (research.md R7)
- [x] T011 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` (the determinism, hash and bench tests pass unchanged and no file in src/core/ changed, FR-008, SC-006), `pnpm build`, then quickstart.md checks 1 to 6 against `pnpm preview` once as a smoke check before handing the PR to Web QA, with the evidence quickstart.md lists

---

## Dependencies

- T001 → T002 (signature change; typecheck needs both).
- T003 and T004 need T001 (one file, one author; write them together).
- T005 needs T002; T006 needs T005 (`GameSession.joystickView`).
- T007, T008, T009, T010 depend on nothing and can run any time.
- T011 last.

## Parallel examples

- After T001: T003 and T004 (tests/input) alongside T002 and T005 (GameScene.ts, one after the other).
- Any time: T007, T008, T009 and T010 (comments and docs); T008 and T010 touch README.md both, so do them one after the other.

## Slices

One slice, one PR, all 11 tasks (T001–T011), label `ui`, Risk: high (input). The feature is too small to split into slices of about 6 tasks: the adapter change alone (T001–T004) would change what a player can play without the snapshot field Web QA needs to check it, and the docs (T008–T010) must ship with the rule they describe. The last slice is this slice, so it carries the README Controls line and the Roadmap move.

## High-risk tasks

| Task | Area | Why |
|---|---|---|
| T001 | input | Widens where steering starts; must keep the mouse out (FR-004) and the one-steering-touch rule (FR-003). |
| T002 | input | The only call site; the order of the pause button and overlay checks before the joystick is what keeps FR-002 and FR-005. |
| T005 | input, drawing | Replaces the visibility rule the joystick is drawn with; the snapshot and the screen must agree. |

## Implementation strategy

MVP is the whole feature (US1 and US2 are both P1 and US2 has no code of its own): Phase 1 and the US1 tests first, then the snapshot field, then comments and docs, then the smoke check. Commit after each phase.
