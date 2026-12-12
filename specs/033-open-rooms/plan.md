# Implementation Plan: Open rooms: see the rooms waiting for players and join one

**Branch**: `dudusotero/214-s1-open-rooms` | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/033-open-rooms/spec.md` (GitHub issue #214), building on specs 021, 022, 023, 027 and 031

## Summary

A host can open a room to everyone; the co-op menu lists the open rooms; in an open room the run starts with those who are ready and nobody holds it for more than 30 s. The relay keeps one more fact per room and answers one more question. The page's room service asks for the list, decides who starts and keeps a 30 s clock per player outside the core. Four slices: the relay, the page's side of list and start, the 30 s rules, and last the screens, which are the only thing that turns the feature on.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5, `ws` (dev relay); no new dependencies

**Storage**: none; the relay keeps `open` and `site` in memory with the room

**Testing**: Vitest on the pure relay and on two to four room services over the in-memory relay (`tests/net/harness.ts`); Web QA once per acceptance scenario ([quickstart.md](./quickstart.md))

**Target Platform**: as spec 001; the relay is the Worker of spec 023

**Project Type**: static browser game with a relay that forwards messages and now lists open rooms

**Performance Goals**: at most 16 list messages a minute (SC-003); one look at up to four clocks per reading

**Constraints**: `src/core/`, the run state and its hash unchanged; 1 KB a message; pages loaded before the release play on with the new relay, and new pages work with today's relay; main can be released after every slice

**Scale/Scope**: 25 rooms, 100 connections; 3 new message kinds, 3 new optional fields, 2 new pure modules, 1 list, 1 switch, 2 countdowns

No open question: [research.md](./research.md) settles what the spec left to the plan and says what was tried.

## Key Decisions

1. **`site` is the mark** (R1, R2): one field shows that a page knows open rooms and keeps previews apart; the relay's `open` in its answer shows that the relay knows them.
2. **The relay counts silence before it asks, and only from a question the page must answer** (R3). First slice; it repairs private rooms too.
3. **The relay is the single source of "open"** (R4): frozen while a run is on, so pages that reload learn it from `joined`.
4. **The room service owns the list, the start rule and the clock** (R5, R6, R7); scenes draw and pass input on. At 30 s it calls a listener, because Options stops the run's scene.
5. **Both traps of FR-005 are closed where the messages arrive** (R6): messages from a seat that did not start are ignored, and the run's message says who started.
6. **A returning player does not depend on one page** (R9): the relay asks again when the page that was to answer is lost. Two lines of rule that this feature's own 30 s drop makes necessary.
7. **No flag** (R12): without the screens of slice 4 no room can be open.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.* Constitution 1.0.4.

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | 1.0.4 names the list of open rooms (PR #230, merged by the owner). The relay gets no game rule: it compares, counts and forwards. No new dependency, menu or setting beyond the list and the switch |
| II. Original content | PASS | Own text and shapes |
| III. Deterministic core | PASS | `src/core/` unchanged. The 30 s reach the run only as commands; the clock is outside the state |
| IV. Spec-driven factory | PASS | Issue #214, spec merged (PR #228). The changed relay goes live only with a release the owner approves; no slice touches workflows or `relay/wrangler.jsonc` |
| V. Proof of Done | PASS | Unit and room tests in every slice; Web QA for slice 4, the only one a player can see |
| VI. Proportionate rigor | PASS | 8 requirements, 6 criteria; one test per scenario and per fault that was reproduced. No test for hypothetical timing |
| VII. Desktop and touch | PASS | Keys and touch for the list and the switch; four sizes |

Technical Constraints ("only forwards game inputs and lists the rooms open to everyone, and stores nothing"): PASS. Post-design re-check (after data-model, contracts and quickstart): PASS.

## High-risk areas touched

- **Every room's silence rule** (slice 1): a fault here closes rooms or keeps dead players. It runs in both relays from one function, with a test that fails on today's code.
- **Old pages on the new relay** (slice 1): one wrong field ends their run. A test holds the exact messages an unmarked page gets.
- **Lockstep and rejoin** (slices 2 and 3): who started, who has the run, a pause held on arrival. Random rooms are run before each review.
- **Outside open rooms too**: the silence rule, the 101st connection and the repeated `returned` (slice 1), messages of players who did not start, the empty seat after a reload (slice 2), the pause of a page that is hidden when its run arrives (slice 3), "Play together" and a menu connection that closes without "Connection lost" (slice 4). The PRs say so.

## Project Structure

### Documentation (this feature)

```text
specs/033-open-rooms/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0, with the spec review's notes
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1: what Web QA follows
├── contracts/
│   ├── relay-protocol.md
│   └── debug-api.md
├── checklists/requirements.md
└── tasks.md             # Phase 2
```

### Source Code (repository root)

```text
relay/
├── rooms.ts             # beat, silence, site, open, list, seats, repeated returned, 101st connection
├── hub.ts, server.ts    # call rooms.beat
src/net/
├── protocol.ts          # the new messages and fields
├── coop.ts              # list, switch, start, clocks, hidden page
└── holdClock.ts         # NEW, pure
src/main.ts              # passes the site
src/ui/
├── text.ts, roomLayout.ts
└── openListInput.ts     # NEW, pure
src/scenes/              # RoomScene, GameScene, OfferPanel, TitleScene
src/debug/api.ts
tests/relay/{rooms,hub}.test.ts, tests/net/{protocol,coop}.test.ts
tests/net/harness.ts
tests/net/scenarios033.test.ts, tests/net/holdClock.test.ts, tests/ui/openListInput.test.ts   # NEW
README.md, CLAUDE.md     # last slice
```

**Structure Decision**: single project; existing folders. `src/core/`, `lab/`, `src/net/session.ts` and the workflows stay untouched.

## Slicing proposal

Four PRs; the first carries this feature's documents. Tasks in [tasks.md](./tasks.md).

| Slice | Tasks | Needs | Risk | `ui` |
|---|---|---|---|---|
| 1. The relay | T001 to T009 (9) | main | high: relay, and the silence rule changes every room | no |
| 2. The page's side of list, switch and start | T010 to T017 (8) | slice 1 | high: netcode, who is in a run | no |
| 3. The 30 s rules | T018 to T023, T037 (7) | slice 2 | high: netcode, rejoin | no |
| 4. The screens, switched on | T024 to T036 (13) | slice 3 | high: keyboard and touch input, and it turns the netcode on | yes |

Slice 4 is three steps for fresh workers: **4a** pure modules and the run screen (T024 to T030), **4b** the co-op screens (T031 to T033), **4c** documents and final checks (T034 to T036). Every other slice is one step.

**What a player sees on main after each slice**: 1 to 3, the same game, without the faults named above; 4, the whole feature. The relay of slice 1 may go live with any release after it: nobody asks it for a list until slice 4.

**Why not fewer**: each slice is one kind of reading for the reviewer and fits one worker's context. **Why not the silence rule alone**: it is three tasks, in the function that the rest of slice 1 also changes; T001 and T002 come first and are one commit of their own.

## Complexity Tracking

Nothing to justify.
