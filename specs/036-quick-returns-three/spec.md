# Feature Specification: Co-op: two quick returns while the run waits keep a room of three or four in the run

**Feature Branch**: `dudusotero/spec-245-quick-returns`

**Created**: 2026-12-21

**Status**: Draft

**Input**: GitHub issue #245, "Co-op: two quick returns while the run waits can lose it in a room of three or four". In a room of three or four, when all other players are down and the run waits for the one who returns (spec 031), two quick returns of that player can lose the run. The relay passes the answer to the first return, which lacks the commands a third player sent between the two returns, and it cannot tell the two answers apart by step, so the fix of #237 (spec 035) does not cover it. Found in simulation by the review of #244, not in play; with two players none failed. The issue body is the source of truth.

## Terms

- **Return**, **loss**, **answering page** and **line**: as in spec 035. A return is a player of a running room getting their seat back after a reload or a lost connection; the loss is the moment their connection closes; the answering page sends the returning player the run; "150 ms" of line means 150 ms each way.
- **Wait**: spec 031's stop of the run when every standing hero's player is gone; the run stands at one step (the **stopped step**) until one of them returns. A return during the wait is answered at once with the run at the stopped step and the commands the answering page has from that step on (spec 031 FR-003).
- **Quick second return**: the same player is lost again and returns again while the answer to their first return may still be on its way.
- **Load**: the time between the loss and the new page's request for its seat.

## Changes to earlier specs

Everything not named here stays as written.

- **Spec 035 FR-001** ("the returning page MUST start only from the run at the step the other pages use for its current return") now also holds when both returns are answered at the same stopped step: the returning page starts only from the run built after the answering page knew of its current return (FR-001 here).
- **Spec 035, "Changes to earlier specs"**: the relay read the player and the step in `rejoinAt` and the step in `state`, and nothing else. From here on it also reads one number that a page sends with a run, addressed to the relay alone and never forwarded (FR-006). For a run sent without that number, the step rule of spec 035 applies unchanged.
- **Spec 035, third edge case** and **research R2**: corrected in this PR as the issue asks (the edge case holds for two players; the two numbers of a seat go when somebody next takes the seat, not at the end of the 60 s). No rule changes with them.

Spec 031 FR-003 (a return while the run waits is answered at once), spec 033 FR-003 (a page that names its seat gets that one or none) and spec 035 FR-002 (as quick as one return) stay whole.

## Clarifications

### Session 2026-12-21

- Q: What happens to an answer built for an earlier return of the same player during a wait? → A: It never reaches play. The relay drops it silently, as every refused run today, and the seat goes on waiting for the answer to the latest return, which the answering page sends at once (FR-001, edge cases). (auto-answered by agent)
- Q: How long may two quick returns take, and how much may the others notice? → A: From the last loss, the returning page has the run no more than one frame (16 ms) later than the later of a single return on the same lines and today at the same timing; the pages that were never lost stand on one step at most as long as with a single return plus the time between the two returns, plus 16 ms, since they stand through that time anyway (FR-003, SC-003). Assumption. (auto-answered by agent)
- Q: Which cases belong to this feature? → A: Those that fail for the same cause: both ways in (a drop then two reloads, or two reloads), three and four players, page loads where it fails, both relays, and two players as a check that no run is lost (see Assumptions for their timing); an answering line up to a 1 s round trip, as in spec 035. Slower lines go to "Later". (auto-answered by agent)
- Q: What about a page and a relay of different versions? → A: Both pairs behave as today, with no new error (FR-005). A new page with the released relay keeps today's bug until the owner releases the new relay. Assumption. (auto-answered by agent)
- Q: Does reading one more number and keeping counters in the relay need a constitution amendment? → A: No: they are read and kept in memory only, never stored, logged or forwarded, as spec 035's numbers per seat; the relay change reaches players only through a release the owner approves (Assumptions). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Return twice while the others wait, and nobody drops out (Priority: P1)

In a room of three or four, every other hero is down and the run waits for the last standing player, whose connection broke or who reloaded. That player reloads again soon after. They get the run back as after a single return, and the downed players stay in the room and play on with them.

**Why this priority**: it is the whole feature. Today a player who did nothing is thrown out with "Connection lost", or every page stands still for good.

**Independent Test**: an automated test that plays the pages on the real relay rules with a simulated clock and fixed lines (SC-001, SC-002), and one pass with three browsers (SC-006).

**Acceptance Scenarios**:

1. **Given** a run of three where only one hero stands and its player's connection drops, so the run waits, **When** that player's page reloads and reloads again soon after, **Then** they are back in the run, and every page, the third one included, plays on with equal state hashes (issue; today the third page shows "Connection lost").
2. **Given** the same run with nobody lost yet, **When** the last standing player reloads twice in quick succession, so the first reload starts the wait, **Then** the same holds (today every page stands still).
3. **Given** a run of four in the same situation, **When** the player returns twice in either way, **Then** all four play on together.
4. **Given** a run of two in the same situation, **When** the player returns twice in either way, **Then** both play on together, as today.

### Edge Cases

- The answering page has already sent the run for the first return when it hears of the second one: that run never reaches play; the page answers the second return at once, as it answers every return during the wait, so the returning player waits no longer than FR-003 allows.
- The answering page hears of the second loss before the first return is answered: only the second return is answered, as today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Only the latest return's run**: however soon a player returns again while the run waits for them (spec 031), the returning page MUST start only from a run built after the answering page knew of that player's current return, and every other page MUST go on with it. It holds for reloads and dropped connections, whichever player returns, for two to four players, in private and open rooms, with `pnpm relay` and with the relay Worker, while the round trip of the answering page's line is at most 1 s.
- **FR-002**: **Nobody drops out**: in those cases every page, the returning one included, MUST stay in the run: none shows "Connection lost", drops out of the room or stands still for good because of the second return.
- **FR-003**: **As quick as one return**: on the lines of SC-001, from the last loss until the returning page has the run, the second return MUST NOT take more than 16 ms (one frame) longer than the later of a single return on the same lines and today at the same timing, and MUST NOT make the pages that were never lost stand on one step more than 16 ms longer than a single return does plus the time between the two returns.
- **FR-004**: **Spec 035 keeps holding**: a second return outside a wait (the cases of #237) MUST stay in step, by the rule of spec 035 or a stricter one.
- **FR-005**: **Old and new together**: a page of the latest release with the new relay, and a new page with the relay of the latest release, MUST work at least as well as today, with no new message or error for the player.
- **FR-006**: **What the relay reads and keeps**: the relay MAY read one more number that a page sends with a run, telling which return of that player it answers, and keep a few counters per connection in memory, gone with the connection. A count that is not a whole number of at least 0 counts as no count (the step rule of spec 035 applies, as for a run sent without one); it is never answered with an error. It MUST NOT store or log anything more, forward anything new, or send the pages any new message or field. Its limits, the 60 s a seat is held and every message the pages receive stay as they are.
- **FR-007**: **Nothing else changes**: there is no new text, screen, setting or test-mode field. `src/core/`, the run state and its hash do not change.

## Success Criteria *(mandatory)*

- **SC-001**: One deterministic automated test in `tests/net/`, on the existing harness of simulated pages and the real relay rules (`pnpm relay`'s), plays the case of the issue: the returning player's hero is the only one standing, the answering page (the host) has a 150 ms line, the returning page 30 ms, every other page 150 ms; the second reload comes 0 to 1,500 ms after the first, every 10 ms (151 timings per row); two ways in: the connection drops, the run waits, the page reloads 300 ms later and again after that gap ("drop"), or two reloads, the first of which starts the wait ("reload"); page loads of 0, 100 and 200 ms; three and four players. In every timing, 9 s after the last loss each page is still in the run with its tick rising in the last second, no page reports a desync, all state hashes of the same tick are equal, and the returning page's `rejoin.matched` is true (the checks of `tests/net/scenarios035.test.ts`). On `main` it fails, per way in and for both three and four players, in about 23, 14 and 4 of 151 timings for loads of 0, 100 and 200 ms (at load 0, 24 in the "drop" way and 23 in the "reload" way, on both relays).
- **SC-002**: The same test with two players passes every timing (it does on `main` too), and the same sweep with a load of 0 on the relay Worker's rules passes every timing for two to four players, both ways in (906 timings; on `main` the Worker's rules fail in about 23 of 151 per way in for three and four players).
- **SC-003**: In the test of SC-001, at every timing the returning page has the run no more than 16 ms later than the later of a single return on the same lines (measured by the test; about 420 ms plus the load in the "drop" way, about 592 ms at loads 0 and 100 in the "reload" way, where the first reload starts the wait) and `main` at the same timing, and never 5 s or more after the last loss; the longest time a page that was never lost stands on one step is at most a single return's plus the time between the two returns plus 16 ms.
- **SC-004**: The existing tests stay green, among them the 232 timings of `tests/net/scenarios035.test.ts` and every relay test.
- **SC-005**: Old and new: the test of SC-001 also plays three players at load 0 with pages that do not send the new number, and fails in no more timings than `main` does on the same test. Web QA checks once each pair with the latest release (`v0.29.1` today) as the old side: a run of two starts, the guest reloads once, and `room.rejoin.matched` is true on their page, with no console error.
- **SC-006**: Web QA, once, on the production build with `pnpm relay:worker`, three pages at 1280×720: seat 1's hero is the only one standing (`?down=` on the host), the host's line slowed to 700 ms each way inside the page (an init script that delays every WebSocket frame and the open, as in the study), the third page's line to 150 ms. Seat 1 walks away, its connection drops (`__blocky.dropConnection()`) and the run waits; seat 1 reloads, and reloads again as soon as it has its seat back, while the third page goes on sending its commands as every page does. Within 15 s seat 1's `room.rejoin.matched` is true, and then on every page `room.connection` is `open`, `room.desync` is null, `run.tick` rises and `room.hashCheck` shows no differing hashes; the third page never shows "Connection lost". This is a smoke check: a browser cannot aim at the failing moment (2 of 8 such runs failed on `main` in the study), and SC-001 is the proof.

## What was tried

**Measured for this spec** on `main` at v0.29.1, with throwaway code not in this PR: simulated pages on the harness of `tests/net/` (clock of 1 ms, a frame every 16 ms, one line per page), the real relay rules of `pnpm relay` and of the relay Worker. The heroes take no damage (`invulnerable`), seed 7, and the returning player walks away so nobody is revived.

- The counts of SC-001 and SC-002: with two players 0 of 906 timings fail; with three and four players, load 0, the failing gaps are about 60 to 290 ms ("drop") and 250 to 470 ms ("reload"). From a load of about 300 ms on, none fail on these lines.
- **The cause**: both answers to the two returns hold the same stopped step, so spec 035's step rule cannot tell them apart. On a fast second return the relay passes the answer built for the first one. It lacks the commands the third page sent while the returning seat had no connection, which nobody else received. Besides, the answering page announces the second return at the same step, and the other pages then wipe commands the returned page had already sent from it.
- **What the players see**: the issue describes the returned page showing "Connection lost" and the downed players standing still. In the measured timings: in the "drop" way, the third page (and the fourth) shows "Connection lost" while the host and the returned player go on. In the "reload" way, every page stands still with its connection open, waiting for commands that never come.
- **Slower lines**: with the answering and third page at 450 ms or 500 ms (round trip at most 1 s), `main` fails in 6 to 19 of 61 timings per row (every 50 ms from 0 to 3,000 ms, loads 0, 300, 500 and 800 ms, three and four players).
- **A trial change** (the approach in "Assumptions"): 0 failures in all 2,718 timings of SC-001 and the two-player rows, 0 of 906 on the Worker's rules, 0 of 976 with the 450 ms and 500 ms lines. No timing came back more than 16 ms later than the later of a single return (about 420 ms plus the load in the "drop" way, about 592 ms in the "reload" way) and `main` at the same timing. Pages without the new number gave exactly `main`'s counts. All 2,182 existing tests stayed green, unchanged. The longest stand of the other pages was not measured for this spec; the review of this spec measured it on `main` and on a build of the chosen rule: up to the gap longer than a single return's stand on both (up to +432 ms at load 0 and +624 ms at load 200), and within a single return's plus the gap plus 16 ms in all 1,208 timings on both, which SC-003 asks the plan's test to check.
- **In browsers** (Chromium, production builds, `pnpm relay:worker`, the lines emulated in the page as in SC-006, the host at 700 ms): `main` failed in 2 of 8 runs of three, both with the third page on the select showing "Connection lost"; the trial change failed in 0 of 8 such runs, 0 of 23 more with other gaps, 0 of 7 with four players and 0 of 1 with two; the #237 case of two players passed 2 of 2. Mixed pairs failed as `main` does (2 of 24 and 1 of 3), so no worse. No console error in any run. With 150 ms lines nothing failed in a browser, because a page needs 0.9 to 4.7 s to get its seat back after a reload.

**Only read in the code**: that a page refuses any unknown field in the relay's `returned` notice, so the relay cannot add a number there for pages of v0.29; that the relay reads only `to` and `data` of a page's `state`, so an older relay ignores a new field next to them; and that the version check lets only pages of one version into a room, so old and new meet only as page and relay.

## Assumptions

- The case is rare in play: it needs a room of three or four, every other hero down, two returns of the last standing player a few hundred milliseconds apart (about 60 to 470 ms on the lines of SC-001), and a page that loads faster than the answering page's round trip. Its cost is high, because it ends the run for players who did nothing. With two players it does not happen, so spec 035's third edge case stays true for them.
- **Chosen approach** (the plan decides the code): each page counts, per player and per connection, the relay's notices that this player has returned, and sends that count with every run it sends; the relay counts the notices it sent to each connection and passes a run only when the two counts match and are at least 1, so only the answer built after the latest notice reaches the returning page. A connection delivers in order, so that answer holds every command forwarded before the return, and the new connection gets every command after it. A run without the count (a page of an earlier release) keeps the step rule of spec 035. A number inside the relay's `returned` notice was rejected because pages of v0.29 refuse unknown fields there.
- With two players a second return may wait for its own answer, up to the time between the two returns longer than today (the review of this spec measured gaps of 60 to 290 ms at load 0 and 260 to 290 ms at load 200, for example drop, load 0, gap 290: back in 420 ms instead of 130 ms, the others standing 1,007 ms instead of 719 ms): today the returning page takes the first answer, which happens to hold everything with two players, and the chosen rule cannot tell that case from three players. It is accepted because no run is lost, nothing comes near 5 s and it stays within the bounds of FR-003.
- The rule does not depend on which seat returns or answers, nor on whether the room is private or open, so the tests play the issue's case (a guest returns and the host answers).
- A player who returns has their hero down or standing as specs 022 and 031 say; nothing changes there.
- **Constitution**: no amendment is needed. The relay still only forwards game inputs and lists the rooms open to everyone, and stores nothing (Technical Constraints): the new number is read and dropped, and the counters live in memory per connection, gone with it, never written or logged, like the two numbers per seat of spec 035; they are no game rule and no personal data (principle I). Changing the online co-op relay is a production gate (principle IV): the relay change merges through the factory like specs 023, 033 and 035, and reaches players only with a release the owner approves. Until then PR previews play through the released relay, so a new page with the older relay is a pair that really occurs, and it behaves as today, bug included (FR-005).
- The feature adds nothing to see and no dependency (principle I).

## Later

- An answering page with a round trip of more than 1 s: with 600 ms lines the trial change still failed in 1 of 61 timings in 3 of 6 rows (`main` in up to 58 of 61).
- A run built before a third player's commands arrive while nobody waits (outside spec 031's wait): not seen failing, not studied.
- Removing spec 035's step rule once no page of a release before this one can meet the relay.
