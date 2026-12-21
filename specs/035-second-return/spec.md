# Feature Specification: Co-op: a second return soon after the first keeps the run in step

**Feature Branch**: `dudusotero/spec-237-second-reload`

**Created**: 2026-12-18

**Status**: Draft

**Input**: GitHub issue #237, "In a co-op run, a second reload about one second after the first can break the run: the returning page can get the state meant for its earlier connection, and the pages then disagree. It happens when the page that answers has the slower line." The issue body is the source of truth.

## Terms

- **Return**: a player of a running room gets their seat back, after a page reload or a lost connection. **Loss**: the moment before it, when their connection closes.
- **Answering page**: the page that sends the returning player the run. It first tells everyone the **step** from which that player plays again, 60 steps (about 1 s) ahead, and sends the run on reaching that step (spec 022 FR-005).
- **Line**: the time a message takes from a page to the relay, and the same back. "150 ms" means 150 ms each way, so 300 ms for a round trip.

## Changes to earlier specs

Everything not named here stays as written.

- **Spec 022 FR-005**, "on reaching it, sends the run state at that step with its state hash, through the relay, to the rejoining page only": narrowed. When the player has been lost and has returned again meanwhile, that run no longer reaches play; only the run for the current return does (FR-001).
- **Spec 031 FR-008**, "the relay, its messages, its limits […] and its 60 s MUST NOT change": was a limit on that feature. This one may change what the relay does with a run that comes too late (FR-003); limits and the 60 s stay. The same requirement says that what the pages need "travels inside messages the relay forwards today without reading them": from here on the relay reads the player and the step in `rejoinAt` and the step in `state`, and nothing else in what it forwards. It stores and logs nothing more.

Spec 031 FR-003 (a return while the run waits is answered at once) and spec 033 FR-003 (a page that names its seat gets that one or none) stay whole.

## Clarifications

### Session 2026-12-18

- Q: What must a page do with a run that was sent for an earlier return of the same player? → A: Never play from it. It starts only from the run for its current return, at the step the other pages use for that return. Assumption. (auto-answered by agent)
- Q: How long may the second return take, and how much of it may the others notice? → A: As much as of a single one on the same lines, counted from the second loss, within one frame (16 ms). A single return is not free of interruption today: the others stand still until the returned player's first commands arrive, 400 ms on the lines of SC-001. Removing that is not this bug. A retry after 5 s is not needed ("What was tried"). Assumption. (auto-answered by agent)
- Q: Which neighbours of the case belong here? → A: Those that failed for the same cause: a dropped connection before the reload, a third quick return, rooms of three and four, and the host as the one who returns. A return while the run waits for its last player did not fail and stays as it is. (auto-answered by agent)
- Q: How slow may the answering page's line be? → A: Up to a round trip of 1 s. Beyond that a message and its answer take longer than the 60 steps of notice, which is another problem ("Later"). Assumption. (auto-answered by agent)
- Q: What about a page and a relay of different versions? → A: Both pairs work at least as today, with no new error (FR-003). Assumption. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reload twice and still be in the run (Priority: P1)

A player reloads the page during a co-op run, and about a second after getting their seat back reloads again, or their connection broke just before. They get the run back as after a single reload, and nobody is thrown out.

**Why this priority**: it is the whole feature. Today the one who loses the run at once is the other player, who did nothing.

**Independent Test**: an automated test that plays the pages and the real relay rules on a simulated clock with fixed lines (SC-001), and one pass in two browsers (SC-004).

**Acceptance Scenarios**:

1. **Given** a run of two where the answering page has the slower line, **When** the other player reloads and reloads again about one second later, **Then** they are back in the run at the step the first page expects, and both play on with equal state hashes (issue).
2. **Given** the same run, **When** the host is the one who reloads twice, **Then** the same holds.
3. **Given** a run of three or four, **When** one player reloads twice about one second apart, **Then** all of them play on together.
4. **Given** a player whose connection broke, **When** they get their seat back and reload about one second later, or reload a third time, **Then** the same holds.

### Edge Cases

- The answering page hears of the second loss before it has sent the run for the first return: that run is never sent, and only the second return is answered, as today (FR-001).
- The run for the first return arrives while nobody holds the seat: it is dropped, as today.
- The player returns twice while the run waits for them (spec 031): both answers hold the same stopped step, so the player plays from it, as today, with two players. With three or four, see spec 036.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Only the run for this return**: however soon a player is lost and returns again, and however often, the returning page MUST start only from the run at the step the other pages use for its current return. A run sent for an earlier return MUST NOT be played from another step, nor keep the right one from arriving. It holds for reloads and dropped connections, for host and guest, for two to four players, in private and open rooms, with `pnpm relay` and with the relay Worker, while the round trip of the answering page's line is at most 1 s. The player comes back as after a single return (spec 022 FR-005).
- **FR-002**: **As quick as one return**: on the lines of SC-001, the second return MUST NOT take longer than a single one does, from the loss until the run has arrived, and MUST NOT make the other players stand still for longer than a single one does.
- **FR-003**: **What stays**: an older page with the new relay, and a new page with an older relay, MUST work at least as well as today, with no new message or error for the player. There is no new text, screen, setting or test-mode field. `src/core/`, the run state, its hash and the limits of the relay do not change.

## Success Criteria *(mandatory)*

- **SC-001**: One automated test in `tests/net/` plays the timings below. In every one, each page is still in the run 9 s after the last loss with its tick rising, all state hashes of the same tick are equal, no page reports a desync, and the returning page's `rejoin.matched` is true. The test is deterministic, so each timing runs once. Without the change it fails in the timings of the last column.

  | Case | Line of the answering page | Moment of the last loss (every 20 ms, last row every 50 ms) | Timings | Fail on `main` |
  |---|---|---|---|---|
  | Two players, the guest reloads twice | 150 ms | 0 to 2,000 ms after the first | 101 | 12 (1,040 to 1,260 ms) |
  | Two players, the host reloads twice | 150 ms | 900 to 1,400 ms after the first | 26 | 12 |
  | Three players, one guest reloads twice, the host answers | 150 ms | 900 to 1,400 ms after the first | 26 | 12 |
  | Two players, the guest reloads at 0 and 500 ms and once more | 150 ms | 900 to 1,400 ms after the second | 26 | 12 |
  | Two players, the guest's connection drops, then a reload | 150 ms | 2,900 to 3,400 ms after the drop (the page asks for its seat 2 s after it) | 26 | 12 |
  | Two players, the guest reloads twice, very slow line | 500 ms | 900 to 2,200 ms after the first | 27 | 19 |

  Every other page's line is 30 ms. A reloaded page opens its connection at once, which is the worst case ("What was tried").
- **SC-002**: In the same test, the time from the last loss until the returning page has the run is at most 16 ms longer than after a single reload on the same lines, and the longest time that a page which was never lost stays on one step is no longer than after that single reload. On `main` a single reload takes 1,424 ms and holds the others for 400 ms with the 150 ms line, and 2,112 ms and 1,104 ms with the 500 ms line.
- **SC-003**: The existing tests of a single reload, a single drop, the wait of spec 031 and the relay stay green. Web QA checks once each pair of old and new that the change creates, with the latest release (`v0.28.0` today) as the old side: a run of two starts, the guest reloads once and `room.rejoin.matched` is true on their page, with no console error.
- **SC-004**: Web QA, once, on the production build with `pnpm relay:worker`, two pages at 1280×720: during a run the guest reloads, and reloads again about 1 s after the page has loaded. Within 15 s the guest's `room.rejoin.matched` is true, and then on both pages `room.connection` is `open`, `room.desync` is null, `run.tick` rises and `room.hashCheck` shows equal hashes of the same tick. This is a smoke check of the flow: a browser cannot be relied on to hit the failing moment, so it also passes on `main`, and SC-001 is the proof.

## What was tried

**Measured for this spec**, on the code of `main` (the same game and relay code as `v0.28.0`), with throwaway code since deleted: simulated pages on the real relay rules, a clock of 1 ms and a frame every 16 ms. The heroes take no damage and have no choice to make (`invulnerable`).

- The table of SC-001 and the times of SC-002.
- **The cause**, read from the messages of the timing 1,150 ms: the first page names step 275, sends the run for it, and only then hears of the second loss and return. It names step 338 for the new return. The relay has meanwhile given the run of step 275 to the new connection and drops the run of step 338 when it comes. The returned player plays from 275 while the others expect them from 338.
- **What the players see**: the first page cannot follow the other's commands and shows "Connection lost". The returned player waits for the first one, whose seat is held 60 s, and the run does not move again. With three players the answering page drops out in the same way, and the two others wait for each other without end (75 s watched). In some timings, most of them with the 500 ms line, the returned page shows "Out of sync".
- **When it happens**: only when the returning page is back on its seat before the answering page can have heard of the loss, so when its absence is shorter than the round trip of the answering page's line. With that round trip at 300 ms, a page that needs 100 ms or 200 ms to load still fails in a narrower range (14 of 61 and 4 of 81 timings, every 10 ms), and at 300 ms in none of 81. With equal lines, or the slower line on the returning page, nothing failed.
- **Neighbours**: rooms of four, and open rooms on the Worker's relay rules, fail in as many timings as the first case (24 of 51 each, every 10 ms from 900 to 1,400 ms). A reload followed by a dropped connection did not fail (61 timings), since the page waits 2 s before it asks for its seat. Two returns while the run waited (spec 031) did not fail (61 timings).
- **A trial change**, since deleted: every timing of the table passed within the limits of SC-002, and all 1,936 existing tests stayed green, unchanged.
- **In a browser** (Chromium, production build, the relay Worker locally, one attempt each): two reloads 1 s apart came back in step, and so did two attempts with the host's line slowed to 500 ms. The returning page needed 0.45 to 3.9 s to ask for its seat after each reload. The failure was not seen in a browser.

**Measured by the reviews**, with other scripts, so the counts cannot be compared with the table: 34 of 181 timings broke a private run, the same on `main` and on that branch (PR #234); 6 of 51 timings, for a reload 0.9 to 1.1 s after the return, ended with pages that disagree about the step, on all four relays tried (PR #232).

**Only read in the code**: what the screens show after the run has stopped for 60 s, and that the version check lets only pages of one version into a room, so that old and new meet only as page and relay.

## Assumptions

- The case is rare in play: it needs two losses about a second apart, a page that loads faster than the other line's round trip, and the slower line on the answering side. Its cost is high, because it throws out a player who did nothing.
- A player who returns has their hero down or standing as specs 022 and 031 say. Nothing changes there.
- If the change touches the relay, it reaches players with the normal release that the owner approves, like every relay change (constitution IV). Until then a pull request's preview plays through the released relay, so the new page with the older relay is a pair that really occurs.
- The feature adds nothing to see and no dependency (constitution I).

## Later

- An answering page with a round trip of more than 1 s.
- A shorter stop for the other players at any return, also a single one.
- A run that has nobody left who can continue it, after a desync or a lost page for another reason.
