# Implementation Plan: Co-op: the run waits for the last player standing to reconnect

**Branch**: `dudusotero/199-s1` | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/031-coop-wait-reconnect/spec.md` (GitHub issue #199), building on specs 021, 022, 023 and 027

## Summary

When every standing hero belongs to a player who lost the connection, each connected page stops before the same step and waits up to the 60 s the relay holds the seat. The lockstep session decides it from the standing heroes, the step's commands and the relay's notices. The page with the lowest id answers a return at once with the run at that step, and with what the returning page cannot know: the commands already sent, the shared pauses and who is out. The core, the run state and the relay do not change. Two slices: the netcode, tested but switched off in the game, then the switch, the waiting screen and the rejoin fixes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: nothing new is saved. During a run in a room the tab's own history entry (`history.state`) holds the room code and the seat (research R8)

**Testing**: Vitest with two to four coop services on the in-memory relay (`tests/net/harness.ts`); Web QA once per acceptance scenario ([quickstart.md](./quickstart.md))

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game with a relay that forwards messages

**Performance Goals**: no extra message while a run plays or waits; the rule costs one look at up to four heroes per step

**Constraints**: every page stops at the same step; 1 KB a message, 256 KB for the run; no change in `relay/`, `src/core/` or the fields of the run state

**Scale/Scope**: 1 rule, 1 optional field of one message, 1 screen on an existing panel, 1 retry branch, 1 remembered seat

No open question: [research.md](./research.md) settles what the spec left to the plan. The design was tried in a throwaway prototype on the in-memory relay, not committed; what it showed is in research R9.

## Key Decisions

1. **The wait is computed, never stored** (R1): the session answers "who does this step wait for?" from the standing heroes it was given for this step, the commands it holds and the relay's notices. A notice that arrives while no frame runs changes the answer by itself.
2. **A give-up enters a step only when the step runs** (R2): `ready` no longer writes it; `take` fills it in.
3. **The answer to a return carries the held commands** (R3, R4): those of every other player from the stopped step on, gone and left players included. The returning player's own old commands are dropped first, on every page.
4. **Repeats are skipped by a limit per player** (R5): whatever ends at or before the commands the run's message gave is a repeat.
5. **One answer path for every early return** (R4): a return before the stopped step keeps today's 60 steps ahead, and is named again for the stopped step if the run gets to wait there.
6. **A refused retry is not the end** (R7): `started` while rejoining means "try again in 2 s" until the page's 60 s pass.
7. **A reloaded page knows its seat** (R8): decided with the Coordinator on 2026-12-12.
8. **Switched off until the screen exists** (R10): in slice 1 the game scene tells the session that nobody stands, so no wait can start.

## Spec review notes (PR #217, review 6310860700)

The two BLOCKING ones are fixed in the spec (b2a4854); R4 and R7 plan them. The other five, each checked against the code:

| Note | Outcome |
|---|---|
| "When the 60 s pass during the pause" holds only for a player who stays offline | Confirmed: `gone()` in `relay/rooms.ts` sets `heldUntil` anew each time. Wording fixed in the first clarification and the edge case: 60 s from the last time the relay lost the player. The screen's seconds follow it, since every `gone` notice starts them anew (data-model.md `goneSince`) |
| A phone that suspends the hidden page closes its connection | Confirmed: the answer needs the socket and the last state but no frame (R6), so a closed socket ends it. Wording added to the edge case |
| Spec 022 FR-002 and its lockstep bullet are missing from "Changes to earlier specs"; README line 47 becomes incomplete | Confirmed in both files. Added to the spec's list; the README paragraph is T021 |
| Three things for the plan | (1) when a give-up enters a step: R2. (2) which held commands travel: R3. (3) how repeats are skipped: R5. Tested by T007 and T009 |
| A preview has production's version and relay (second part of the same note) | Confirmed: both carry `package.json`'s version. An old page refuses a run that carries the new field, as Connection lost. Accepted until the release: the room link carries the preview's own address, so only a typed code can mix the two. Wording added to the spec's assumption; the PRs say to open the same address on both devices |
| The two polls of SC-004 must start as soon as `waitingForGone` shows | Wording fixed in SC-004 and followed in quickstart C1 |

## Harder runs (#172)

Checked on main at d1b50f6: `growth.ts` and `GROWTH_BY_LIVING` touch neither the wait, the give-up step nor the state hash, and need no change here.

- **The wait**: the growth is computed inside `spawnEnemies` and `applyContactDamage` from the state's tick and its heroes with health above 0. Both run only in an ordinary tick of `stepRun`. No step runs during a wait, so neither number moves. An awaited hero stands throughout, so the enemies after the wait are as tough as if nobody had dropped.
- **The give-up step**: when every living player gives up, `stepRun` returns before any spawn or damage, so the growth is never read. When one awaited player is back and another falls at the stopped step, that hero's health becomes 0 before the spawn step, so the growth reads the smaller number of living heroes in the same tick, on every page alike. That is how such a fall already works.
- **The state hash**: the growth is never stored. Only its effect is, as the health of an enemy, which travels in the run's message like today.

So no test of this feature needs a run past 5:00.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No menu, setting, dependency or relay change. The screen is the panel co-op already uses |
| II. Original content | PASS | Own text only |
| III. Deterministic core | PASS | `src/core/` unchanged; the wait is outside the run state and its hash |
| IV. Spec-driven factory | PASS | Issue #199, spec merged (PR #217), two slice PRs. The relay is neither changed nor deployed |
| V. Proof of Done | PASS | Session and room tests; Web QA for slice 2, the one a player can see |
| VI. Proportionate rigor | PASS | One test per acceptance scenario, the rule of SC-001 and the cases SC-002 and SC-003 name. Rare orders of messages are reasoned in research, not tested |
| VII. Desktop and touch | PASS | Q or the Leave button; the four sizes of FR-005 |

Post-design re-check (after data-model, contracts and quickstart): PASS.

## High-risk areas touched

- **Lockstep** (`src/net/session.ts`): pages that decide differently drift apart. Every input of the rule reaches every page in the same order (R1), and SC-001 has a test with two sessions fed the same messages.
- **Rejoin** (`src/net/coop.ts`, `src/net/protocol.ts`): earlier co-op work had its blockers here. The reload path and the refused first retry have tests of their own (T009, T013, T014).
- **Outside the wait too**: T013 and T014 also change a rejoin without a wait. A switch of network no longer ends in "Connection lost", and a reload takes its own seat also when a lower one is held. The slice 2 PR says both, so the reviewer and Web QA look there.

## Project Structure

### Documentation (this feature)

```text
specs/031-coop-wait-reconnect/
├── spec.md
├── plan.md                    # This file
├── research.md                # Phase 0
├── data-model.md              # Phase 1: the session's new parts, the run's message, the seat
├── quickstart.md              # Phase 1
├── contracts/
│   ├── peer-messages.md       # the `wait` field of the run's message, the seat of a join
│   └── debug-api.md           # room.waitingForGone, pause screen waitingForGone
├── checklists/requirements.md
└── tasks.md                   # Phase 2
```

### Source Code (repository root)

```text
src/net/
├── session.ts       # the rule, goneSince, waitData, the repeats, give-ups only in take
├── protocol.ts      # StateData.wait: encode and parse
├── coop.ts          # the answer at the stopped step, the retry after `started`, join with a seat
└── heldSeat.ts      # NEW, pure: the seat as kept in history.state
src/main.ts          # writes and reads the tab's history entry
src/scenes/
├── GameScene.ts     # passes who stands, the waiting screen, the heading of the results
└── RoomScene.ts     # the page-load join names the seat
src/ui/
├── text.ts          # the waiting headings, resultsHeading
└── giveUpInput.ts   # keys of the waiting screen
src/debug/api.ts     # the fields of FR-007
tests/net/harness.ts                 # who stands, hidden page, cut network, reload
tests/net/session.test.ts            # SC-001
tests/net/scenarios031.test.ts       # NEW: SC-002, SC-003
tests/net/{coop,protocol}.test.ts, tests/net/heldSeat.test.ts (NEW)
tests/ui/{text,giveUpInput,pauseLayout}.test.ts, tests/debug/api.test.ts
README.md, CLAUDE.md                 # last slice
```

**Structure Decision**: single project; the existing folders hold every change. `relay/`, `src/core/` and `lab/` stay untouched.

## Later (not built, not tested)

The spec's Later list, and the limits named in research R4, R7 and R8.

## Complexity Tracking

Nothing to justify.

## Slicing proposal

Two PRs; the first carries this feature's documents. Task ids from [tasks.md](./tasks.md).

| Slice | Tasks | Needs | Risk | `ui` |
|---|---|---|---|---|
| 1. The netcode of the wait, switched off | T001 to T012 (12) | main | high: lockstep and rejoin | no |
| 2. The wait in the game, rejoin fixes, documents | T013 to T022 (10) | slice 1 | high: rejoin, and the switch | yes |

**What a player sees on main after each slice**: 1, the same game: the run still ends when the last player standing drops, as today; 2, the whole feature. No half-working wait exists in between, so a release may happen after either slice.

**Why two**: the lockstep change needs the closest review and is easier to review without the screen, while the switch, the screen and the retry only make sense together.
