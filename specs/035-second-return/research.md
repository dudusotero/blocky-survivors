# Research: Co-op: a second return soon after the first keeps the run in step

Times are from the simulation of R4, with the lines of SC-001 unless another is named.

## R1. Who refuses the old run, and how it is recognized

**Decision**: the relay, in `relay/rooms.ts`. It drops a `state` for a returned player when its step is at or before the highest step named for an earlier return of theirs (`past`), unless that step has been named again since they took the seat (`named`). Dropping is silent, as for every other state the relay refuses.

**Rationale**:

- Every page sends `rejoinAt` before the `state` of the same return (`playerReturned` and `answerWait` in `src/net/coop.ts`), and one connection keeps its order, so the relay has always read the step before the run comes.
- The relay is the one place that knows at once on which connection the player sits now. The answering page hears of it half a round trip later, which is the cause of the bug.
- It refuses only what it can prove to be old. A run whose step nobody named, which no page sends, passes as before, so no test of the relay changes.
- "At or before the highest" rather than "equal to the last" keeps it right when the answering page changes between two returns, with three or four players: the run of the first page can then arrive after the second page has named its own step.
- "Unless named again": while the run waits (spec 031) both returns are answered with the same stopped step, and another answering page may be a few steps behind the first.

**Alternatives considered**:

- **Accept only a step named since the seat was taken** (one number): as good in every timing, but it refuses runs nobody announced, and three tests of `tests/relay/rooms.test.ts` send one. SC-003 wants them green.
- **Remember every named step**: grows for the life of the room.
- **The page alone**: the relay passes one run per return and drops the next (`awaitingState`), so a page that refuses the old run has already used up its turn; it would have to ask for its seat again, against FR-002. Read in the code, not tried.
- **A number of the return in `returned`, sent back in `state`**: clearest, but a v0.28.0 page refuses a field it does not know (`parseRelayMessage`, `hasFields` in `src/net/protocol.ts`) and ends the run (`receive` in `src/net/coop.ts`), against FR-003.

## R2. What a seat keeps

**Decision**: two whole numbers, `named` and `past`, both -1 at first. `rejoinAt` sets `named`, also while the seat is empty. A loss keeps both; the next return folds `named` into `past` (the higher one stays) and clears `named`. Leaving empties the seat and both with it. At the end of the 60 s the seat is free, but the two numbers stay until somebody next takes the seat, which sets them back to -1; an expired seat cannot be rejoined, so they do no harm.

**Rationale**: bounded whatever the pages send, and nothing new is stored or logged. The fold is at the return and not at the loss, because a `rejoinAt` can still arrive while nobody holds the seat. A new run in the same room needs no reset: its steps begin at 0 and a return is always named before its run is sent, so "named again" lets it pass.

## R3. Old and new together (FR-003)

`src/net/` and `src/core/` have no change since `v0.28.0`, and this feature changes nothing under `src/`. `v0.29.0`, released while this was built, has the same `src/` and `relay/` as the commit this feature starts from, so its page is the page of this branch but for the version number.

| Page | Relay | Result |
|---|---|---|
| v0.28.0, v0.29.0 | new | The pair that the change creates. No message or field is new. The automated test plays exactly the network code of v0.28.0 on the new rules; one browser pass checks the released build |
| new | v0.28.0, v0.29.0 | As today, with the bug: the page is the same. This is what a pull request's preview shows until the release |

## R4. The simulation of SC-001

**Decision**: `tests/net/harness.ts` gets a `line` per page, 0 at first, so every other test runs as before. Each message arrives that much later, in the order sent; opening a connection takes one line to the relay and one back. `runMs` moves the clock by 1 ms with a frame every 16 ms. A reload can name the code and the seat itself, for a page that has no seat yet. The lines are set once the run has begun, and the losses fall between two frames, as they do in play.

With the relay of `main` it fails in 79 of the 232 timings, 12, 12, 12, 12, 12 and 19 per row, as the spec's table says. A single return takes 1,392 ms and holds the others for 400 ms, or 2,094 ms and 1,104 ms with the 500 ms line. The spec's 1,424 and 2,112 ms come from another simulation; SC-002 compares with the single return measured in the same one. `rejoin.matched` is also true in most failing timings, so the test keeps every condition of SC-001.

## R5. What the neighbours do

Tried once with throwaway code, since deleted, on the relay of `main` and on the new one. Each row is a second reload of the guest in a run of two with the 150 ms line, unless it says otherwise; "fail" means a page out of the run, standing still or with other hashes.

| Between or around the two returns | Fail on `main` | Fail now |
|---|---|---|
| The answering page pauses from 1.3 s to 3 s, or from 1 s to 1.4 s | 12 of 71, 12 of 71 | 0, 0 |
| It pauses before the step is reached, for 4.6 s or 19.6 s; a third player pauses for 3.5 s | 0 of 101, 0 of 29, 0 of 71 | 0, 0, 0 |
| A level-up choice of the answering page holds the run, made at 1.2 s | 12 of 71 | 0 |
| The choice is made at 6 s, by the answering page or by a third player | not measured | 0 of 71, 0 of 71 |
| The run waits for its last player (spec 031), guest, host, 500 ms line, drop then reload | 0 of 434 | 0 of 434, same times |
| Four players | 24 of 51 | 0 |
| Open room on the Worker's hub | 12 of 101 | 0 |
| A third reload 1.1 s after the second, or all evenly apart | 96 of 96, 12 of 96 | 0, 0 |
| Three players, and the answering page reloads 1.5 s after the first loss | 24 of 56 | 0 |

A pause that is on when the player returns, and stays on, keeps them waiting: the step named is not reached, so they ask again every 5 s and are back after the pause. That is so after a single return too (8.5 s in both for the pause of 4.6 s), and it is spec 033 R8a.

**The limit of 1 s**: the rule needs the `rejoinAt` of the first return to reach the relay before the second return does. A page sends the run 60 steps after naming it and stops doing so when it hears of the loss, so with a round trip of up to 60 steps the two cannot overlap. In play 60 steps are 1,000 ms; in the simulation, with frames of 16 ms, 960 ms. There the 500 ms line still fails in 3 of 181 timings when the returning page's own line is 1 ms, in 2 with 5 ms and in none with 15 ms or with the 30 ms of SC-001. On `main` the same three sweeps fail in 100, 99 and 97. With 30 ms, the 510 ms line fails in none and the 530 ms line in 3, beyond what the spec asks ("Later").
