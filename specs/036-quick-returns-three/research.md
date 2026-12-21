# Research: Co-op: two quick returns while the run waits keep a room of three or four in the run

## R1. The count rule

**Decision**: the spec's chosen approach. A page counts, per player, the `returned` notices that arrive on its current socket (`seen`), and sends the count of the addressed player with every `state` it sends, as `seen` next to `to`. The relay counts, per connection and per player, the `returned` notices it sent to that connection (`sent`). A `state` whose `seen` is a whole number of at least 0 passes only when `seen` is at least 1 and equals `sent[to]` of the sending connection; a `state` without such a count (absent, fractional, negative, not a number) keeps spec 035's step rule. Dropping is silent, as for every refused run.

**Rationale**:

- A connection delivers in order, so when the page has counted `n` notices for a player it has every frame the relay forwarded to it before the `n`-th notice, among them every command a third page sent while the returning seat had no connection. The run it builds after that holds those commands, and the new connection of the returning page gets every frame after its join. So the `n`-th run is complete, and any earlier one may not be.
- The relay sends a notice at the join (`sendReturned`) and again when it names another answering page (`askAgain`). Both are counted on both sides, so the counts stay equal; a renamed page that answered nothing before has nothing old to send.
- Counts per connection need no reset rule: a new socket starts at 0 on both sides, and the relay's record is created with the connection. A `state` queued before a socket opened carries a count of that socket (0), which the relay refuses; no page sends a run before it is in a room.
- The count rule is stricter than the step rule outside a wait as well (FR-004): a run for an earlier return always carries a lower count than the relay has sent since. With the count rule the step rule is not consulted.
- "At least 1": a page that never heard of a return has no run to send for it.

**Alternatives considered**:

- **A number inside `returned`**: v0.29 pages refuse unknown fields there (`hasFields` in `src/net/protocol.ts`) and end the run (spec, "Only read in the code").
- **Steps only (spec 035)**: both answers hold the same stopped step, which is the bug.
- **The page alone refuses an old run**: the relay passes one run per return and drops the next, so the page would have used up its turn (spec 035 R1).

## R2. Where SC-003 takes `main`'s return time from (review note 1)

**Decision**: from the same play with pages that leave out `seen` (the harness option `noCount`, which strips the field from every `state` frame on its way to the relay). Computed only for a timing whose return took longer than a single return plus 16 ms; otherwise the bound already holds. The bound is the later of the single return and that play's return, plus 16 ms (a play that never returns counts as no reference).

**Rationale**: with pages without `seen` the relay takes spec 035's path, whose code does not change, and the page code differs from `main` only in that field, so this play is `main`'s run at the same timing, message for message, on the same clock. The single return is played once per row with the new code, as `tests/net/scenarios035.test.ts` does. SC-005's row (three players, load 0, pages without the count) is the same play, so it also checks that those plays fail in no more timings than `main` (24 and 23 on `main`).

**Alternatives considered**: a table of `main`'s times copied from a throwaway run: brittle, and wrong as soon as the harness or the core changes.

## R3. The simulation of SC-001 (review note 2)

**Decision**: the harness of spec 035 (1 ms clock, a frame every 16 ms, a line per page in order). The run starts (seed 7, `invulnerable`, every hero but the returning player's down), the lines are set, `runMs(h, 3204)` puts the first loss between two frames, as in `tests/net/scenarios035.test.ts`, and the returning page walks away so nobody is revived. The host (seat 0) answers with a 150 ms line, the returning page (seat 1) has 30 ms, every other page 150 ms. "drop": the connection drops at 0 and the page reloads at 300 ms, then again after the gap; "reload": two reloads, the gap apart. The gap runs from 0 to 1,500 ms every 10 ms. `reload` gains a page load: the new page joins `load` ms after the old one dropped (0, 100 or 200 ms); a page replaced before its join never joins. Every page is watched every millisecond; the checks of SC-001 are those of `scenarios035.test.ts` at 9 s after the last loss. Exactly these timings and lines are played, so the 2 ms margin of the stand bound at "reload", load 200, gap 610 is the margin measured in review.

**Rows** (151 timings each): SC-001: 2 ways × 3 loads × 3 and 4 players (1,812); SC-002: two players, 2 ways × 3 loads (906), and the Worker's hub at load 0, 2 to 4 players, 2 ways (906); SC-005: three players, load 0, without `seen`, 2 ways (302, counted against `main`'s 24 and 23, which the spec measured). Single returns: one per row. Return time is measured from the last loss to the moment the returning page's `rejoin` is set.

**Run time**: about 0.1 s per play on one thread (spec 035's sweep: 238 plays in 25 s). The rows are split over a few test files so Vitest runs them on parallel workers.

## R4. Old and new together (FR-005)

| Page | Relay | Result |
|---|---|---|
| v0.29 | new | No `seen` in its runs: spec 035's rule, as today. Played by SC-005's row and once in a browser |
| new | v0.29 | The relay reads only `to` and `data` of a `state` (`parseClient` in `relay/rooms.ts`) and ignores `seen`: as today, bug included, until the release. Played once in a browser |

`seen` travels only from page to relay and is never forwarded; the relay's `state` to a page stays `{ kind, data }`. No page receives anything new.

## R5. FR-006: what the relay reads of a count

`seen` counts only when `Number.isInteger(seen) && seen >= 0`; anything else is no count. The client `state` stays valid with any `seen`, so no error is sent (a bad `state` would end the healthy sender's run). The counters are four whole numbers per connection, gone with its record; nothing is logged or stored.
