# Quickstart: Online co-op

How to check this feature locally: CI checks, then Web QA against the production build with the local relay. Wire format in [contracts/relay-protocol.md](./contracts/relay-protocol.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

## Scope note

This feature ships the client code and a **local** relay only. Deploying a relay is an owner-gated production change and is not part of it, so the production site and PR previews show no Play with a friend button, and co-op cannot be played from a phone over the internet yet. Everything below runs on one machine: the page served from `localhost` and two (or three) browser contexts.

## CI checks

```powershell
pnpm install
pnpm lint
pnpm typecheck
pnpm test        # includes tests/core/coop.test.ts, tests/net/*, tests/relay/rooms.test.ts, tests/ui/roomLayout.test.ts
pnpm build
```

Expected: all green; `tests/core/bench.test.ts` still matches `PINNED` (single-player hashes unchanged).

## Web QA setup

```powershell
pnpm relay       # terminal 1: "Relay listening on ws://localhost:8787"
pnpm build
pnpm preview     # terminal 2: http://localhost:4173
```

Contexts (Playwright, Chromium unless stated): **A** at 1280×720 with the keyboard, **B** at 390×844 with touch (`hasTouch: true`), both opening `http://localhost:4173/?debug=1&seed=7`. Smoke check first: the select shows Play with a friend in both; `http://127.0.0.1:4173/?debug=1` shows it too when `pnpm preview` listens on that address (on some machines it listens only on `[::1]`, so use `localhost`); the `pnpm preview` page opened through the machine's LAN address does not.

## Scenarios

1. **Create and join (US1 AS1, SC-003)**: A presses F, then Create room; `roomScreen.screen` is `'room'` and `room.code` has 4 letters. B taps Play with a friend, types the code into the field, taps Join. Both `room.players` hold two players. A picks one hero, B another; A presses Enter. Both snapshots: scene `game`, same `seed` (7), `room.players` with both heroes, two players in `run.players`.
2. **Move together (US2 AS1, SC-003)**: A holds D for about 1 s, B drags the joystick up for about 1 s. A presses P; wait until both snapshots show the same `run.tick` and `room.pausedBy` = `[0]`. Then both give the same positions for both players, the same enemy count and the same state hash, and each `drawn().characters` holds both heroes with its own hero near the screen centre. A presses P again; both ticks rise.
3. **Join by link (US1 AS2)**: A leaves (Escape on the room screen or Leave), creates a new room and reads `room.link`; a third context C opens that link (with `&debug=1` added if the link lacks it). C's `room.role` is `'guest'`, A's `room.players` holds two present players.
4. **Unknown code (US1 AS3)**: B on the friend menu types `ZZZZ` (no such room) and joins: "Room not found" shows, `room` stays without a code, scene stays `room`.
5. **Level-up together (US2 AS2 and AS3, SC-004)**: play scenario 1's run (moving to collect gems) to the first level-up. While either player has an offer, both snapshots keep the same `tick`. A chooses first: A's screen shows "Waiting for your friend to choose…", the tick stays. B chooses: both ticks rise, and each player's `build` holds its own choice.
6. **Down and results (US3 AS1, SC-005)**: in a co-op run, B stands still while A moves away from B (around B, staying out of the crowd) until B's hero is down (`health` 0). B's `drawn().characters` shows A's hero near the screen centre and B's tick keeps rising; B shows "You are down. Watching your friend.". Then A stands still until down: both show the results with both heroes and levels, no best time, Back to room and Leave room.
7. **Leave (US3 AS2, SC-005)**: in a new run, A presses P, then Leave, then Y: A is on the character select; B's tick keeps rising, A's hero has health 0 in B's snapshot, B shows "Your friend left" and `room.friendGone` is true. (A is the host: B stays connected and plays on.)
8. **Shared pause (US3 AS3, SC-005)**: in a new run, hide B's page (`page.evaluate` dispatching `visibilitychange` with `document.hidden` stubbed true, or open another tab over it): both snapshots show `pausedBy` `[1]` and the same tick; A shows "Your friend paused". Show B's page and resume it: both ticks rise. Then press P in A: both stop with `pausedBy` `[0]`; resume.
9. **Closed context (SC-005)**: in a new run, close context B: within 5 s A's `room.friendGone` is true and A's tick keeps rising.
10. **Hashes (US4 AS1, SC-006)**: play the first minute of a co-op run; read `room.hashCheck` in both contexts at several seconds: `local` equals `remote` and both contexts report the same values for the same tick; `desync` stays null. Repeat once with B in WebKit.
11. **Out of sync (US4 AS2)**: two matching browsers never mismatch, so this is proven by unit tests: the scenario test forces a mismatch and both sessions end as `desync`, and the layout test fits the Out of sync screen at the four sizes. Web QA only checks that it is never shown during scenario 10.
12. **Layout**: the friend menu and room screen at 1280×720, 390×844, 844×390 and 640×280: `roomScreen` rectangles inside the screen, no overlap, buttons at least 44 × 44 px; rotate B from portrait to landscape on the room screen and it lays out again.

Single-player regression: one solo run per hero starts paused at tick 0 in test mode, `step(60)` works, and the results show the best time as before.
