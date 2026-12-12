# Feature Specification: Co-op: the run waits for the last player standing to reconnect

**Feature Branch**: `dudusotero/spec-199-coop-wait`

**Created**: 2026-12-12

**Status**: Draft

**Input**: GitHub issue #199, "Co-op: a short connection drop by the last player standing ends the run for everyone". The issue body is the source of truth: when nobody still connected has a hero standing and a player whose hero was standing lost the connection without choosing Leave, the run waits for up to the 60 seconds the seat is held, goes on from the same moment when that player is back, and ends with "Game over" when they are not. It builds on specs 021 (online co-op), 022 (revive, four players, rejoining) and 023 (the relay online).

## What happens today

Checked on main at a5ca5b8; since 3a9ba29, the commit the issue was checked at, nothing under `src/`, `relay/`, `tests/` or `lab/` has changed. The code does what the issue says, with no difference found:

- `LockstepSession.ready` (`src/net/session.ts`) puts a give-up in place of a gone player's missing command, and does the same for a player who left.
- `stepRun` (`src/core/run.ts`) ends the run with `endReason` `'gaveUp'` when every living player's command is a give-up, and the results of a run in a room take the heading "You gave up" from that (`drawCoopResults` in `src/scenes/GameScene.ts`).
- The first page whose run ends tells the relay (`over`), so the player who comes back is refused with `ended` ("The run has ended."), and without the host in the room the code admits nobody ("Room not found", and no Back to room on the results).
- Reproduced with two browsers on the in-memory relay of `tests/net/harness.ts`, the host dropping with the guest down and the guest dropping with the host down: dropped at tick 120, both runs ended as `'gaveUp'` at tick 135, once the 15 steps already sent had run, and the player who came back was told that the run had ended.

## Terms

- **Standing**: a hero with health above 0.
- **Gone**: the relay told the pages that it lost the player (`gone`: the connection closed, or 5 s of silence) and holds their seat for 60 s. **Left**: the relay told the pages that the player is out for good (`left`: they chose Leave, or their seat's 60 s passed). The two are different relay messages today, and every page gets them in the same order.
- **The stopped step**: the step the run waits at. Steps count every call of `stepRun`, so the run's tick stands still with them.

## Changes to earlier specs

Everything else in specs 001 to 030 stays as written. Spec 030 (harder runs) depends on the run's tick and the living heroes, and neither changes during a wait.

- **A gone player's give-up** (spec 022 FR-004, "uses a give-up request as their command from that step on (spec 021 FR-006), which downs their hero and makes them away", and "play on"; FR-002, "a give-up for a gone or left player", and the "Lockstep and hash check" change that says the same): no longer at a step where the run waits (FR-001). At every other step it stays.
- **Coming back** (spec 022 FR-005, "the present player with the lowest id names a rejoin step 60 steps after the step it has reached" and "Its first command without give-up ends away (core rule), so its hero stays down and can be revived (FR-001)"; User Story 3, "that player's hero is down until a friend revives it"; the clarification "The rejoining player comes back with their hero down"): a player who comes back during a wait plays on from the stopped step, and the one the run waited for comes back standing (FR-003). Outside a wait, spec 022 stays.
- **A reloaded page's seat** (spec 022 FR-005, "taking its own seat when it still knows it, else the held seat with the lowest id"): a page that reloads during a run now still knows its seat, so it takes its own one, during a wait or not (FR-003, Edge Cases). Until now a reloaded page never knew it and took the lowest held seat, which with two players gone could be the other one's. The clause itself stays for a page that does not know its seat.
- **Results heading** (spec 021 FR-006, "headed as spec 010 FR-003 says"): a run in a room is always headed "Game over" (FR-006). Alone, spec 010 stays.
- **Quick chat** (spec 027 FR-002): the waiting screen counts as one of the screens on which T and the chat button do nothing (FR-005).
- **Test mode** (spec 022 FR-007): `snapshot()` gains the fields of FR-007.

## Clarifications

### Session 2026-12-12

- Q: Which 60 seconds bind, from the drop or from the start of the wait? → A: The 60 s the relay already holds the seat, counted from the last time it lost the player. The wait starts at most 15 steps (0.25 s) after a page hears of the loss, unless a pause held the run before it; then fewer seconds are left when the wait starts, or none. (auto-answered by agent)
- Q: With three or four players, two standing players are gone and one is back: what happens to the other? → A: The first one back is enough, as the issue says. The run goes on, and at the stopped step the rule of today applies to the other: their hero falls, and it comes back down and can be revived. (auto-answered by agent)
- Q: What does the waiting screen say? → A: The line the game already has for a late friend with the seconds after it, as on the rejoining screen: "Waiting for your friend… 57". "Waiting for your friend to reconnect… 60" was measured too: it is 311 px wide at the smallest heading size, against 274 px of room at 640×280, where the other co-op screens fit. (auto-answered by agent)
- Q: Can the waiting player pause? → A: No: P and Escape do nothing on the waiting screen, since the run already stands still. A page that is hidden during the wait still holds the shared pause, as everywhere in a room, and that pause shows once the run goes on. (auto-answered by agent)
- Q: What if the waiting player loses the connection too and nobody else is connected? → A: The run is lost, as today: only a connected page can send the run to the one who comes back, and the relay closes the room at the first return that finds nobody there. Changing that needs the relay, which the issue excludes. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The run waits and goes on (Priority: P1)

Two friends play. One is down, and the other is on the way to revive them when their phone switches from Wi-Fi to mobile data. The run stops on the down player's screen: "Waiting for your friend… 59". Three seconds later the friend is back, standing where they were with the same health, and walks over to finish the revive.

**Why this priority**: it is the problem the issue reports; one short drop ends the run for everyone.

**Independent Test**: two pages on a local relay, one hero started down with the host's `?down=`; the standing player calls `__blocky.dropConnection()`. The other page keeps the same tick and hash until the first is back, and both then play on with equal hashes.

**Acceptance Scenarios**:

1. **Given** a run of two with the guest's hero down, **When** the host's connection drops and comes back within 60 seconds, **Then** both pages stay in the same run, it goes on from the tick where it stopped with the host's hero standing and its health unchanged, and the state hashes match at the next compared ticks (issue scenario 1).
2. **Given** a run of two with the host's hero down, **When** the guest's connection drops and comes back, **Then** the same happens with the roles swapped (issue scenario 2).
3. **Given** a run of two, **When** the guest reloads and rejoins and then the host reloads before reviving it, **Then** the host gets its seat back and the run goes on (issue scenario 3).
4. **Given** a run of three with one hero down, **When** one of the two standing players drops, **Then** the run goes on without waiting, as today (issue scenario 6).

---

### User Story 2 - The friend does not come back, or the player does not want to wait (Priority: P1)

The friend's battery died. The seconds run out and the results appear with "Game over", since nobody gave up. A player who does not want to wait presses Leave and is back on the character select.

**Why this priority**: a wait without an end or a way out would be worse than today.

**Independent Test**: two pages, one hero down; the standing player's page is closed. The other page counts down and shows the results after 60 s; in a second run its player leaves during the wait.

**Acceptance Scenarios**:

1. **Given** the run is waiting, **When** the 60 seconds pass, **Then** the run ends with the results on the waiting player's screen, with the heading "Game over" (issue scenario 4).
2. **Given** the run is waiting, **When** the waiting player leaves the room, **Then** they are back on the character select at once (issue scenario 5).

### Edge Cases

- The player drops again after coming back: the run waits again at the step it has reached, with a new 60 s, since the relay holds the seat anew (FR-001, FR-004).
- A pause is open when the player drops: the pause screen stays, and the run reaches the wait when everyone has resumed. A player who comes back meanwhile keeps "Connection lost. Rejoining…" until then, as today. When 60 s from the last time the relay lost the player pass during the pause, the run ends on resume (FR-004); a page that is online keeps retrying during the pause, and each try that the relay seats and loses again starts its 60 s anew.
- A level-up or chest offer of the gone player holds the run when they drop: the waiting screen takes the place of "Waiting for your friend to choose…", and the returning player finds the same offer again (FR-002, FR-005).
- The down, waiting player hides the page to call their friend: the friend still gets the run and sees "Your friend paused" until the page is shown and resumed (FR-003), as long as the browser keeps the hidden page's connection; a phone that suspends the page closes it, and with nobody else connected the run is lost (fifth clarification).
- In a run of three or four, a down player reloads during the wait: they get their seat back and wait too (FR-003).
- The gone player presses Leave on their own "Connection lost. Rejoining…" screen, or closes the page: the relay cannot hear it, so the others wait until the 60 s pass, or leave.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **When the run waits**: in a run in a room, before a step runs, each page MUST look at every standing hero in the run state and at that player's command for the step. The run waits at that step when at least one of them has no command and is gone, and every other one has no command and is gone or left, or has a give-up as command. A player who took their seat back but has not been sent the run yet still counts as gone here. A standing player who is connected, also one whose command is only late, keeps the run from waiting, and then everything stays as today, the give-up for the gone player included. The rule reads only the run state, the step's commands and the relay's `gone` and `left`, so every connected page stops at the same step.
- **FR-002**: **Waiting changes nothing in the run**: while the run waits, no step runs, no give-up stands in for the gone player, and the run state stays as it is: tick, heroes, enemies, pending offers and state hash. A page that learns a moment later than another that a player is out for good ends at the same step with the same state.
- **FR-003**: **Coming back**: when a player takes their seat back during a wait, whatever their hero's state, guest or host, after a dropped connection or a page reload, the connected page with the lowest id MUST send them the run at the stopped step at once, also while that page is hidden; the returning page checks the hash as today and starts from that step. If a player the run waits for is among the returned, the wait is over: the run goes on from the stopped step once that player's first commands arrive, with their hero standing where the waiting pages show it, with that health, build and pending offer, and never away. Another standing player still gone then falls at that step and comes back as spec 022 says. A returned player whose hero is down waits with the others. A player who took their seat back before the run reached the stopped step (a quick reload, or a pause that held the run) is sent the run when it reaches that step. While the relay still holds the returning page's old connection (up to 5 s of silence, for example after a switch of network) it refuses the seat with `started`; the rejoining page MUST then keep trying every 2 s until its 60 s pass, as spec 022 FR-005 says, where today it gives up at the first refusal. The returning page drops what it had played past the stopped step (at most 15 steps, 0.25 s).
- **FR-004**: **The wait without a return**: the wait MUST end when no player it waits for is gone any more and none of them came back: the relay has said `left` for each of them, because their seat's 60 s passed or the returning page gave its seat up ("Could not rejoin."). The stopped step then runs with today's give-ups, and the run ends on every connected page at the tick where it stopped, with the results. The page never ends the wait by its own clock.
- **FR-005**: **The waiting screen**: while the run waits, every connected page MUST show a screen in the style of the friend's pause screen, in place of any pause screen, offer line or line about other players, with the heading of the table below, the hint "Q to leave" (hidden once the page has seen a touch, as on that screen) and the button **Leave**. Leave and Q open today's "Leave this run?" confirmation, and confirming returns that player to the character select at once; the others keep waiting. P, Escape and the quick chat do nothing. The screen and an open confirmation close when the run goes on or ends. The number is the whole seconds left, rounded up, of 60 s from when the page was told that the player is gone, never below 0; with several players awaited, the largest. A page that came back during the wait takes the number from the page that sent it the run. Screen, text and button MUST fit at 1280×720, 390×844 and 844×390, and at 640×280 like the other co-op screens: inside the screen, nothing overlapping, the hero uncovered, the button at least 44 × 44 px and text at least 12 px.

  | Who the run waits for | Heading |
  |---|---|
  | the friend, in a run of two | `Waiting for your friend… 57` |
  | one player, in a run of three or four | `Waiting for Player 3… 57` |
  | two players | `Waiting for P2 and P3… 57` |
  | three players | `Waiting for P2, P3 and P4… 57` |

- **FR-006**: **Results heading**: the results of a run in a room MUST be headed "Game over", however the run ended ("Out of sync" stays for a hash mismatch). A player who gives up in a room does so with Leave and goes straight to the character select, as today, so they read no results. A run alone keeps "You gave up" after giving up and "Game over" after a death.
- **FR-007**: **Test mode**: `snapshot().room` MUST gain `waitingForGone`: null, or `{ players, seconds }` while the run waits, with the ids of the gone players whose heroes stand, in id order, and the number of the heading. `room.waiting` is true during the wait. `snapshot().pause` MUST describe the waiting screen as drawn with `screen` `'waitingForGone'`, the same `seconds`, its label and hint rectangles and the button `leave`.
- **FR-008**: **What stays**: the relay, its messages, its limits (1 KB a message, 256 KB for the run sent to a returning player, 60 frames a second) and its 60 s MUST NOT change; what the pages need for FR-003 and FR-005 travels inside messages the relay forwards today without reading them. The rules of `src/core/` and the fields of the run state do not change, so runs alone, their results and their state hashes stay as they are.

### Key Entities

- **Wait**: the stopped step, the gone players it waits for and the seconds left. It belongs to the page and is never part of the run state or its hash.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests of the lockstep session show, for FR-001: a wait when the only standing hero's player is gone; none when that player left, when another standing player is connected with a command or with a late one, or when nobody is gone; a wait when one standing player is gone and the other's command is a give-up; with two standing players gone from different steps, the first falls and the run waits at the second's step for that one only; and two connected pages that hear the same messages stop at the same step.
- **SC-002**: Tests with two to four pages on the in-memory relay (`tests/net/`) show, with the hero's health below its maximum: issue scenarios 1, 2 and 3, each with the waiting page's tick, hash, position and health equal at the start and the end of the wait, `rejoin.matched` true with that same hash, and equal hashes at the next three compared ticks; a second drop that waits again with a new 60 s; a run that waits with an offer of the gone player pending, who finds the same cards; a return during a pause, answered after the resume; a return before the run reaches the stopped step without a pause, as after a quick reload; a page whose first try is refused with `started`, since the relay has not noticed the loss yet, and whose later try gets the seat and the run; a return during the wait, answered by a page that runs no frame; a run of four with two standing players gone together, where one back starts the run and the other's hero falls and is down on its return; and a run of three in which a down player reloads during the wait and waits too.
- **SC-003**: The same kind of tests show the ends of a wait: at 60 s from the loss (the relay counts once a second, so at most 1 s later) the run is over at the tick where it stopped; a returning page that gives up its seat ends it at once; a waiting player who leaves has no room any more while a third keeps waiting. A unit test of the heading rule gives "Game over" for a run in a room with each end reason, and for a run alone "You gave up" and "Game over" as today.
- **SC-004**: Web QA, with `pnpm relay` and `pnpm preview`, opens two Chromium pages at 1280×720 (host URL `?debug=1&seed=7&invulnerable=1&down=1`, both Dash). The host holds the right arrow for 2 s from the start, so no revive runs, then calls `dropConnection()`. Within 1.5 s the guest's snapshot shows `room.waitingForGone` with players `[0]` and 59 or 60 seconds, and its `run.tick` and `run.hash` are equal in two polls 0.5 s apart, the first as soon as `waitingForGone` shows, since the host's first retry comes 2 s after the drop. Within 10 s both pages report `room.connection` `'open'`, the host's `room.rejoin` has `matched` true and the hash the guest showed, player 0 has the health and `away` false on both, and the next three `hashCheck`s agree. The same holds with `down=0` and the guest moving and dropping (issue scenarios 1 and 2).
- **SC-005**: Web QA, two pages with host URL `?debug=1&seed=7&invulnerable=1`: the host walks away for 2 s, the guest reloads and rejoins with its hero down, then the host reloads; within 15 s the host has its seat back, its hero standing, and the next three `hashCheck`s agree (issue scenario 3). The host's page is then closed: the guest's waiting screen, at 1280×720, 390×844 and 844×390, has its `pause` rectangles inside the screen and apart from each other, with a screenshot of each; between 59 and 63 s after the close the results show "Game over" (issue scenario 4). In a new room brought to the same wait, Q and then Y bring the guest to the character select within 1 s (issue scenario 5).
- **SC-006**: Web QA, three pages with host URL `?debug=1&seed=7&invulnerable=1&down=1`: the third drops, and the host's ticks keep rising with `waitingForGone` null in every poll and the third hero at health 0 (issue scenario 6). The single-player smoke check passes, and giving up alone still reads "You gave up". `pnpm test` passes with no change to the expected state hashes of runs alone.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec.
- **Every page can decide alike without the relay changing.** Read in `relay/rooms.ts`: the relay handles a player's messages in order and sends `gone` after forwarding the last of them, and it sends every page the same messages in the same order, so all pages miss that player's commands from the same step and learn `gone` and `left` in the same order. A page may hear `left` before it reaches the step and not wait at all; it ends at the same step, so the state is the same (FR-002).
- **The returning page needs more than the run state.** Today the rejoin step is 60 steps ahead, so the returning page hears every command of the others for the steps it plays. At the stopped step, the others have already sent up to 15 steps of commands that the relay did not keep. The page that sends the run therefore sends the commands it holds from the stopped step on, the shared pauses and the seconds left with it, in the same message, whose content the relay does not read; a few KB more within its 256 KB. Released pages of different versions cannot share a room, so the message may change; a pull request preview carries the version of production and uses its relay, so until the next release a room joined by typed code can mix the two, and then both players must open the same address. The plan decides its form.
- Both points were tried in a throwaway prototype on the in-memory relay, not committed: the two drops of a run of two, a second drop, the guest's and then the host's reload, a down player's drop and return and another's Leave during the wait, and two of four players dropping together. Every run went on from the stopped step with equal hashes, and an unanswered wait ended 60.4 s after the drop at the same tick.
- Once a player the run waits for is being answered, a later return is answered with today's rule of 60 steps ahead, since some pages may already be past the stopped step. So when two standing players drop and both come back during one open pause, the second may be answered that way too: their hero then falls at the stopped step and comes back down.
- The button says "Leave", as on the friend's pause screen and the rejoining screen, with the same confirmation; "Leave room" stays the button of the results. "At once" in issue scenario 5 counts from the confirmation.
- "Player 3" names one player, as the other co-op lines do. Two or three players are named by the tags drawn above their heroes, since the heading with "Player 2, Player 3 and Player 4" takes 353 of the 358 px at 390×844 at the smallest heading size, with no room for a wider phone font, and does not fit at 640×280.
- Measured in Chromium and WebKit on Windows with the game's own layout (`giveUpLayout`) and font list, as heading size and width against the room for it, the narrowest of the three heroes: "Waiting for your friend… 60" 24 px and 317 of 358 px at 390×844, 24 px and 317 of 371 at 844×390, 20 px and 264 of 274 at 640×280; the longest, "Waiting for P2, P3 and P4… 60", 24 px and 346 of 358, 24 px and 346 of 371, and 18 px and 259 of 274. At 1280×720 both take 32 px. The layout steps down to 16 px for a wider phone font.
- `endReason` in the run state stays `'gaveUp'` when a wait ends without a return; only the heading changes, so no rule of the core and no hash does.
- The host's return during a wait keeps Back to room on offer after the run, as today. When the host does not come back, the guest's results offer only Leave room, as today.
- When nobody is left connected, the pages that come back read what they read today: the first one "The run has ended.", and a later one "Connection lost", or "Room not found" after a reload.
- Effects, sounds and the HUD follow the stopped run under the waiting screen as they do under the friend's pause screen; nothing is added for them.

## Later

Not in this feature; neither built nor tested here.

- From the issue: waiting while somebody else is standing, a hold longer than 60 seconds, handing the room over to another player when the host is gone for good, and a new text for "Room not found".
- Keeping a run whose players all lost the connection, which needs the relay.
- Giving a seat back while the run is paused, before the pause ends.
- Telling the others at once that a player pressed Leave on the rejoining screen.
