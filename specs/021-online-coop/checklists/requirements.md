# Specification Quality Checklist: Online co-op: play a run with a friend

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-10
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Within the size budget of constitution VI: 8 functional requirements and 6 success criteria; the five edge cases happen in normal use on real devices (a phone backgrounding the tab, a slow mobile network, an old page after a release, a full room, rotating the phone); everything else is under Later.
- The issue's whole scope fits the budget because the core is already multiplayer-ready (list of players, per-player commands with choice, give-up and auto-pick, nearest living hero, Anvil's health × living heroes, per-player offers, a pending offer holding the run, state hash); the spec adds only two core rules (shared experience, a give-up from some living players downing those heroes) and the room, relay, lockstep and screens around the core. No split is proposed; the plan may slice it (relay and rooms, then the lockstep run, then leave, pause and desync).
- The spec names test-mode observables (`snapshot().room`, `roomScreen`, `drawn().characters`), `pnpm relay`, the relay address and the networking adapter's place outside `src/core/`, as earlier specs of this repo do, because the issue names them and Web QA and unit tests verify them.
- Numbers were checked against `main` (de000db): 60 ticks per second; movement axes in [-127, 127]; `InputCommand` fields `moveX`, `moveY`, `choice`, `giveUp`, `autoBreather` (`src/core/types.ts`); a pending offer of any player holds the run and a give-up ends it only when every player's command carries it (`src/core/run.ts`); experience per gem depends on Orbit and Fast Learner (`xpPerGem` in `src/core/stats.ts`); Anvil's health × living heroes and a chest offer for every living hero (`src/core/bosses.ts`).
- Clarifications were answered by the agent (CLAUDE.md, autonomous mode) and recorded as assumptions.
