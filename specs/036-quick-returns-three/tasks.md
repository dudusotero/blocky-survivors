# Tasks: Co-op: two quick returns while the run waits keep a room of three or four in the run

**Input**: Design documents from `specs/036-quick-returns-three/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/relay-protocol.md](./contracts/relay-protocol.md), [quickstart.md](./quickstart.md)

**Tests**: the sweep SC-001 to SC-005 ask for, written first; one relay test for FR-006 and one page test for the count. SC-004 rests on the existing tests.

**Organization**: one slice, one pull request, risk high; one user story. [P]: different files, no dependency on an unfinished task.

## Phase 1: Setup

- [x] T001 Correct the wording of SC-001 in `specs/036-quick-returns-three/spec.md`: at load 0 "drop" fails in 24 timings and "reload" in 23, on both relays (review of PR #248)

## Phase 2: Foundational

- [x] T002 Give `tests/net/harness.ts` a page load for `reload` (the new page joins `load` ms after the old one dropped, and never if it was replaced before) and a `noCount` page option that strips `seen` from every `state` frame on its way to the relay (research R2, R3); every existing test stays green, unchanged

## Phase 3: User Story 1 - Return twice while the others wait, and nobody drops out (Priority: P1) 🎯 MVP

**Goal**: FR-001 to FR-006. **Independent test**: the `tests/net/scenarios036/` sweep, and quickstart C1 and C2.

- [x] T003 [US1] Write `tests/net/scenarios036/sweep.ts`: the play of one timing on the lines, frames and losses of research R3, with the checks of SC-001 (as in `tests/net/scenarios035.test.ts`), the return bound of SC-003 (the later of a single return and the same play with `noCount`, computed only when needed, plus 16 ms, and under 5 s) and the stand bound (a single return's stand plus the gap plus 16 ms)
- [x] T004 [US1] Write the rows in `tests/net/scenarios036/*.test.ts`, split over files that run in parallel: SC-001 (three and four players, both ways, loads 0, 100, 200; acceptance scenarios 1 to 3), SC-002 (two players, all loads; the Worker's hub at load 0 for two to four players; acceptance scenario 4) and SC-005 (three players, load 0, `noCount`: failures counted, at most 24 "drop" and 23 "reload"); see SC-001's rows fail on the relay and pages of `main`
- [x] T005 [P] [US1] Add to `tests/relay/rooms.test.ts`: a run with the count of an earlier notice is dropped and the one with the current count passes; a fractional, negative or non-number `seen` falls back to the step rule with no error sent (FR-006)
- [x] T006 [P] [US1] Add to `tests/net/coop.test.ts`: a page sends `seen` equal to the `returned` notices for that player on its socket, and counts from 0 again on a new socket
- [x] T007 [US1] `src/net/protocol.ts`: optional `seen` on the client `state` message, encoded next to `to` (contracts/relay-protocol.md)
- [x] T008 [US1] `src/net/coop.ts`: `returnsHeard` per socket (data-model.md `Page.returnsHeard`), counted when a `returned` notice arrives from the socket, not on replay; every `state` sent carries `seen` of its player
- [x] T009 [US1] `relay/rooms.ts`: `returnsSent` per connection record (data-model.md `Relay.returnsSent`), counted in `sendReturned`; `parseClient` keeps a whole `seen` of at least 0 and treats anything else as none; the count rule in the `state` case, the step rule otherwise; the header comment says what the relay reads; T004 to T006 pass

## Phase 4: Polish

- [x] T010 [P] Say in the `relay/` point of `CLAUDE.md` that the relay also reads a run's `seen` count and drops a run counted for an earlier notice
- [x] T011 Check FR-005 and FR-007: no change under `src/core/`, no field added to any relay → page message, all existing tests of `tests/net/` and `tests/relay/` green without an edit to an existing test
- [x] T012 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`

## Dependencies

T002 before T003, T003 before T004; T004 to T006 before T007 to T009 (tests first); T009 before T011 and T012. Parallel: T001 and T010 with any other; T005 with T006.

**Implementation strategy**: the failing sweep first, then the page and the relay; everything ships in one pull request. Quickstart C1 and C2 are Web QA's, after the pull request opens.
