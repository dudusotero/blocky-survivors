# Tasks: Give up from the pause screen

**Input**: Design documents from `specs/010-give-up/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md))

**Tests**: proportionate rigor (constitution VI): unit tests for the core rule, the layouts and the key mapping; each acceptance scenario is checked once, by a unit test where it is pure logic and by Web QA (quickstart.md) otherwise. No timing tests.

**Format**: `- [ ] T### [P?] [Story?] Description with file path`. [P] = can run in parallel with the other [P] tasks of its phase (different files, no dependency on an unfinished task).

## Phase 1: Setup (shared strings)

- [x] T001 [P] Add `giveUp` ("Give up"), `giveUpHeading` ("Give up this run?"), `giveUpHint` ("Y to give up · N or Esc to go back") and `gaveUp` ("You gave up") to `TEXT`, and change `resumeHint` to "Press P, Esc, Enter or Space, or tap to resume · O options · M mute · Q give up" (FR-001, FR-002, FR-003, FR-007) in src/ui/text.ts; extend the `resumeHint` assertions with `Q give up` and assert the four new strings in tests/ui/text.test.ts

## Phase 2: Foundational (core rule, layouts, key mapping; blocks every story)

Core (determinism of `src/core`, high risk):

- [x] T002 [P] Add `giveUp?: true` to `InputCommand` (data-model.md `InputCommand.giveUp`) and `endReason: 'died' | 'gaveUp' | null` to `RunState` (data-model.md `RunState.endReason`, declared right after `phase`) in src/core/types.ts
- [x] T003 In src/core/run.ts: `createRun` sets `endReason: null` right after `phase` in the literal; `stepRun` follows the step order of data-model.md "Step order" (research.md R2): over check first; then, when every player's command has `giveUp: true`, the give-up decision step (`events = []`, every `offer = null`, `phase = 'over'`, `endReason = 'gaveUp'`, `recordEvent(state, 'gameOver', -1)`, return true; tick and every other field unchanged); then the existing offer branch; the death branch also sets `endReason = 'died'`. Update the doc comment of `stepRun` (depends on T002)
- [x] T004 [P] Unit tests for SC-005 in tests/core/giveUp.test.ts (new): a give-up request ends a one-player run in that step with tick, player positions, enemies (ids and positions), health, kills and level unchanged, `phase === 'over'`, `endReason === 'gaveUp'` and events exactly one `gameOver`; the same with a level-up offer pending (reach one with a scripted run from tests/core/scripts.ts, or set `offer` and `offersOwed` on the state directly), after which `offer === null`; a later command with `choice: 0` returns false and changes nothing (same hash); a second give-up on the over run returns false; a run that dies has `endReason === 'died'`; a fresh run and a running run have `null`. Add `endReason: null` to the `createRun` expectation in tests/core/run.test.ts (depends on T003)
- [x] T005 [P] In tests/core/determinism.test.ts add a case: same seed, heroes and commands with a give-up request at a fixed tick, played twice, give the same `hashState` (SC-005) (depends on T003)

Layouts (pure, `src/ui` and `src/render`):

- [x] T006 [P] Add `heroScreenRect(width, height, half): ButtonRect` (research.md R6) in src/render/view.ts with a test per Web QA size (1280×720, 390×844, 844×390, 640×280) for Brick in tests/render/view.test.ts
- [x] T007 `pauseButtons` returns `{ options, mute, giveUp }`: one row of three when 512 px fit the free width, else Options/Mute as today and Give up centred on the next row (research.md R5) in src/ui/optionsLayout.ts; update tests/ui/optionsLayout.test.ts (three buttons on screen, apart, at least 44 × 44, one row at 1280×720 and 844×390, two rows at 390×844)
- [x] T008 In src/ui/pauseLayout.ts: `PauseLayout.buttons` gains `giveUp`; `pauseLayout(width, height, hintHeight, weapons, passives, hero)` places Give up per research.md R5 (top right of the right half in the side frame, `HUD_MARGIN` left of the pause button, list under the timer as today), accepts the one- and two-column arrangements only when the hint box is clear of `hero`, and the overflow fallback prefers the side frame when the centred hint would cover the hero; add `giveUpLayout(width, height, measure, hero)` returning data-model.md "Pause layout" `GiveUpLayout` (research.md R7: centred frame, or the left-half frame when the heading or hint would cover the hero; heading 32 px, or 24 px when wider than the frame) (depends on T007)
- [x] T009 Layout tests in tests/ui/pauseLayout.test.ts (research.md R12, reviewer notes 3 and 4): hint estimate 610 px; at 1280×720, 390×844, 844×390 and 640×280, with builds 1 + 0 and 6 + 6 and each hero's `heroScreenRect`: pause and confirmation boxes inside the screen, no two of label/heading, hint, buttons and list rows overlapping (hero aside), buttons ≥ 44 × 44, list font ≥ 12, hint (and confirmation heading) clear of the hero rectangle, everything clear of the HUD pause button, timer, level, health and experience bars; 640×280 with the starting build no longer uses `oneColumn` (#50); keep the existing extra sizes' on-screen checks (depends on T006, T008)

Confirmation keys (pure):

- [x] T010 [P] Create src/ui/giveUpInput.ts with `giveUpKey(key, highlight)` mapping key names to `giveUp` / `back` / `highlight` / `none` per research.md R8 (Y; N, Escape, P; Left, Up, A → Give up; Right, Down, D → Back; Enter and Space follow the highlight; O, Q and others → none), and tests/ui/giveUpInput.test.ts covering each key of FR-002 and both highlights

**Checkpoint**: `pnpm test` and `pnpm typecheck` pass; nothing is visible yet (GameScene passes the hero rect and ignores the third button until US1).

## Phase 3: User Story 1 — Give up with the keyboard (P1) 🎯 MVP

**Goal**: P, Q, Y ends the run on the results screen titled "You gave up". **Independent test**: quickstart.md B1 (SC-001).

- [x] T011 [P] [US1] Create src/scenes/GiveUpPanel.ts (like OfferPanel): heading, hint, Give up and Back buttons with labels from `TEXT`, `layout(width, height, hero)` from `giveUpLayout`, `show()` (highlight Back), `hide()`, `setHighlight()`, `rects` and drawn bounds for the snapshot; colours from `UI_COLORS`, highlight as the results screen's
- [x] T012 [US1] In src/scenes/GameScene.ts draw and place the pause screen's Give up button and label (from `pauseLayout(..., heroScreenRect(width, height, HERO_STATS[hero].half))`, pause overlay container), create the `GiveUpPanel`, add the view state of data-model.md "Pause view" (`confirm` shown flag, `shownAt`, highlight), make `pauseScreenShown()` false while the confirmation is shown, hide the pause overlay while it is (depends on T008, T011)
- [x] T013 [US1] In src/scenes/GameScene.ts key routing (input, high risk): Q on the pause screen opens the confirmation; while it is shown every key goes to `giveUpKey` and is dropped before `CONFIRM_INPUT_DELAY_MS = 500`; `back` returns to the pause screen; `giveUp` runs the give-up step; Q does nothing elsewhere; `onHidden` clears `shownAt` and the update loop sets it again once visible (as for the offer); `layout()` relays the confirmation out and keeps the highlight; `resume()` closes the confirmation (depends on T010, T012)
- [x] T014 [US1] In src/scenes/GameScene.ts the give-up step (game loop, high risk): `stepRun(state, localCommands({ ...EMPTY_COMMAND, giveUp: true }))`, `gameSound.playEvents(state.events)`, hide the confirmation; the results heading reads `TEXT.gaveUp` when `state.endReason === 'gaveUp'`, else `TEXT.gameOver` (set when the results screen appears) (depends on T003, T013)
- [x] T015 [P] [US1] In src/debug/api.ts add `run.endReason` and top-level `pause: PauseSnapshot | null` per contracts/debug-api.md, read through a new `GameSession.pauseView()`; tests in tests/debug/api.test.ts (fake session returning a pause view and an over run with `endReason: 'gaveUp'`; `pause` null on other screens) (depends on T002)
- [x] T016 [US1] Implement `pauseView()` in src/scenes/GameScene.ts: screen, size, drawn bounds of the Paused label or heading and of the hint, button rectangles with names, the list panel bounds (null on the confirmation), `heroScreenRect`, highlight; null unless the pause screen or the confirmation is shown (depends on T012, T015)

**Checkpoint**: quickstart B1 passes at 1280×720.

## Phase 4: User Story 2 — Give up by touch or mouse (P1)

**Goal**: the same by taps and clicks. **Independent test**: quickstart.md B2 (SC-002).

- [x] T017 [US2] In src/scenes/GameScene.ts pointer routing (input, high risk): `pausePress.target` gains `'giveUp'` (lifted over Give up opens the confirmation; a tap elsewhere still resumes); on the confirmation a press counts only when ready and started on Give up or Back and acts when the same pointer is lifted over the same button; a press or tap anywhere else does nothing; presses are dropped on resize and on a hidden page (research.md R8, R9) (depends on T013, T014)

**Checkpoint**: quickstart B2 passes at 390×844, 844×390 and 1280×720 with the mouse.

## Phase 5: User Story 3 — A given-up run still counts (P2)

**Goal**: best time saved after giving up. **Independent test**: quickstart.md B3 (SC-003).

- [x] T018 [US3] Check that `drawResults` in src/scenes/GameScene.ts records every over run through `recordRun` with no condition on the end reason (research.md R4); change nothing in src/save/bestTimes.ts. Only if a condition is found, remove it (depends on T014)

## Phase 6: Polish and verification

- [x] T019 [P] Update CLAUDE.md "Debug and test mode": snapshot `run.endReason` and `pause`, and add `specs/010-give-up/contracts/debug-api.md` to the contract list
- [x] T020 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` (quickstart A)
- [ ] T021 Web QA on the production build: quickstart.md B1 to B5, including the layout checks at 640×280 (SC-004, #50)

## Dependencies

- T001, T002, T006, T007, T010 start at once. T003 ← T002; T004, T005 ← T003; T008 ← T007; T009 ← T006, T008.
- US1: T011 at any time; T012 ← T008, T011; T013 ← T010, T012; T014 ← T003, T013; T015 ← T002; T016 ← T012, T015.
- US2: T017 ← T013, T014. US3: T018 ← T014. Polish ← all.
- Story order: US1 → US2 → US3 (all in `GameScene.ts`, so the scene tasks are sequential).

## Parallel work and file ownership

Sets that can go to different workers without conflicts:

| Set | Tasks | Files written |
|---|---|---|
| A. Core | T002, T003, T004, T005 | src/core/types.ts, src/core/run.ts, tests/core/giveUp.test.ts, tests/core/run.test.ts, tests/core/determinism.test.ts |
| B. Layouts | T006, T007, T008, T009 | src/render/view.ts, src/ui/optionsLayout.ts, src/ui/pauseLayout.ts, tests/render/view.test.ts, tests/ui/optionsLayout.test.ts, tests/ui/pauseLayout.test.ts |
| C. Strings and keys | T001, T010 | src/ui/text.ts, src/ui/giveUpInput.ts, tests/ui/text.test.ts, tests/ui/giveUpInput.test.ts |
| D. Debug API | T015 (after T002) | src/debug/api.ts, tests/debug/api.test.ts |
| E. Panel | T011 (calls `giveUpLayout` from B) | src/scenes/GiveUpPanel.ts |
| F. Scene (one worker, after A to E) | T012, T013, T014, T016, T017, T018 | src/scenes/GameScene.ts |
| G. Docs | T019 | CLAUDE.md |

Within a set the tasks run in order. High-risk tasks: T003 (core determinism), T013 and T017 (input), T014 (game loop and run end); no task touches save data (T018 is a read-only check).

## Implementation strategy

Two `ui` slices: slice 1 (PR #67) = T002 to T005 and T010 (core and key mapping); slice 2 = the rest, MVP = Phases 1 to 3 (keyboard give-up with the new layout), then US2 and US3 in the same PR, then polish and Web QA.
