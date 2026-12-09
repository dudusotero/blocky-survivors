# Specification Quality Checklist: Collisions between enemies and crowds slowing the hero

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

- The spec names the test-mode API (`window.__blocky`, `snapshot()`, `step()`, `?invulnerable=1`), the viewport size, the enemy kinds' bodies (half sizes) and the uniform spatial grid because the issue, the constitution and specs 001 to 005 fix them as the project's verification contract and the issue itself requires the grid; no file-level design is included. The push direction between two squares, the grid's cell size and the exact way the hero moves enemies aside are left to the plan.
- The changes to earlier specs (enemies no longer overlapping each other or a hero; "touching" for contact damage now including a small contact margin; hero speed multiplied by the crowd speed factor; Pulse's push passing on to neighbours; new snapshot fields and different hash values) are stated once in "Changes to earlier specs" and in FR-001 to FR-005 and FR-008.
- Within the proportionate-rigor budget: 8 functional requirements and 6 success criteria. The four acceptance scenarios of issue #15 map to SC-001 (crowd without overlaps, unit test and snapshot), SC-002 (still hero never moved, unit test and snapshot), SC-003 (speed rule, unit tests and snapshot) and SC-004 (frame rate noted once at 390×844 with the enemy cap reached).
- Headless checks: overlaps and the speed rule are not judged from screenshots alone; Web QA reads the test-mode snapshot (each player's crowd speed factor, the enemies touching and overlapping it, and the overlapping enemy pairs of the run).
- Defaults chosen by the agent (minimum speed factor 40%, 15 points per enemy in the way, overlap tolerance of a quarter of the smaller half size, contact margin of 1 unit, weight from body area) are listed in Clarifications and Assumptions; the plan may tune the numbers within the stated rules.
