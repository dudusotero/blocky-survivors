---
description: "Tasks for online co-op (spec 021, issue #5)"
---

# Tasks: Online co-op: play a run with a friend

**Input**: Design documents from `specs/021-online-coop/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: requested by the spec (SC-001, SC-002) and constitution VI: unit tests for the core rules, the protocol, the lockstep session and the relay, plus one test per acceptance scenario (12) in `tests/net/scenarios.test.ts`. No timing tests beyond the spec's 1 s and 5 s rules, which run on a manual clock.

**Organization**: by phase and user story. Inside each phase, **Netcode** tasks (core, protocol, session, relay, socket, lockstep loop; `Risk: high`) are listed apart from **UI** tasks (scenes, layouts, strings; `Risk: normal`). `[P]` tasks touch different files and depend on no unfinished task.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US4 of spec.md
- Every task names the files it touches

## Slices (one PR each)

| Slice | Phases | Tasks | Label |
|---|---|---|---|
| 1. Network foundation (+ these plan docs) | 1, 2 | T001–T017 (17) | not `ui` |
| 2. Rooms and playing together | 3 (US1), 4 (US2) | T018–T032 (15) | `ui` |
| 3. Down, leave, pause, hash check, docs | 5 (US3), 6 (US4), 7 | T033–T050 (18) | `ui` |

---

## Phase 1: Setup (slice 1)

**Purpose**: dependency, scripts, build constant and lint boundaries.

- [X] T001 Add the dev dependencies `ws` (8.x, a version older than pnpm's minimum release age) and `@types/ws`, and the script `"relay": "node relay/cli.mjs"`, in `package.json` and `pnpm-lock.yaml` (research.md R1). Risk: normal
- [X] T002 [P] Add `relay` to `include` in `tsconfig.json`; in `eslint.config.js` give `relay/**/*.{ts,mjs}` Node globals and forbid `src/**` from importing `**/relay/**` (message: the relay is a dev tool, the game never imports it); `src/core` already cannot import `src/net` (keep that rule). Risk: normal
- [X] T003 [P] Define `__GAME_VERSION__` from `package.json`'s version in `vite.config.ts` (and `vitest.config.ts` if tests read it) with its `declare const` in `src/net/version.ts` exporting `GAME_VERSION` (research.md R11). Risk: normal

---

## Phase 2: Foundational (slice 1)

**Purpose**: the two core rules and the whole network layer, unit-tested without a browser. Blocks every user story.

### Core rules (Risk: high, `src/core`)

- [X] T004 [P] Shared experience in `src/core/gems.ts`: on collection, with more than one player every living player runs `gainXp` v times in id order, else only the target as today (data-model.md "Shared experience"; research.md R8). Risk: high
- [X] T005 [P] Partial give-up in `src/core/run.ts`: `living`/`askers` per data-model.md "Step order of `stepRun`" steps 2–4 (all living askers end the run as today; some askers are downed with offers and owed offers dropped and `dropFallenTiles`, then the step continues); update the `stepRun` doc comment. Risk: high
- [X] T006 Core tests in `tests/core/coop.test.ts` (SC-001): two-player shared experience (an Orbit and a Dash, with and without Fast Learner; a down hero gains none); a give-up from one of two living players downs it, drops its offers and the next tick runs; one from every living player ends with `endReason` `'gaveUp'`; a give-up from a down player is ignored; the same seed, heroes and commands give the same hash in a two-player run with an offer, a boss (`firstBossDue` 600) and a leave; `tests/core/bench.test.ts` `PINNED` still passes unchanged. Risk: high

### Netcode and relay (Risk: high)

- [X] T007 [P] Wire protocol in `src/net/protocol.ts`: message types of contracts/relay-protocol.md, `encode`, `parseRelayMessage` and `parsePeerMessage` with the exact checks of research.md R6 for data-model.md `Message.text`, `Command.moveX`, `Command.moveY`, `Command.choice`, `Command.giveUp`, `Command.autoBreather`, `Batch.from`, `Batch.list`, `Hash.tick`, `Hash.hash`, `RunSetup.seed`, `RunSetup.heroes`, `RunSetup.build`, `RunSetup.firstBossDue` and `Room.version` (and `pick` with a known hero), commands rebuilt field by field into `InputCommand` (`x/y/c/g/a` ↔ `moveX/moveY/choice/giveUp/autoBreather`), and the 1024-byte limit. Risk: high
- [X] T008 [P] Protocol tests in `tests/net/protocol.test.ts`: every peer and relay kind round-trips, and a diagonal keyboard command `{x: 127, y: 127}` (no axis length rule); rejected: unknown kind, extra or missing field, string or fractional or out-of-range axis, `choice` 3, `giveUp: false`, empty or 65-command batch, non-contiguous `from`, hash tick not a multiple of 60, unknown hero, a `build` that `parseBuild` changes, text over 1024 bytes. Risk: high
- [X] T009 [P] Relay room table in `relay/rooms.ts` (data-model.md "Relay room table"; contracts/relay-protocol.md): `createRooms(randomIndex)` with `open(conn)`, `receive(conn, text)`, `close(conn)`; codes per data-model.md `Room.code`, redrawn while in use; seats per `Room.seats`; version check per `Room.version`; the size rule of `Message.text`; forward `fwd` only to the other seat; `left` to the other seat, `closed` to the guest when the host leaves (room un-indexed, guest connection kept: research.md R2); `tooLarge` and `bad` errors; nothing logged. Risk: high
- [X] T010 Relay tests in `tests/relay/rooms.test.ts` (SC-002): two players admitted, a third refused `full`, an unknown code `notFound`, another version `version`, a 1025-byte message `tooLarge` and not forwarded, forwarding stays within a room (two rooms side by side), the host leaving sends `closed` and keeps the guest connected and seated, a guest leaving frees the seat for a new guest, no room is held once both have left. Risk: high
- [X] T011 Relay server in `relay/server.ts` (a `ws` `WebSocketServer` per loopback address `127.0.0.1` and `::1`, port 8787 or `--port`, `maxPayload` 4096, `crypto.randomInt` as the code source, one start-up line and no other output) and `relay/cli.mjs` (loads `server.ts` with Vite's `runnerImport` like `lab/cli.mjs`) (research.md R1). Risk: high
- [X] T012 Lockstep session in `src/net/session.ts`: `createSession(local, now)` with the fields and operations of data-model.md "Lockstep session" (data-model.md `LockstepSession.delay`, `LockstepSession.lastHeard`, `LockstepSession.waitingSince`; prefilled steps 0–5, `leave()`, `produce`, `ready`, `take`, `afterTick`, `receive`, `pause`, `resume`, `friendLeft`, `tick`, `view`); steps per `stepRun` call including decision steps (research.md R3); pause by first unsent step (R4); gone friend after `left`/`closed` or 5000 ms of silence with no pause held, later messages ignored, synthesized give-up from the first missing step, its pause dropped (R5); hash record/compare every 60 ticks and `desync` (R7). No Phaser, DOM or clock: time comes in as `now`. Risk: high
- [X] T013 Session tests in `tests/net/session.test.ts` (SC-002): a command read at step s is used at step s + 6 on both sides, also during decision steps while an offer holds the run; no step runs while a command for it is missing; `waiting` after 1000 ms; a pause from either side stops both before the same step and both resumes are needed; a gone friend's give-up is used from the first step their command is missing and their later messages are ignored; 5 s silence counts only while no pause is held; a hash mismatch at a compared tick ends the session as `desync`; a malformed message ends it as `connectionLost`. Risk: high
- [X] T014 [P] Relay address rule in `src/net/relayAddress.ts` with `tests/net/relayAddress.test.ts` (research.md R11): configured value wins; `localhost` and `127.0.0.1` give `ws://localhost:8787`; any other host gives null. Risk: normal
- [X] T015 [P] WebSocket adapter in `src/net/socket.ts`: the only file using `WebSocket`; `connect(address, handlers)` with `onOpen`, `onMessage(text)`, `onClose`; `send(text)`; `close()`. Risk: high
- [X] T016 Coop service in `src/net/coop.ts` (data-model.md "Coop service", research.md R12): `createCoop(address, version, clock, connect)`; room view (code, link, role, local player, picks, presence, `roomOpen`, connection, notice); `createRoom`, `joinRoom(code)`, `pick(hero)`, `start(setup)` (host), `back()`, `leave()`; runs a `LockstepSession` from each `start`; parses every received text with `src/net/protocol.ts` and ends as `connectionLost` on a parse failure or own socket close; maps relay `left`/`closed` to presence, `roomOpen` and `friendLeft()` during a run. No Phaser. Risk: high
- [X] T017 Two-browser harness in `tests/net/harness.ts`: two `createCoop` instances linked through `relay/rooms.ts` with in-memory connections (no sockets), a manual clock, and two cores stepped from each coop's runnable steps; helpers `createAndJoin`, `startRun`, `runSteps`, `chooseCard`, `pause`, `leave`, `dropConnection`. Risk: high

**Checkpoint (end of slice 1)**: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` green; `pnpm relay` starts and prints its one line; no screen changed.

---

## Phase 3: User Story 1 - Create a room and start a run together (P1, slice 2)

**Goal**: Play with a friend → Create room / Join room → room screen with picks → host starts → both run.

**Independent Test**: quickstart.md scenarios 1, 3, 4 and 12.

### Netcode (Risk: high)

- [X] T018 [US1] Scenario tests in `tests/net/scenarios.test.ts` through `tests/net/harness.ts`: US1 AS1 (create, join, both pick, host starts: both cores have the same seed and two players with the picked heroes), US1 AS2 (`?room=<code>` parsed by `readUrlFlags` joins that room), US1 AS3 (an unknown code gives notice `notFound` and no room). Risk: high
- [X] T019 [US1] `?room=<code>` in `src/debug/flags.ts` (`room: string | undefined`, valid per data-model.md `Room.code`; honoured without `?debug=1`) with cases in `tests/debug/flags.test.ts`. Risk: normal
- [X] T020 [US1] Co-op run start and lockstep loop in `src/scenes/GameScene.ts`: start data may carry a `RunSetup` (research.md R9) and the coop; `createRun` from it; `LOCAL_PLAYER` becomes the local player id; in a room `update` produces local commands through the session, runs only `ready` steps (ticks and decision steps alike, the accumulator also running during an offer, clamped to one tick while waiting), sends one batch per frame, never starts paused; single-player path unchanged. Risk: high

### UI

- [X] T021 [P] [US1] Every new player-facing string of the feature in `src/ui/text.ts` (Play with a friend, Create room, Join room, Back, Copy link, Start, Leave, You, Friend, Waiting for the host to start, Waiting for a friend to join, Room not found, Room is full, the version message, The room was closed, Connection lost, Waiting for your friend…, Waiting for your friend to choose…, Your friend paused, Your friend left, You are down. Watching your friend., Leave this run?, the leave hint, Back to room, Leave room, Out of sync and its line). Risk: normal
- [X] T022 [P] [US1] Pure layout in `src/ui/roomLayout.ts` for the friend menu (Create room, code field, Join, Back, notice line) and the room screen (code, Copy link, three hero cards with tags, Start or waiting line, Leave), with `tests/ui/roomLayout.test.ts` at 1280×720, 390×844, 844×390 and 640×280: inside the screen, no overlap, buttons ≥ 44 × 44 px, text ≥ 12 px. Risk: normal
- [X] T023 [US1] `src/scenes/RoomScene.ts` (key `room`, research.md R10): menu and room modes from `roomLayout`, keys (Enter, Escape, arrows to pick), taps, the HTML `<input>` code field placed over the field rectangle and removed on shutdown, Copy link via `navigator.clipboard.writeText`, notices, re-layout on resize, on the host's Start builds the `RunSetup` from its own flags (`?seed` else `crypto.getRandomValues`; `?build`, `?boss`, `?invulnerable` only with `?debug=1`; research.md R9) and sends it, starts `GameScene` with the setup on `start` (the guest ignores its own flags), back to `title` on Leave, closed room or connection lost; `roomScreen()` for the debug API. Risk: normal
- [X] T024 [US1] Character select in `src/scenes/TitleScene.ts` and `src/ui/selectLayout.ts` (+ its test): Play with a friend button and F key only when a relay address is known, a notice line for Connection lost / The room was closed, still fitting at the four sizes. Risk: normal
- [X] T025 [US1] Wiring in `src/main.ts`: `relayAddress(import.meta.env.VITE_RELAY_URL, location.hostname)`, `createCoop` only when non-null, `RoomScene` registered, `?room=` opens `room` in joining mode. Risk: normal
- [X] T026 [US1] Debug API in `src/debug/api.ts`: `snapshot().room` and `roomScreen` per contracts/debug-api.md; `pause()`, `resume()`, `step()` return the snapshot unchanged while in a room; tests in `tests/debug/api.test.ts`. Risk: normal

**Checkpoint**: quickstart.md scenarios 1, 3, 4, 12 pass.

---

## Phase 4: User Story 2 - Play in one world (P1, slice 2)

**Goal**: both heroes on both screens, each camera on its own hero, shared experience, level-ups wait for both.

**Independent Test**: quickstart.md scenarios 2 and 5.

### Netcode (Risk: high)

- [X] T027 [US2] Scenario tests in `tests/net/scenarios.test.ts`: US2 AS1 (each side moves only its own hero; both cores equal at the same step), US2 AS2 (both level up: no tick runs until both choices are applied; each build gains its own choice), US2 AS3 (the side that chose first has `chosen` true while the run is held). Risk: high
- [X] T028 [US2] Offer choices in co-op in `src/scenes/GameScene.ts`: a card press stores the choice (and auto-pick flag) in the session instead of calling `stepRun`; the press is accepted once per offer. Risk: high

### UI

- [X] T029 [P] [US2] Per-player pools in `src/scenes/GameScene.ts`: `PLAYER_COUNT` → `MAX_PLAYERS = 2` for every per-player pool; camera centre and HUD (health, experience, level, build, timer) from the local player; `drawn().characters` holds both heroes. Risk: normal
- [X] T030 [P] [US2] "Waiting for your friend to choose…" in `src/scenes/OfferPanel.ts` and `src/ui/offerLayout.ts` (+ test): shown on the local screen when the local player has no pending offer or has chosen while the run is held; only the local player's cards otherwise. Risk: normal
- [X] T031 [US2] "Waiting for your friend…" line in `src/scenes/GameScene.ts` from the session's `waiting` after 1 s (data-model.md "Operations" `view`). Risk: normal
- [X] T032 [US2] Run quickstart.md scenarios 1–5 and 12 with `pnpm relay` and `pnpm preview`, and check `snapshot().sound` counts rise in both contexts for the friend's hits and gems too (FR-004: every browser plays every event) (Web QA evidence for slice 2's PR). Risk: normal

**Checkpoint (end of slice 2)**: two contexts create, join, play and level up together.

---

## Phase 5: User Story 3 - Going down, leaving and losing the connection (P1, slice 3)

**Goal**: down heroes, watching the friend, results for both, Leave, shared pause, gone friend, Connection lost.

**Independent Test**: quickstart.md scenarios 6–9.

### Netcode (Risk: high)

- [ ] T033 [US3] Scenario tests in `tests/net/scenarios.test.ts`: US3 AS1 (one hero down, the other's steps go on; both down ends with `'died'` on both cores), US3 AS2 (Leave: the leaver's give-up downs its hero and the friend plays on; the host leaving gives the guest `closed` and keeps it playing), US3 AS3 (a pause from either side stops both at the same tick and resuming goes on). Risk: high
- [ ] T034 [US3] Shared pause in `src/scenes/GameScene.ts`: P, Escape, the pause button and `visibilitychange` to hidden call the session's `pause()`; Resume calls `resume()`; the run is paused while `pausedBy` is not empty. Risk: high
- [ ] T035 [US3] Leave and gone friend in `src/scenes/GameScene.ts` and `src/net/coop.ts`: confirming Leave (from the own pause screen or the friend's pause screen) calls the session's `leave()`, which sends the give-up command at once, then sends the relay `leave` and starts `title`; `friendLeft()` from relay `left`/`closed`; the session `tick(now)` each frame; Connection lost returns to `title` with its notice. Risk: high

### UI

- [ ] T036 [P] [US3] Down hero view in `src/scenes/GameScene.ts`: a down hero at alpha 0.5 with no weapons drawn; the camera follows the first living friend while the local hero is down; the line "You are down. Watching your friend.". Risk: normal
- [ ] T037 [P] [US3] Pause screen in a room in `src/scenes/GiveUpPanel.ts`, `src/ui/pauseLayout.ts` and `src/ui/giveUpInput.ts` (+ tests): Give up → Leave (Q), confirmation "Leave this run?" with "Y to leave · N or Esc to go back"; the friend's "Your friend paused" screen with Leave; `snapshot().pause` names per contracts/debug-api.md. Risk: normal
- [ ] T038 [US3] Co-op results in `src/scenes/GameScene.ts` and `src/ui/resultsLayout.ts` (+ test at the four sizes): time, enemies, bosses, each player's hero and level; Back to room (while `roomOpen`) and Leave room; no best time read or saved. Back to room returns to `room` with the last picks. Risk: normal
- [ ] T039 [US3] "Your friend left" banner for 3 s in `src/scenes/GameScene.ts` when the session marks the friend gone. Risk: normal
- [ ] T040 [US3] Run quickstart.md scenarios 6–9 (Web QA evidence for slice 3). Risk: normal

---

## Phase 6: User Story 4 - The same run on both screens (P1, slice 3)

**Goal**: hashes compared every second; Out of sync ends the run on both.

**Independent Test**: quickstart.md scenarios 10 and 11.

### Netcode (Risk: high)

- [ ] T041 [US4] Scenario tests in `tests/net/scenarios.test.ts`: US4 AS1 (a minute of two-player steps: every compared tick has `local === remote` on both sides, `desync` null), US4 AS2 (one side's hash message is altered in the harness: both sessions end as `desync` at that tick). Risk: high
- [ ] T042 [US4] Hash check wiring in `src/scenes/GameScene.ts`: after each ordinary tick call the session's `afterTick(state)` and send its message; on `desync` end the run view at once. Risk: high

### UI

- [ ] T043 [P] [US4] Out of sync screen in `src/scenes/GameScene.ts` and `src/ui/resultsLayout.ts` (+ test at the four sizes): heading Out of sync, "Your games drifted apart, so the run ended.", Back to room and Leave room. Risk: normal
- [ ] T044 [US4] Run quickstart.md scenario 10, once with the guest in WebKit. Risk: normal

---

## Phase 7: Polish & Cross-Cutting (slice 3)

- [ ] T045 [P] `CLAUDE.md`: `pnpm relay` in Commands; `relay/` and `src/net/` in Architecture; `room`, `roomScreen`, `?room=` and the room behaviour of `pause`/`step` in the debug section with a link to `specs/021-online-coop/contracts/debug-api.md`. Risk: normal
- [ ] T046 [P] `README.md`: how to play co-op locally (two windows, `pnpm relay`); that co-op is not yet playable on the public site or from a phone until the relay is deployed (owner-gated); roadmap updated. Risk: normal
- [ ] T047 [P] Contract cross-check: `specs/021-online-coop/contracts/debug-api.md` and `contracts/relay-protocol.md` match the code; fix docs wording only. Risk: normal
- [ ] T048 Quickstart single-player regression: a solo run starts paused at tick 0 in test mode, `step(60)` works, results show best times; `tests/core/bench.test.ts` unchanged. Risk: normal
- [ ] T049 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. No balance constants change, so no `pnpm balance` tables are needed. Risk: normal
- [ ] T050 Confirm nothing deploys: `wrangler.jsonc`, `.github/workflows/` and secrets untouched; no `VITE_RELAY_URL` set anywhere in the repo. Risk: normal

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → US1 → US2 → US3 and US4 → Phase 7.
- Inside Phase 2: T004, T005 [P] → T006; T007 [P], T009 [P], T014 [P], T015 [P] in parallel; T008 after T007; T010 after T009; T011 after T009; T012 after T007; T013 after T012; T016 after T007, T012, T015; T017 after T009 and T016.
- US1: T018 after T017; T019 [P-able with T021, T022]; T020 after T016; T023 after T021, T022; T024, T025 after T023; T026 after T023 and T020.
- US2 needs T020 (lockstep loop). US3 and US4 need US2's per-player drawing (T029) and can then run side by side (different parts of `GameScene.ts`, so merge carefully; they share one slice).
- All `tests/net/scenarios.test.ts` tasks append to the same file: run them in story order.

### Risk summary

- **Risk: high** (core, netcode, relay): T004–T013, T015–T018, T020, T027, T028, T033–T035, T041, T042 (22 tasks). Files: `src/core/{gems,run}.ts`, `src/net/{protocol,session,socket,coop}.ts`, `relay/{rooms,server}.ts`, `relay/cli.mjs`, the lockstep parts of `src/scenes/GameScene.ts`, their tests.
- **UI and docs**: T001–T003, T014, T019, T021–T026, T029–T032, T036–T040, T043–T050 (28 tasks).

## Parallel Examples

```text
# Slice 1, after Phase 1
T004 src/core/gems.ts | T005 src/core/run.ts | T007 src/net/protocol.ts | T009 relay/rooms.ts | T014 src/net/relayAddress.ts | T015 src/net/socket.ts

# US1 UI
T021 src/ui/text.ts | T022 src/ui/roomLayout.ts

# US2
T029 GameScene pools (drawing section) | T030 src/scenes/OfferPanel.ts + src/ui/offerLayout.ts

# US3
T036 GameScene down hero (drawing section) | T037 src/scenes/GiveUpPanel.ts + src/ui/pauseLayout.ts
```

## Implementation Strategy

- **MVP**: slice 1 + slice 2 (US1 + US2): two players create a room and play a run together on one machine.
- **Slice 3** completes the run lifecycle (down, leave, pause, gone friend) and the hash check, and documents the feature.
- Each slice keeps CI green and single-player behaviour unchanged; slices 2 and 3 carry Web QA evidence per quickstart.md.
