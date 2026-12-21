# Implementation Plan: Co-op: two quick returns while the run waits keep a room of three or four in the run

**Branch**: `036-quick-returns-three-impl` | **Date**: 2026-12-21 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/036-quick-returns-three/spec.md` (GitHub issue #245), extending spec 035's rule for the run of a return

## Summary

While the run waits for its last standing player (spec 031), both answers to two quick returns of that player hold the same stopped step, so spec 035's step rule cannot tell them apart and the relay may pass the answer built for the first return, which lacks the commands a third player sent meanwhile. Each page now counts, per player and per connection, the relay's `returned` notices it received, and sends that count as `seen` next to `to` in every `state` it sends. The relay counts, per connection and per player, the notices it sent, and passes a run that carries a valid count only when the two are equal and at least 1. A run without a valid count keeps the step rule of spec 035 unchanged, so pages of v0.29 work as today.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: none touched, none new

**Storage**: none; the counters live in the relay's memory with the connection, and in the page's memory with its socket

**Testing**: Vitest, on the real room services and the real relay rules with a line per page on a 1 ms clock (`tests/net/harness.ts`), the harness gaining a page load and pages that leave out the count; relay unit tests in `tests/relay/rooms.test.ts`; one browser pass for SC-005 and SC-006 ([quickstart.md](./quickstart.md))

**Target Platform**: both relays (`pnpm relay`, the Worker), which share `relay/rooms.ts`; every browser page

**Project Type**: static browser game with a relay

**Performance Goals**: SC-003: the returning page has the run at most 16 ms later than the later of a single return and `main` at the same timing; the others stand at most a single return's stand plus the gap plus 16 ms

**Constraints**: no new message, no field the pages receive, no new error; the relay's limits and its 60 s stay; v0.29 pages work with the new relay and new pages with the v0.29 relay (FR-005); `src/core/` untouched (FR-007)

**Scale/Scope**: about 50 changed lines in `relay/rooms.ts`, `src/net/protocol.ts` and `src/net/coop.ts`; the tests add a sweep of about 5,000 simulated runs split over several files so Vitest runs them in parallel; one pull request

No open question: [research.md](./research.md) has the decisions, [data-model.md](./data-model.md) the two counters, [contracts/relay-protocol.md](./contracts/relay-protocol.md) the one new field.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.* Constitution 1.1.0.

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One number per `state`, a few counters per connection, no message, dependency or screen. The relay compares two counts and knows nothing of the game. Nothing is stored or logged |
| II. Original content | PASS | None added |
| III. Deterministic core | PASS | `src/core/` unchanged; `src/net/` keeps its lint rules (no clock, DOM or storage) |
| IV. Spec-driven factory | PASS | Issue #245, spec merged (PR #248). The relay change reaches players only with a release the owner approves; nothing is deployed here |
| V. Proof of Done | PASS | SC-001 to SC-005 automated; Web QA does SC-005's browser pairs and SC-006 |
| VI. Proportionate rigor | PASS | 7 requirements, 6 criteria; the sweep plays exactly the timings the spec names, plus one relay test for FR-006 and one page test for the count |
| VII. Desktop and touch | PASS | Nothing to see or press changes |

Post-design re-check (after research, data model, contract and quickstart): PASS.

## High-risk areas touched

- **The only way a returning player gets the run**: a run refused by mistake leaves them waiting 5 s and asking again. The count rule refuses a run only when its count proves a later notice was sent on that connection (research R1).
- **Old and new together**: the released relay serves pages of the new release, and PR previews play new pages through the released relay (research R4).
- **The 2 ms margin of the stand bound** ("reload", load 200, gap 610): the test plays exactly the lines, timings and frame placement of SC-001 (research R3).

## Project Structure

### Documentation (this feature)

```text
specs/036-quick-returns-three/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/relay-protocol.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
relay/rooms.ts                      # counts the notices sent per connection; the count rule for `state`
src/net/protocol.ts                 # `seen` on the client `state` message
src/net/coop.ts                     # counts the notices heard per socket; sends `seen` with every run
tests/net/harness.ts                # a page load before the join, pages that leave out `seen`
tests/net/scenarios036/sweep.ts     # the play of one timing and the checks of SC-001 to SC-005
tests/net/scenarios036/*.test.ts    # the rows of SC-001, SC-002 and SC-005, one file per row group, run in parallel
tests/relay/rooms.test.ts           # FR-006: the count rule, and bad counts falling back to the step rule
tests/net/coop.test.ts              # the page's count, reset with a new socket
CLAUDE.md
```

**Structure Decision**: single project; existing folders. `src/core/`, `src/scenes/`, `lab/`, the Worker's own files and the workflows stay untouched.

## Complexity Tracking

Nothing to justify.
