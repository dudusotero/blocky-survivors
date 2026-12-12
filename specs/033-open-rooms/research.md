# Research: Open rooms

Decisions for [plan.md](./plan.md). "Tried" means throwaway code on the commit this plan started from (3404967), since removed: real coop services on the in-memory relay of `tests/net/harness.ts` or on `relay/hub.ts`, and Playwright's Chromium for R11. The live relay was never used.

## R1. How a page shows that it knows open rooms, and learns whether the relay does

**Decision**: one new field, `site`, on `create`, `join` and `list`. A connection that has sent it is *marked*: only marked connections get anything new. The relay's answer to a marked page carries `open` (`created.open`, `joined.open`); its presence tells the page that the relay knows open rooms. An old relay answers without it, and answers the question for the list with `error bad`; both mean "this relay has no open rooms" until the page is loaded again.

**Rationale**: `parseClient` in `relay/rooms.ts` reads only the fields it knows, so today's relay ignores `site`. The page is the strict side (`hasFields` in `src/net/protocol.ts`: one unknown field reads as Connection lost), so the relay must never send a new field or kind to a page that has not shown itself. Frames on one connection are answered in order and a `create` or `join` of the game is never `bad`, so on the menu a `bad` while a question for the list is open can only mean the list.

**Alternatives**: a protocol number (a second version beside the game's); the Origin header for the site (new parameters through both relays and the hub, nothing gained).

## R2. "The same version" also means the same site

**Decision**: `site` is the page's `window.location.host`, cut to 64 characters. The list holds rooms with the asker's version and site. A join by code or link still looks at the version only, as today.

**Rationale**: PR previews carry production's version and share its relay. Their hosts differ (`pr-<n>-…`), and so do two local ports. A host name is no personal data, is kept only with the room and is never sent to another page.

## R3. The silence rule

**Decision**: the room table sends the relay's `alive` itself (`rooms.beat(now)`): it first counts silence and held seats, then asks every open connection. A connection notes the time of the first unanswered question that counts (`askedAt`); any frame or pong clears it. A question counts only when nothing came from that connection in the last second. Gone means `now - askedAt >= 5 s`. The list's answer counts silence first.

**Rationale**: `src/net/coop.ts` answers an `alive` only when its own last one is at least 1 s old. The relay hears a message later than the page sent it and the page hears the question later than the relay sent it, so a question sent at least 1 s after the relay last heard the page always gets an answer. Counting before asking is the other half: today `relay/hub.ts` asks and, in the same call, counts the past silence.

**Tried, main today**: host silent for 100 s, then a friend joins through the hub: the host reads Connection lost and the friend "The room was closed". This is the regression test of T001, and it must fail before T002.

**Effect elsewhere**: a dead connection in a run is noticed about 1 s later (6 to 7 s). The 5 s a page waits for a silent relay, the 2 s between retries and the 60 s of a held seat do not depend on it.

## R4. One fact for "open now" and "this run began open"

**Decision**: the room keeps `open`. The relay takes `open` from seat 0 in the phase `lobby` only and ignores it without an error in the phase `run`. So during a run it is the value the run began with. The page learns it from `created`, `joined` (also on a rejoin) and `open`; it copies it to `runOpen` when a run begins and when it gets its seat back. The run setup and the run's message do not carry it.

**Rationale**: the host's `open`, `begin` and `start` travel in that order on one connection and the relay forwards in order, so every page has the same value at `start`. The relay is then the single source, also after a reload. The page needs its own copy because the host may turn the switch while another player still reads the results.

## R5. The list in the page

**Decision**: the room service asks, not the scene: `browse(true)` while the menu shows the list. Its clock is `tick()` (every 250 ms from `main.ts`). It uses the menu's one connection, which a create or a join then uses too. The relay sends the rooms fullest first, then oldest first; the page keeps that order. On the menu, a connection that closes with no create or join on its way shows nothing and is tried again after 10 s.

**Consequences in the code**: today any closed socket outside a run is `lose()`, which reads Connection lost and leaves for the select (`onSocketClosed`). The menu's buttons are off while `connection` is `connecting`, so they would flicker at every try; they follow a new `busy` (a create or join on its way) instead.

**Request cost, checked**: Cloudflare counts 20 incoming WebSocket messages as one request, does not count outgoing ones, and counts each connection made as one request ([Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), searched on 2026-12-12). The spec's arithmetic holds. The largest answer, 25 rooms, is about 750 bytes, under the 1 KB limit.

## R6. Who starts, and the two traps of FR-005

**Decision**: the service says who would start (`starters()`): in a private room every present player, as today; in an open room those who have picked and are on the room screen. `canStart`, the setup's heroes and `present` all come from it.

**Trap 1, confirmed.** A player left out while still on the results sends the old run's last commands from `leaveRoom()`. Tried with three players: with the highest seat left out, every page that got the message read Connection lost; with the middle seat, nothing happened, because the new session knows that seat as `left`. The new session refuses a sender whose id is not below its player count. `endRun()` sends the same kind of late commands, so silence in `leaveRoom()` alone would leave a gap. **Fix**: a page ignores session messages from a seat that is not in its run's `present`. The test covers the highest and the middle seat.

**Trap 2, confirmed.** Tried with the middle seat empty at Start: after a reload the page has `present` `[0, 1, 2]` and reads that player as `gone`; the host has `[0, 2]` and `left`. **Fix**: the run's message says who started (`present`), only when a seat was empty, so the usual message stays as it is; the reloaded page marks the others as left. `GameScene.skipped()` already hides such a player from the field, the tags and the results.

**A late `over`** (PR #233 review, repaired in slice 3): `over` from a left-out player whose page is behind can arrive after `begin` and put the running room back in its lobby: a newcomer is then seated in it, and a player of the run who drops reads "Connection lost". The host's `begin` therefore names who is in an open room's run, and the relay ignores an `over` from anybody else.

## R7. The 30 s clock

**Decision**: `src/net/holdClock.ts`, pure: one clock per player of the run with one rule for all. The own clock acts, the others only give the numbers shown. A hold is a pause in the session or a pending offer in the run state; for the own player an offer already answered does not count. It is read in `tick()`, after every message of the relay and in every frame.

**What happens at 30 s on a visible page**: the service calls a listener that the run screen sets, again at every reading until a tick passes, so further choices go at once. It cannot be the scene's own frame: `openOptions` in `src/scenes/OptionsScene.ts` pauses the run's scene, whose `update` then stops, and the pause would never end under Options. The listener closes Options and the confirmation, resumes and takes the highlighted card through the functions the keys use. The highlight is known only to the scene, so the choice is not made in the service.

**After a return** (review note at FR-006): the clock belongs to the page's session, and a page that gets the run back has a new session, so it begins at 0. A reload could not know the old value anyway. Without this, a choice still open would be taken within half a second of the return. On the other pages that player's clock begins again with the first session message after the return, the sign that the page has the run.

## R8. The hidden page

**Decision**: at 30 s hidden, the service drops its connection as `dropConnection()` does, if another player is connected *who has the run*. A player has the run from the start of the run, or after a return from the first session message they send (`cmds`, `pause`, `resume`, `hash` or `rejoinAt`); those only leave a page that has a session. While hidden in an open room's run the page makes no attempt; shown again it tries at once, then every 2 s, until its 60 s are over.

**Shown after its own 60 s** (review of PR #234): the relay counts its 60 s from the last time the connection closed, which is later than the page's count when the page got its seat back and lost the connection again before its run arrived. So a hidden page does not give up by its own count, and once shown it always makes one attempt, also after 60 s: the relay gives the seat or refuses, and a refusal ends as "Connection lost" or "The run has ended.". Private rooms keep the page's own 60 s.

**Two hidden pages at once** (found in T020): a boss chest gives every standing player a choice in the same tick, so their clocks are full at the same moment. If both pages are hidden by then, each sees the other one connected with the run, both drop, and nobody has the run. So a page does not count a player with a lower id who holds a pause (a hidden page always does) and whose clock, as it counts it, has at most 2 s left: that page drops first, and the higher id then stays as the last one with the run. **Tried**: without the rule both pages of a run of two drop in the same frame; with it one does, and both are back once shown.

**A run that starts while the page is hidden**: the page runs no step, so the service has no run state; the clock runs from the start of the run all the same, at tick 0.

**A page hidden again before it has its run** ("not verified" in the spec): today `beginRun` holds the shared pause when the page is hidden, but `stateArrived` does not. Such a page would send no command and hold nothing, so the others would wait for it without any clock. It now holds the pause there too, in every room, as spec 021 FR-005 says for any hidden page.

## R8a. A return while a pause holds the run (T037)

**Cause**: the page that answers a return names a step 60 ahead (`nextStep + REJOIN_LEAD`) and sends the run on reaching it. A pause holds the run before that step. The returning page closes and asks again every 7 s, gets its seat and the same promise each time, and gave up 60 s after its loss although the relay still held its seat.

**Decision**: its 60 s begin again with each `rejoinAt` for it. Only a page that has the run sends one, so the run is still there. The seat alone is no sign: two pages that wait for each other, neither with the run, would go on forever; they still give up after 60 s. A page that stays away gets no `rejoinAt`, so page and relay give its seat up after 60 s as before. The wait of spec 031 is counted by the other pages and answers at the stopped step, so it does not change.

**Two pages away together**: with three or four players, two who drop at the same moment (one network) come back in step, and the lowest id, named to answer the other, has no run to send. Without a pause it gets the run within about a second and answers then; with one, the other never got a `rejoinAt`. The relay knows who has the run (`awaitingState`), and in the same order for every page, so it names the lowest other id that has it. Pages cannot tell that alike by themselves, and two that answer name two steps. It sends the name only where it differs from what the pages work out, and not while a page from before this is in the room.

**Alternative**: the run at the stopped step at once, as in a wait. Refused: a pause ends with one message, and the player who paused may run on before the answer reaches them, from a step they have already passed for the returning player.

**What it means for T019 and T020**: a page that waits for its run has no session, holds nothing and is not in `withRun`. While a hidden page holds the pause and no other connected page has the run, the returning page waits as long as the hidden one answers the relay (spec Edge Cases). Such a page closes and returns about every 7 s: each time it counts as connected for 5 s, which lets the holder's clock run, and never as having the run; neither change sets anybody's clock back.

## R9. Two players who are away at overlapping times (known from #199)

The task asked whether open rooms make the two older problems reachable in normal use.

**Two returning players who wait for each other: yes.** In a run of three, P2 comes back while P1's page is hidden. P1 has the lowest id, so it must answer, but a hidden page runs no frame and never sends the run. After 30 s P1 is dropped by this feature; if P1 is shown again soon, each of the two is the one who should answer the other, and P3, who has the run, answers nobody. **Tried**, P2's network back 25 to 31.5 s after P1 hid, P1's 0 to 4 s after its drop (today's page tries first 2 s after a drop): 32 of 126 timings ended with P2 in Connection lost. Before this feature it took a network loss within a second of an answer; now every switch of app for half a minute makes that loss.

**Decision**: when the relay loses a player of a running room, it says `returned` again for every player who still waits for the run, if the lost one was the one named to answer, which the relay remembers with the waiting seat: the lowest other id connected when `returned` was sent. The next page then answers. `returned` is an ordinary message that today's pages handle, and a player may be named twice since spec 031. **Tried**: 0 of 126, and all 113 tests of the related files pass. A first version that repeated it at every loss broke a test of spec 031, because it named another step for a player who was about to get the run; hence the condition. Its first form, "no lower id connected", also held for a lower id that came back later and was never named: with two players lost together and the lower one lost again, the healthy page named a second step and ended in Connection lost (review of PR #232). It applies to every room, since a condition on open rooms would only add code.

**The relay gives a returning page another lost player's seat: no.** In every room a join that names a seat gets that one or `started`, so a page that knows its seat never gets another player's. A join that names none (a typed code or a link in a new tab) gets nothing in an open room's run (FR-003) and, as before, the lowest held seat in a private one, where it can still be another lost player's.

## R10. The two early returns that failed

Cause unknown. The overlap of the review is the likeliest for "both pages outside the room", R9 needs three players, and neither explains "only the returning page" for certain. T022 looks for it in real hidden tabs, with the limit at 3 s and at 30 s, for at most 45 minutes, before any screen is built. It needs the clock and the drop, so it cannot come earlier. The test harness keeps each page's last messages, and T022 logs what ended the room, so a failure says why. If nothing fails in the time box, that is the result, and slice 4 goes on.

**Result of T022** (2026-12-12, 45 minutes): the failure came back, it has a cause, and it is repaired.

**How**: production builds with a throwaway address flag for the limit, message logs and a throwaway hold listener (nothing of it committed), `wrangler dev` as the relay, Playwright's Chromium in the new headless mode driven by plain CDP, every page in its own window with a blank tab next to it, as in quickstart.md C "Pages". The driver checked `document.visibilityState` at every hide and show. A cycle counted only when all pages were connected, in the run scene with the current session, past 70 more ticks and with equal hashes.

**The cause**: for about a minute a hidden page's `tick` runs once a second (median 1001 ms). Then Chromium runs it only every half a minute to a minute (gaps of 29, 38, 45 and 59 s). The relay Worker speaks only when somebody has spoken. So a hidden page that was the only one connected heard nothing during such a gap, read it as 5 s of silence of the relay and dropped. Then no connected page had the run: whoever came back first read "The run has ended." and the other one "Connection lost". That is both reported pictures at two moments: first only the returning page is out, some seconds later both are. Since the code of those early tests is gone, that it was this very cause is likely, not proven.

**The repair**: in `src/net/coop.ts` a reading of the clock more than 2 s after the last one (`SLOW_TICK_MS`) begins the count of the relay's silence again. A connection that is really dead is still found 5 s after the page is shown. This holds for private rooms too, where the same loss was possible.

| Cycles of hiding and returning | 3 s limit | 30 s limit |
|---|---|---|
| Two or three players: one page away; shown right after the drop or around the limit; hidden again before its run arrives; two pages away at overlapping times; a run that began, and dropped, while the page was hidden; with three players also a network loss of the second page | 233, none lost | 201 (44 before both repairs, 114 with the clock repair below, 43 with both), none lost |
| Two players, both away, the first one shown 42 to 55 s after its drop, alone on the relay: before the repair | | 9, 1 lost |
| The same, after the repair | | 4, none lost |
| A page left alone with the run, hidden for 95 to 105 s more: before the repair | | 2, both lost their run |
| The same, after the repair | | 3, all kept their connection and their run |

**A second defect**: five more cycles at 30 s did not end within the driver's 42 s. Nobody lost the run, but the returning player waited up to about 43 s for a friend who was back and on the pause screen. A page hidden before its pause takes effect runs the last steps before it only when it is shown again, and those ticks set its own clock to 0, while the others counted down to 0. Now the clock of a player who keeps pausing goes on through them (`src/net/holdClock.ts`). After it, no cycle of the same kind ran into the limit.

**Confirmed besides**: the own drop came 30.0 to 31.0 s after hiding (3.0 to 3.7 s with the limit at 3 s), and the run screen starts well from a run that began, and dropped, while the page was hidden (50 times in the first row).

**Stays as it is**: with two players, when the only connected page really loses its network while the other is away, the run is over for both (9 of 9 cycles), as in private rooms since spec 022: no connected page has the run.

## R11. Hidden pages in Web QA

**Tried**: two windows, each with the game's page and a blank tab, over plain CDP in headless Chromium (`--remote-debugging-port`, new headless). `Target.activateTarget` on one window's blank tab turns `document.hidden` true in that window only. `Target.createTarget` opens a tab in the window used last, so each window's blank tab must be made right after its page. [quickstart.md](./quickstart.md) has the steps.

## R12. When the feature reaches players

**Decision**: no flag. Until slice 4 no scene calls `browse` or `setOpen`, so no list is asked for and no room can be open, and every other rule hangs on `open`. The relay of slice 1 serves today's pages with today's messages. Every state of main can be released.

## What the plan does about each note of the spec review

[Review 6313567319](https://github.com/dudusotero/blocky-survivors/pull/228#pullrequestreview-6313567319). Each checked against the spec on main and the code.

| Note | Checked | Outcome |
|---|---|---|
| line 129, overlap of two players (fixed in 7fce4e3) | the text is on main; `playerReturned` cannot send the run from a page that runs no frame | R8 "has the run"; test in T021 |
| line 198, the PATCH comes first (fixed) | merged as 1.0.4 in PR #230 | Constitution Check passes; one sentence added to the spec |
| line 128, "step" to "tick" (fixed) | decision steps raise `nextStep`, not the state's tick | the clock compares the state's tick (R7) |
| line 128, the clock after a return | the clock would be full, since no tick passed | new session, new clock (R7); half a sentence added to FR-006; test in T021 |
| line 127, trap 1 | reproduced | R6; T014 and T016 |
| line 127, trap 2 | reproduced | R6; T010, T014 and T016 |
| line 145, the guest who has not picked | `RoomScene` shows that guest `COOP_LINES.pickHeroes` | the spec's row now names both; T024 and T032 |
| line 171, hidden hosts answer each question | follows from R3 | sentence added to the spec's budget |
| line 44, spec 023 FR-004 also says "Connection lost" for any closed connection | confirmed in `onSocketClosed` | added to the spec's list of changes; T012 |
| line 221, also a player alone in an open room's run | `tick()` has the same 5 s check for every run | wording of the spec's Later list; not built |
