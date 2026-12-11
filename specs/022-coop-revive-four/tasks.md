---
description: "Tasks for co-op revive, four players and rejoining (spec 022, issue #6)"
---

# Tasks: Co-op: revive a downed friend, up to four players and rejoining

**Input**: Design documents from `specs/022-coop-revive-four/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: requested by the spec (SC-001, SC-002) and constitution VI: unit tests for the core rules, the relay, the protocol, the state codec and the session, plus one test per acceptance scenario (9) in `tests/net/scenarios022.test.ts` through the in-memory harness. Timing rules (1 s keep-alive, 5 s silence, 2 s reconnect, 60 s seat) run on manual clocks; no other timing tests.

**Organization**: by slice, then phase. Inside each phase, **Netcode** tasks (core, protocol, session, relay, coop; `Risk: high`) are listed apart from **UI** tasks (scenes, layouts, strings; `Risk: normal`). `[P]` tasks touch different files and depend on no unfinished task. **Player-visible** marks phases that change something a player can see or play.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US3 of spec.md
- Every task names the files it touches

## Slices (one PR each)

| Slice | Requirements | Phases | Tasks | Label |
|---|---|---|---|---|
| 1. Revive, four players, wave scaling (+ these plan docs) | FR-001, FR-002, FR-003 (+ FR-004's relay-side gone rule, plan.md "Slices") | 1, 2, 3 (US1), 4 (US2) | T001–T028 (28) | `ui` |
| 2. Rejoining | FR-004 (held seats, lines), FR-005, FR-006, FR-007's rejoin parts | 5, 6 (US3), 7 | T029–T048 (20) | `ui` |

| Phase | Tasks | Player-visible |
|---|---|---|
| 1. Core rules | T001–T006 | no (rules only reachable through phases 3–4; single-player play unchanged) |
| 2. Network for up to four players | T007–T014 | no (two-player co-op must play exactly as before) |
| 3. US1 Revive | T015–T020 | **yes** (ring, sound, beam, down line) |
| 4. US2 Four players | T021–T028 | **yes** (room of four, tags, results, lines, more enemies) |
| 5. Rejoin foundation | T029–T035 | no |
| 6. US3 Rejoin | T036–T043 | **yes** (rejoining screen, lost/back lines, reload) |
| 7. Polish | T044–T048 | docs only |

---

# Slice 1 — FR-001 to FR-003

## Phase 1: Core rules (slice 1, not player-visible on its own)

**Purpose**: reviving, away, `down` and wave scaling in `src/core/`, unit-tested. Blocks every story.

### Netcode (Risk: high, `src/core`)

- [x] T001 [P] Fields and constants: `Player.revive` and `Player.away` (data-model.md `Player.revive`, `Player.away`, appended after `offerSource`), `RunConfig.down` (data-model.md `RunConfig.down`), `'revive'` in `GameEventKind` in `src/core/types.ts`; `REVIVE_TICKS`, `REVIVE_RADIUS`, `REVIVE_HEALTH_SHARE` in `src/core/balance.ts` (data-model.md "Constants"). Risk: high
- [x] T002 `createRun` in `src/core/run.ts`: `revive: 0`, `away: false` per player; `config.down` downs those players (`health = 0`), ignored when it lists every player, ids outside the run dropped (research.md R4, R12). Risk: high
- [x] T003 [P] `updateReviving(state)` in new `src/core/revive.ts` per data-model.md "`updateReviving`" (squared distance, ±1 per tick, floor 0, revive at 180 to half max health, `revive` event, away → 0; only with more than one player) (research.md R1). Risk: high
- [x] T004 `stepRun` in `src/core/run.ts`: the away rule at the top of every step with more than one player (research.md R2), `updateReviving` after `applyRegeneration` and before `updateGems` in ordinary ticks only (data-model.md "Step order"); update the `stepRun` doc comment. Risk: high
- [x] T005 [P] Wave scaling in `spawnEnemies` in `src/core/spawn.ts`: next spawn `max(1, floor(base × 2 / (L + 1)))` with `base` the wave interval (× `BOSS_SPAWN_INTERVAL_FACTOR` while a boss lives) and `L` the living heroes (research.md R3); update the doc comment. Risk: high
- [x] T006 Core tests (SC-001) in new `tests/core/revive.test.ts` and `tests/core/bench.test.ts`: revive after exactly 180 ticks within 64 units with half max health (Dash, Orbit and Brick), build/level/xp unchanged, a `revive` event; progress −1 out of range, never below 0; two friends in range no faster; a reviver killed by contact damage that tick does not count; decision steps leave progress as it is; a give-up from a down player makes it away (progress 0, no gain) until a command without give-up; a revived hero has no `offer`, `offersOwed` or `chestsOwed` after a chest opened while it was down; all down still ends `'died'`; `down` ignored when it lists every player; next spawn after interval, ⌊interval × 2 / 3⌋, ⌊interval / 2⌋, ⌊interval × 2 / 5⌋ ticks with 1 to 4 living heroes (and with a boss); a four-player run with a revive, a give-up and the same seed and commands gives the same hash twice; bench: new `PINNED` values, and the state with `revive` and `away` stripped from every player hashes to the old values kept as `PINNED_BEFORE_022` (research.md R4). Risk: high

**Checkpoint**: `pnpm test` green; single-player play unchanged (stripped-hash check).

---

## Phase 2: Network for up to four players (slice 1, not player-visible on its own)

**Purpose**: the relay of four with broadcast, room phase and the relay's gone rule; protocol, session and coop for N players; the harness of four. Two-player co-op keeps working throughout.

### Netcode (Risk: high)

- [x] T007 [P] Protocol in `src/net/protocol.ts` per contracts/relay-protocol.md: `RunSetup.heroes` 2–4 (data-model.md `RunSetup.heroes`), `RunSetup.down` (data-model.md `RunSetup.down`), relay kinds `created { player }`, `joined { player, present }`, `arrived`, `gone`, `left { player }`, `alive`, `fwd { from }`, errors `started` and `ended`; client kinds `begin`, `over`, `alive`; `join.seat` (data-model.md `Join.seat`) parsed now, used in slice 2; the 1 KB rule unchanged (data-model.md `Message.text`). Extend `tests/net/protocol.test.ts` (round trips, `heroes` of 1 or 5 refused, a `down` listing every player refused, `from` out of range refused). Risk: high
- [x] T008 [P] Relay room table in `relay/rooms.ts` (data-model.md "Relay room table", `Room.seats`, `Relay.silence`): four seats, lowest free id, `joined`/`arrived`, broadcast `fwd { from }`, phase `lobby`/`run` from `begin`/`over` (research.md R5), `error full` and `error started`; `heard(conn, now)`, `tick(now)` and `now` on `open`/`receive`/`close`; a connection silent 5000 ms or closed is gone: everything already received was forwarded (frames are handled in order), the others get `left { player }` (slice 1 holds no seat, so a gone player is shown as spec 021's "left"; slice 2's T031 sends `gone` and holds the seat), the connection is closed and later frames ignored; `leave` → `left { player }`; in `run` the host leaving is like anyone leaving, in `lobby` it closes the room as in spec 021; `alive` from a page counts as heard. Risk: high
- [x] T009 Relay tests in `tests/relay/rooms.test.ts` with a manual clock (SC-002): four admitted with ids 0–3, a fifth `full`; a join during `run` `started`; `fwd` reaches every other player of the room and no other room; gone 5 s after the last frame or pong and at once on close, after forwarding everything it sent; nothing still arriving from a gone connection is forwarded; `left` on leave; nothing held once every seat is empty. Keep the spec 021 cases passing (adapted to `player` fields). Risk: high
- [x] T010 Relay server in `relay/server.ts`: protocol `ping` to every connection each second, `pong` → `rooms.heard`, `rooms.tick(Date.now())` each second, relay `alive` to every connection each second (research.md R6). Risk: high
- [x] T011 [P] Session for N players in `src/net/session.ts` (data-model.md "Lockstep session"): `createSession(local, count, now)`; per-player commands, `remoteNext`, `status`; `playerGone(id)`, `playerLeft(id)` (give-up from the first missing step, pause dropped at once, hashes dropped); `waitingFor`; hashes sent to all and compared with every other player, `hashCheck.remote` as `{ id, hash }[]`; remove `lastHeard`, `friendGone`, `tick(now)` and the 5 s rule (research.md R6, R7). Risk: high
- [x] T012 Session tests in `tests/net/session.test.ts` (SC-002): three and four sessions fed the same messages run the same commands; a gone player's give-up is substituted from the same step on every session; a gone player's pause ends at once; a mismatch with any player ends as `desync`; spec 021's two-player cases still pass with `count` 2. Risk: high
- [x] T013 Coop service for N in `src/net/coop.ts` (data-model.md "Coop service"): seats of four with `tag` and `status`, `local` 0–3, `inRoom` replacing `friendInRoom` (Start needs at least two present, every present one picked and on the room screen), `begin` before `start`, `over` when the run ends, `fwd { from }` routed to the session, relay `gone`/`left` → session, `alive` every second from `tick()`, and `tick()` driven by `setInterval(() => coop.tick(), 250)` in `src/main.ts` instead of the per-frame `coop.tick()` calls in `src/scenes/GameScene.ts` (research.md R10); extend `tests/net/coop.test.ts`. Risk: high
- [x] T014 Harness of four in `tests/net/harness.ts`: `createHarness(count = 2)` with `browsers[0..count-1]` (`host`/`guest` kept as aliases of 0 and 1), the relay's manual clock, `tickRelay(ms)`; spec 021's `tests/net/scenarios.test.ts` keeps passing. Risk: high

**Checkpoint**: lint, typecheck, test, build green; two-player co-op plays as before (spec 021 scenario tests).

---

## Phase 3: User Story 1 - Revive a downed friend (P1, slice 1) — player-visible

**Goal**: a ring fills around a down friend's hero while a living hero stands next to it; at 3 s the friend is back with half health.

**Independent Test**: quickstart.md scenarios 1–3.

### Netcode (Risk: high)

- [x] T015 [US1] Scenario tests in new `tests/net/scenarios022.test.ts`: US1 AS1 (two browsers, `down: [1]`, the host still: both cores show player 1 at half max health and `revive` 0 after 180 ticks, a `revive` event), US1 AS2 (the host steps out of range: `revive` falls, the hero stays down on both), US1 AS3 (every hero down: both cores `'died'`). Risk: high
- [x] T016 [US1] `?down=<ids>` in `src/debug/flags.ts` (+ `tests/debug/flags.test.ts`) and in the host's setup in `src/scenes/RoomScene.ts` (`RunSetup.down`, data-model.md `RunSetup.down`); `GameScene` passes `setup.down` to `createRun` as `RunConfig.down` (research.md R12). Risk: high

### UI

- [x] T017 [P] [US1] Revive sound and beam: `revive: 'sound.levelUp'` in `EVENT_SOUNDS` in `src/audio/select.ts`; a `levelUpBeam` on a `revive` event in `src/render/effects/moments.ts` (+ tests in `tests/audio/` and `tests/render/`). Risk: normal
- [x] T018 [US1] Revive ring in `src/scenes/GameScene.ts` with its style in `src/render/` (research.md R13): one ring per down, not away player, swept `revive / 180`; `drawn().reviveRings` in `src/debug/api.ts` (contracts/debug-api.md). Risk: normal
- [x] T019 [P] [US1] "You are down. A friend can revive you." in `src/ui/text.ts` and its use in `src/scenes/GameScene.ts` (camera keeps following the living hero with the lowest id); `snapshot().run.players[i].revive` and `away` in `src/debug/api.ts` (+ `tests/debug/api.test.ts`). Risk: normal
- [x] T020 [US1] Run quickstart.md scenarios 1–3 (Web QA evidence for slice 1). Risk: normal

**Checkpoint**: a down friend is revived on both screens.

---

## Phase 4: User Story 2 - Four players in one run (P1, slice 1) — player-visible

**Goal**: up to four players join, pick, start and play one world; more enemies with more living heroes.

**Independent Test**: quickstart.md scenarios 4–7.

### Netcode (Risk: high)

- [x] T021 [US2] Scenario tests in `tests/net/scenarios022.test.ts`: US2 AS1 (four browsers join, pick and start: four cores with four heroes and equal hashes at every compared tick), US2 AS2 (a fifth join gets notice `full`), US2 AS3 (same seed, 1200 ticks: kills plus enemies alive higher with four players than with two, `invulnerable`). Risk: high
- [x] T022 [US2] Co-op loop for N in `src/scenes/GameScene.ts` and `src/scenes/RoomScene.ts`: `heroes` of 2–4 from the setup, the local id 0–3, steps from the N-player session, `coop.endRun()` (`over`) on results and Out of sync, Back to room only while the host is present (spec "Rooms and relay"). Risk: high

### UI

- [x] T023 [P] [US2] Strings in `src/ui/text.ts`: tags P1–P4, "Player N paused", "Player N left", "Waiting for your friends to choose…", "Waiting for your friends…", "The run has already started.", with helpers picking the two-player wording of spec 021 when there are two players (research.md R13; spec "Lines about other players"). Risk: normal
- [x] T024 [P] [US2] Room screen of four in `src/ui/roomLayout.ts` (+ `tests/ui/roomLayout.test.ts` at 1280×720, 390×844, 844×390 and 640×280: up to four tags per card, inside the screen, no overlap, buttons ≥ 44 × 44 px, text ≥ 12 px) and `src/scenes/RoomScene.ts` (tags `P1`–`P4` and `You`, the Start rule of T013, the `started` notice); `roomScreen.cards[].tags` in `src/debug/api.ts`. Risk: normal
- [x] T025 [P] [US2] Results of four rows in `src/ui/resultsLayout.ts` (+ test at the four sizes) and `src/scenes/GameScene.ts`: tag, hero and level per player. Risk: normal
- [x] T026 [US2] In-run view for four in `src/scenes/GameScene.ts`: `MAX_PLAYERS = 4` for every per-player pool; a tag text above each other player's hero (`drawn().tags`); the lines of T023 in the offer panel (`src/scenes/OfferPanel.ts`), the waiting line, the friend-paused screen (`src/scenes/GiveUpPanel.ts`, `src/ui/pauseLayout.ts`) and the left banner. Risk: normal
- [x] T027 [US2] Debug API room changes in `src/debug/api.ts` (+ test): `room.players` `{ id, tag, hero, status }`, `localPlayer` 0–3, `hashCheck.remote` list, `friendGone` removed (contracts/debug-api.md). Risk: normal
- [x] T028 [US2] Run quickstart.md scenarios 4–7 and the single-player regression (Web QA evidence for slice 1); paste the `pnpm balance` per-hero table and damage bench from before and after T005 in the slice 1 PR description (CLAUDE.md: wave constants; single-player tables should be equal). Risk: normal

**Checkpoint (end of slice 1)**: lint, typecheck, test, build green; four contexts play one run; a revive works; single-player unchanged.

---

# Slice 2 — FR-004 to FR-006

## Phase 5: Rejoin foundation (slice 2, not player-visible on its own)

**Purpose**: held seats, the state message, the codec, the rejoin session and the coop's rejoin flow, unit-tested.

### Netcode (Risk: high)

- [x] T029 [P] State codec in new `src/net/stateCodec.ts` with `tests/net/stateCodec.test.ts` (research.md R9; data-model.md `StateData.state`): markers for `-0`, `NaN`, `±Infinity`; `decodeState` with try/catch and the structural check; tests: a four-player state with a planted `-0` round-trips with `Object.is` on every leaf and equal `hashState`; a broken or truncated text decodes as null. Risk: high
- [ ] T030 [P] Protocol in `src/net/protocol.ts`: relay `returned`, `state { data }`, `joined.rejoin`; client `state { to, data }` up to 262144 bytes (data-model.md `Message.text`, `State.to`, `StateData.step`, `StateData.hash`); peer `rejoinAt` (data-model.md `RejoinAt.player`, `RejoinAt.step`); `join.seat` sent (data-model.md `Join.seat`); extend `tests/net/protocol.test.ts`. Risk: high
- [ ] T031 Relay held seats and state in `relay/rooms.ts` and `relay/server.ts` (data-model.md `Seat.heldUntil`, `State.to`; contracts/relay-protocol.md): a gone seat (not `leave`) is held 60000 ms, then `left { player }`; in `run` a join takes the named held seat, else the lowest held one → `joined { rejoin: true }` and `returned { player }`; no held seat → `started`; nobody present → `ended` and the room closes; in `lobby` a join naming a held seat → `ended` and the seat freed; `state` forwarded to that seat only, once, up to 256 KB, every other frame over 1 KB `tooLarge`; nothing of a state kept after forwarding; the room stays open while anyone is present or a seat is held; `maxPayload` 270336 in the server. Risk: high
- [ ] T032 Relay tests in `tests/relay/rooms.test.ts` (SC-002): a seat held 60 s and given back on rejoin by seat id and by lowest held; `left` after 60 s; `ended` after the run ended and with nobody present; a 256 KB `state` reaches only its seat, a second one and one to a seat that did not rejoin are refused; a 1025-byte `fwd` is `tooLarge`; nothing held once the room closed. Risk: high
- [ ] T033 Rejoin in the session, `src/net/session.ts` (research.md R8; data-model.md "Lockstep session"): `playerBack(id, step)` with `backAt`; `createRejoinSession(local, count, step, present, now)` accepting each other player's first batch whatever its `from` and dropping commands before `step`. Risk: high
- [ ] T034 Rejoin in the coop, `src/net/coop.ts` (research.md R8, R10; data-model.md `Coop.lastFromRelay`, `Coop.nextAttempt`, `Coop.stateDue`): loss on socket close or 5000 ms without a relay frame during a run → `connection = 'rejoining'`, first attempt after 2000 ms, then every 2000 ms, deadline 60000 ms → `connectionLost`; `join { seat }`; on `returned` the namer (lowest present id, from relay notices) sends `rejoinAt { step: nextStep + 60 }` before its next batch and, at that step, `state { to, data }` encoded by `encodeState`; the rejoining page buffers commands, decodes, checks the hash, sets `rejoin`, or shows `couldNotRejoin` and sends `leave`; no state within 5000 ms → close and retry; `ended` → notice `ended`; `dropConnection()`; the page address with `room=<code>` kept among its other parameters via `history.replaceState` (in `src/scenes/RoomScene.ts`/`src/main.ts`, removed on leaving). Risk: high
- [ ] T035 Session and coop tests in `tests/net/session.test.ts` and `tests/net/coop.test.ts` (SC-002): three sessions agree on `backAt`; the rejoining session refuses a state whose hash differs (`couldNotRejoin`, `leave` sent); no state in 5 s closes and retries; the first reconnect waits 2 s; the 60 s deadline gives `connectionLost`; a page silent from the relay for 5 s counts as lost. Risk: high

**Checkpoint**: unit tests green; no screen changed yet.

---

## Phase 6: User Story 3 - Rejoin after a dropped connection (P1, slice 2) — player-visible

**Goal**: a dropped or reloaded page rejoins the same run within 60 s, its hero down and revivable.

**Independent Test**: quickstart.md scenarios 8–11.

### Netcode (Risk: high)

- [ ] T036 [US3] Scenario tests in `tests/net/scenarios022.test.ts`: US3 AS1 (four browsers; one drops, the others play on with its hero down and `away`; it rejoins, all report the same hash at the next three compared ticks, its hero down with `away` false; then revived — the SC-001 copy-and-carry-on check through the real codec), US3 AS2 (a fresh coop with only the code takes the held seat), US3 AS3 (60 s pass: `left` on the others, `connectionLost` on the page, the run goes on). Risk: high
- [ ] T037 [US3] Rejoin start in `src/scenes/GameScene.ts` and `src/scenes/RoomScene.ts`: a matched rejoin starts `GameScene` from the decoded state and the rejoin session (no `createRun`), the camera on the local hero; a page reloaded with `?room=` that gets `joined { rejoin }` goes to the run without the room screen. Risk: high

### UI

- [ ] T038 [P] [US3] Strings in `src/ui/text.ts`: "Player N lost the connection" / "Your friend lost the connection", "Player N is back", "Connection lost. Rejoining…" with seconds, "Waiting for Player N…", "Could not rejoin.", "The run has ended.". Risk: normal
- [ ] T039 [US3] Rejoining screen in `src/scenes/GiveUpPanel.ts` and `src/ui/pauseLayout.ts` (+ test at the four sizes): heading, seconds left, Leave; `snapshot().pause.screen` `'rejoining'` with `seconds` (contracts/debug-api.md). Risk: normal
- [ ] T040 [US3] Lines in `src/scenes/GameScene.ts`: lost the connection (3 s) on `gone`, left on `left`, is back (3 s) when the returning player's first command is taken, "Waiting for Player N…" at a rejoin step after 1 s; a gone hero drawn faded with no ring (FR-004). Risk: normal
- [ ] T041 [US3] Notices on the select and friend menu in `src/scenes/TitleScene.ts` and `src/scenes/RoomScene.ts`: `couldNotRejoin`, `ended`, `connectionLost` after the 60 s. Risk: normal
- [ ] T042 [US3] Debug API in `src/debug/api.ts` (+ test): `connection` `'rejoining'`, `status` `'gone'`, `rejoin`, `__blocky.dropConnection()` (contracts/debug-api.md). Risk: normal
- [ ] T043 [US3] Run quickstart.md scenarios 8–11 and the single-player regression (Web QA evidence for slice 2). Risk: normal

**Checkpoint**: a dropped, reloaded or closed page behaves as US3 says.

---

## Phase 7: Polish & cross-cutting (slice 2, docs only)

- [ ] T044 [P] `CLAUDE.md`: `relay/` four seats, gone rule, held seats and the state message; `src/net/stateCodec.ts`; debug section: `revive`, `away`, room `status`, `rejoin`, `reviveRings`, `tags`, `dropConnection()`, `?down=`, the `room=` address, link to `specs/022-coop-revive-four/contracts/debug-api.md`. Risk: normal
- [ ] T045 [P] `README.md`: reviving, up to four players, rejoining; roadmap updated. Risk: normal
- [ ] T046 [P] Contract cross-check: `specs/022-coop-revive-four/contracts/*.md` match the code; fix docs wording only; add "about" to FR-003's rates in `spec.md` (wording fix, research.md R3). Risk: normal
- [ ] T047 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` (no balance constant changes in slice 2, so no `pnpm balance` tables). Risk: normal
- [ ] T048 Confirm nothing deploys: `wrangler.jsonc`, `.github/workflows/` and secrets untouched; no `VITE_RELAY_URL` set. Risk: normal

---

## Dependencies & Execution Order

- Slice 1: Phase 1 → Phase 2 → US1 → US2. Slice 2: Phase 5 → US3 → Phase 7. Slice 2 needs all of slice 1.
- Phase 1: T001 → T002, T003 [P], T005 [P] → T004 (needs T003) → T006.
- Phase 2: T007 [P], T008 [P], T011 [P] in parallel; T009, T010 after T008; T012 after T011; T013 after T007, T011; T014 after T008, T013.
- US1: T015 after T014 and T004; T016 after T013; T017 [P] after T001; T018 after T004; T019 [P]; T020 last.
- US2: T021 after T014; T022 after T013; T023–T025 [P]; T026 after T022, T023; T027 after T013; T028 last.
- Phase 5: T029 [P], T030 [P]; T031 after T030; T032 after T031; T033 after T030; T034 after T029, T031, T033; T035 after T034.
- US3: T036 after T034; T037 after T034; T038 [P]; T039–T041 after T038; T042 after T034; T043 last.
- `tests/net/scenarios022.test.ts` tasks (T015, T021, T036) append to one file: in story order.
- Balance note: T005 changes spawn timing only with more than one living hero; T028 puts the `pnpm balance` tables in the slice 1 PR description.

### Risk summary

- **Risk: high**: T001–T016, T021, T022, T029–T037 (27 tasks). Files: `src/core/{types,balance,run,spawn,revive}.ts`, `src/net/{protocol,session,coop,stateCodec}.ts`, `relay/{rooms,server}.ts`, the lockstep and rejoin parts of `src/scenes/{GameScene,RoomScene}.ts`, their tests.
- **UI and docs**: T017–T020, T023–T028, T038–T048 (21 tasks).

## Parallel Examples

```text
# Phase 1
T003 src/core/revive.ts | T005 src/core/spawn.ts

# Phase 2
T007 src/net/protocol.ts | T008 relay/rooms.ts | T011 src/net/session.ts

# US2 UI
T023 src/ui/text.ts | T024 src/ui/roomLayout.ts + RoomScene | T025 src/ui/resultsLayout.ts

# Phase 5
T029 src/net/stateCodec.ts | T030 src/net/protocol.ts
```

## Implementation Strategy

- **MVP = slice 1**: reviving and rooms of four, the issue's first two scenarios; the relay already decides when a player is gone, so four browsers stay in step.
- **Slice 2** adds rejoining (issue scenario 3) and the docs.
- Each slice keeps CI green and single-player play unchanged; both carry Web QA evidence per quickstart.md.
