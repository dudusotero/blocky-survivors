---

description: "Task list for the co-op wait"
---

# Tasks: Co-op: the run waits for the last player standing to reconnect

**Input**: Design documents from `specs/031-coop-wait-reconnect/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: those SC-001 to SC-003 name, one per acceptance scenario and case (constitution VI). No test for other orders of messages.

**Organization**: phases follow the slices of plan.md "Slicing proposal". Both stories need the same netcode, so slice 1 = Phase 2 (T001 to T012) serves both, and slice 2 = Phases 3 to 5 (T013 to T022) brings them into the game.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user stories of spec.md (US1, US2); none when a task serves both

---

## Phase 1: Setup

No setup: no new dependency, folder or configuration. The first slice PR also carries this feature's documents (`specs/031-coop-wait-reconnect/`).

---

## Phase 2: The netcode of the wait, switched off (slice 1, risk high, not `ui`)

**Goal**: pages that share a run stop at the same step, answer a return there and go on, all proven on the in-memory relay. The game plays as before.

**Independent Test**: `pnpm test`, and quickstart.md B.

- [X] T001 In `src/net/session.ts`, make `ready` write nothing into a step and `take` fill the give-up for each player without a command (research R2), and give `ready` the required parameter `standing` (data-model.md "Lockstep session" `ready(now, standing)`). `src/scenes/GameScene.ts` passes a named empty list with a comment that slice 2 replaces it (research R10). Update the other callers: `tests/net/session.test.ts`, `tests/net/coop.test.ts`, `tests/net/scenarios.test.ts`, `tests/net/harness.ts` and `tests/input/skillPress.test.ts`
- [X] T002 In `src/net/session.ts`, add the rule `awaited()` exactly as data-model.md "The rule", `GONE_HOLD_MS`, `goneSince` with `playerGone(id, now)`, and the view's field (data-model.md `SessionView.waitingForGone`; FR-001, FR-002, FR-004, FR-005 for the seconds). Let `REJOIN_MS` in `src/net/coop.ts` take the value of `GONE_HOLD_MS`, and pass the clock to `playerGone` there (depends on T001)
- [X] T003 In `src/net/session.ts`, let `playerBack` delete the commands held from that player for its step and later, add the type `WaitData` (beside `StateData` in `src/net/protocol.ts`, which the session already imports from) and the operation `waitData(now)` (data-model.md `WaitData.cmds`, `WaitData.pauses`, `WaitData.gone`, `WaitData.left`; research R3), and let `createRejoinSession` start from a `WaitData` and skip the repeats with `given` (research R5) (depends on T002)
- [X] T004 In `src/net/protocol.ts`, add the optional `wait` to `StateData`, its wire form in `encode`, and its exact checks in `parseStateData` (contracts/peer-messages.md "`state.data`"; data-model.md `WaitData.cmds`, `WaitData.pauses`, `WaitData.gone`, `WaitData.left`). In `tests/net/protocol.test.ts`: a round trip with a give-up and a skill among the commands, a `state` without `wait` as before, and one refusal per rule of the contract (depends on T003)
- [X] T005 In `src/net/coop.ts`, add `lastState` and `answerWait()`, called on `returned` by the page that names the step and first in `beforeStep` (data-model.md "Coop service"; research R4, R6): for every returned player not sent the run yet, all `playerBack` and `rejoinAt` first, then one message for each. Let `stateArrived` pass `wait` on and read "Could not rejoin." when its lists or players do not fit the decoded state. A return outside a wait keeps today's 60 steps (FR-003) (depends on T003, T004)
- [X] T006 [P] In `tests/net/harness.ts`, let `frame` pass the standing heroes of the browser's state, add `hidden` to `Browser` (no frame runs, but its `tick` and the relay's beat go on) and a helper that reloads a browser: the old page drops for good and a fresh browser joins with the code (depends on T001)
- [X] T007 [P] In `tests/net/session.test.ts`, the rule of SC-001, one test per clause: it waits when the only standing hero's player is gone; not when that player left, when another standing player has a command or is only late, or when nobody is gone; it waits when one is gone and the other's command is a give-up; with two standing players gone from different steps the first falls and the run waits at the second's step for that one only. Then two sessions fed the same messages stop at the same step, with one of them calling `ready` between the two losses and the other not (research R2) (depends on T002)
- [X] T008 [US1] Create `tests/net/scenarios031.test.ts` with the acceptance scenarios of US1 (SC-002), heroes below full health: the host's drop, the guest's drop, the guest's reload followed by the host's reload, each with the waiting page's tick, hash, position and health equal at the start and the end of the wait, `rejoin.matched` true with that hash, and equal hashes at the next three compared ticks; and a run of three where another hero stands and no wait starts. Then a second drop that waits again with a new 60 s, and a pending offer of the gone player, who finds the same cards (depends on T005, T006)
- [X] T009 [US1] In `tests/net/scenarios031.test.ts`, the other ways back (SC-002): a quick reload, back before the run reaches the stopped step; a return during a pause, answered after the resume, with another player pausing and resuming between the return and the answer, so the returning page gets repeats (research R5); a return answered by a page that runs no frame, which then shows that page's pause (depends on T008)
- [X] T010 [US1] In `tests/net/scenarios031.test.ts`, a run of four with two standing players gone together (SC-002): one back starts the run, the other's hero falls and is down on its return; hashes equal on all four at the end (depends on T009)
- [X] T011 [US2] In `tests/net/scenarios031.test.ts`, the ends of a wait (FR-004, SC-003): without a return the run is over between 60 and 61 s after the loss at the tick where it stopped; a returning page that reads "Could not rejoin." ends it at once; a waiting player who leaves has no room any more while a third keeps waiting (depends on T010)
- [X] T012 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm that `git diff --stat origin/main -- src/core relay` is empty (FR-008); run quickstart.md B once. The PR says that the wait is switched off in the game and how (depends on T004, T007, T011)

**Checkpoint**: the wait works between pages in the tests; the game is unchanged.

---

## Phase 3: User Story 1 — The run waits and goes on (P1) (slice 2, risk high, `ui`) 🎯 MVP

**Goal**: the wait is on in the game, with its screen, and a page gets back in also after a switch of network or a reload.

**Independent Test**: quickstart.md C1 to C3 and C6.

- [X] T012a [US1] Required fix from the review of PR #224 (research R4): in `src/net/coop.ts`, the `gone`, `left` and `returned` notices a returning page holds change its seats only in the replay, so its new session first takes the last commands of a player lost meanwhile. In `tests/net/scenarios031.test.ts`: in a run of three, the last player standing drops 5 steps before the step a returning player is named for, and all three pages wait at the same step and go on (depends on T012)
- [X] T013 [US1] The refused first retry (FR-003, SC-002; research R7). In `src/net/coop.ts`, `error started` while rejoining starts the next attempt; the other reasons stay final. In `tests/net/harness.ts`, a way to cut a browser's network that closes only the page's side, so the relay keeps the old connection until 5 s of silence. In `tests/net/scenarios031.test.ts`: the only standing player's network is cut, the first try is refused with `started`, a later one gets the seat and the run, and the next three compared hashes agree. In `tests/net/coop.test.ts`: refused every time, the page reads "Connection lost" 60 s after the loss, not later (depends on T012a)
- [X] T014 [US1] The reload path (FR-003, SC-002; research R8). Create `src/net/heldSeat.ts` with `withSeat` and `savedSeat` (data-model.md "Held seat" `withSeat`, `savedSeat`); add the view's seat (data-model.md `CoopView.runSeat`) and the optional seat of `joinRoom` in `src/net/coop.ts`; let `syncAddress` in `src/main.ts` write and clear the entry with the address, only when one of them changes, and read the saved seat once at page load, before its first write; let `src/scenes/RoomScene.ts` send it with the join of the page load only. Tests: `tests/net/heldSeat.test.ts` (kept with the other fields of the state, cleared, another room's code, a missing or damaged state); in `tests/net/coop.test.ts`, `runSeat` during a run and while rejoining, and null after the run, after Leave and in another room, and a join that names a seat still connected: the new page reads `started`, the holder stays `here` and the run goes on; in `tests/net/scenarios031.test.ts`, a run of three in which P1, standing, drops and P2, down, reloads during the wait: P2 is back in seat 1 and waits with the same players and seconds, P1 comes back in seat 0 standing, and all hashes agree (depends on T013)
- [ ] T015 [P] In `src/ui/text.ts`, add `COOP_LINES.waitingForGone` with the headings of FR-005 and `resultsHeading` (FR-006; data-model.md "Texts"). In `src/ui/giveUpInput.ts`, the keys of the waiting screen: Q leaves, P and Escape do nothing. Tests in `tests/ui/text.test.ts` (each heading; "Game over" in a room with each end reason, and the two headings of a run alone, SC-003) and `tests/ui/giveUpInput.test.ts`; in `tests/ui/pauseLayout.test.ts` the longest heading and the Leave button at the Web QA sizes, as the rejoining screen has (FR-005) (depends on T012)
- [ ] T016 [P] In `src/debug/api.ts`, add `waitingForGone` to the room snapshot, `waiting` true during the wait, and the pause screen `'waitingForGone'` (FR-007; contracts/debug-api.md), frozen like the rest, with a test in `tests/debug/api.test.ts` on two harness browsers (depends on T012)
- [ ] T017 [US1] In `src/scenes/GameScene.ts`, the waiting screen on the friend's pause panel (FR-005; research R11): after the rejoining screen and before every pause screen, offer line and line about other players; its heading follows the seconds and turns into the friend's pause when that comes next; keys as T015; no chat, skill or joystick; `pauseView` as T016; an open confirmation closes when the wait ends; "is back" follows `backAt` (depends on T015, T016)
- [ ] T018 [US1] In `src/scenes/GameScene.ts`, switch the wait on: pass the ids of the standing heroes to `ready` in place of the empty list of T001 (research R10) (depends on T014, T017)

**Checkpoint**: a short drop of the last player standing no longer ends the run.

---

## Phase 4: User Story 2 — The friend does not come back, or the player does not want to wait (P1) (slice 2)

**Goal**: every wait has an end and a way out.

**Independent Test**: quickstart.md C4, C5 and C7.

- [ ] T019 [US2] In `src/scenes/GameScene.ts`, take the heading of the results from `resultsHeading`, in a room and alone (FR-006) (depends on T015)
- [ ] T020 [US2] Play quickstart.md C1, C4, C5 and C7 once in two local pages, the author's check before Web QA, and fix what they show in `src/scenes/GameScene.ts`: the seconds count down, Q then Y leaves at once, and the results read "Game over" (depends on T018, T019)

---

## Phase 5: Documents and checks (slice 2)

- [ ] T021 [P] Update `README.md`: the paragraph on lost connections (line 47) says that when nobody else is standing the run waits up to 60 seconds and goes on with the hero where it stood, and that otherwise the hero is down as before; the paragraph on going down (line 45), if it says when a run ends, agrees with it; the Debug section names `waitingForGone`; the Roadmap moves the co-op fix from Next to Done and renumbers Next. Update `CLAUDE.md`: `src/net/` (the wait, the `wait` field, `heldSeat.ts`), `snapshot().room` and `pause`, the contracts links, and the `history.state` entry beside the saved data (depends on T012)
- [ ] T022 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. The PR says what changes outside the wait: which seat a reload gets, also with nobody waiting, and that a refused retry no longer ends in "Connection lost"; and that both devices must open the same address, not a preview and the site. `git diff --stat origin/main -- src/core relay` is empty again (FR-008). Web QA plays quickstart.md C (SC-004, SC-005, SC-006) (depends on T020, T021)

---

## Dependencies & Execution Order

- **Slice 1** (T001 to T012) needs only main. Order: T001 → T002 → T003 → T004 → T005; T006 after T001, T007 after T002; then T008 → T009 → T010 → T011 → T012.
- **Slice 2** (T013 to T022) needs slice 1 merged. T013 → T014 and T015, T016 → T017 meet at T018; T019 → T020; T021 at any time; T022 last.
- **Stories**: US2's end and way out use the netcode of slice 1 and the screen of US1, so both stories ship in slice 2 together.

## Parallel Examples

```text
Slice 1: T006 tests/net/harness.ts | T002 src/net/session.ts      (after T001)
Slice 2: T015 src/ui/ | T016 src/debug/api.ts | T021 README.md, CLAUDE.md
```

## Risk and labels

| Slice | Tasks | Risk | `ui` |
|---|---|---|---|
| 1 | T001 to T012 (12) | high | no |
| 2 | T013 to T022 (10) | high | yes |

## Implementation Strategy

Slice 1 first: the rule and the answer are where pages could drift apart, and they get their review without the screen. Slice 2 is the MVP and the whole feature: T018 is the one line that turns it on, so it comes after the screen and the rejoin fixes.
