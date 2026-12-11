# Research: Co-op quick chat

Decisions for spec 027 (issue #171), checked against `main` at 034a5e9. Each entry: Decision, Rationale, Alternatives considered.

## R1. Where chat lives: the coop service, never the session

**Decision**: chat is a peer message `{ kind: 'chat', msg }` (`src/net/protocol.ts`) sent and received by the coop service (`src/net/coop.ts`), which hands received messages to one chat listener a scene sets while it shows the room screen or a co-op run. It never reaches the lockstep session: `receivePeer` handles `chat` in its own case before the `default` branch that calls `session.receive` (which fails any kind it does not know with Connection lost, `src/net/session.ts:380`). While the page waits for its run state (`stateDue !== null`), `receive` drops a `chat` before the code that holds `fwd` messages for the new session (`src/net/coop.ts:481`), so a chat is never held or replayed. With no listener set (friend menu, character select, between scenes) a received chat is dropped.

**Rationale**: FR-007 (never in the run state, commands, steps, hash or held messages) and the clarification on messages arriving on other screens. The coop service is the only code that sees peer messages and outlives the scenes; a listener keeps the scenes in charge of what they show.

**Alternatives considered**: a chat field inside `cmds` batches (would tie chat to steps and the input delay, and touch the session); a queue in the coop that scenes drain (keeps messages across screens, which the spec forbids).

## R2. The one-message-a-second rule on the sending page

**Decision**: `Coop.sendChat(msg)` checks `chatAllowed(lastSentAt, now)` from `src/net/chat.ts` (pure: allowed when there is no last send or `now - lastSentAt >= 1000` ms) with the coop's own clock; a refused send returns false, sends nothing and shows no bubble. An accepted send records `now`, sends the `fwd` and calls the chat listener with the local player id, so the sender's bubble appears at once through the same path as everyone else's. `sendChat` also returns false outside a room, while the connection is not `open`, and while rejoining.

**Rationale**: FR-004 and the clarification (enforced on the sender; receivers show what arrives). The clock is injected, so the 0.9 s and 1.0 s cases of SC-001 are plain unit tests.

**Alternatives considered**: enforcing on receivers too (two pages' clocks differ, so a legitimate message could be dropped on one screen and shown on another).

## R3. Bubble lifetime: a pure table per screen, real time

**Decision**: `ChatBubbles` in `src/net/chat.ts` (pure, no clock: every call takes `now` in ms): `show(player, msg, now)` replaces that player's bubble, `active(now)` lists bubbles with `shownAt + 3000 > now` in player id order with `timeLeft` in seconds, `clear()`. Each scene owns one table, created when it starts showing chat and cleared when it stops, so bubbles never carry over between the room screen and a run. Scenes pass `performance.now()`, which keeps running while the run is paused, held by an offer or over.

**Rationale**: FR-005 (3 s of real time on each screen, replaced by a newer message, also while paused) and the edge case on screen changes.

**Alternatives considered**: Phaser's `time.now` (follows the scene's clock, fine too, but `performance.now()` is the same in both scenes and in the debug snapshot); run ticks (stop during a pause, against the clarification).

## R4. Keys: one reducer shared by the run and the room screen

**Decision**: `chatKey(key, state, where)` in `src/ui/chatInput.ts`, pure, like `giveUpKey`. Keys are named by the scenes from `keyCode` (`T`, `Escape`, `Enter`, `Left`, `Right`, `Up`, `Down`, digits 1 to 8 from the top row and the numpad, anything else `other`). Closed: `T` opens with the highlight on message 0; everything else is not consumed. Open: `T` and `Escape` close without sending; a digit sends message digit − 1 and closes; Left and Up move the highlight back, Right and Down forward, wrapping at the ends; `Enter` sends the highlighted one and closes. On the room screen (`where: 'room'`) every other key is consumed while the list is open, so A, D and Space neither pick a hero nor start the run; in a run other keys are not consumed, so P still pauses (and the pause screen closes the list, FR-002).

**Rationale**: FR-002, FR-003 and review note 4 (A, D and Space on the room screen). One reducer gives one unit test per key rule for both screens.

**Alternatives considered**: clamping the highlight at the ends (the spec says "in order"; wrapping lets a player reach message 8 with one Left from message 1); separate handlers in each scene (two copies of the same rules).

## R5. Arrows go to the list while it is open

**Decision**: `KeyboardInput.command(arrows)` takes whether the arrow keys move the hero; `GameScene` passes `false` while the list is open, so only WASD move then. The axes come from the existing pure `axesFromKeys`; a new pure helper `heldAxes(wasd, arrows, arrowsMove)` in `src/input/command.ts` merges the two key sets and is unit-tested.

**Rationale**: FR-002 (arrows drive the list, WASD keep moving). Movement already reads WASD and the arrows as separate keys (`src/input/keyboard.ts:35-40`).

**Alternatives considered**: removing the arrows from movement in co-op runs (changes spec 001's controls outside the list).

## R6. In-run layout: button under the timer, list at the bottom

**Decision**: `src/ui/chatLayout.ts` (pure). The in-run chat button is `{ x: width − 16 − 56, y: 112, width: 56, height: 56 }` (right-aligned with the pause button, 8 px under the timer that ends at y 104). The list holds eight 44 px tall items with 14 px text, gaps of 6 px, centred horizontally and 16 px above the screen's bottom; four columns of two rows when `width >= height`, else two columns of four rows; item width `min(160, (width − 32 − (columns − 1) × 6) / columns)`. At 640×280 the list spans y 170 to 264, clear of the button (ends at y 168); at 390×844 it spans y 634 to 828. The layout test checks at 1280×720, 390×844, 844×390, 640×280 and 375×548: inside the screen, items and button at least 44 × 44 px, text at least 12 px, and no overlap with the health and experience bars, level label, timer, pause button, boss name and bar (`bossHudLayout`) or each other. While the list is open the build slots hide (`slotsShown` gains `chatOpen`).

**Rationale**: FR-006 and the clarification; 375×548 is review note 5 (the size `tests/ui/hudLayout.test.ts` already covers for spec 026; the button sits at x 303 to 359 there, the slots end at x 256).

**Alternatives considered**: a list next to the button (crosses the bars and the boss bar on a 390 px phone).

## R7. The boss arrow and edge bubbles stay clear of the chat button

**Decision**: `bossHudLayout(width, height, coop)` adds the in-run chat button to `avoid` when `coop` is true (spec 019's edge arrow, as "Changes to earlier specs" says). Edge bubbles avoid the same list plus the boss name and bar.

**Rationale**: FR-005 (moved inward until it overlaps no HUD part) and the HUD change of the spec.

**Alternatives considered**: none worth keeping.

## R8. Bubble placement in a run: feet point decides hero or edge

**Decision**: `placeRunBubbles(entries, width, height, avoid)` in `src/ui/chatBubbleLayout.ts`, pure. Each entry gives the player id, the hero's feet point and the top of its tag in CSS px (from the main camera, the same feet point `drawn().characters` reports) and the bubble's measured size. When the feet point is inside the screen (`0 <= x <= width` and `0 <= y <= height`) the bubble is placed `'hero'`: bottom-centred 2 px above the tag's top (the local hero, which has no tag, uses the place its tag would have), then clamped inside the screen. Otherwise `'edge'`: its centre on the line from the screen centre toward the feet point, half its size plus 8 px inside the edge, then moved toward the centre in 4 px steps until it overlaps no rectangle of `avoid`, as `bossArrow` does. Then, in player id order, a bubble that overlaps one already placed moves up to 2 px above it; if that would leave the screen, it goes 2 px under the lowest placed one instead.

**Rationale**: FR-005, SC-004 and review note 1 (out of view means the feet point as `drawn().characters` gives it is outside the screen: a hero walking down still shows part of its body when its feet leave the screen, and SC-004 checks exactly the feet point).

**Alternatives considered**: whole sprite out of view (SC-004 would then see `'hero'` for a moment after the feet left, as the review notes).

## R9. Drawing: on the UI camera, under the HUD

**Decision**: bubbles are four pooled Text objects (14 px bold, `TEXT_STYLE.color` on a dark rounded box drawn by one Graphics object) on the UI camera, the main camera ignoring them, with a depth below every HUD object and every panel (offer, pause, give-up, results), so they are drawn with the field and never cover those screens. Screen positions come from the main camera each frame (`(worldX − worldView.x) × zoom`), so bubbles keep their CSS size at any zoom. The chat button is drawn like the pause button (a 56 px square with a speech bubble shape drawn by code), the list as eight boxes with their texts, the highlighted one outlined. Everything is laid out again on resize.

**Rationale**: FR-005 (under the HUD and panels) and FR-006 (redone on resize); placement in screen pixels makes R8 a pure function.

**Alternatives considered**: drawing bubbles on the world camera next to the tags (then edge placement and overlap avoidance would mix world and screen units).

## R10. Touch: the chat button and the open list never start the joystick

**Decision**: in `GameScene.onPointerDown` during play, before `joystick.press`: a press on the chat button or (while open) on a list item is remembered and acts when the same pointer is lifted on it (toggle, or send that message), like the pause screen's buttons, and never starts the joystick; a press anywhere else while the list is open closes the list and then steers as usual (`joystick.press`). Unlike the pause button (touch only), the chat button also takes mouse clicks (FR-002 "a tap or click").

**Rationale**: FR-002 and review note 3: spec 016 FR-002 says the pause button is the only part of a running screen where a touch does not start the joystick; this feature adds the chat button and the open list to that, in co-op runs only. The plan's "Changes to earlier specs" records it, and the US2 test checks that a tap on the button does not show the joystick (`snapshot().joystick` stays null).

**Alternatives considered**: acting on pointer down (a thumb landing on the button while steering would open the list by accident).

## R11. Room screen: button in the top band, list over the cards

**Decision**: `roomLayout` gains `chat`, a 56 × 56 px button at `copy.x − 16 − 56` in the top band; the code box ends 16 px before it, and its text drops from 28 to 22 px when the box is narrower than 180 px (at 390 px wide the box is 130 px; "Room ABCD" at 22 px bold is about 120 px). `roomChatArea(layout)` gives the band in which `chatList` centres the same grid as R6 (four by two when `width >= height`, else two by four) inside the band between the top band and the bottom band (from `copy` bottom + gap to `start.y` − gap, or the status line's top when it has its own row). Room bubbles: `placeRoomBubbles` puts each bubble at the top edge of the card of the hero its sender picked, centred, stacked downward in player id order when several share a card; a sender without a pick goes over the status line. While the list is open on the room screen, keys follow R4 (`where: 'room'`) and taps on cards, Start, Leave and Copy link do nothing except closing the list.

**Rationale**: FR-003, FR-005, FR-006 and the assumption that leaves the room button's size and the code's fit to the plan.

**Alternatives considered**: a chat button in the bottom band (Start and Leave already fill it at 390 px).

## R12. Test mode

**Decision**: `snapshot().chat` as FR-008 and [contracts/debug-api.md](./contracts/debug-api.md): from `GameSession.chatView()` while scene `game` is on top in a room, from `RoomSource.chat()` while scene `room` shows the room screen (not the friend menu), else null. Rectangles in CSS px; `timeLeft` computed at the snapshot from `performance.now()`.

**Rationale**: FR-008; the same source pattern as `pause`, `offerScreen` and `roomScreen`.

**Alternatives considered**: none.

## R13. Preview pages and production pages share a game version (review note 2)

**Decision**: accepted and recorded, nothing built. Pages pair by `GAME_VERSION`, `package.json`'s version (`src/net/version.ts`), and PR previews use the deployed relay, whose Origin check admits `pr-<n>-` previews. Until the release that ships chat, a preview page and a production page with the same version can share a room; a `chat` from the preview fails `parsePeerMessage` on the production page (`src/net/protocol.ts:371`), and `receive` ends its session as Connection lost (`src/net/coop.ts:477`). This needs a player to open a PR preview and a production page in one room, outside normal play (constitution VI); after the release both sides know `chat`. Web QA plays both contexts on the same local build and `pnpm relay`, so it never meets it.

**Rationale**: the spec's assumption says pages of different versions cannot share a room; the review shows previews are the exception. Making unknown peer kinds harmless would weaken spec 021's exact check of every peer message for a case outside normal play.

**Alternatives considered**: ignoring unknown peer kinds on receive (loosens the protocol check); bumping the version on every PR build (changes the release flow for one case).

## R14. Relay cost wording (review note 6)

**Decision**: the plan reads FR-007's numbers as "at most 180 requests added to the 3,960 a player-hour costs" (3,600 messages an hour / 20 messages a request = 180, so at most 4,140 a player-hour), and at most 1 frame a second added to the about 22 a page sends, 23 against the relay's 60. `spec.md` stays as merged; the wording can go into the next PR that touches the spec (constitution VI).

**Rationale**: review note 6; the arithmetic is unchanged.

**Alternatives considered**: an amendment PR for wording (constitution VI forbids it).

## R15. Proving chat never changes the run

**Decision**: a net scenario test (`tests/net/scenarios027.test.ts`) on the existing harness (`tests/net/harness.ts`, the pure relay and manual clock) runs two two-player runs from the same seed and the same commands, one with each page sending a chat every 2 s and one without, and compares each page's state hash at every 60th tick; it also checks that no page lost its session. Web QA repeats it end to end per SC-005.

**Rationale**: SC-001 and US4 AS2; the harness already steps real coop services through the real relay table.

**Alternatives considered**: only a Web QA check (slower and later than a unit test).
