# Implementation Plan: Co-op: revive a downed friend, up to four players and rejoining

**Branch**: `dudusotero/022-plan` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/022-coop-revive-four/spec.md` (GitHub issue #6, spec PR #150 merged as 8ca8aad), the seven non-blocking notes of its review (PR #150 review 6291071509, handled in [research.md](./research.md) R14), and spec 021's code on `main` (`src/net/`, `relay/`, `tests/net/harness.ts`)

## Summary

The core gains two rules and two fields per player: **reviving** (a down, not away hero next to a living friend gathers progress per tick and comes back at 180 ticks with half its health; `updateReviving` runs after contact damage and regeneration) and **waves scaled by living heroes** (next spawn after `floor(interval × 2 / (L + 1))` ticks), plus the **away** flag set by any give-up request in a multi-player run and cleared by the next ordinary command. Single-player play is unchanged; only its hash moves, because of the two new fields, and a test proves the stripped state still hashes to the old pins. The relay grows from two seats to four with broadcast forwarding, a room phase (`lobby`/`run`, from the browsers' `begin`/`over` notices), and becomes the only judge of **gone** (5 s without a frame or WebSocket pong, or a closed socket; forwards what it had, tells the others, closes the connection). The lockstep session generalises to 2–4 players, substitutes give-up for gone and left players, and compares hashes with every other player. **Rejoining**: a gone player's seat is held 60 s; the page reconnects 2 s after the loss and every 2 s, claims its seat, and the present player with the lowest id names a rejoin step 60 steps ahead and sends it the run state (a `-0`-preserving JSON codec, up to 256 KB, to that seat only), which the page checks against the sent hash before playing on. Screens: revive ring, level-up sound and beam on a revive, P1–P4 tags, four-row results, room screen of four, lines naming players, the "Rejoining…" screen. The relay is still local only; nothing is deployed.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12+ for the relay (CI uses Node 26)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5, `ws` (dev only, already present). No new dependency.

**Storage**: none new. The room code in the page's address (`history.replaceState`) is the only thing a reload keeps; no storage key is added.

**Testing**: Vitest: core (`tests/core/revive.test.ts`, `tests/core/bench.test.ts`), relay room table with a manual clock (`tests/relay/rooms.test.ts`), protocol, state codec, session (`tests/net/*.test.ts`), the in-memory harness grown to four browsers (`tests/net/harness.ts`) with one test per acceptance scenario (9, `tests/net/scenarios022.test.ts`), layouts at four sizes. Web QA per [quickstart.md](./quickstart.md).

**Target Platform**: as spec 021 (co-op on `localhost` pages only until a relay is deployed)

**Project Type**: static single-page browser game plus the dev-only local relay

**Performance Goals**: 60 steps per second with four players; one `cmds` batch per frame per browser (relay fans out ×3), one hash per second, one keep-alive per second; a rejoin sends one state of at most 256 KB (largest measured 62.6 KB) once; per-frame render work bounded by `MAX_PLAYERS = 4`; enemy cap 100 unchanged (constitution VII)

**Constraints**: `src/core/` never imports `src/net/` (lint); every remote message is parsed strictly before use (spec 021 R6), the run state by `decodeState` plus its hash (research.md R9); 1 KB message limit except the `state` message; the relay keeps no run state after forwarding it, logs nothing, binds to loopback only; deterministic core math (squared distance, integer floor)

**Scale/Scope**: up to four players per room. New files: `src/core/revive.ts`, `src/net/stateCodec.ts`, tests. Changed: `src/core/{types,balance,run,spawn}.ts`, `src/net/{protocol,session,coop}.ts`, `relay/{rooms,server}.ts`, `src/scenes/{GameScene,RoomScene,OfferPanel,GiveUpPanel}.ts`, `src/ui/{text,roomLayout,resultsLayout,pauseLayout}.ts`, `src/audio/select.ts`, `src/render/effects/moments.ts`, `src/debug/{api,flags}.ts`, `src/main.ts`, `tests/core/bench.test.ts`, `CLAUDE.md`, `README.md`

## Key Decisions

Details and alternatives in [research.md](./research.md), shapes in [data-model.md](./data-model.md), wire format in [contracts/relay-protocol.md](./contracts/relay-protocol.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Revive in the tick** (R1): `updateReviving` after `applyContactDamage` and `applyRegeneration`, before `updateGems`; ordinary ticks only, more than one player only; squared distance ≤ 64².
2. **Away** (R2): set by any give-up request (living or down) in a multi-player run, cleared by any other command, at the top of every step.
3. **Waves** (R3): `max(1, floor(base × 2 / (L + 1)))` with the living count `spawnEnemies` already builds; exact tick counts tested.
4. **Hash pins** (R4): new `PINNED` values plus a check that the state without the two fields hashes to the old ones.
5. **Relay of four** (R5): lowest free seat, broadcast `fwd { from }`, room phase from `begin`/`over`, `started` and `ended` refusals.
6. **Gone is the relay's call** (R6): pings every second, pongs and frames count as heard, 5 s silence or close → forward, `gone`, close; the browsers' own 5 s rule is removed. Pages send `alive` every second from a `setInterval`, the relay sends `alive` back.
7. **Session of N** (R7): per-player commands, status, `backAt`, hashes compared with every other player.
8. **Rejoin** (R8): namer = lowest present id, `rejoinAt` before its next batch (frame order makes the 60-step lead safe), state at the step to one seat; 5 s without a state → close and retry; mismatch → "Could not rejoin." and `leave`.
9. **State codec** (R9): JSON with markers for `-0`, `NaN`, `±Infinity`, structural check, hash check.
10. **Page timers** (R10): loss = socket closed or 5 s without a relay frame; first reconnect after 2 s, then every 2 s, 60 s deadline; `?room=<code>` written into the page's own address keeping its other parameters.
11. **Seat claim** (R11): seat id from memory, else lowest held (as FR-005); a secret seat token is left to the relay-deploy issue (spec Later).
12. **`?down`** (R12): host flag, sent in `RunSetup.down`, applied by `createRun`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new dependency, screen or menu beyond what the spec asks (ring, tags, rejoining screen). The relay stays the minimal forwarder: no game rules (`begin`/`over`/`alive` are content-free notices; it never reads peer data), loopback only, logs and stores nothing. It now also forwards one run state to a rejoining player: the state is game data the players' own browsers already hold (positions, builds, enemies), contains nothing personal, and the relay forwards it once and keeps nothing (FR-006). This is within constitution I's "forwards player inputs … with no game rules and no stored personal data" in spirit; the wording "forwards game inputs only" in Technical Constraints is read as "game data only, nothing personal, nothing stored" and is noted in Complexity Tracking. |
| II. Original content | PASS | New strings, tags and ring are original; no assets. |
| III. Deterministic core | PASS | Reviving, away, `down` and wave scaling live in `src/core/` with unit tests; integer and squared-distance math only; no clock in the core (keep-alive, silence, held seats and reconnects are clocks of the page and the relay). Same seed and commands give the same hash with four players, and a run copied through the codec and carried on gives the same hash (SC-001). |
| IV. Spec-driven factory | PASS | Issue #6, spec merged (#150). Deploying or changing a production relay stays owner-gated and untouched (`wrangler.jsonc`, deploy workflow). |
| V. Proof of Done | PASS | Both slices change what a player sees, so both are `ui` with Web QA evidence per quickstart.md. |
| VI. Proportionate rigor | PASS | Unit tests for core rules, relay, session and codec, one scenario test per acceptance scenario (9), Web QA once per scenario. The two rejoin stall cases (R8) get one session test each and no Web QA. Nothing from Later is built (no seat token, no grace period, no spectator choice). |
| VII. Desktop and touch | PASS | Room screen with four players, results with four rows and the rejoining screen fit at 1280×720, 390×844, 844×390 and 640×280; touch targets ≥ 44 px; per-frame work bounded by `MAX_PLAYERS = 4`; enemy cap 100 unchanged. |

Post-design re-check (after data-model and contracts): PASS.

## Project Structure

### Documentation (this feature)

```text
specs/022-coop-revive-four/
├── spec.md
├── plan.md                    # This file
├── research.md                # Phase 0 (R1–R15, the review notes in R14)
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1 (CI and Web QA guide, per slice)
├── contracts/
│   ├── relay-protocol.md      # relay and peer message changes
│   └── debug-api.md           # revive/away, room players/status, rejoin, reviveRings, tags, dropConnection, ?down
├── checklists/
│   └── requirements.md
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
src/core/revive.ts             # NEW: updateReviving (FR-001)
src/core/{types,balance,run,spawn}.ts   # revive/away fields, constants, away + down + revive in stepRun/createRun, wave scaling
src/net/stateCodec.ts          # NEW: encodeState / decodeState (R9)
src/net/protocol.ts            # 4 players, from, down, rejoinAt, relay kinds (gone, returned, arrived, alive, state, started, ended)
src/net/session.ts             # N players, status, backAt, hashes with all, rejoin session
src/net/coop.ts                # seats of 4, keep-alive, loss, reconnect, rejoin flow, address
relay/rooms.ts, relay/server.ts   # 4 seats, broadcast, phase, silence, held seats, 256 KB state, ping
src/scenes/GameScene.ts        # MAX_PLAYERS 4, ring, tags, lines, results of 4, rejoining screen, rejoin start
src/scenes/RoomScene.ts        # four seats, start rule, ?down in the setup, rejoin hand-off
src/ui/{text,roomLayout,resultsLayout,pauseLayout}.ts
src/audio/select.ts, src/render/effects/moments.ts   # revive → level-up sound and beam
src/debug/{api,flags}.ts       # revive/away, room changes, reviveRings, tags, dropConnection, ?down
src/main.ts                    # setInterval(coop.tick, 250)

tests/core/revive.test.ts      # NEW
tests/net/stateCodec.test.ts   # NEW
tests/net/scenarios022.test.ts # NEW (one test per acceptance scenario)
tests/{core/bench,net/protocol,net/session,net/coop,relay/rooms,ui/*}.test.ts, tests/net/harness.ts   # extended
```

**Structure Decision**: single project, the layout of spec 021; two new modules (`src/core/revive.ts`, `src/net/stateCodec.ts`).

## Slices

Two PRs, matching the spec's split (tasks.md marks the phases):

- **Slice 1 — revive, four players, wave scaling (FR-001 to FR-003)**, with these plan docs. Includes the relay's keep-alive and 5 s silence rule from FR-004 (the relay sends `left` for a gone player, since no seat is held yet: shown as spec 021's "Your friend left"), because with three or four players the browsers' own silence rule of spec 021 could disagree and desync (spec clarification "Who decides that a player is gone"); without it slice 1 would ship a four-player lockstep that can drift. `ui`.
- **Slice 2 — rejoining (FR-004's held seats and lines, FR-005, FR-006)**: held seats, "lost the connection" / "is back", page-side loss detection and reconnects, the rejoin flow and state codec, the 256 KB message, `dropConnection()`, the address, docs. `ui`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| The relay forwards one run state (up to 256 KB) to a rejoining player, while the constitution's Technical Constraints say the relay "forwards game inputs only" | FR-005 and FR-006 require it (spec clarification on rejoining). The relay already forwards game messages that are not inputs since spec 021 (picks, the start setup, pause notices, hashes); the state is likewise opaque game data the browsers already hold, nothing personal, forwarded once and never kept, and the relay applies no game rule to it. Read this way it stays within constitution I; the spec review (PR #150) judged it non-blocking. | Replaying every command from tick 0 needs the relay or a peer to keep every input of the run and minutes of simulation on a phone (rejected by the spec's clarification) |
| A second relay timer (ping and silence check every second) | Every browser must agree on when a player is gone (spec FR-004) | Browser-side silence rules disagree with three or more players |
