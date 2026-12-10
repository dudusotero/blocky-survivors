# Specification Quality Checklist: Weapon fusions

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

- Within the size budget of constitution VI: 8 functional requirements and 6 success criteria; the nine fused forms are one requirement with a table (FR-001, "Fusion table"), and the three edge cases happen in normal late-run play; everything else is under Later.
- The spec names test-mode observables (`snapshot()` fields, `drawn()`, `?build=`) and the lab's bench targets, as earlier specs of this repo do, because Web QA and the lab tests verify them; the numbers of each new behaviour are left to the plan and the lab.
- FR-007 (a) is reachable by reasoning from the level 8 tables and today's bench (`benchDps`, no passives): Rivetstorm fires 9 rivets of damage 6 every 15 ticks against 1 dummy instead of 6, 1.5 times Bolt's 142 (about 213, target 198.8 to 255.6); Cinderpath burns every 13 ticks instead of 20 with the standing bench hero's one live tile, about 1.54 times Emberstep's 159.2 (about 245, target 222.9 to 286.6); Entourage's 3 drones of damage 12 every 10 ticks against 1 dummy give 1.5 times Tagalong's 144 (216, target 201.6 to 259.2); Crosscut's four bars reach at most all 30 dummies where Swath's one bar reaches about 18, at most about 1.7 times; the other forms' gains (heavy pulse, second ring, forks, wider square, shards) are tuned by their own numbers, and FR-007 lets tuning change any of a fused form's own numbers when a starting value misses.
- Clarifications were answered by the agent (CLAUDE.md, autonomous mode) and recorded as assumptions.
