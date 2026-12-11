# Feature Specification: Co-op quick chat: short preset messages in a bubble over your hero

**Feature Branch**: `dudusotero/spec-171-coop-quick-chat`

**Created**: 2026-12-11

**Status**: Draft

**Input**: GitHub issue #171, "Co-op quick chat: short preset messages in a bubble over your hero". The issue body is the source of truth: in a co-op room a player picks one of eight preset messages (T and a number key or the arrows and Enter on a keyboard, a speech-bubble button and a tap on a phone, also on the room screen before a run), and it shows for about 3 seconds in a bubble over that player's hero on every screen of the room, tagged P1 to P4, at the screen's edge when the hero is out of view. Preset ids only, no typed text; view only, through the relay, never in the run state. It builds on specs 021 (rooms, lockstep, the room screen), 022 (up to four players, the P1 to P4 tags, revive, rejoin) and 023 (the deployed relay, its request budget and limits). Numbers checked on main (3e7fc44): the pause button is 56 × 56 px at 16 px from the top right corner with the run timer under it, ending at y 104 (`src/ui/hudLayout.ts`); the relay forwards a `fwd` message's data without reading it and refuses frames over 1 KB (`relay/rooms.ts`); a page in a run sends about 22 frames a second against the relay's limit of 60 from one connection (spec 023 FR-004 and FR-005).

## Changes to earlier specs

Everything else in specs 001 to 026 stays as written; single-player runs and every run's state and state hash do not change.

- **HUD in a co-op run** (spec 009 FR-006; spec 019's edge arrow; spec 026 FR-003 and FR-004): a co-op run's HUD gains a chat button under the run timer, which the boss's edge arrow keeps clear of like the other HUD parts; while the chat list is open the build slots hide, as they do under an offer (spec 013). Single-player HUD is unchanged (FR-002, FR-006).
- **Keyboard in a co-op run** (spec 001's arrow keys for movement and Escape for pause): while the chat list is open the arrow keys and Enter drive the list, Escape closes it instead of pausing, and WASD keep moving the hero (FR-002).
- **Room screen** (spec 021 FR-001, spec 022 FR-002): it gains the chat button and T; while the list is open, Escape closes the list instead of leaving, and the arrows and Enter drive the list instead of picking a hero or starting (FR-003).
- **Peer messages** (spec 021's `contracts/relay-protocol.md`, spec 022's): a new peer message `chat` carrying a preset id; the relay itself does not change (FR-007).
- **Test mode** (the repo guide's debug list): `snapshot().chat` is added (FR-008).

## Clarifications

### Session 2026-12-11

- Q: What is the final wording and order of the eight messages? → A: The issue's list in its order, keys 1 to 8 and preset ids 0 to 7: 1 "Help!", 2 "Revive me!", 3 "Follow me!", 4 "Wait for me!", 5 "Ready!", 6 "Nice!", 7 "Thanks!", 8 "Good game!". Each is at most 12 characters, so a bubble stays short on a phone; nothing forced a change. (auto-answered by agent)
- Q: How does the bubble show the sender's tag? → A: As the bubble's text, the tag, a colon and the message, for example "P1: Help!", on every screen, the sender's own included, so the tag reads the same as above the heroes (spec 022). (auto-answered by agent)
- Q: Where does the chat button go in a run, and where does the list open? → A: The button is 56 × 56 px, like the pause button, right-aligned with it and 8 px under the run timer (y 112 to 168); left of the pause button it would cross the health and experience bars on a 390 px wide phone. The list opens centred at the bottom of the screen, four columns of two rows on a landscape screen and two columns of four rows on a portrait one, where no HUD part sits. (auto-answered by agent)
- Q: On the room screen, which card is "the sender's card"? → A: The room screen's cards are hero cards tagged with the players who picked them (spec 022), so the bubble sits on the card of the hero the sender picked, at its top edge; a sender who has not picked a hero yet has no card, so their bubble shows over the status line. (auto-answered by agent)
- Q: Where is the one-message-a-second limit enforced, and what does an ignored send look like? → A: On the sending page: a send less than 1 s after that player's last sent message is dropped without a bubble or a message, and the list closes as after any send. Receivers show what arrives; the relay's limit of 60 frames a second from one connection already bounds a page that ignores the rule. (auto-answered by agent)
- Q: Does the bubble's time count in run ticks or real time, and what happens during a pause or an offer? → A: Real time on each page: 3 s from the moment the bubble appears on that screen, also while the run is paused, held by an offer or over, since chat is outside the run. The bubble is drawn with the field, under the HUD and under the offer, pause and results screens, so it never covers them. (auto-answered by agent)
- Q: Where does the list open on the room screen? → A: Centred over the hero cards, in the same arrangement as in a run (four columns of two rows on a landscape screen, two columns of four rows on a portrait one); it may cover the cards while open, never the top band with the code and Copy link or the bottom band with Start and Leave. (auto-answered by agent)
- Q: What happens to a chat message that arrives when the page shows neither the room screen nor a run (the friend menu, the character select, or a rejoining page still waiting for its run state)? → A: It is dropped: nothing shows it later, and it never enters the lockstep session or the messages a rejoining page keeps for its new session. (auto-answered by agent)
- Q: What happens when several heroes stand on the same spot, as every hero does at the start of a run, and their players all chat? → A: In a run, bubbles never overlap: a bubble that would overlap one already placed moves up above it, in player id order, inside the screen. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Say something to the room during a run (Priority: P1)

In a co-op run a keyboard player presses T, a small list of eight messages opens at the bottom of the screen, and they press 1: "P1: Help!" shows over their hero on every screen in the room for about 3 seconds, while they keep moving with WASD. A player whose hero is down sends "Revive me!" and a friend comes over.

**Why this priority**: it is the issue's core: friends in a room can talk without typing.

**Independent Test**: with `pnpm relay` and `pnpm preview`, two browser contexts in a room start a run; one presses T then 1, and both snapshots list a bubble from player 0 with "Help!".

**Acceptance Scenarios**:

1. **Given** a two-player co-op run, **When** player 1 presses T and then 1, **Then** within 1 s both screens show "P1: Help!" over player 1's hero, and it is gone between 3 and 4 s after it appeared on each screen (issue scenario 1).
2. **Given** the list is open, **When** the player presses Down then Enter, **Then** "Revive me!" is sent; **When** they press T or Escape instead, **Then** the list closes and nothing is sent.
3. **Given** a single-player run, **When** the player presses T, **Then** nothing opens and no chat button shows.

---

### User Story 2 - Chat on a phone (Priority: P1)

On a phone in a co-op run, a speech-bubble button sits under the timer by the pause button. A tap opens the same list; a tap on "Revive me!" sends it and closes the list. Any other touch closes the list and steers as usual.

**Why this priority**: half the players are on phones, where typing mid-run is impossible.

**Independent Test**: one context at 390×844 with touch and one at 1280×720 in a room; the phone taps the chat button and "Revive me!", and the desktop's snapshot shows the bubble.

**Acceptance Scenarios**:

1. **Given** a co-op run on a phone, **When** the player taps the chat button and then "Revive me!", **Then** the friend's screen shows "P2: Revive me!" over that player's hero (issue scenario 2).

---

### User Story 3 - Limits and heroes out of view (Priority: P1)

A player who mashes the list sends at most one message a second. When a friend's hero is far away, their message still shows: at the screen's edge, on the side toward that hero.

**Why this priority**: the issue's limits and the off-screen rule decide whether chat stays readable and useful in a spread-out run.

**Independent Test**: two contexts in a run; one sends two messages within a second; then one walks out of the other's view and sends one.

**Acceptance Scenarios**:

1. **Given** a co-op run, **When** a player sends "Help!" and then "Revive me!" within 1 s, **Then** both screens show only "Help!" from that player (issue scenario 3).
2. **Given** player 2's hero is out of player 1's view, **When** player 2 sends a message, **Then** player 1's screen shows it at the screen's edge on the side toward player 2's hero (issue scenario 3).
3. **Given** a bubble from a player is showing, **When** that player sends a new message more than 1 s later, **Then** the new one replaces it on every screen.

---

### User Story 4 - Talk before the run, and chat never changes the run (Priority: P1)

On the room screen, before the host starts, players open the same list with T or the chat button and say "Ready!"; the bubble shows on the card of the hero they picked. Whatever is said, the run plays exactly as it would without chat.

**Why this priority**: players coordinate before starting; and chat must never risk a desync of the lockstep run.

**Independent Test**: two contexts on the room screen exchange a message; then two runs with the same seed and no movement, one with messages and one without, report the same hashes.

**Acceptance Scenarios**:

1. **Given** two players on the room screen, **When** one presses T and 5, **Then** both room screens show "P1: Ready!" on the card of the hero player 1 picked.
2. **Given** two runs from the same seed and the same commands, **When** messages are sent in one and none in the other, **Then** their state hashes match at every compared tick (issue scenario 4).

### Edge Cases

- The sender's hero is down: the bubble shows over the faded hero as over a living one ("Revive me!" is meant for this).
- A level-up offer, a pause screen (the player's own, a friend's, or the rejoining screen) or the results show: the list closes, T and the chat button do nothing, and bubbles keep counting down under those screens.
- The screen changes (room screen to run, run to room screen): bubbles do not carry over; a message shows on the screen where it arrives.
- Every hero starts on the same spot, so start-of-run messages ("Ready!") from several players would stack on one point: they are placed one above another (FR-005).
- A phone rotates or a window resizes while the list or a bubble shows: both are laid out again for the new size.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **The messages**: chat MUST offer exactly eight preset messages, in this order, with keys 1 to 8 and preset ids 0 to 7: "Help!", "Revive me!", "Follow me!", "Wait for me!", "Ready!", "Nice!", "Thanks!", "Good game!". Their texts and the bubble's "P1: Help!" form live in `src/ui/text.ts`; nothing else can be sent, and no text is ever typed.
- **FR-002**: **Sending in a run**: in a co-op run, during play (no level-up or chest offer, friend's offer waiting line ("Waiting for your friend to choose…"), pause screen, friend's pause screen, rejoining screen or results shown on that page), T and a tap or click on the chat button MUST open the list, and T, Escape or the chat button close it without sending. While it is open: a number key 1 to 8 (top row or numpad) sends that message; the arrow keys move a highlight through the list in order (Left and Up back, Right and Down forward, starting on message 1 at each opening) and Enter sends the highlighted one; a tap or click on a message sends it; any send closes the list. While it is open WASD keep moving the hero and the run never waits for chat; a touch outside the list and the chat button closes the list and steers as usual. When an offer, the waiting line, a pause screen or the results appear, the list closes. In a single-player run there is no chat button and T does nothing.
- **FR-003**: **Sending on the room screen**: on the room screen of spec 021 (not the friend menu), T and a chat button in its top band MUST open the same list, with the same keys and taps as FR-002, centred over the hero cards and clear of the top band (code, Copy link) and the bottom band (Start, Leave); while it is open Escape and T close it, and the arrows, Enter and number keys act on the list only, never on the hero picks, Start or Leave.
- **FR-004**: **One message a second**: a page MUST drop a send by its player less than 1 s after that player's last sent message: no bubble appears and nothing is sent. Each page shows every chat message it receives while it shows the room screen or a run, and drops any other (FR-007).
- **FR-005**: **The bubble**: a sent message MUST show at once on the sender's screen and, on arrival, on every other screen in the room, as a bubble with the text "P<n>: <message>" (P1 to P4 by the sender's player id, spec 022), for 3 s of real time from when it appears on that screen, also while the run is paused, held by an offer or over. A new message from the same player replaces that player's bubble. In a run the bubble sits above the sender's hero (and above its tag, spec 022), living or down; when that hero is out of the screen's view, it shows at the screen's edge on the line from the screen's centre toward the hero, moved inward along that line until it overlaps no HUD part, as spec 019's edge arrow does. On the room screen it sits on the card of the hero the sender picked, at the card's top edge, with bubbles of several players on one card stacked downward; a sender without a pick has it over the status line. In a run, bubbles never overlap one another: a bubble that would overlap one already placed moves up above it, in player id order, inside the screen. Bubbles are drawn with the field, under the HUD and under the offer, pause and results screens.
- **FR-006**: **Fits every screen**: at 1280×720, 390×844, 844×390 and 640×280, the in-run chat button (56 × 56 px, right-aligned with the pause button, 8 px under the run timer: y 112 to 168), the in-run list (centred at the bottom, four columns of two rows when the screen is at least as wide as tall, else two columns of four rows) and the room screen's chat button and list MUST be inside the screen with buttons of at least 44 × 44 px and text of at least 12 px; the in-run list and button MUST overlap none of the health and experience bars, the level label, the timer, the pause button, the boss health bar or each other, and the room screen's chat button overlaps none of its other parts. The build slots hide while the in-run list is open; the chat button and the list are hidden while a level-up or chest offer, the friend's offer waiting line, a pause screen, a friend's pause screen, the rejoining screen or the results show, so they never cover an offer's cards. Layouts are pure functions unit-tested at those sizes and redone on resize or rotation.
- **FR-007**: **View only, over the relay**: a sent message MUST travel as one peer message `{ kind: 'chat', msg: <id 0 to 7> }` inside the relay's existing `fwd` message (about 50 bytes, under the 1 KB limit), checked exactly like every other peer message; the relay, its limits and its Worker do not change. It never enters the run state, the input commands, the lockstep session's steps or the state hash, or the messages a rejoining page keeps for its new session; it waits for no step, and no file in `src/core/` changes. At most one message a second per player adds at most 3,600 messages an hour, so at most 180 requests added to the 3,960 a player-hour costs (spec 023, 20 messages a request), and at most 1 frame a second to the about 22 a page sends, far under the relay's 60 from one connection.
- **FR-008**: **Test mode**: with `?debug=1`, `window.__blocky.snapshot()` MUST gain `chat`: null outside a room or while neither scene `game` nor the room screen of scene `room` is on top, else `{ open, highlight, button, list, bubbles }`: `open` whether the list is open, `highlight` the highlighted message id or null when closed, `button` the chat button's rectangle or null when hidden, `list` null when closed or the eight `{ id, text, rect }`, and `bubbles` one `{ player, tag, message, text, timeLeft, place, rect }` per bubble shown, with `message` the preset id, `text` as drawn, `timeLeft` the seconds left (0 to 3), `place` `'hero'`, `'edge'`, `'card'` or `'status'` and `rect` the bubble's rectangle; rectangles in CSS px. The fields are documented in a debug-api contract of this feature.

### Key Entities

- **Preset message**: an id 0 to 7 and its text; the only thing chat sends.
- **Bubble**: per player on each page: the preset id, when it appeared and where it is drawn; view-only, never in the run state, never saved.
- **Chat peer message**: `{ kind: 'chat', msg }` inside the relay's `fwd`, forwarded to every other player of the room.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests show: the eight texts and ids of FR-001 and the "P1: Help!" form; the rate rule drops a send 0.9 s after the last sent one and accepts one at 1.0 s; a bubble lasts exactly 3 s and a newer one from the same player replaces it; the protocol accepts `chat` with ids 0 to 7 and refuses other ids and extra fields; a lockstep session fed the same commands with and without chat messages interleaved runs the same steps with the same hashes; and the chat layouts meet FR-006 at the four sizes.
- **SC-002**: Web QA, with `pnpm relay` and `pnpm preview`, two Chromium contexts at 1280×720 with the keyboard in a room (host URL `?debug=1&seed=7&invulnerable=1`): in the run, context 1 presses T and `chat.open` becomes true, then 1; within 1 s of the key press both snapshots list a bubble with `player` 0, `message` 0 and `text` "P1: Help!", `timeLeft` at most 3; it is absent from both at a poll 4 s after it first appeared. On the room screen before that run, T then 5 in context 1 shows "P1: Ready!" in both with `place` `'card'` (or `'status'` without a pick). In a single-player run `chat` is null and T opens nothing (issue scenario 1).
- **SC-003**: Web QA with the guest at 390×844 with touch: `chat.button` is set during play, a tap on it sets `open` true, a tap on the "Revive me!" rectangle of `chat.list` closes the list, and within 1 s the host's snapshot lists a bubble from player 1 with `message` 1 and `text` "P2: Revive me!" (issue scenario 2).
- **SC-004**: Web QA, two keyboard contexts in a run (host URL `?debug=1&seed=7&invulnerable=1`): context 1 presses T, 1, T, 2 within 1 s; the first poll of each context after that lists player 0's bubble with `message` 0, and until that bubble is gone no snapshot of either context lists a bubble from player 0 with `message` 1. Then context 2 holds a direction until its hero's feet point in context 1's `drawn().characters` lies outside the screen, and sends a message: context 1's bubble from player 1 has `place` `'edge'`, its `rect` is inside the screen, and on each axis where that feet point is outside the screen the bubble's centre lies on the same side of the screen centre as the feet point (issue scenario 3).
- **SC-005**: Web QA, two contexts in a room with host URL `?debug=1&seed=7&invulnerable=1`, nobody moving: in one run both send a message every 2 s for 20 s; then both leave, the host opens a new room with the same URL, the guest joins it and both pick the same heroes as before, and that room's run sends none (with `invulnerable=1` no run ends, so Back to room never shows). At each compared tick up to 1200 seen in both runs, `room.hashCheck.local` is the same in both runs (issue scenario 4); and the feature's PRs change no file under `src/core/` or `relay/`.
- **SC-006**: Web QA screenshots a co-op run at 1280×720, 390×844 and 844×390 with the list open and with a bubble showing, and the room screen with the list open at 390×844: everything is inside the screen, the list and chat button cover none of the bars, level label, timer and pause button, and no console error appears.

## Assumptions

- The nine clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec.
- The issue gives no numbers beyond "about 3 seconds" and "one message a second"; the relay numbers used here come from main and spec 023: 60 frames a second from one connection and 1 KB per message (`relay/rooms.ts`), about 22 frames a second sent by a page in a run, 20 messages per billed request and 3,960 requests per player-hour. "About 3 seconds" is taken as exactly 3 s on each screen.
- The relay already forwards any `fwd` data to every other player of the room without reading it, so a new peer message needs no relay change and no deploy of its own; pages of different game versions cannot share a room (spec 021), so no page gets a message kind it does not know.
- A message that fails the exact peer message check ends the session as Connection lost, as every malformed peer message does today (spec 021); only a modified page could send one.
- Bubbles time out on each page's own clock and are not synchronised between pages: each screen shows a message for 3 s from its arrival, a few tenths of a second apart between players.
- On a keyboard, arrows going to the list while it is open is the issue's own control; WASD keep the hero moving, so a player is never stuck while choosing.
- Hiding the build slots while the list is open costs nothing a player needs during the second or two of choosing, and keeps the list clear of them on a 640×280 screen.
- The room screen's chat button sits in its top band between the code and Copy link; the plan picks its size (at least 44 × 44 px) and how the code text fits beside it at 390 px wide.
- Web QA checks the relay path on `pnpm relay`; the deployed relay forwards the same `fwd` messages unchanged.

## Later

Not in this feature; neither built nor tested here.

- From the issue: free-typed messages, a sound for messages, muting a friend's messages, messages outside a room.
- Choosing or editing the preset messages, emotes or pings on the map, a chat history.
- Hiding bubbles under Reduce effects, or an option to turn chat off.
