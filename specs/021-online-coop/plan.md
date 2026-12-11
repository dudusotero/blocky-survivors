# Implementation Plan: Online co-op: play a run with a friend

**Branch**: `dudusotero/021-plan` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/021-online-coop/spec.md` (GitHub issue #5, spec PR #149 merged as f90bcb2), and the non-blocking notes of its review (PR #149 review 6290831203)

## Summary

Two browsers play the same run in deterministic lockstep through a minimal local relay. The relay (`pnpm relay`, a small Node server on the loopback interface at port 8787 built on the `ws` package) creates rooms with 4-letter codes, admits two players and forwards each message to the other player; its room table is a pure, transport-free module so the later owner-gated deploy can wrap it in a Durable Object. In the browser a new `src/net/` layer holds the wire protocol with strict validation of everything the friend sends, a pure lockstep session (steps numbered per call of `stepRun`, input delay 6 steps, shared pause, gone friend, hash check every 60 ticks) driven by an injected clock, and a thin WebSocket adapter. A new `room` scene draws the friend menu and the room screen; `GameScene` gains a co-op mode that runs steps only when the session holds both commands, follows the local hero, draws down heroes faded and shows the co-op screens (waiting lines, friend paused, friend left, co-op results, Out of sync). The core gains exactly two rules (shared experience, partial give-up), both inert with one player, so single-player state hashes stay equal to today's pinned values. Deploying the relay is not part of this feature: co-op works on a page served from `localhost` (two browser contexts on one machine) and stays hidden in production and PR previews.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12+ for the relay (CI uses Node 26)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; one new dev dependency `ws` (WebSocket server for the local relay, research.md R1); the browser uses its built-in `WebSocket`, so nothing new ships in the game bundle

**Storage**: none new; co-op runs neither read nor write best times; the relay keeps open rooms in memory only

**Testing**: Vitest unit tests for the two core rules (`tests/core/coop.test.ts`), the protocol (`tests/net/protocol.test.ts`), the lockstep session (`tests/net/session.test.ts`), the relay room table (`tests/relay/rooms.test.ts`), the relay address rule and the room layout; one test per acceptance scenario through an in-memory two-browser harness (`tests/net/harness.ts`: two sessions, the pure relay and a manual clock, no sockets); Web QA per [quickstart.md](./quickstart.md) with `pnpm relay` and `pnpm preview`

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); co-op itself only on pages served from `localhost`/`127.0.0.1` until a relay address is set at build time

**Project Type**: static single-page browser game plus a dev-only local relay

**Performance Goals**: 60 lockstep steps per second; one network message per frame per browser (the frame's commands batched), plus a hash message once per second; one `hashState` per 60 ticks per browser; per-frame render work bounded by two players (pools sized by `MAX_PLAYERS = 2`)

**Constraints**: `src/core/` never imports `src/net/` (lint-enforced, as for `lab/`); only input commands, the start setup, pause/leave notices and hashes travel (FR-003); every message from the friend is validated before it reaches the core (review note); messages at most 1 KB; the relay binds to loopback only, logs nothing about messages, addresses or codes, and has no game rules (constitution I); single-player runs keep their hashes (`PINNED` in `tests/core/bench.test.ts`)

**Scale/Scope**: two players per room; new `relay/` (3 files), `src/net/` (6 files), `src/scenes/RoomScene.ts`, `src/ui/roomLayout.ts`; changes in `src/core/{gems,run}.ts`, `src/scenes/{GameScene,TitleScene,OfferPanel,GiveUpPanel}.ts`, `src/ui/{text,resultsLayout,pauseLayout}.ts`, `src/debug/{api,flags}.ts`, `src/main.ts`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `package.json`, `README.md`, `CLAUDE.md`

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), wire format in [contracts/relay-protocol.md](./contracts/relay-protocol.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Relay: Node + `ws`, pure room table** (R1, R2): `relay/rooms.ts` is a transport-free state machine (`open`, `receive`, `close` on abstract connections, codes from an injected random source); `relay/server.ts` binds it to `ws` on `127.0.0.1` and `::1` port 8787; `relay/cli.mjs` loads the TypeScript with Vite's `runnerImport` like `lab/cli.mjs`. `wrangler.jsonc` is not touched.
2. **Host leaving never drops a guest in a run** (R2, review note): when the host's connection closes or it sends `leave`, the relay removes the room's code (nobody new can join) and tells the guest `closed`, but keeps the guest's connection open; the guest's session treats it as the friend gone (in a run) or "The room was closed" (on the room screen).
3. **Lockstep by step, not tick** (R3, spec FR-003): one lockstep step per `stepRun` call (tick or decision step). Steps 0 to 5 start with empty commands; a browser not holding a pause keeps its sent horizon at `nextStep + 6`, one command per step it runs, batched into one message per frame. During an offer hold, decision steps keep running at 60 per second, so commands and silence detection keep flowing; a local card choice rides in the next produced command.
4. **Shared pause by step** (R4): a pause notice names the holder's first unsent step; both browsers stop before the smallest held step and run on once every holder has released, refilling the delay on release.
5. **Gone friend** (R5, review notes): gone when the relay says `left`/`closed` or after 5 s of silence while not paused (clock injected into the session). From then on the friend's later messages are ignored; from the first step with no command from them the session uses `{ moveX: 0, moveY: 0, giveUp: true }`; their pause holds are dropped.
6. **What travels** (R10, spec FR-003): during a run only commands, pause/resume notices, the relay's leave and hashes; before a run the `start` setup; on the room screen only `pick` (a hero kind) and `back`, which FR-001 and the Back to room assumption need.
7. **Never trust remote input** (R6, review note): `src/net/protocol.ts` parses every received message with exact checks (known kind, integers in range, steps contiguous, at most 64 commands per batch); anything malformed closes the session as Connection lost and never reaches the core.
8. **Hash check** (R7): after every ordinary tick that makes `state.tick % 60 === 0`, send `{ kind: 'hash', tick, hash }`; compare when both are known; a mismatch ends the run on that browser at once as Out of sync (each browser detects it on its own, since both hold both hashes).
9. **Two core rules, inert alone** (R8): shared experience in `updateGems` and partial give-up at the top of `stepRun`, both gated on more than one player / not every living player, so single-player paths execute exactly today's code.
10. **Screens** (R10, R13): a new `room` scene (friend menu and room screen, an HTML `<input>` over the code field for phone keyboards), Play with a friend and F on the select, and co-op variants of the offer, pause, confirmation and results screens in `GameScene`; every string in `src/ui/text.ts`.
11. **Relay address and version** (R11): `VITE_RELAY_URL` at build time, else `ws://localhost:8787` on a `localhost`/`127.0.0.1` page, else no button; the game version (from `package.json`, injected by Vite `define`) travels in `create`/`join` and the relay refuses a mismatch.
12. **QA procedure** (R15, review notes): SC-003 presses P in one context so both stop at the same tick before comparing; SC-005 moves one hero away so the other goes down sooner, then lets the second stand still; production co-op from a phone is out of scope and documented.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | The relay is the minimal server constitution I allows, introduced by this spec: it forwards messages, keeps only open rooms in memory, has no game rules, logs and stores nothing, and binds to loopback only. One new dev dependency (`ws`) is justified in Complexity Tracking; nothing new ships in the game bundle. The new screens (friend menu, room screen) all serve playing together. |
| II. Original content | PASS | New screens, strings and layout are original; no third-party assets. |
| III. Deterministic core | PASS | Two new core rules in `src/core/{gems,run}.ts` with unit tests; no clock, randomness or network in the core; room codes and seeds are drawn outside it. Networking is a thin adapter in `src/net/` that `src/core/` never imports (lint). Same seed and commands give the same hash in a two-player run (SC-001); single-player hashes unchanged. |
| IV. Spec-driven factory | PASS | Issue #5, spec merged (#149). Deploying or changing a production relay is an owner gate and is explicitly not done: `wrangler.jsonc` and the deploy workflow are untouched. |
| V. Proof of Done | PASS | Unit tests for core, protocol, session and relay; slices with screens are `ui` and carry Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | Unit tests for core logic plus one test per acceptance scenario (12) through the in-memory harness; no timing or ordering tests beyond the spec's 1 s / 5 s rules; nothing from Later (no reconnect, no adaptive delay, no public relay limits). |
| VII. Desktop and touch | PASS | Keyboard and touch on every new screen, phone keyboard through a real `<input>`, layouts checked at 1280×720, 390×844, 844×390 and 640×280; per-frame work bounded (one message per frame, pools sized for two players). |

Post-design re-check (after data-model and contracts): PASS.

## Project Structure

### Documentation (this feature)

```text
specs/021-online-coop/
├── spec.md
├── plan.md                    # This file
├── research.md                # Phase 0
├── data-model.md              # Phase 1
├── quickstart.md              # Phase 1 (CI and Web QA guide)
├── contracts/
│   ├── relay-protocol.md      # relay ↔ browser and browser ↔ browser messages
│   └── debug-api.md           # snapshot().room, roomScreen, pause/step in a room
├── checklists/
│   └── requirements.md
└── tasks.md                   # /speckit-tasks
```

### Source Code (repository root)

```text
relay/                         # NEW, dev only: the local relay (never imported by src/)
├── rooms.ts                   # pure room table: codes, two seats, forwarding, size limit
├── server.ts                  # ws adapter on 127.0.0.1 and ::1, port 8787
└── cli.mjs                    # `pnpm relay`: loads server.ts with Vite runnerImport

src/net/                       # NEW: networking adapter (never imported by src/core/)
├── protocol.ts                # message types, encode, strict parse/validate
├── session.ts                 # pure lockstep session (steps, delay, pause, gone, hashes)
├── relayAddress.ts            # build setting → relay address or null
├── socket.ts                  # WebSocket adapter: connect, send, receive, close
├── coop.ts                    # Coop service: room state across scenes, owns socket + session
└── version.ts                 # GAME_VERSION from the Vite define

src/core/gems.ts               # shared experience (FR-004)
src/core/run.ts                # partial give-up (FR-006)
src/scenes/RoomScene.ts        # NEW: friend menu + room screen (scene key 'room')
src/scenes/TitleScene.ts       # Play with a friend button, F key, notice line
src/scenes/GameScene.ts        # co-op mode: lockstep loop, camera, down heroes, co-op screens
src/scenes/OfferPanel.ts       # "Waiting for your friend to choose…"
src/scenes/GiveUpPanel.ts      # "Leave this run?" variant
src/ui/roomLayout.ts           # NEW: pure layout of the friend menu and room screen
src/ui/{text,resultsLayout,pauseLayout}.ts
src/debug/{api,flags}.ts       # room, roomScreen; ?room=<code>
src/main.ts                    # Coop service, RoomScene registration
vite.config.ts                 # define the game version
eslint.config.js               # core must not import src/net; src must not import relay/

tests/core/coop.test.ts        # NEW
tests/net/{protocol,session,relayAddress}.test.ts, tests/net/harness.ts, tests/net/scenarios.test.ts   # NEW
tests/relay/rooms.test.ts      # NEW
tests/ui/roomLayout.test.ts    # NEW
```

**Structure Decision**: single project; the relay sits beside `lab/` as a dev-only top-level folder, the networking adapter in `src/net/` beside the other adapters (`src/input/`, `src/audio/`, `src/save/`).

## Slices

The feature ships in three PRs (tasks.md marks the phases): slice 1 is the network foundation (core rules, protocol, relay, session, socket adapter; no screen, not `ui`) and carries these plan docs; slice 2 is rooms and playing together (US1, US2; `ui`); slice 3 is going down, leaving, pausing, the hash check and docs (US3, US4; `ui`).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| New dev dependency `ws` | Node has a WebSocket client but no server; the relay needs one. `ws` is small, has no dependencies of its own, is dev-only and never enters the bundle. | A hand-written WebSocket handshake and framing is more code to get right; running the relay as a Worker with `wrangler dev` needs a Durable Object entry in a Worker configuration, which this feature must not add (FR-002), and starts slower for Web QA. |
| New top-level `relay/` folder | The relay is a separate process with its own lifecycle, like `lab/`. | Putting it under `src/` would invite the game bundle to import it. |
