# Specification Quality Checklist: Balance lab, and Brick and Orbit as strong as Dash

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

- The spec names the lab command (`pnpm balance`), `src/core/`, the test-mode API (`window.__blocky`, `snapshot()`, `?debug=1`, `?seed=<n>`, `?invulnerable=1`), the viewport sizes and the core's units and ticks because the issue, the constitution and specs 001 to 007 fix them as the project's verification contract; the lab's file layout, the TypeScript runner, the bot's exact "near" distance and how bench arenas are built are left to the plan.
- The changes to earlier specs (Pulse as a constant area with a rhythm and a short push, satellites on a farther ring with tethers, retuned Pulse and Satellite upgrades, Brick's weapon line, the pulse event and sound, the hit sound rate limit, new snapshot fields) are stated once in "Changes to earlier specs" and in FR-001 to FR-005 and FR-008.
- Within the proportionate-rigor budget: 8 functional requirements and 6 success criteria. The issue's four acceptance scenarios map to SC-001 (balance band in the lab, pinned in CI by SC-006), SC-002 (Pulse rhythm and damage unit test), SC-003 (satellite gap at every Extra Satellite level and hugging enemies hit, unit test) and SC-004 (Web QA screenshots at 1280×720 and 390×844 with a crowd).
- Headless checks: the pulse rhythm, the satellite ring and gap and the hit sound rate limit are exposed in `snapshot()` (weapon summary per player, minimum gap per rate-limited sound key) so Web QA does not have to judge them from screenshots or by ear.
- Defaults chosen by the agent (band ±20% on median time survived and enemies defeated per minute; 4 pulses per second with an 8-unit push; ring 60 with a 12-unit minimum gap; tethers for enemies hugging Orbit; 10 hit sounds per second; seeds 1 to 20 and a 20-minute cap for the full lab; 3 to 5 seeds and a 10-minute cap under 30 seconds for CI) are listed in Clarifications and Assumptions; exact damage numbers and upgrade steps are tuned with the lab within the stated rules.
