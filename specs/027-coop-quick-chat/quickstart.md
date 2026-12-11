# Quickstart: Web QA for co-op quick chat

How to check this feature locally: CI checks, then Web QA against the production build with the local relay. Wire format in [contracts/relay-protocol.md](./contracts/relay-protocol.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md). Each acceptance scenario is checked once (constitution VI).

## Setup

```powershell
pnpm install
pnpm lint; pnpm typecheck; pnpm test; pnpm build
pnpm relay       # terminal 1, ws://localhost:8787
pnpm preview     # terminal 2, http://localhost:4173
```

Playwright, Chromium. Two browser contexts on one machine. The host opens `http://localhost:4173/?debug=1&seed=7&invulnerable=1`, opens Play with a friend, creates a room; the guest opens the room link with `?debug=1` added. Both pick a hero; the host starts. `c` below is `snapshot().chat`; "a bubble from player n" is an entry of `c.bubbles` with `player === n`. Check the console for errors after each part.

## A. Slice 1: the chat message and the coop service (no screen change)

Unit and net tests only (`pnpm test`): `tests/net/protocol.test.ts` (chat ids 0 to 7, refusals), `tests/net/chat.test.ts` (the 0.9 s and 1.0 s sends, 3 s bubbles, replacement), `tests/net/coop.test.ts` (listener, dropping while waiting for the run state and with no listener, no Connection lost), `tests/net/scenarios027.test.ts` (same hashes with and without chat, US4 AS2), `tests/ui/text.test.ts` (texts and "P1: Help!"). Smoke: two contexts play a co-op run for 20 s as before with no console error.

## B. Slice 2: chat in a run (US1, US2, US3; SC-002 to SC-006)

1. **US1 AS1, SC-002** — two contexts at 1280×720 with the keyboard, in the run: context 1 presses T: `c.open === true`, `c.highlight === 0`. It presses 1: within 1 s both contexts list a bubble from player 0 with `message` 0, `text` "P1: Help!", `place` `'hero'` and `timeLeft <= 3`; while it shows, context 1 still moves with WASD (`run.players[0].x` changes). A poll 4 s after the bubble first appeared lists it in neither context.
2. **US1 AS2** — context 1: T, Down, Enter: a bubble with `message` 1 ("P1: Revive me!") appears in both. Then T, Escape: `c.open === false` and no new bubble; T, T: the same; while the list was open Escape did not open the pause screen (`snapshot().pause === null`).
3. **US1 AS3** — a single-player run (`?debug=1&seed=7`, no room): `c === null`; press T and screenshot: no list, no chat button.
4. **US2 AS1, SC-003** — the guest at 390×844 with touch, the host at 1280×720: `c.button` is `{ x: 318, y: 112, width: 56, height: 56 }` on the guest during play; a tap on it sets `c.open` true and `snapshot().joystick` stays null; a tap on the "Revive me!" item of `c.list` closes the list and within 1 s the host lists a bubble from player 1 with `message` 1 and `text` "P2: Revive me!". Then the guest opens the list and touches the field outside it: the list closes and the joystick shows.
5. **US3 AS1, SC-004 first half** — context 1 presses T, 1, T, 2 within 1 s: the first poll of each context lists player 0's bubble with `message` 0; until that bubble is gone no snapshot of either lists a bubble from player 0 with `message` 1.
6. **US3 AS3** — 2 s later context 1 sends 3 and then, 1.5 s later, 5: each context's bubble from player 0 goes from `message` 2 to `message` 4 (replaced, one bubble per player).
7. **US3 AS2, SC-004 second half** — context 2 holds D until its hero's feet point in context 1's `drawn().characters` lies outside the screen, then sends 3: context 1's bubble from player 1 has `place` `'edge'`, its `rect` is inside the screen and overlaps neither the pause button, the timer nor `c.button`, and on each axis where the feet point is outside the screen the bubble's centre is on the same side of the screen centre.
8. **Edge cases (once each)** — a level-up or chest offer shows (play without `invulnerable` until the first offer, `?debug=1&seed=7`): `c.open` turns false, `c.button === null`, T opens nothing, a bubble sent just before keeps counting down under the offer. Context 1 presses Esc: the same under the pause screen, and context 2 under the friend's pause screen.
9. **US4 AS2, SC-005** — host URL `?debug=1&seed=7&invulnerable=1`, nobody moving: in one run both contexts send a message every 2 s for 20 s and record `room.hashCheck.local` at each compared tick; both leave; the host opens a new room with the same URL, the guest joins, both pick the same heroes, the run sends nothing: at each compared tick up to 1200 seen in both runs `room.hashCheck.local` is the same. `git diff --stat origin/main -- src/core relay` is empty.
10. **SC-006** — screenshots at 1280×720, 390×844 and 844×390 of a co-op run with the list open and with a bubble showing: everything inside the screen, the list and button cover none of the bars, level label, timer and pause button; no console error.

## C. Slice 3: chat on the room screen (US4 AS1; SC-002 room part, SC-006 room part)

1. **US4 AS1** — both contexts on the room screen at 1280×720, context 1 has picked a hero: T then 5: both list a bubble from player 0 with `text` "P1: Ready!" and `place` `'card'`, its `rect` at the top edge of the card of the hero context 1 picked. A context that has not picked yet sends: `place` `'status'`.
2. **FR-003 keys** — on the host with the list open: A, D and Space change neither the pick (`roomScreen` highlight) nor start the run; Escape closes the list and the host stays in the room (`room` not null); Enter sends the highlighted message.
3. **SC-006 room** — at 390×844 with touch: tap the chat button, screenshot with the list open: it is inside the screen and clear of the top band (code, Copy link) and the bottom band (Start, Leave); the code text fits beside the chat button. Tap "Ready!": the bubble shows on the card.
4. Changing screens: a bubble on the room screen does not show in the run that starts right after it (`c.bubbles` empty at the run's first poll).
