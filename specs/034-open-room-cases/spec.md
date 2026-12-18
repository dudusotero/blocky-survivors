# Feature Specification: Open rooms: small cases with swipes, dead links and Leave

**Feature Branch**: `dudusotero/spec-236-open-rooms-cases`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #236, "Open rooms: small cases with swipes, dead links and Leave". The issue body is the source of truth. The review of the open rooms (spec 033, PR #235) found five small cases. None blocks play; each surprises the player or leaves them without a way on. All five are still true on `main`.

## Terms

Terms of spec 033 keep their meaning (co-op menu, open room, private room, hold). Three more:

- **Own 30 s used up**: this player has held an open room's run for 30 s and the run has not moved on since. Until it does, a new pause is refused with "Your 30 s are used up.", as today.
- **Waiting screen for a choice**: the dimmed run with "Waiting for Player 2 to choose…", shown to a player with no choice left to make.
- **px**: CSS pixels on the screen, the unit of the game's pointer input.

## Changes to earlier specs

Everything not named here stays as written.

- **Spec 033 FR-001**, "A tap or a click joins the room on which the press began.": a press that moved more than 8 px joins nothing (FR-001).
- **Spec 033 FR-001**, "with letters in the code field, or with no highlight, Enter does what it does today": stays, except for the first Enter after the highlighted room has left the rows (FR-003). "A refused join leaves the player on the menu with the list" stays, and the code of a refused link leaves the field (FR-002).
- **Spec 033 FR-006**, "the player's pause ends, and with it an Options screen or "Leave this run?" confirmation opened from it": stays, and now holds in whichever frame they were opened (FR-004).
- **Spec 021 FR-005**, the screen "Waiting for your friend to choose…" of a player who has chosen: gains Leave in one case, only in an open room's run (FR-005).

The edge case of spec 033 "The list changes while a finger is on it: the press joins the room it began on, or does nothing if that room has left the list" stays.

## Clarifications

### Session 2026-12-18

- Q: How far may a press move and still join? → A: 8 px from where it began, at any moment of the press. It is the game's own limit between a resting and a moving finger (the touch joystick's dead zone), and a row is 44 px high, so an ordinary tap stays well inside it. Assumption. (auto-answered by agent)
- Q: Which refusals of a link empty the code field? → A: All of them, one rule: after any refusal the menu offers a fresh start, and the address has lost the code by then too. Assumption. (auto-answered by agent)
- Q: What does Enter do when the highlighted room has left the rows, or the whole list has gone? → A: The same in both cases: "Room not found", an existing message, and nothing else. It sends no join, so nobody enters a room that its host has just made private. Assumption. (auto-answered by agent)
- Q: How can "Options in the very frame in which the 30 s end" be checked without timed tries? → A: By moving the page's clock in a test, so the order is fixed (SC-004, "Setups for the checks"). Assumption. (auto-answered by agent)
- Q: Does the waiting screen offer Leave also in a private room, or before the own 30 s are used up? → A: No. There the pause screen still opens and has its Leave, and a button that flashes up at every short wait would lie under a steering thumb. Assumption. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Enter only the room I chose (Priority: P1)

A player looks for a room with a finger, a mouse or the keyboard. Swiping over the list joins nothing, a dead link does not get in the way, and Enter never puts them alone into a new room because the room they had chosen has just gone.

**Why this priority**: these three cases lie on the way into co-op, where a stranger decides whether to stay.

**Independent Test**: Web QA with two to four browser contexts and the local relay Worker, by touch at 390×844 and by keyboard and mouse at 1280×720.

**Acceptance Scenarios**:

1. **Given** a list with at least three open rooms, **When** the player swipes from one row to another, **Then** they stay on the menu; **When** they tap a row, **Then** they are in that room (issue, first case).
2. **Given** a link to a room that is gone, **When** the page opens it, **Then** the menu shows "Room not found" and an empty code field; **When** an open room is listed and the player presses Down and Enter, **Then** they are in that room (issue, second case).
3. **Given** a typed code that no room has, **When** the player joins, **Then** "Room not found" shows and the code is still in the field.
4. **Given** a highlighted room, **When** it leaves the list and the player presses Enter, **Then** they stay on the menu and read "Room not found"; **When** they press Enter again, **Then** a new room is created, as today (issue, third case).

---

### User Story 2 - The end of my 30 s leaves nobody stuck (Priority: P2)

A player's 30 s in an open room's run are used up. The run goes on whatever screen they had just opened, and if it still waits for somebody else, they can leave.

**Why this priority**: both cases are rare, but the first stops the run for everybody and the second keeps a player in a run they want to leave.

**Independent Test**: two browser contexts in an open room's run, with the page clock moved as "Setups for the checks" says.

**Acceptance Scenarios**:

1. **Given** a player on their pause screen, **When** they open Options at the moment their 30 s end, **Then** Options is closed and the run goes on for everybody (issue, fourth case).
2. **Given** two players with a choice at the same time, **When** one's 30 s are used up while the other still chooses, **Then** the first one's waiting screen has Leave, and confirming it takes them out while the other plays on (issue, fifth case).
3. **Given** the same two players, **When** the other one chooses while "Leave this run?" is open, **Then** the confirmation closes and the run goes on.

### Edge Cases

- The rows move under a still finger: the press joins the room it began on, as spec 033 says; only the pointer's own movement counts (FR-001).
- The player types another code while a link's join is on its way: what they typed stays after the refusal (FR-002).
- After a dead link the player presses Enter at once, with nothing highlighted: a new room is created, as always with an empty field (FR-002).
- A listed room has just closed and its row is still there: Enter or a tap tries to join and reads the relay's answer, as today; FR-003 begins only when the row has gone.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Swipe**: a press on the list of open rooms MUST join its room only if the pointer was never more than 8 px, in a straight line, from where it went down, and was released inside the list's area. Otherwise the press does nothing. It holds for touch and mouse alike. Swiping does not scroll the list.
- **FR-002**: **Dead link**: when the join that a room link began is refused, for whatever reason ("Room not found", "Room is full", "The run has already started.", "The run has ended." or the line about a different version), the code field MUST be emptied and the message stay, so that the keys work on the list at once. If the player has changed the field meanwhile, it stays as they left it. A code the player typed stays in the field after a refusal, as today.
- **FR-003**: **Lost highlight**: when the highlighted room is no longer among the rows on the screen, for whatever reason, also because the whole list was taken off the screen (older than 15 s), the next Enter with an empty code field MUST show "Room not found" and neither create nor join a room. That holds for one Enter, and no longer once the player has highlighted another room, typed in the code field or pressed a button; from then on the keys do what spec 033 FR-001 says. If that room is among the rows again before that Enter and before the player has done any of this, it is highlighted again.
- **FR-004**: **Options at the end of the 30 s**: when the own 30 s end the player's pause, no Options screen and no "Leave this run?" confirmation opened from that pause MUST stay open or still appear, whichever frame it was opened in, and the run goes on on every page within 1 s. Settings already changed in Options stay changed.
- **FR-005**: **Leave while waiting**: in an open room's run, while the own 30 s are used up and the waiting screen for a choice is shown, that screen MUST have a **Leave** button and the Q key for it, with the hint "Q to leave" on a page that has seen no touch, as on "Player 2 paused". They open the same "Leave this run?" confirmation with the same result as every other Leave of a run in a room. Going back shows the waiting screen again. When the wait for the choice ends, an open confirmation closes and the run goes on. P, Escape and the pause button answer as today. In every other wait for a choice, and in private rooms, nothing changes: the pause screen opens there and has Leave.
- **FR-006**: **Screens, test mode and what stays**: at 1280×720, 390×844 and 844×390 the Leave button of FR-005 MUST be at least 44 × 44 px, lie inside the screen and overlap neither the waiting line with its countdown, "Your 30 s are used up.", the bars, slots, timer and pause button, the boss's bar and arrow, nor the chat button and list where they show. While it is drawn, `snapshot().pause` has the new `screen` value `waitingForChoice` with the fields of `friendPaused` and the one button `leave`; in every other wait for a choice `pause` stays null, as today. No other field is new. The change that adds the button adds it to the README's paragraph about the 30 s. The relay, its protocol, `src/core/`, the run state and its hash do not change.

## Success Criteria *(mandatory)*

Web QA measures once each, with Playwright on the production build and the local relay Worker (`pnpm relay:worker`), through `window.__blocky.snapshot()`. `code`, `notice`, `openRooms` and `screen` below are fields of `roomScreen`.

- **SC-001**: With three open rooms listed, at 390×844 by touch and at 1280×720 with the mouse: a press that moves 12 px or more and is released on another row, and one that does so and comes back to where it began, leave the page on the menu (`screen` is `menu`, `room` null) 2 s later; a press that moves 6 px and ends inside the list joins the room it began on.
- **SC-002**: A link to a closed room, and one to an open room whose run has started, each leave `notice` with its message and `code` null; then Down and Enter join a listed room with no other key. A typed code that is refused is still in `code`. The other refusals follow the same rule and are covered by a unit test.
- **SC-003**: After Down on a room that then closes, the first Enter leaves `screen` `menu`, `room` null and `notice` "Room not found"; the second creates a room. A unit test covers the list taken off the screen, and that highlighting another room, typing or a button brings the usual keys back.
- **SC-004**: With Options opened and the 30 s ended in that order before the next frame, within 1 s `scene` is `game`, `pause` is null, both pages' `run.tick` rises, and their next state hashes are equal (`room.hashCheck`). It needs one run, with no timed tries.
- **SC-005**: With the own 30 s used up while the other player chooses, the first page's `pause.screen` is `waitingForChoice` at each of the three sizes and its button meets FR-006. By Q at 1280×720 and by a tap at 390×844: Leave and its confirmation bring that player to the character select, and on the other page that player's `status` in `room.players` is `left` and the run goes on after the choice. If the other chooses while the confirmation is open, it closes and both ticks rise. In a wait before the 30 s are used up, and in a private room, `pause` is null and P opens the pause screen.

## Setups for the checks

| Needed | How |
|---|---|
| Three rooms in a list | Three pages each create a room and turn on "Open to everyone" (O); a fourth has the menu open. The list has room for 8 rows at 1280×720 and 390×844 and 5 at 844×390, so it is not full, which the rule does not need. |
| A dead link | Note the code of a room (`room.code`), let its host leave, then open `?debug=1&room=<code>`. For "The run has already started." use the code of an open room whose run is on. |
| A room that leaves between Down and Enter | Press Down, let the host leave with Escape, wait until `openRooms.highlighted` is null (at most 15 s), then press Enter. |
| The own 30 s used up, the other still choosing | Both pick the same hero, so shared experience brings both a level-up on the same tick; wait until both pages have an `offerScreen`. Then move the first page's clock forward by 31 s. Its card is taken, and the other page still has its own time. Moving the clock also moves the first page's count for the other player, so that page shows 0 as the other player's countdown during the whole wait; this comes from the setup and is not a fault. |
| Options in the frame in which the 30 s end | The player pauses. Then, in one task of the page, so that no frame comes between: send the O key, move the clock forward by 31 s, and run the page's regular reading of the room (the callback it gave to `setInterval` every 250 ms). |

**Moving a page's clock**: a script added before the page loads makes `performance.now()` return the browser's value plus an offset that the test raises, and keeps the callbacks given to `setInterval`. It needs no change of the game. Key events carry the browser's own time, so after Options has closed on a page with a moved clock its keys may be ignored for the length of the offset: use the pointer there, or only read.

## What was tried

In Playwright's Chromium, with the production build of `main` and the relay Worker on loopback, two pages in an open room's run, and a throwaway script since deleted. No game code was changed.

| Tried | What came out on `main` |
|---|---|
| Options in the frame in which the 30 s end, forced as in "Setups for the checks", in two runs | The case is real: Options stayed open, nobody held a pause any more, and the run stood still while the other page waited for this player's commands. In normal play it was never seen, also not in the 23 timed tries of the review. |
| The own 30 s used up while the other still chose, forced the same way, once, at 1280×720 | Also real: the card was taken, the screen read "Waiting for Player 2 to choose…" with no button, P showed only "Your 30 s are used up.", and `pause` was null. The run went on once the other player had chosen. |

Read in the code only: the swipe, the dead link and the lost highlight, every layout but the one above, private rooms, and runs of three and four players.

## Assumptions

- 8 px suits fingers because the game already treats a finger within that distance of its first touch as resting. It is one number, and Web QA's tap at 390×844 checks it; a real phone was not tried.
- "Room not found" is also shown when the lost room has filled, started or turned private. The list does not say why a room has gone, and the player's next step is the same.
- After "Room is full" or a different version the player opens the link again to try once more, because the field no longer holds the code.
- The clocks of two players drift apart in normal play mostly when a page got its run back; the wait lasts at most the rest of the other player's 30 s.
- The feature adds no screen, setting or dependency and repairs screens that spec 033 added (constitution I).

## Later

- Scrolling the list, or a sign that there are more rooms than fit.
- Saying why the highlighted room has gone.
- Leave on every waiting screen for a choice, in private rooms too.
- A second reload of a page during a run (issue #237).
