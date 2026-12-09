# Specification Quality Checklist: Hero select cards fit short landscape screens

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-09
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

- The spec names the test-mode API (`window.__blocky.snapshot()`, scene keys `title` and `options`) and fixed viewport sizes because the constitution and specs 001 to 006 fix them as the project's verification contract; the exact name and shape of the new layout field, and how the select shrinks on short screens, are left to the plan.
- Within the proportionate-rigor budget: 5 functional requirements and 4 success criteria. The issue's report (cards not fitting at about 250 to 320 px tall) maps to FR-001 and SC-001/SC-002; non-regression at 1280×720 and 390×844 to FR-003 and SC-003; rotation to FR-004 and SC-004.
- Headless checks: fit and overlap are judged from the new test-mode layout field plus the page's scroll size, and full text from screenshots; FR-005 adds the field because the snapshot does not expose element bounds today.
- No earlier spec statement changes; the section says so.
