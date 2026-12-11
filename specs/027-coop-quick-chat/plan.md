# Implementation Plan: Co-op quick chat with preset messages

**Branch**: `027-plan` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/027-coop-quick-chat/spec.md` (GitHub issue #171), building on specs 021, 022 and 023 (rooms, lockstep, four players, the relay), 009, 013, 019 and 026 (the HUD) and 016 (the touch joystick)

## Summary

A new peer message `{ kind: 'chat', msg }` (preset id 0 to 7) travels in the relay's existing `fwd`; the coop service sends it (at most one a second from a page), hands received ones to a listener the room screen or the co-op run sets, and never passes them to the lockstep session or holds them for a rejoin. Each scene keeps a pure bubble table (3 s of real time per bubble, one per player) and draws up to four bubbles "P1: Help!" over the heroes (or at the screen's edge on the line toward a hero whose feet point is off screen) or on the room screen's hero cards. The list opens with T or a chat button (under the run timer in a run, in the top band on the room screen) and is driven by one pure key reducer. Test mode gains `snapshot().chat`. No file under `src/core/` or `relay/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (nothing saved; bubbles live in the scenes)

**Testing**: Vitest unit tests for the texts, the protocol's `chat`, the send rule and bubble table, the coop service's routing, a net scenario proving equal hashes with and without chat (US4 AS2), the key reducer, the layouts at 1280×720, 390×844, 844×390, 640×280 and 375×548, bubble placement and the snapshot; Web QA per [quickstart.md](./quickstart.md) for each acceptance scenario once, with `pnpm relay` and `pnpm preview`

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game with the dev relay

**Performance Goals**: at most 4 bubbles, 8 list items and one button per page; pooled objects, nothing allocated per frame; at most 1 extra relay frame a second per page

**Constraints**: view and net only (`src/net/`, `src/ui/`, `src/input/`, `src/scenes/`, `src/debug/`); no change under `src/core/` or `relay/` (SC-005); strings in `src/ui/text.ts`; the lockstep session never sees chat

**Scale/Scope**: new `src/net/chat.ts`, `src/ui/chatInput.ts`, `src/ui/chatLayout.ts`, `src/ui/chatBubbleLayout.ts`; changes in `src/net/{protocol,coop}.ts`, `src/ui/{text,hudLayout,bossHudLayout,roomLayout}.ts`, `src/input/{command,keyboard}.ts`, `src/scenes/{GameScene,RoomScene}.ts`, `src/debug/api.ts`, `src/main.ts`; tests in `tests/net/`, `tests/ui/`, `tests/input/`, `tests/debug/`; `README.md`, `CLAUDE.md`

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), wire format in [contracts/relay-protocol.md](./contracts/relay-protocol.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Chat in the coop service, outside the session** (R1): `receivePeer` handles `chat` before the session's `default` branch; a page waiting for its run state drops `chat` before the hold-and-replay code; no listener means dropped.
2. **Rate rule on the sender** (R2): `coop.sendChat(msg)` with the pure `chatAllowed(lastSentAt, now)`; an accepted send also reaches the local listener, so the sender's bubble takes the same path.
3. **Pure bubble table per scene, real time** (R3): `ChatBubbles` with `show`, `active(now)`, `clear`; scenes pass `performance.now()`; created and cleared with the scene's chat, so nothing carries over between screens.
4. **One key reducer** (R4, R5): `chatKey` for both screens; arrows go to the list while it is open (only WASD move then); on the room screen every key is consumed while the list is open (A, D and Space do nothing).
5. **Layouts** (R6, R7, R11): in-run button at `(width − 72, 112)` 56 × 56; list of eight 44 px items, 4 × 2 or 2 × 4, 16 px above the bottom; boss arrow and edge bubbles avoid the button; room button between the code and Copy link, the code text 22 px when its box is under 180 px; room list centred in the cards' band.
6. **Placement by the feet point** (R8): `'hero'` while the feet point (as `drawn().characters` reports it) is inside the screen, else `'edge'` on the centre-to-feet line, moved inward clear of the HUD; overlapping bubbles move up in player id order.
7. **Drawing on the UI camera under the HUD and panels** (R9) and **touch rules** (R10): button and list presses act on release of the same pointer, never start the joystick; a touch elsewhere while open closes the list and steers.
8. **Test mode** (R12): `snapshot().chat` from `GameSession.chatView()` and `RoomSource.chat()`.

## Changes to earlier specs (beyond spec.md's list)

- **Touch joystick** (spec 016 FR-002): in a co-op run a touch on the chat button, or on the list while it is open, does not start the joystick; a touch elsewhere while the list is open closes it and steers (R10). Spec 016 named the pause button as the only such part.
- **Boss HUD** (spec 019 research R13): in a co-op run `bossHudLayout`'s `avoid` includes the chat button (R7).
- **Build slots** (spec 013 research R9): `slotsShown` also hides the slots while the in-run chat list is open.

## Spec review notes resolved (PR #190, review 6305151175 and inline comments)

| Note | Resolution |
|---|---|
| FR-005 "out of the screen's view" vs SC-004's feet point: a build switching to the edge only when the whole sprite is gone reports `'hero'` | Out of view means the hero's feet point, as `drawn().characters` gives it, is outside the screen (R8); `placeRunBubbles` takes the feet point, and T019's test checks the switch at the feet point. |
| PR previews share `package.json`'s version with production and use the deployed relay, so a `chat` from a preview gives Connection lost on a production page until the release | Recorded, not built (R13; contracts/relay-protocol.md last rule): outside normal play, and loosening spec 021's exact peer check is worse; Web QA plays one local build. The release notes of the version that ships chat can mention it. |
| Spec 016 missing from "Changes to earlier specs": the chat button and open list do not start the joystick | Added above and in R10; T018 builds it and quickstart B4 checks `snapshot().joystick` stays null on a tap on the button. |
| Room screen: A, D and Space pick and start; FR-003 does not say what they do while the list is open | They do nothing while it is open: the reducer consumes every key on the room screen while open (R4); unit-tested in T010, checked in quickstart C2. |
| `tests/ui/hudLayout.test.ts` also covers 375×548 (spec 026) | The chat layout test runs at the four FR-006 sizes plus 375×548 (R6, T009). |
| FR-007 "180 of the 3,960" reads better as "adds at most 180 requests to the 3,960" | Plan and contract use "at most 180 requests added to the 3,960" (R14); spec.md stays as merged, the wording waits for the next PR that touches it (constitution VI). |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Eight fixed messages, one button, one list; no new dependency, screen or setting; the relay is unchanged. |
| II. Original content | PASS | The game's own texts, layout and a speech-bubble shape drawn by code; no asset. |
| III. Deterministic core | PASS | No file in `src/core/` changes; chat never enters the run state, commands, session steps or hash (R1), proven by a net scenario test (R15). |
| IV. Spec-driven factory | PASS | Issue #171, spec merged (PR #190); plan, tasks and three slice PRs; no relay deploy, no workflow change. |
| V. Proof of Done | PASS | Unit and net tests for the logic; Web QA per quickstart at 1280×720 and 390×844 (and 844×390 screenshots) for both `ui` slices. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario and unit tests for the pure modules; the preview/production mix (R13) is recorded, not built. |
| VII. Desktop and touch | PASS | Keyboard (T, digits, arrows, Enter, Escape) and touch (button, list taps); 44 px targets and 14 px text at every size; pooled objects, bounded work per frame. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## High-risk areas touched

- **Co-op netcode** (`src/net/protocol.ts`, `src/net/coop.ts`): a new peer kind beside the session's messages. Risk: a `chat` reaching `session.receive` (Connection lost) or being held and replayed for a rejoin. Covered by coop tests (T005) and the equal-hash scenario (T006).
- **Input** (`src/input/keyboard.ts`, `GameScene` key and pointer handlers, `RoomScene` keys): arrows switch between movement and the list, Escape closes the list before it pauses, and the chat button and list are kept out of the joystick. Covered by the reducer and `heldAxes` unit tests (T010, T011) and quickstart B1, B2, B4 and C2.
- **Game loop and timing**: untouched; bubbles use real time on each page and the run never waits for chat.

## Project Structure

### Documentation (this feature)

```text
specs/027-coop-quick-chat/
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (Web QA)
├── contracts/
│   ├── relay-protocol.md  # the `chat` peer message
│   └── debug-api.md       # snapshot().chat
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── net/
│   ├── protocol.ts        # PeerMessage `chat`, parsePeerMessage
│   ├── chat.ts            # NEW: CHAT_INTERVAL_MS, chatAllowed, BUBBLE_MS, ChatBubbles
│   └── coop.ts            # sendChat, setChatListener, drop rules
├── ui/
│   ├── text.ts            # CHAT_MESSAGES, chatBubbleText
│   ├── chatInput.ts       # NEW: chatKey reducer
│   ├── chatLayout.ts      # NEW: runChatButton, chatList
│   ├── chatBubbleLayout.ts  # NEW: placeRunBubbles, placeRoomBubbles
│   ├── hudLayout.ts       # slotsShown gains chatOpen
│   ├── bossHudLayout.ts   # avoid gains the chat button in co-op
│   └── roomLayout.ts      # chat button in the top band, code size, chat area
├── input/
│   ├── command.ts         # heldAxes (arrows on or off)
│   └── keyboard.ts        # command(arrows)
├── scenes/
│   ├── GameScene.ts       # button, list, keys, touch, bubbles, chatView()
│   └── RoomScene.ts       # button, list, keys, taps, bubbles, chat snapshot
├── debug/api.ts           # snapshot().chat, RoomSource.chat
└── main.ts                # RoomSource.chat wiring
tests/
├── net/{protocol,chat,coop,scenarios027}.test.ts
├── ui/{text,chatInput,chatLayout,chatBubbleLayout,hudLayout,bossHudLayout,roomLayout}.test.ts
├── input/command.test.ts
└── debug/api.test.ts
README.md, CLAUDE.md       # last slice
```

**Structure Decision**: single project; the existing folders hold every change, with four small new pure modules.

## Later (not built, not tested)

As spec.md's Later list: free-typed messages, a sound for messages, muting a friend, messages outside a room, editing the presets, emotes or map pings, a chat history, hiding bubbles under Reduce effects or an option to turn chat off. Also the preview/production mix of R13 (a `chat` from a PR preview ends a production page's session until the release).

## Complexity Tracking

Nothing to justify.

## Slicing proposal

Slices in dependency order; each ships as one PR and the first carries this feature's docs (spec folder). Task ids from [tasks.md](./tasks.md).

| Slice | Tasks | Risk | Player-visible (`ui`) |
|---|---|---|---|
| 1. Chat message and coop service: texts, the `chat` peer message, send rule and bubble table, the coop's send and routing, equal-hash scenario | T001–T007 | high (co-op netcode) | no: nothing is drawn yet and nothing sends `chat` |
| 2. Chat in a run: layouts, key reducer, arrows, boss arrow avoid, GameScene button, list, keys, touch, bubbles, `snapshot().chat` in a run (US1, US2, US3, US4 AS2 end to end) | T008–T021 | high (input, touch joystick) | yes |
| 3. Chat on the room screen and docs: room layout and bubbles, RoomScene keys and taps, `snapshot().chat` on the room screen, README and CLAUDE.md (US4 AS1) | T022–T028 | normal | yes |
