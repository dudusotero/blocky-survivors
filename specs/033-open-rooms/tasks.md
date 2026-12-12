---

description: "Task list for open rooms"
---

# Tasks: Open rooms: see the rooms waiting for players and join one

**Input**: Design documents from `specs/033-open-rooms/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: one per acceptance scenario and per fault that was reproduced (constitution VI). None for other orders of messages.

**Organization**: phases follow the slices of plan.md "Slicing proposal", because the list and the switch may reach players only at the end. Each task names its user story where it serves one.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 find and join, US2 the start, US3 nobody holds the room back; none when it serves all

**Random rooms** (T009, T017, T023): a throwaway test file, never committed, that plays at least 300 seeded rooms of two to four pages on the in-memory relay with random picks, starts, pauses, choices, drops, reloads, leaves and, from slice 3, hidden pages. It checks that no two pages of a run ever differ in hash, that no page with a live connection reads "Connection lost", and that every run goes on or ends. The PR gives the number of rooms and the seeds that failed and why.

---

## Phase 1: Setup

No setup: no new dependency, folder or configuration. The first slice PR also carries this feature's documents (`specs/033-open-rooms/`).

---

## Phase 2: The relay (slice 1, risk high, not `ui`)

**Goal**: the relay knows open rooms and asks before it counts a page as silent. Pages of today play on as before.

**Independent Test**: `pnpm test`, and quickstart.md B with `pnpm relay:worker` and with `pnpm relay`.

- [x] T001 [US1] In `tests/relay/hub.test.ts`, the regression test of the closed room (FR-003 "Silence", research R3): two real room services (`createCoop`) on `createHub`, the host silent for 100 s, then a friend joins with the code: both are in the room. Run it on the unchanged code first: it must fail with the host on `connectionLost` and the friend on `closed`. The PR quotes that failure
- [x] T002 [US1] In `relay/rooms.ts`, add `beat(now)` and the silence rule (data-model.md `Record.askedAt`, operations `beat` and `tick`; research R3); let `relay/hub.ts` and `relay/server.ts` call it instead of sending `alive` themselves, with the pong still counting as heard; let `tests/net/harness.ts` use it in `beat` and `tickRelay`. Update the silence tests of `tests/relay/rooms.test.ts` and `tests/relay/hub.test.ts`: gone 5 s after a question that counts, not gone after one sent within 1 s of its last message, a dead player in a run still reported within 7 s. First commit of the slice, with T001 (depends on T001)
- [x] T003 [US1] In `relay/rooms.ts`, the mark and the switch: `site` on `create` and `join`, the kind `open`, `created.open` and `joined.open` (data-model.md `Room.open`, `Room.site`, `Record.knowsOpen`; contracts/relay-protocol.md). Tests in `tests/relay/rooms.test.ts`: only seat 0 opens, ignored during a run, kept for the next run, the other marked seats hear it, a `site` over the limit is `bad` (depends on T002)
- [x] T004 [US1] In `relay/rooms.ts`, the kind `list` (data-model.md "Listed room", `List entry.code`, `List entry.players`; FR-003), which counts silence first. Tests in `tests/relay/rooms.test.ts`: each row of the spec's "Room states"; another version or site is not listed; the order; 25 rooms stay under 1 KB; a host whose network died is off the second answer 8 s later, and one who still answers stays on every answer over 100 s (depends on T003)
- [x] T005 [US3] In `relay/rooms.ts`, the seats during an open room's run (data-model.md "Join during a run"). Tests in `tests/relay/rooms.test.ts`: a join naming its held seat gets it with `open` true; one naming none, a free or a connected seat gets `started`; a private room as today (depends on T003)
- [x] T006 [US3] In `relay/rooms.ts`, `returned` again after the loss of the page that was to answer (data-model.md operation "`gone` and `leave`"; research R9). Tests in `tests/relay/rooms.test.ts` for the condition, and in `tests/net/scenarios033.test.ts` (new) a run of three with today's pages: P2's network is back 26 s after P1's page stops running frames, P1 is dropped at 30 s and comes back with its first try 2 s later: all three play on with equal hashes. It must fail without the change (depends on T002)
- [x] T007 [US1] In `relay/rooms.ts`, the 101st connection (data-model.md operation `open`; FR-003 "No place taken"). Tests in `tests/relay/rooms.test.ts`: the oldest without a seat is closed, a page in a room never, refused only when all 100 hold seats; `relay/hub.ts` forgets the closed one (depends on T002)
- [x] T008 [US1] In `tests/relay/rooms.test.ts`, old and new together (contracts/relay-protocol.md "Old and new together"): an unmarked page that creates, joins, plays, is lost and comes back gets exactly the messages and fields of today, also in a room with a marked page (depends on T003, T004, T005)
- [x] T009 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm that `git diff --stat origin/main -- src` is empty; the random rooms above with today's pages; quickstart.md B with each local relay. The PR says which rules also change private rooms (plan.md "High-risk areas touched") and that the relay goes live only with a release the owner approves (depends on T006, T007, T008)

**Checkpoint**: the relay is complete. No page uses it yet.

---

## Phase 3: The page's side of list, switch and start (slice 2, risk high, not `ui`)

**Goal**: the room service can list, open and start rooms as the spec says, proven in tests. No scene asks for it.

**Independent Test**: `pnpm test`, and quickstart.md B.

- [x] T010 [US1] In `src/net/protocol.ts`, the new messages and fields with their exact checks (contracts/relay-protocol.md; data-model.md `List entry.code`, `List entry.players`, `StateData.present`). In `tests/net/protocol.test.ts`: round trips, the messages without the new fields as before, one refusal per rule
- [x] T011 [US1] In `src/net/coop.ts`, the `site` parameter (data-model.md `Room.site` for the limit), sent with `create`, `join` (also the join of a rejoin) and `list`; and the view's fields and `setOpen` (data-model.md `CoopView.knowsOpen`, `CoopView.open`, `CoopView.runOpen`, operation `setOpen`; FR-002). `src/main.ts` passes `window.location.host`. Tests in `tests/net/coop.test.ts`: a relay that leaves `open` out gives `knowsOpen` false; the switch reaches every page and is kept after a run; `runOpen` is right after a reload (depends on T010)
- [x] T012 [US1] In `src/net/coop.ts`, `browse`, `rooms` and `busy` (data-model.md `CoopView.rooms`, `CoopView.busy`, operation `browse`; FR-001, research R5). A socket that closes on the menu with nothing on its way is quiet; with a create or join on its way it stays "Connection lost". Tests in `tests/net/coop.test.ts`: the times of the questions over 60 s on one connection, none while hidden, off the menu or in a room; 10 s after a failure; a list older than 15 s is null; `bad` ends it for the page load; a join on the same connection, refused, keeps the list. A join from the list sends no `seat` (`joinRoom(code)` without its second argument): the relay trusts that field, and in a running open room it would give the page a lost player's place (depends on T011)
- [x] T013 [US2] In `src/net/coop.ts`, `starters()` and the start rule of open rooms (data-model.md operations `starters`, `canStart`; FR-005). `src/scenes/RoomScene.ts` builds the heroes of `hostSetup` from `starters()`, which changes nothing for private rooms. Tests in `tests/net/coop.test.ts` (depends on T011)
- [x] T014 [US2] In `src/net/coop.ts`, the two traps (research R6): session messages from a seat outside `setup.present` are ignored; the run's message says who started (data-model.md `StateData.present`), and a page that got it marks those seats as left and has them out of its setup (depends on T010, T013)
- [x] T015 [P] In `tests/net/harness.ts`, what the scenarios need: a `site` per page, the hub as relay on request, pages on the menu that only browse, and each page's last 30 messages in and out with the reason its room ended, printed when a check fails (research R10). Nothing of it in `src/` (depends on T011)
- [x] T016 [US1] [US2] In `tests/net/scenarios033.test.ts`, the five scenarios of US1 and the two of US2 between pages, plus: three players, the highest seat left out while still on the results, then the middle one: the other two play 300 steps with equal hashes; then one reloads and has the same `present` and statuses as the other (depends on T012, T014, T015)
- [x] T017 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm that `src/core` is unchanged; the random rooms, half of them open, with players left out at Start; quickstart.md B, also with the relay of `v0.26.0` (quickstart.md C, "The old relay"). The PR says that nothing is switched on and why (research R12) (depends on T016)

**Checkpoint**: open rooms work between pages in the tests; the game is unchanged.

---

## Phase 4: User Story 3 — Nobody holds an open room back (slice 3, risk high, not `ui`)

**Goal**: the 30 s clock and the hidden page, proven in tests and once in real hidden tabs.

**Independent Test**: `pnpm test`, quickstart.md B, and the result of T022.

- [x] T018 [P] [US3] Create `src/net/holdClock.ts` (data-model.md "Hold clock" `HOLD_MS`, `COUNTDOWN_S` and its functions; FR-006) and `tests/net/holdClock.test.ts`: it runs, stands still, begins again at a new tick, 30 s across two choices, the seconds rounded up from 10 and never below 0
- [x] T019 [US3] In `src/net/coop.ts`, the clocks, `withRun`, `hold()` and `setHoldListener` (data-model.md "Room service" and "Hold clock" `holding`; research R7), read in `tick`, after each message of the relay and in `beforeStep`. `tests/net/harness.ts` gets a listener that resumes and takes card 0, as the run screen will (depends on T018)
- [x] T020 [US3] In `src/net/coop.ts`, the hidden page (FR-007, research R8): the drop, no attempt while hidden in an open room's run, an attempt at once when shown, and the shared pause held by `stateArrived` on a hidden page (depends on T019)
- [x] T021 [US3] In `tests/net/scenarios033.test.ts`: a pause, a level-up with two choices in a row and a choice with a pause each end 29 to 32 s after they began with equal hashes; in a private room nothing happens in 60 s; a page hidden for more than 30 s is gone, the other plays on, and it comes back down with `matched` true; hidden again before its run arrives, it holds the pause and is dropped after another 30 s; two players away at overlapping times (spec Edge Cases) lose neither run nor room; the only standing player hidden, with a choice open: back after the wait of spec 031, the choice gets a new 30 s; a player alone with a page that has no run yet does not drop (depends on T020)
- [x] T022 [US3] Look for the two early returns that failed (spec "What was tried", research R10), in at most 45 minutes: the production build and `pnpm relay:worker`, two windows with really hidden tabs (quickstart.md C "Pages"), rooms opened by a throwaway address flag, and logs of what ended a room. Cycles of hiding and returning with the limit at 3 s, then several at 30 s, also with both pages away at overlapping times and with a return right after the drop. Stop as soon as a failure is explained. Commit only a fix in `src/net/coop.ts` or `relay/rooms.ts` with its test in `tests/net/scenarios033.test.ts`, and the result under R10 in `specs/033-open-rooms/research.md`; a failure without a cause goes to the Coordinator before slice 4 (depends on T021)
- [ ] T023 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; the random rooms with hidden pages; quickstart.md B. The PR gives the result of T022 and says that a hidden page now holds the pause when its run arrives, in private rooms too (depends on T022, T037)
- [x] T037 [US3] A page that comes back while a player holds a pause keeps its seat. Today, also before this feature, a page that drops and returns during a pause that lasts more than about 60 s reads "Connection lost": the step named for its return (`nextStep + 60`, `src/net/coop.ts`) is not reached while the run is paused, and the page's own 60 s deadline keeps running. Write the test in `tests/net/scenarios033.test.ts` first and see it fail: a private room paused for over 60 s, a page that drops and returns meanwhile, and after the pause all play on with equal hashes. How to repair it is this slice's choice. Done before T023, whose checks cover it (done first, before T018)
  - With three or four players also: two who drop together during the pause both keep their seats; the relay names a page that has the run (`returned.namer`, research R8a). Test beside it, and in `tests/relay/rooms.test.ts`
- [x] T038 [US2] In `relay/rooms.ts` and `src/net/coop.ts`, an `over` of a player left out at Start that arrives after the host's `begin` does not end the new run (PR #233 review): `begin` of an open room names its players (`present`, contracts/relay-protocol.md). Tests in `tests/relay/rooms.test.ts` and, between pages, in `tests/net/scenarios033.test.ts`. Done before T018
- [x] T039 [US1] In `src/net/coop.ts`, one deadline for every create and join on its way, also for a saved seat (PR #233 review; data-model.md `ANSWER_MS`). Tests in `tests/net/coop.test.ts`. Done before T018
- [x] T040 In `contracts/relay-protocol.md`, "Old and new together", why `present` in a private room's run message is accepted between versions (PR #233 review). Done before T018

**Checkpoint**: every rule of the feature exists and is tested. Only the screens are missing.

---

## Phase 5: The screens, switched on (slice 4, risk high, `ui`) 🎯 MVP

**Goal**: players see and use it.

**Independent Test**: quickstart.md C.

### Step 4a: pure modules and the run screen

- [ ] T024 [P] [US1] In `src/ui/text.ts`, every text of data-model.md "Texts": "Play together", the list, the switch, `COOP_LINES` by `{ players, open }`, the countdowns. Tests in `tests/ui/text.test.ts`: each row of the spec's table for two players in a private and an open room, three and four players in both
- [ ] T025 [P] [US1] In `src/ui/roomLayout.ts`, `openMenuLayout` and the switch's row (data-model.md "Screens"; FR-008). Tests in the layout's test file under `tests/ui/`: at the four sizes everything inside the screen, nothing overlapping, the least sizes of FR-008, three rows or more at the three sizes, at least one at 640×280; without the new parameter today's rectangles
- [ ] T026 [P] [US1] Create `src/ui/openListInput.ts` (data-model.md "Screens"; FR-001) with `tests/ui/openListInput.test.ts`: the highlight stays with its room when the list changes and goes with it, Enter with and without letters in the field, a press whose room has moved or left
- [ ] T027 [P] [US1] In `src/debug/api.ts`, `openRooms`, `openSwitch`, `room.open` and `room.hold` (contracts/debug-api.md), frozen like the rest, with tests in `tests/debug/api.test.ts`
- [ ] T028 [US3] In `src/scenes/GameScene.ts`, the hold listener (research R7): closes Options and the confirmation, resumes, takes the highlighted card; removed at shutdown. It must work while `src/scenes/OptionsScene.ts` has paused the scene (depends on T024)
- [ ] T029 [US3] In `src/scenes/GameScene.ts` and `src/scenes/OfferPanel.ts`, the names and the countdowns on both sides (FR-004, FR-006; data-model.md "Texts"), and `room.hold` as drawn (depends on T027, T028)
- [ ] T030 [US2] In `src/scenes/GameScene.ts`, a player left out while on the results goes to the co-op menu, which shows the notice `started` (FR-005) (depends on T029)

### Step 4b: the co-op screens

- [ ] T031 [US1] In `src/scenes/RoomScene.ts`, the list on the menu: `browse` while it is shown, rows, texts, highlight, keys, taps and clicks; buttons follow `busy`; today's layout when `knowsOpen` is false (FR-001) (depends on T024, T025, T026, T027)
- [ ] T032 [US2] In `src/scenes/RoomScene.ts`, the switch (tap, click, O; host only, with `knowsOpen`), the status lines of data-model.md "Texts" and Start in an open room (FR-002, FR-005) (depends on T031)
- [ ] T033 [P] [US1] "Play together" on the select's button in `src/scenes/TitleScene.ts` and in the measure of `src/ui/selectLayout.ts`, with the tests and comments that name the old text (depends on T024)

### Step 4c: documents and final checks

- [ ] T034 [P] Update `README.md`: the co-op section ("Play together", the list, the switch, the start without everybody, the 30 s), the line on the relay (it also lists open rooms), the Debug section, and in the Roadmap open rooms from Next to Done. Update `CLAUDE.md`: `src/net/` (list, `holdClock.ts`, start rule, hidden page), `relay/` (`site`, list, switch, the seats during an open room's run; slice 1 has already brought the silence rule and the 101st connection up to date), `src/ui/openListInput.ts`, the new snapshot fields and the contract link, and "Play together" wherever it says "Play with a friend" (depends on T032)
- [ ] T035 Play quickstart.md C1, C5, C6, C7 and C8 once, the author's check before Web QA, and fix what they show in `src/scenes/RoomScene.ts` and `src/scenes/GameScene.ts`. The width of every new text at 390×844 and the return of a hidden page are what nobody has seen yet (depends on T030, T032, T033)
- [ ] T036 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm that `src/core` is unchanged. The PR says that its preview shows "Play together" without list and switch until the new relay is released, and that Web QA plays quickstart.md C on the local relay Worker (depends on T034, T035)

---

## Dependencies & Execution Order

- **Slice 1**: T001 → T002 → T003 → T004, T005 → T008; T006 and T007 after T002; T009 last. All in `relay/rooms.ts`, so one after the other.
- **Slice 2**: T010 → T011 → T012, T013 → T014 → T016 → T017; T015 beside T012 to T014.
- **Slice 3**: T037 to T040 → T018 → T019 → T020 → T021 → T022 → T023.
- **Slice 4**: T024 to T027 side by side; T028 → T029 → T030 and T031 → T032 can run side by side after them; T033 after T024; T034 to T036 last.
- **Stories**: US1 and US2 meet in the co-op screens, US3 in the run screen. They reach players together, because an open room without the 30 s would bring strangers together with nothing against an idle one (spec Assumptions).

## Parallel Examples

```text
Slice 2: T015 tests/net/harness.ts | T012 src/net/coop.ts                          (after T011)
Slice 4: T024 text.ts | T025 roomLayout.ts | T026 openListInput.ts | T027 debug/api.ts
Slice 4: T028 to T030 GameScene.ts | T031, T032 RoomScene.ts | T033 TitleScene.ts   (after T024 to T027)
```

## Risk and labels

| Slice | Tasks | Risk | Reason | `ui` |
|---|---|---|---|---|
| 1 | T001 to T009 (9) | high | the relay; the silence rule changes every room | no |
| 2 | T010 to T017 (8) | high | netcode: who is in a run, what a returning page is told | no |
| 3 | T018 to T023, T037 to T040 (10) | high | netcode: the limit, the drop and the way back | no |
| 4 | T024 to T036 (13) | high | keyboard and touch input, and it turns the netcode on | yes |

## Implementation Strategy

The relay first, since it repairs a fault players meet today and may be released at any time. Then the rules in the page, each slice with its own proof. T022 is the gate before the screens: what it finds is cheaper to repair before anything is drawn. The last slice is the first moment a player can open a room.
