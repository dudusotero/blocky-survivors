# Specification Quality Checklist: Bosses (part 1): the boss system and Anvil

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

- Within the size budget of constitution VI: 8 functional requirements and 6 success criteria; the issue is large, so each requirement groups one area (arrival, Anvil, its attacks, the warning language, bar and chest, core, lab, test mode), and the four edge cases happen in normal play; everything else is under Later.
- The spec names test-mode observables (`snapshot()` fields, `bossHud`, `drawn()`, `?boss=anvil`), core constants and the lab's targets, as earlier specs of this repo do, because Web QA, unit tests and the lab verify them.
- Numbers were checked against `main` (0abb993): 60 ticks per second, Brick's speed 2 and half side 20, Dash's 600 health, Slab's half side 22, speed 0.6 and contact damage 2 per tick, Cube's speed 1.2, spawn square half side 760, target square half side 300, recycle distance 1400, `trig.ts` with 5040 turn units, Anvil's 88-unit art frames, the contact damage share (Brick 0.625 × Thick Plating). The fairness bound: Charge ⌈(30 + 29) / 2⌉ + 18 = 48, Slam ⌈(64 + 29) / 2⌉ + 18 = 65, both ≤ 66.
- Clarifications were answered by the agent (CLAUDE.md, autonomous mode) and recorded as assumptions.
