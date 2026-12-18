# Tasks: Open rooms: small cases with swipes, dead links and Leave

**Input**: Design documents from `specs/034-open-room-cases/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: one per acceptance scenario that a unit test can cover, and those SC-002 and SC-003 name.

**Organization**: one slice, one pull request, risk high, label `ui`; grouped by user story. [P]: different files, no dependency on an unfinished task.

## Phase 1: Setup

- [x] T001 Add the two notes of the spec's review to `specs/034-open-room-cases/spec.md`: the room that is listed again (FR-003) and the 0 on the page with the moved clock ("Setups for the checks")

## Phase 2: Foundational

None: the two stories share nothing.

## Phase 3: User Story 1 - Enter only the room I chose (P1) 🎯 MVP

**Goal**: FR-001 to FR-003. **Independent test**: quickstart C1 to C3.

- [ ] T002 [US1] Write the menu rules in `src/ui/openListInput.ts`: `keepPress` (FR-001, research R1), the selection with its lost room and Enter's `notFound` (FR-003, R2), `linkRefused` (FR-002, R3); with tests in `tests/ui/openListInput.test.ts` for scenarios 1, 3 and 4, a list taken off the screen, a room listed again, and the ends of the lost highlight by another room, typing, a button and the Enter itself
- [ ] T003 [US1] Create `tests/net/scenarios034.test.ts`: every refusal of FR-002 from the relay empties the link's field and keeps a typed or changed one, and a lost highlight's Enter gives "Room not found" without a message to the relay
- [ ] T004 [US1] Use them in `src/scenes/RoomScene.ts`: the pointer's moves and release, the drawing of the list, Enter, the field's `input` event, the buttons and the link's join

## Phase 4: User Story 2 - The end of my 30 s leaves nobody stuck (P2)

**Goal**: FR-004 to FR-006. **Independent test**: quickstart C4 and C5.

- [ ] T005 [US2] In `src/scenes/GameScene.ts` remember from `showOptions` to `RESUME` that Options is asked for, and close it in `endHold` (FR-004, R4). Scenario 1 is checked in the browser: it needs Phaser's queue
- [ ] T006 [P] [US2] Add `waitingLeave(width, height)` to `src/ui/offerLayout.ts` with a test in `tests/ui/offerLayout.test.ts` at the three sizes: at least 44 × 44 px, inside the screen, clear of everything FR-006 names, the boss's arrow from every direction included
- [ ] T007 [P] [US2] Add `waitingForChoice` to `PauseSnapshot` in `src/debug/api.ts`, with `tests/debug/api.test.ts`
- [ ] T008 [US2] Draw Leave and its hint on the waiting screen in `src/scenes/OfferPanel.ts`, and in `src/scenes/GameScene.ts` show it, take Q and the press, keep and close the confirmation, hide the co-op line under it and report it (FR-005, R5), with the key rule `waitingForChoiceKey` in `src/ui/giveUpInput.ts` and `tests/ui/giveUpInput.test.ts`
- [ ] T009 [US2] Add scenarios 2 and 3 to `tests/net/scenarios034.test.ts`: the own 30 s used up while the other chooses, leaving then, and the choice ending the wait

## Phase 5: Polish

- [ ] T010 [P] Add the Leave button to the README's paragraph about the 30 s and the feature to its Roadmap (FR-006); bring `CLAUDE.md` up to date
- [ ] T011 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, check that `src/core/`, `src/net/` and `relay/` have no change, and try C1 to C5 of `specs/034-open-room-cases/quickstart.md` once

## Dependencies

T002 before T003 and T004; T006 and T007 before T008. The stories do not depend on each other. Parallel: T002 with T005, T006 and T007.

**Implementation strategy**: US1 first, then US2; both ship in one pull request.
