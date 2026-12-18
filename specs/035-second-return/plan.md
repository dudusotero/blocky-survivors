# Implementation Plan: Co-op: a second return soon after the first keeps the run in step

**Branch**: `dudusotero/237-second-return` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/035-second-return/spec.md` (GitHub issue #237), repairing the rejoin of spec 022

## Summary

A player who returns twice within about a second can get the run that was sent for their first return, while the others expect them at the step of the second. The relay now notices: it remembers, per seat, the last step a `rejoinAt` named and the highest one named for an earlier return, two numbers, and drops a `state` that belongs to the earlier return. The right one follows about as soon as after a single return. The pages do not change.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: none touched, none new

**Storage**: none; the two numbers live in the relay's memory with the seat

**Testing**: Vitest, on the real room services and the real relay rules with a line per page on a 1 ms clock (`tests/net/harness.ts`); one browser pass for SC-003 and SC-004 ([quickstart.md](./quickstart.md))

**Target Platform**: both relays (`pnpm relay`, the Worker), which share `relay/rooms.ts`

**Project Type**: static browser game with a relay

**Performance Goals**: SC-002: a second return at most 16 ms slower than a single one, the others stopped no longer

**Constraints**: `src/`, every message and its fields, the relay's limits and its 60 s do not change; v0.28.0 pages work with the new relay

**Scale/Scope**: one function of the relay's room table; about 60 changed lines outside tests and documents, one pull request

No open question: [research.md](./research.md) has the decisions and what was measured. There is no `data-model.md`: the only new state is the seat's two numbers, which research R2 describes.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.* Constitution 1.0.4.

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | Two numbers per seat, no message, dependency or screen. The relay stays a forwarder without game rules: it compares two step numbers and knows nothing of what a step is. Nothing is stored or logged |
| II. Original content | PASS | None added |
| III. Deterministic core | PASS | `src/core/` unchanged |
| IV. Spec-driven factory | PASS | Issue #237, spec merged (PR #241). The relay change reaches players only with a release the owner approves; nothing is deployed here |
| V. Proof of Done | PASS | SC-001 and SC-002 automated; Web QA does SC-003 and SC-004 as the spec asks |
| VI. Proportionate rigor | PASS | 3 requirements, 4 criteria; the 232 timings are those the spec names, the neighbours were tried once with throwaway code |
| VII. Desktop and touch | PASS | Nothing to see or press changes |

Post-design re-check (after research, contract and quickstart): PASS.

## High-risk areas touched

- **The only way a returning player gets the run**: a run refused by mistake leaves them waiting 5 s and asking again. That is why the rule refuses only what it can prove to be old (research R1).
- **The released relay serves every page**: pages of v0.28.0 meet the new relay at the moment of the release (research R3).

## Project Structure

### Documentation (this feature)

```text
specs/035-second-return/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── contracts/relay-protocol.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
relay/rooms.ts                  # the two numbers of a seat, and the run it refuses
tests/net/harness.ts            # a line per page, the 1 ms clock, a reload that names its seat
tests/net/scenarios035.test.ts  # SC-001 and SC-002
CLAUDE.md
```

**Structure Decision**: single project; existing folders. `src/`, `lab/`, the Worker's own files and the workflows stay untouched.

## Complexity Tracking

Nothing to justify.
