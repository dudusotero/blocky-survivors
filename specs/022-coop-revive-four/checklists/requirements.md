# Specification Quality Checklist: Co-op: revive a downed friend, up to four players and rejoining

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

- Within the size budget of constitution VI: 7 functional requirements and 6 success criteria; the edge cases happen in normal use on real devices (a phone backgrounding or freezing the tab, a slow mobile network, a downed hero during a boss, a rejoin during an offer, a run that ended while a player was gone, a full room); everything else is under Later.
- The issue's whole scope fits the budget because the core already supports any number of players; the spec adds two core rules (reviving with an away state, waves scaled by living heroes), seats for four in the relay, and the rejoin path on top of spec 021. A natural split if the plan finds it too large: revive and four players first, rejoining second; the spec's FRs are ordered so FR-001 to FR-003 stand without FR-004 and FR-005.
- The spec names test-mode observables (`snapshot().room`, `run.players[].revive` and `away`, `drawn().reviveRings`, `dropConnection()`, `?down=`), `pnpm relay` and message limits, as spec 021 does, because Web QA and unit tests verify them.
- Numbers were checked against `main` (f90bcb2): 60 ticks per second; every hero starts at (0, 0) (`createRun`); `PICKUP_RADIUS` 64 and the biggest hero half side 20 (Brick); `ENEMY_CAP` 100; `BOSS_SPAWN_INTERVAL_FACTOR` 2; wave intervals 75 to 20 ticks (`src/core/waves.ts`); Anvil's health × living heroes at arrival (`bossHealth`); the state hash is FNV-1a over the JSON of the whole run state (`src/core/hash.ts`), so the new per-player fields change hash values but not play; spec 021's input delay of 6 steps, 1 KB message limit and 60-tick hash check.
- Clarifications were answered by the agent (CLAUDE.md, autonomous mode) and recorded as assumptions.
