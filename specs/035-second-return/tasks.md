# Tasks: Co-op: a second return soon after the first keeps the run in step

**Input**: Design documents from `specs/035-second-return/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [contracts/relay-protocol.md](./contracts/relay-protocol.md), [quickstart.md](./quickstart.md)

**Tests**: the one SC-001 and SC-002 ask for, written first. SC-003 rests on the existing tests.

**Organization**: one slice, one pull request, risk high; one user story. [P]: different files, no dependency on an unfinished task.

## Phase 1: Setup

- [x] T001 Correct `specs/035-second-return/spec.md` with the notes of its review: FR-002 "on the lines of SC-001", the first edge case, and in "Changes to earlier specs" that the relay now reads the step in `rejoinAt` and `state`

## Phase 2: Foundational

- [x] T002 Give `tests/net/harness.ts` a line per page that keeps the order, `runMs` with a 1 ms clock, and a reload that names the code and the seat itself (research R4); every existing test stays green, unchanged

## Phase 3: User Story 1 - Reload twice and still be in the run (P1) 🎯 MVP

**Goal**: FR-001 to FR-003. **Independent test**: `tests/net/scenarios035.test.ts`, and quickstart C1 and C2.

- [x] T003 [US1] Write `tests/net/scenarios035.test.ts`: the six rows of SC-001 with all its conditions (covers acceptance scenarios 1 to 4) and, in the same timings, the two limits of SC-002 against a single reload; see it fail in 79 of 232 timings, 12, 12, 12, 12, 12 and 19 per row
- [x] T004 [US1] In `relay/rooms.ts` keep `named` and `past` per seat and drop a `state` for an earlier return (FR-001, research R1 and R2, the contract), and bring the comments up to date on what the relay reads; T003 passes
- [x] T005 [US1] Check FR-003: no change under `src/` and none in `src/net/` and `src/core/` since `v0.28.0`, all existing tests of `tests/net/` and `tests/relay/` green without an edit to a test

## Phase 4: Polish

- [x] T006 [P] Say in the `relay/` point of `CLAUDE.md` which data the relay reads and what it drops. `README.md` stays: it already promises the seat back after a reload, and its Roadmap does not list this repair
- [x] T007 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`
- [x] T008 Try C1 and C2 of `specs/035-second-return/quickstart.md` once on the production builds with `pnpm relay:worker`, everything local

## Dependencies

T002 before T003, T003 before T004 and T005, T004 before T007 and T008. Parallel: T001 and T006 with any other.

**Implementation strategy**: the failing test first, then the relay; everything ships in one pull request.
