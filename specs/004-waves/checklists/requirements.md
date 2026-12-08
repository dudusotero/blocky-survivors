# Specification Quality Checklist: Enemy variety, growing waves, a run timer and a results screen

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

- The spec names the visual keys `enemy.chip` and `enemy.slab`, the browser's local storage, the test-mode API (`window.__blocky`, `snapshot()`, `?invulnerable=1`) and the viewport sizes because the issue, the constitution and specs 001 to 003 fix them as the project's verification contract; no file-level design is included, and the balance numbers and the minute-by-minute schedule are left to the plan as original values.
- The four changes to earlier specs (spawning and the cap become the wave schedule and a cap on all enemies alive; game over becomes the results screen; gem and weapon rules about Cubes apply to every enemy kind; the test-mode enemy count covers every kind) are stated once in "Changes to earlier specs" and in FR-001, FR-002, FR-003, FR-005 and FR-007. The HUD run timer is an addition, not a change.
- Saved data (a high-risk area): FR-006 and SC-006 state what is saved (one best time per hero, nothing else), what happens when storage is unavailable or the value is unreadable (the game keeps working, no error), and that nothing is sent anywhere.
- Within the proportionate-rigor budget: 7 functional requirements and 6 success criteria. The four acceptance scenarios of issue #4 map to SC-001 (Chips and Slabs join and enemies grow, checked with `step`), SC-003 and SC-004 (timer and results contents), SC-005 (new best saved, shown and kept after a reload) and SC-002 (cap on enemies alive, unit test).
