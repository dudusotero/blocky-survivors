# Specification Quality Checklist: Heroes Brick and Orbit, passives and character select

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-08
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

- The spec names the visual keys `hero.brick` and `hero.orbit`, the rule that circling motion uses deterministic math from `src/core` (no `Math.sin` or `Math.cos`), the test-mode API (`window.__blocky`, `snapshot()`) and the viewport sizes because the issue, the constitution and spec 001 fix them as the project's verification contract; no file-level design is included.
- The three changes to earlier specs (title screen becomes a character select, game over gains Change hero, the upgrade pool gains per-weapon upgrades offered only for weapons the hero has) are stated once in "Changes to earlier specs" and in FR-001, FR-006 and FR-007.
- Within the proportionate-rigor budget: 8 functional requirements and 6 success criteria; the four acceptance scenarios of issue #3 map to SC-001 (each hero chosen on desktop and phone with its own look, speed and weapon), SC-002 (Pulse and Satellites), SC-003 (each passive, unit tests for armor, regeneration, cooldown, experience and pickup radius) and SC-005 (Restart with the same hero and Change hero).
