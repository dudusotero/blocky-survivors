---

description: "Task list for co-op quick chat with preset messages"
---

# Tasks: Co-op quick chat with preset messages

**Input**: Design documents from `specs/027-coop-quick-chat/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: the spec asks for them (SC-001) and constitution VI sets the bar: unit tests for the pure logic and one test per acceptance scenario (Web QA per quickstart.md); no tests for hypothetical timing.

**Organization**: tasks are grouped by phase and user story so they split into three slices (plan.md "Slicing proposal"): slice 1 = Phase 2 (T001–T007), slice 2 = Phases 3 to 5 (T008–T021), slice 3 = Phases 6 and 7 (T022–T028).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story of spec.md (US1 to US4)

---

## Phase 1: Setup

No setup: no new dependency, folder or configuration (plan.md Technical Context). The first slice PR also carries this feature's docs (`specs/027-coop-quick-chat/`).

---

## Phase 2: Foundational — the chat message and the coop service (slice 1, risk high, not `ui`)

**Purpose**: everything every story needs: texts, the wire message, the send rule, the bubble table and the coop routing, with chat proven never to change a run. Nothing is drawn and nothing sends `chat` yet.

- [x] T001 [P] Add `CHAT_COUNT`, `CHAT_MESSAGES` (data-model.md `Preset message.id`, `Preset message.text`) and `chatBubbleText(player, id)` to `src/ui/text.ts`; test the eight texts in order and `chatBubbleText(0, 0) === 'P1: Help!'`, `chatBubbleText(1, 1) === 'P2: Revive me!'` in `tests/ui/text.test.ts`
- [x] T002 [P] Add `{ kind: 'chat'; msg: number }` to `PeerMessage` and its case to `parsePeerMessage` in `src/net/protocol.ts` (data-model.md `Chat peer message.msg`; contracts/relay-protocol.md); test in `tests/net/protocol.test.ts`: ids 0 to 7 accepted and encoded as `{"kind":"chat","msg":n}` inside `fwd`; 8, −1, 1.5, `"1"`, a missing `msg` and an extra field refused
- [x] T003 [P] Create `src/net/chat.ts` with `CHAT_INTERVAL_MS` (data-model.md `Send rule.CHAT_INTERVAL_MS`), `chatAllowed` (data-model.md `Send rule.chatAllowed`), `BUBBLE_MS` (data-model.md `Bubble table.BUBBLE_MS`) and `ChatBubbles` (data-model.md `Bubble table.entries`, `Bubble table.show`, `Bubble table.active`, `Bubble table.clear`), no clock or Phaser; test in `tests/net/chat.test.ts`: a send 900 ms after the last refused and one at 1000 ms accepted, null allows; a bubble active at 2999 ms and gone at 3000 ms with `timeLeft` 3 at show; a newer message from the same player replaces the older; `active` in player id order
- [x] T004 Add `sendChat(msg)` and `setChatListener(listener)` to `Coop` in `src/net/coop.ts` (data-model.md `Coop service additions.sendChat`, `Coop service additions.setChatListener`, `Coop service additions.received chat`; research R1, R2): `sendChat` refuses outside a room, unless the connection is `open`, while rejoining and when `chatAllowed` refuses, else records the time, sends `fwd { chat }` and calls the listener with `(local, msg)`; in `receive`, a `fwd` `chat` arriving while `stateDue !== null` is dropped before the hold code; `receivePeer` gets a `chat` case that calls the listener with `(from, msg)` when one is set and never reaches `session.receive` (depends on T002, T003)
- [x] T005 Test the coop chat routing in `tests/net/coop.test.ts` with `tests/net/harness.ts`: in a room and in a run the other page's listener gets `(0, msg)` and the sender's own listener gets it too; a second send within 1 s returns false and reaches nobody; no listener means dropped; a `chat` reaching a page waiting for its run state is neither delivered nor replayed after the state arrives; no page's session ends (no Connection lost) (depends on T004)
- [x] T006 Add `tests/net/scenarios027.test.ts`: two two-player runs from the same seed and commands through the harness, one with each page calling `sendChat` every 2 s of the manual clock and one without; every page's state hash at every 60th tick up to 1200 is equal between the two runs and both sessions stay live (US4 AS2, SC-001, research R15) (depends on T004)
- [x] T007 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; confirm `git diff --stat origin/main -- src/core relay` is empty and do quickstart.md part A's smoke run (two contexts, a 20 s co-op run, no console error)

**Checkpoint**: chat can be sent and received by the coop service; runs are unchanged.

---

## Phase 3: User Story 1 — Say something to the room during a run (P1) 🎯 MVP (slice 2, risk high, `ui`)

**Goal**: in a co-op run T opens the list; 1 to 8, the arrows and Enter send; a bubble "P1: Help!" shows over the sender's hero on every screen for 3 s; WASD keep moving; nothing in single-player.

**Independent Test**: quickstart.md B1 to B3.

- [x] T008 [P] [US1] Create `src/ui/chatLayout.ts` with `runChatButton(width, height)` (data-model.md `Layouts.runChatButton`) and `chatList(width, height, area)` (data-model.md `Layouts.chatList`; research R6)
- [x] T009 [P] [US1] Test `src/ui/chatLayout.ts` in `tests/ui/chatLayout.test.ts` at 1280×720, 390×844, 844×390, 640×280 and 375×548: button and items inside the screen, at least 44 × 44 px, text at least 12 px, 4 × 2 when `width >= height` else 2 × 4, and no overlap between the list, the button and `hudLayout`'s health, experience, level, timer and pause rectangles and `bossHudLayout`'s name and bar (FR-006, research R6) (depends on T008)
- [x] T010 [P] [US1] Create `src/ui/chatInput.ts` with the pure `chatKey(key, state, where)` (data-model.md `Chat UI state.open`, `Chat UI state.highlight`; research R4) and test it in `tests/ui/chatInput.test.ts`: T opens on highlight 0; T and Escape close without a send; 1 to 8 (top row and numpad names) send id − 1 and close; Down then Enter sends 1 (US1 AS2); Left from 0 wraps to 7; in `'run'` P is not consumed; in `'room'` A, D and Space are consumed and do nothing while open; closed, only T is consumed
- [x] T011 [P] [US1] Add the pure `heldAxes(wasd, arrows, arrowsMove)` to `src/input/command.ts` and `command(arrowsMove = true)` to `src/input/keyboard.ts` (research R5); test in `tests/input/command.test.ts`: with `arrowsMove` false only WASD give axes, with true both do as before
- [x] T012 [P] [US1] In `src/ui/hudLayout.ts` add `chatOpen` to `SlotsContext` (slots hidden while true); in `src/ui/bossHudLayout.ts` add a `coop` argument that puts `runChatButton` in `avoid` (research R7); extend `tests/ui/hudLayout.test.ts` and `tests/ui/bossHudLayout.test.ts` (an arrow toward the top right in a co-op run stays clear of the chat button at 390×844)
- [x] T013 [P] [US1] Create `src/ui/chatBubbleLayout.ts` with `placeRunBubbles(entries, width, height, avoid)` (data-model.md `Layouts.placeRunBubbles`) for `'hero'` places and the stacking rule (research R8: bottom-centred 2 px above the tag's top, clamped inside the screen; overlapping bubbles move up in player id order, or under the lowest when up would leave the screen); test in `tests/ui/chatBubbleLayout.test.ts`: one bubble above a hero, four bubbles on one spot (start of a run) placed without overlap inside the screen at 390×844 and 640×280
- [x] T014 [US1] In `src/scenes/GameScene.ts` add the chat button (56 px square with a speech-bubble shape drawn by code) and the list (eight boxes and texts, the highlighted one outlined) on the UI camera, shown only in a co-op run during play; close the list and hide the button when an offer, the pause screen, the friend's pause or rejoining screen, the give-up confirmation or the results show; hide the slots while the list is open (`slotsShown`); lay both out again on resize (FR-002, FR-006; research R9) (depends on T008, T012)
- [x] T015 [US1] In `GameScene.onKeyDown` name the key and call `chatKey(…, 'run')` before the pause branch during play in a co-op run (Escape closes an open list instead of pausing); a send calls `coop.sendChat`; pass `!open` to `KeyboardInput.command` so the arrows drive the list while it is open; ignore T in single-player (FR-002; US1 AS2, AS3) (depends on T010, T011, T014)
- [x] T016 [US1] In `GameScene` create a `ChatBubbles` table and set `coop.setChatListener` when a co-op run starts, clear both at shutdown; draw up to four pooled bubble Texts with a dark box (`chatBubbleText`) on the UI camera at a depth below the HUD and every panel, placed each frame by `placeRunBubbles` from each sender's hero (local hero included, down heroes included) in CSS px (FR-005; research R3, R9) (depends on T001, T003, T004, T013, T014)
- [x] T017 [US1] Add `GameSession.chatView()` and `snapshot().chat` (scene `game`, in a room) to `src/debug/api.ts` per contracts/debug-api.md (data-model.md `Chat UI state`, `Bubble table`), frozen like `bossHud`; test in `tests/debug/api.test.ts`: null outside a room and on other scenes, frozen fields otherwise (FR-008) (depends on T016)

**Checkpoint**: quickstart.md B1 to B3 pass on keyboard contexts.

---

## Phase 4: User Story 2 — Chat on a phone (P1) (slice 2)

**Goal**: the chat button and a tap on a message send from a phone; the button and the open list never start the joystick.

**Independent Test**: quickstart.md B4.

- [x] T018 [US2] In `GameScene.onPointerDown`/`onPointerUp` (`src/scenes/GameScene.ts`) during play in a co-op run: a press on the chat button or an open list item is kept as `press` (data-model.md `Chat UI state.press`) and acts when the same pointer is lifted on it (toggle, or `coop.sendChat(id)` and close), never calling `joystick.press`; the button also takes mouse clicks; a press elsewhere while the list is open closes it and then steers (`joystick.press`); a resize clears `press` (FR-002; spec 016 change in plan.md; research R10) (depends on T014, T015)

**Checkpoint**: quickstart.md B4 passes (phone and desktop contexts).

---

## Phase 5: User Story 3 — Limits and heroes out of view (P1) (slice 2)

**Goal**: one message a second (already in the coop service, T004) and bubbles at the screen's edge toward a hero whose feet point is off screen.

**Independent Test**: quickstart.md B5 to B7.

- [x] T019 [P] [US3] Add the `'edge'` place to `placeRunBubbles` in `src/ui/chatBubbleLayout.ts` (research R8: the feet point outside the screen decides; centre on the line from the screen centre toward the feet point, half the bubble plus 8 px inside the edge, moved inward in 4 px steps clear of `avoid`); test in `tests/ui/chatBubbleLayout.test.ts`: a feet point 1 px inside the bottom edge gives `'hero'` and 1 px outside gives `'edge'`; for feet points off each side and corner at 1280×720 and 390×844 the bubble is inside the screen, on the same side of the centre as the feet point on each axis where it is outside, and clear of the pause button, timer and chat button (US3 AS2, SC-004) (depends on T013)
- [x] T020 [US3] In `GameScene` pass each sender's feet point (the same one `drawn().characters` reports) and the avoid list (`hudParts`, the chat button and, while a boss shows, its name and bar) to `placeRunBubbles` (FR-005) (depends on T016, T019)
- [x] T021 [US3] Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then Web QA per quickstart.md part B (B1 to B10, each once) with screenshots at 1280×720, 390×844 and 844×390 for the slice 2 PR (SC-002 to SC-006)

**Checkpoint**: chat works in runs on desktop and phone; slice 2 can ship.

---

## Phase 6: User Story 4 — Talk before the run (P1) (slice 3, risk normal, `ui`)

**Goal**: the same list on the room screen, bubbles on the sender's hero card (or the status line), keys that never pick or start while the list is open. (US4 AS2, chat never changes the run, is proven in T006 and quickstart B9.)

**Independent Test**: quickstart.md C1 to C4.

- [x] T022 [P] [US4] In `src/ui/roomLayout.ts` add `chat` (56 × 56 px at `copy.x − 16 − 56` in the top band), end the code box 16 px before it with its text at 22 px when the box is narrower than 180 px, and add `roomChatArea(layout)` for the list (data-model.md `Layouts.roomChatArea`; research R11); test in `tests/ui/roomLayout.test.ts` at 1280×720, 390×844, 844×390 and 640×280: the button inside the screen and clear of the code box and Copy link, "Room ABCD" estimated at 0.6 × size per character fits its box, and `chatList` in `roomChatArea` clear of the top and bottom bands with 44 px items (FR-003, FR-006)
- [x] T023 [P] [US4] Add `placeRoomBubbles(entries, cards, status)` (data-model.md `Layouts.placeRoomBubbles`) to `src/ui/chatBubbleLayout.ts` (research R11: centred at the top edge of the picked hero's card, stacked downward in player id order; no pick → over the status line); test in `tests/ui/chatBubbleLayout.test.ts` at 1280×720 and 390×844 (US4 AS1)
- [x] T024 [US4] In `src/scenes/RoomScene.ts` (room mode only, not the friend menu) add the chat button and list objects, call `chatKey(…, 'room')` first in the key handler and return when it consumes the key (Escape closes the list instead of leaving; A, D, Space, Enter and the arrows never pick or start while open), handle taps on the button and list items like other room buttons (press and release on the same target), close the list on a tap elsewhere, send with `coop.sendChat`, lay out again on resize (FR-003) (depends on T010, T022)
- [x] T025 [US4] In `RoomScene` create a `ChatBubbles` table and set `coop.setChatListener` while the room screen shows, clear both when it leaves room mode or shuts down; draw up to four pooled bubbles placed by `placeRoomBubbles` from `coop.view().players[i].hero` and the cards (FR-005) (depends on T003, T004, T023, T024)
- [x] T026 [US4] Add `chat()` to `RoomSource` (`src/debug/api.ts`), wire it from the room scene in `src/main.ts`, and serve it as `snapshot().chat` while scene `room` shows the room screen (null on the friend menu) per contracts/debug-api.md; extend `tests/debug/api.test.ts` (FR-008) (depends on T017, T025)

**Checkpoint**: quickstart.md C1 to C4 pass.

---

## Phase 7: Polish & cross-cutting (slice 3)

- [x] T027 [P] Update `CLAUDE.md` (debug list: `snapshot().chat` and the contract link `specs/027-coop-quick-chat/contracts/debug-api.md`; architecture: `src/net/chat.ts` and the `chat` peer message) and `README.md` (how to play: T, the number keys and the chat button in a room; Roadmap: #171 to Done)
- [x] T028 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then Web QA per quickstart.md part C with the room screenshots at 390×844 and 1280×720 for the slice 3 PR (SC-002 room part, SC-006)

---

## Dependencies & execution order

- Phase 2 (T001–T007) blocks everything: T004 needs T002 and T003; T005 and T006 need T004.
- Phase 3 (US1) needs Phase 2. T008, T010, T011, T012 and T013 are independent [P]; T009 needs T008; the GameScene tasks run in order T014 → T015 → T016 → T017.
- Phase 4 (US2) needs T014 and T015.
- Phase 5 (US3) needs T013 and T016; T019 is independent of Phase 4.
- Phase 6 (US4) needs Phase 2 and T010; T022 and T023 are [P]; T024 → T025 → T026.
- Phase 7 after Phase 6.

## Parallel examples

- Slice 1: T001, T002 and T003 together; then T004; then T005 and T006 together.
- Slice 2: T008, T010, T011, T012 and T013 together (then T009); T019 alongside T014–T018.
- Slice 3: T022 and T023 together; T027 alongside T024–T026.

## Implementation strategy

MVP is slice 1 plus Phase 3 (keyboard chat in a run), shipped together with Phases 4 and 5 as slice 2 so the run's chat lands whole on desktop and phone. Slice 3 adds the room screen and the docs. Each slice runs CI and, for slices 2 and 3 (`ui`), Web QA per quickstart.md before its PR.
