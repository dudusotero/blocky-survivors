# Feature Specification: Open rooms: see the rooms waiting for players and join one

**Feature Branch**: `dudusotero/spec-214-open-rooms`

**Created**: 2026-12-12

**Status**: Draft

**Input**: GitHub issue #214, "Open rooms: see the rooms waiting for players and join one". The issue body is the source of truth. Today a room is reached only with its code or link, so co-op needs a friend who is online at the same time. This feature lets a host open a room to everyone, shows the open rooms on the co-op menu, and keeps one player from holding strangers back. It builds on the co-op of specs 021, 022, 023, 027 and 031.

## Terms

- **Co-op menu**: today's friend menu (scene `room`, screen `menu`), with Create room, Join room and Back. **Room screen**: the same scene once the page is in a room.
- **Private room**: today's room, reached only with its code or link. **Open room**: a room whose host has turned on "Open to everyone". A run is an open room's run when its room was open at its start.
- **Hold**: what keeps the run of a room from going on while its player does nothing: a player's pause, a player's pending level-up or boss chest choice, or a player's hidden page (which holds the shared pause, spec 021 FR-005). **Holder**: that player.
- **Gone** and **left**: as the relay says them (spec 022 FR-004). A gone player's seat is held for 60 s; a player who left is out for good. **Connected**: neither gone nor left.

## Room states

| State of the room | In the list | What a join gets |
|---|---|---|
| Private, waiting | no | a seat, with the code or link, as today |
| Open, waiting, with a free seat (a held seat is not free); also while its host's page is hidden | yes | a seat |
| Full | no | "Room is full" |
| Running | no | "The run has already started." |
| The host left, closed the page or lost the connection on the room screen | no, the room closes as today | "Room not found" |
| The host is gone during a run, the seat held for 60 s | no, it is running | "The run has already started." |
| The run is over and the host is still connected | yes, while the switch is on and a seat is free | a seat |
| The run is over and the host is out | no, never again | "Room not found" |
| A run with nobody connected | no | "The run has ended.", and the room closes, as today |

The answers for a running room are those of an open room's run; a private one keeps its held seats open to its code, as today (FR-003).

## Changes to earlier specs

Everything not named here stays as written, for private and open rooms.

- **Spec 021 FR-001** (friend menu and room screen): the button and the menu are called "Play together" (FR-004), the menu gains the list (FR-001) and the host's room screen the switch (FR-002). Codes, links, the code field and the refusal messages stay.
- **Spec 021 FR-005** (shared pause and choices): stays, with no time limit in private rooms; in an open room's run FR-006 ends a hold after 30 s.
- **Spec 022 FR-002** (Start needs every present player's pick): stays for private rooms; FR-005 replaces it for open rooms. Four seats and the refusal messages stay.
- **Spec 022 FR-004** (the relay counts a player as gone after 5 s without anything from them): the 5 s now count from a question of the relay that the page has not answered (FR-003), for every room. A closed connection still counts at once.
- **Spec 022 FR-005** (a rejoining page gets its own seat, else the held seat with the lowest id; it tries every 2 s): stays for private rooms, except that a page that names its seat gets that one or none, never the lowest held one; in an open room's run only a page that names its own held seat gets one (FR-003), and a hidden page does not try (FR-007).
- **Spec 022, "Lines about other players"**, and **spec 031 FR-005** (the waiting heading): in an open room they name the player also with two players (FR-004).
- **Spec 023 FR-001** (the Worker's protocol): gains the list and the switch. **Spec 023 FR-004** (limits): 25 rooms, 100 connections and 60 frames a second stay; what happens at the 101st connection changes (FR-003), and a connection that closes on the co-op menu with no create or join on its way shows nothing there instead of "Connection lost" (FR-001). Its Later entry "public matchmaking" is this feature.
- **Spec 031**: its rules for the wait stay whole; "the relay MUST NOT change" (FR-008) was about that feature.

## Clarifications

### Session 2026-12-12

- Q: When exactly does the 30 s of a hold start, stop and begin again? → A: Each player has one clock, kept by their own page. It begins again from 0 only once the run has moved on by a tick (the session's steps go on while a choice is pending), so several choices in a row share the 30 s, and a pause after some play gets a new 30 s (FR-006). (auto-answered by agent)
- Q: Who ends the hold of a page that is hidden? → A: That page itself: after 30 s it drops its connection, and the rules for a gone player do the rest (FR-007). (auto-answered by agent)
- Q: May somebody who joins an open room during its run take the held seat of a player who lost the connection? → A: No. Among friends any held seat will do, as today; in an open room a stranger would get another player's place (FR-003). (auto-answered by agent)
- Q: What happens to a pick that is made at the moment the host starts? → A: What the host's page knows at Start counts. A later first pick is too late (FR-005). (auto-answered by agent)
- Q: Does a host who waits in another tab keep the room? → A: It must. Today it can lose it (see "What was tried"), so the relay's silence rule changes (FR-003). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Find a room and join it (Priority: P1)

A player without a friend online presses Play together and sees the rooms that wait for players. They pick one and are in it.

**Why this priority**: it is the feature: co-op without knowing somebody.

**Independent Test**: Web QA with two to four browser contexts and the local relay Worker, at 1280×720 with the keyboard and at 390×844 with touch.

**Acceptance Scenarios**:

1. **Given** page B on the co-op menu, **When** page A creates a room and turns on "Open to everyone", **Then** within 15 s B lists A's code with "1 of 4 players"; **When** B clicks it, **Then** B is in the room and both pages show two players (issue scenario 1).
2. **Given** page A's room with the switch off, **When** B watches the list for 15 s, **Then** the room never shows, and its code and its link still work (issue scenario 2).
3. **Given** an open room in B's list, **When** it fills, starts its run, becomes private or loses its host, **Then** it leaves the list within 15 s; **When** B joins a room that has filled or started since the list was last updated, **Then** B stays on the menu and reads "Room is full" or "The run has already started." (issue scenario 3).
4. **Given** no open rooms, **When** the co-op menu opens, **Then** the list says so and invites the player to create a room and open it to everyone (issue scenario 4).
5. **Given** an open room whose host's page has been hidden for 100 s with no other page connected, **When** B opens the co-op menu and joins that room, **Then** B is in the room with the host.

---

### User Story 2 - The run starts without waiting for everybody (Priority: P2)

The host of an open room starts as soon as one more player is ready. Somebody who joined and never picked a hero does not keep the others waiting.

**Why this priority**: with strangers, one idle player would otherwise block the room for good.

**Independent Test**: three browser contexts in one open room, then in a private one.

**Acceptance Scenarios**:

1. **Given** an open room of three players where the host and one other have picked, **When** the host starts, **Then** those two play, and the third reads "The run has already started." on the co-op menu, with the list (issue scenario 5).
2. **Given** a private room of three where one has not picked, **When** the host presses Start, **Then** nothing starts, as today.

---

### User Story 3 - Nobody holds an open room back (Priority: P2)

A player in an open room pauses and walks away, leaves a level-up open or switches to another app. The others see a countdown and play on after 30 s. Whoever comes back in time is in the run again.

**Why this priority**: today one absent player stops everybody for as long as they like.

**Independent Test**: two browser contexts in an open room's run with a level-up, a boss chest (`?boss=anvil`), a pause and a hidden tab; a pause and a level-up in a private room.

**Acceptance Scenarios**:

1. **Given** an open room's run, **When** a player pauses and does nothing, **Then** the pause ends by itself after 30 s; **When** a player leaves a level-up or a boss chest alone, **Then** the highlighted card is taken after 30 s; both pages show the last 10 s as a countdown, and their state hashes still match afterwards (issue scenario 6).
2. **Given** a private room's run, **When** a pause or a level-up is left alone for 60 s, **Then** it is still there, with no countdown (issue scenario 6).
3. **Given** an open room's run of two standing heroes, **When** one page is hidden for more than 30 s, **Then** the other plays on; **When** the hidden page is shown again while its seat is held, **Then** its player is back in the run, with the hero down and ready to be revived (issue scenario 7).

### Edge Cases

- The list changes while a finger is on it: the press joins the room it began on, or does nothing if that room has left the list (FR-001).
- Somebody has read the code before the host turns the switch off: the code still works, as any code does (FR-002).
- A phone stops the page or closes its connection soon after the player leaves the browser: on the room screen a host's room then closes, as today; during a run the player is gone sooner than 30 s, with the same way back (FR-007).
- Two players pause at once: each has their own 30 s, so the others may wait up to about 60 s in all.
- The player of the last standing hero is hidden in a run of two: after 30 s that player is gone, and the run waits for them up to 60 s more, as spec 031 says. The other player can leave at any moment.
- Both players of a run of two are away at overlapping times: whoever comes back first reads "Connection lost. Rejoining…" until the other page is shown again and the run goes on; their own 60 s begin again with each answer of the other page, hidden or not, so they end only when it has not answered for 60 s; the run stays with the other page (FR-007).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **The co-op menu and the list**: the co-op menu MUST show "Open rooms" beside or below what it has today: one row per room with its code and its players ("2 of 4 players"), fullest first, then oldest first. A tap or a click joins the room on which the press began. With the keyboard, Up and Down move a highlight over the rows, none at first, which stays with its room when the list changes, and Enter joins the highlighted room; with letters in the code field, or with no highlight, Enter does what it does today. Joining is today's join with its messages, and a refused join leaves the player on the menu with the list. The list holds only rooms that a join would get into at that moment ("Room states") and that run the same version of the game. While the list is on screen and the page is visible, the page MUST ask for it at once and then every 4 s, and never at another time. When the connection fails or closes it tries again after 10 s, with no message. A list older than 15 s is taken off the screen. Until there is a list the area says "Looking for rooms…"; with no rooms it says "No open rooms right now. Create a room and open it to everyone." When there are more rooms than fit, the first ones show.
- **FR-002**: **The switch**: the host's room screen MUST have a switch "Open to everyone" (a tap, a click or the O key), off in every new room. The host can turn it on and off whenever the room screen shows, until the run starts; it keeps its position for the room's next run. Only the host sees it. Turning it off takes the room off the list and changes nothing for the players already in it. Whether a run is an open room's run is fixed at its start, and every page of the run knows it, also one that comes back after a reload.
- **FR-003**: **The relay**: the relay MUST keep with each room, only in memory, whether it is open now and whether its current run began open. It answers a page's question with the rooms that "Room states" lists, for that page's version, and says nothing about them but their codes and player counts. Only a room's host can open or close it. The relay stores and logs nothing and never names a private room in the list. Its limits stay: 25 rooms, 100 connections, 60 frames a second for each connection. Four rules are new:
  - **No place taken**: when a connection arrives beyond 100, the relay closes the oldest connection that holds no seat and takes the new one; it refuses the new one only when all 100 hold seats.
  - **Silence**: a connection that holds a seat is silent when nothing has come from it for 5 s after the relay asked it for a sign of life, no longer when 5 s have passed since its last message. The relay applies this before it answers with the list. A question for the list, a join or any other message MUST never close the room of a page that still answers, hidden or not.
  - **Held seats**: during an open room's run a join gets a seat only when it names the held seat that its page had; any other join is refused with "The run has already started.". In a private room a join that names a seat also gets that seat or the same refusal, never another player's; one that names none gets the lowest held seat, as today.
  - **Old and new together**: the relay sends nothing new to a page that has not shown that it knows open rooms, so pages loaded before the release play on as today. A page learns from the relay's ordinary answers whether the relay knows open rooms. With a relay that does not, the menu and the room screen are today's, without list, switch or message, and the page does not ask again until it is loaded again.
- **FR-004**: **The wording**: "Play with a friend" becomes "Play together" on the select's button and as the menu's heading, also with an old relay. Private rooms keep every other line of today. In an open room, on the room screen and in its runs, the lines name the player also when there are only two, as the table "Texts" says.
- **FR-005**: **The start**: in an open room the host's Start MUST work once the host and at least one more player have picked a hero and are on the room screen. The run has exactly the players who have. Every other player, also one still reading the last run's results, leaves the room and reads "The run has already started." on the co-op menu; their seat is free for the room's next run. What the host's page knows at Start decides: a first pick that arrives later is too late, and a changed pick that arrives later does not change the hero.
- **FR-006**: **At most 30 s at a time**: in an open room's run each page MUST keep the clock of its own player's holds, outside the core. The clock runs while that player holds the run and at least one other player of the run is connected; it stands still otherwise and begins again from 0 once the run has moved on by a tick, and when the page has got its run back. When it reaches 30 s on a visible page, that page does what its player could do by hand, through the same commands: a pending choice takes the highlighted card, as Enter would, and so does every further choice before the next tick; the player's pause ends, and with it an Options screen or "Leave this run?" confirmation opened from it. The last 10 s show as a countdown of whole seconds, rounded up, on the holder's screen and on the others' ("Texts"). The others count from the moment they learn of the hold, so their number may differ by a second; it is never below 0 and decides nothing. With several players choosing the line shows the largest number; with several pausing, the number of the player it names. The wait for a gone player of spec 031 is no hold and keeps its 60 s. Private rooms have neither clock nor countdown.
- **FR-007**: **The hidden page**: when the clock of FR-006 reaches 30 s while its page is hidden, that page MUST drop its connection as a lost network would, so that the relay tells the others that the player is gone and holds the seat for 60 s from then. It does so only while another player who has the run is connected: one who has their seat back but has not been sent the run yet does not count, because this page may be the only one that can send it. The clock is also read whenever a message of the relay arrives, because browsers slow the timers of hidden pages. The others read "Player 2 lost the connection" and play on, or wait as spec 031 says if no connected player's hero stands. In an open room's run a hidden page never tries to take its seat back; once shown again it tries at once, then every 2 s, as long as the seat is held. The player comes back as specs 022 and 031 say: with the hero down and ready to be revived, or standing if the run waited for them.
- **FR-008**: **Screens, test mode and what stays**: the list, the switch, the countdowns and all buttons MUST fit at 1280×720, 390×844 and 844×390: inside the screen, nothing overlapping, rows, switch and buttons at least 44 × 44 px, text at least 12 px, and room for at least three rows of the list at each size; at 640×280 the co-op screens still fit as spec 021 FR-001 requires, with as many rows as there is room for. `snapshot()` MUST gain, as drawn: `roomScreen.openRooms` (null where the screen has no list, else its rows with code, players, text and rectangle, the highlighted code and the text shown instead of rows), `roomScreen.openSwitch` (null where there is none, else `on` and its rectangle), `room.open`, and `room.hold` (null, or while a countdown is drawn its players, seconds and text). The last change that a player sees also brings the README up to date: "Play together", the list, the switch and the 30 s. The rules of `src/core/`, the run state and its hash do not change.

### Texts

| Where | Private room (as today with two players) | Open room |
|---|---|---|
| Others during a pause | Your friend paused | Player 2 paused; last 10 s: "Player 2 paused… 10" |
| Others during a choice | Waiting for your friend to choose… | Waiting for Player 2 to choose…; last 10 s: "Waiting for Player 2 to choose… 10"; several: "Waiting for P2 and P3 to choose…" |
| The holder's pause screen, last 10 s | none | Resuming in 10 |
| The holder's offer, last 10 s | none | Choosing in 10 |
| A player left, lost the connection, came back | Your friend left / lost the connection / is back | Player 2 left / lost the connection / is back |
| The run waits for commands | Waiting for your friend… | Waiting for Player 2…; several: "Waiting for P2 and P3…" |
| The run waits for a gone player (spec 031) | Waiting for your friend… 57 | Waiting for Player 2… 57 |
| A downed player | You are down. A friend can revive you. | You are down. Another player can revive you. |
| Host alone on the room screen | Waiting for a friend to join | Waiting for a player to join |
| Host before Start works, and a guest who has not picked | Both players pick a hero | You and one more player pick a hero |
| Host, Start not possible because others still read the last results | Waiting for your friend to come back | Waiting for Player 2 to come back; several: "Waiting for P2 and P3 to come back" |

Private rooms of three and four keep their own lines of spec 022. "Your friend has a different version of the game. Reload the page." stays, because only a typed code or a link can lead to it and the menu does not know what kind of room refused.

### Key Entities

- **Open room (relay)**: a room plus two facts in memory: open now, and the current run began open. They go when the room goes.
- **List entry**: a room code and a number of players from 1 to 3.
- **Hold clock (page)**: one for this page's player, in an open room's run only; never in the run state.

## Success Criteria *(mandatory)*

Web QA measures with Playwright on the production build and the local relay Worker (`pnpm relay:worker`). `pnpm relay` pings every page each second, so it cannot show the hidden host of SC-002. A page is hidden by bringing another tab of its browser to the front, as in `specs/028-opening-first/quickstart.md` B4, with `document.hidden` true.

- **SC-001**: A player finds and joins an open room with one press from the co-op menu: the room shows within 15 s of being opened, with the right number of players, and after the press both pages show both players. With no open rooms the invitation shows.
- **SC-002**: A room that cannot be joined any more is off the list within 15 s, checked once each for a room that fills, starts, becomes private and loses its host. A private room never shows. A room whose host's page has been hidden for 100 s with nobody else connected is listed and can be joined.
- **SC-003**: Over 60 s with the list on screen, a page opens at most one connection and sends at most 16 messages; with the page hidden, or away from the menu, it sends none for the list. That is about 1.2% of the requests of a player in a run, where the issue allows 10%.
- **SC-004**: In an open room of three, the run starts with the two who have picked, and the third reads "The run has already started.". A pause, a level-up and a boss chest left alone each end between 29 and 32 s after they began, as the other page sees it, with a countdown on both pages that starts at 10, and with equal state hashes (`room.hashCheck`) afterwards. In a private room a pause and a level-up are still there after 60 s.
- **SC-005**: A page hidden in an open room's run holds the other for at most 32 s. Shown again 10 s later, its player is back in the run within 5 s, with a matching state (`room.rejoin.matched`).
- **SC-006**: The menu with three or more rooms, the room screen with the switch and the two countdowns fit as FR-008 says at the three sizes. With a local relay from before this feature (the tag `v0.26.0`) the menu and the room screen work as today, with no list, switch, message or console error.

## The list's request budget

The relay's host counts 20 incoming WebSocket messages as one request, against 100,000 requests a day for all rooms together (spec 023, Assumptions). A page in a run sends about 22 messages a second: 22 × 3,600 / 20 = 3,960 requests an hour. The issue allows the list a tenth of that, 396 an hour.

- One question every 4 s: 3,600 / 4 = 900 messages = 45 requests an hour, plus 1 for opening the connection: 46, about 1.2% of a player.
- Each question also makes the relay ask every quiet, hidden host for a sign of life, which that host answers with one message: 15 a minute with one reader. That is never more than the same host sends while its page is visible, one a second, so the budget holds.
- A connection that keeps failing, tried every 10 s: at most 360 requests an hour, still below 396.
- Freshness sets the interval, not the budget. A room opened, filled, started or closed shows with the next answer, after about 4 s. The slow case is a host whose network dies without closing the connection, in a relay where only the reader sends. A page need not answer a question that comes less than 1 s after its own last message (Assumptions), so the first question that counts may come nearly 5 s after that message. At the second reading after it, 8 s later, the host has been silent for more than 5 s and the room is off that answer: about 13 s, inside the 15 s. With a question every 5 s the same case would take up to about 16 s.

## What was tried

On throwaway code, since reverted, with the production build and the relay Worker on loopback, in Playwright's Chromium with the game's real pages and really hidden tabs. Never on the live relay. The 30 s limit was switched on by an address flag, not by a room's switch, and drew no countdown.

| Tried | What came out |
|---|---|
| **Unchanged main (v0.26.0)**: a host alone on the room screen with its tab hidden | Fine for about a minute. Then Chromium all but stops the page's one-second timer: one message between 64 s and 94 s. The room stays open as long as nobody else sends. |
| **Unchanged main**: after 100 s hidden, a second page opens the room's link | The room closes, and neither page is in it. The joining page's message makes the relay ask everybody for a sign of life and, in the same moment, count the host's past silence. So friends meet this today, and the list would do it to every quiet host. |
| The silence rule of FR-003: host hidden for 90 s, then a reader asking every 5 s for 30 s | The room was in all 6 answers and stayed open. |
| The silence rule of FR-003: host hidden for 100 s, then a second page opens the link | Both pages are in the room. |
| A pause left alone, two runs | It ended after 30.08 and 30.17 s as the other page saw it; the next hashes were equal. |
| A level-up left alone, twice in one run | The highlighted card was taken and the run went on after 30.34 and 30.30 s, with the same build on both pages and equal hashes. |
| A boss chest (Anvil) left alone, once | The same after 30.37 s, with equal hashes. |
| A page hidden during a run of two standing heroes | The other page saw it gone after 30.05 to 30.18 s and played on. Shown again 3, 10 and 45 s later, the page was back in the run, in about 1.1 s where it was timed, with a matching state and its hero down. |

**Two returns failed, and the cause is unknown.** In two early runs of the last test a page ended up outside the room: once the returning page, once both. No failure came back in more than 80 later cycles of hiding and returning, most of them with the limit shortened to 3 s. So the return is not proven reliable: the plan has to look for the cause, and its tests must record why a page lost its room.

**Not verified**: several choices in a row sharing the 30 s; the limit together with the wait of spec 031; three and four players; a run that starts while a page is hidden; a page hidden again before it has the run back; the start rule; the limit of 100 connections; a new page with the old relay in a browser; the screens and the width of every new text; hosts hidden for longer than two minutes; touch, WebKit and real phones. The plan has to check what its design rests on.

## Constitution, principle I

The list keeps the principle's purpose: the relay gets no game rules, stores nothing and handles no personal data; a code and a number of players come from memory and vanish with the room. The wording does not cover it, though. Principle I allows a relay "that forwards player inputs between browsers", and the Technical Constraints say that it "forwards game inputs only and stores nothing"; answering which rooms are open is not forwarding.

**Conclusion**: a PATCH is recommended that names the list in both sentences, for example "forwards player inputs between browsers and lists the rooms open to everyone". As the issue says, it is a separate pull request that only the owner merges. The plan's Constitution Check passes principle I only once the owner has merged that PATCH, or once the owner says on issue #214 that the plan may go ahead before it. This spec does not change the constitution. The owner merged the PATCH on 2026-12-12 (version 1.0.4, PR #230).

The feature justifies itself by making co-op playable without a friend online (I), and the core gets no clock, since the 30 s limit reaches the run only as commands (III).

## Assumptions

- The list uses the kind of connection the game already has with the relay, a WebSocket. An HTTP request for each reading would cost 20 times as much, and an old relay answers the unknown question with an ordinary refusal. That opening a connection costs one request is how the host's counting was read here; the plan checks it.
- "The same version" also means the same site: PR previews carry production's version number until the next release and share the live relay, but may run other code, so a preview lists only its own rooms. The plan picks the mechanism.
- Every page of an open room knows the rules of open rooms, because a room admits only pages of its own version and the first version with open rooms has them all.
- Today's page leaves a question of the relay unanswered when it has sent a sign of life less than 1 s before. The relay must not count such a question, or a hidden host is lost again (a first version of the rule did count it, and lost the host). The new silence rule holds for private rooms too, where it repairs the closed room of "What was tried".
- The relay puts no time limit on a run: a holder's page ends its own hold, as the issue says. A page changed by its player could refuse; the others can leave.
- A hidden page in an open room's run drops its connection only while another player who has the run is connected. With nobody else there, or only a player who still waits to be sent the run, the run would be lost for everybody.
- Deploying the changed relay is part of the next release and needs the owner's approval (constitution IV). Until then PR previews show "Play together" without list and switch.
- It is one spec: the limits of User Story 3 need the mark "open" of User Story 1, and a list without them would bring strangers together with nothing against an idle one. The plan can build it in slices, with the list and the switch shown to players only in the last one.

## Later

Not in this feature; neither built nor tested here.

- From the issue: joining a run that has already started, a quick match button, player names or typed text, kicking or blocking players, telling a host in another tab that someone joined, filters, regions, and a larger relay allowance.
- A limit on a player who pauses again and again, or on the sum of several players' holds.
- A new code when a room turns private again, so that nobody who has read the old one can use it.
- Taking a seat back from another tab or device in an open room's run.
- A run in which every connected player's page is hidden for over a minute. The connection now stays (research.md R10), also for a player alone in an open room's run; hours in that state are not looked at.
