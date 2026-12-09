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

- The spec names the lab command (`pnpm balance`), `src/core/`, the test-mode API (`window.__blocky`, `snapshot()`, `?debug=1`, `?seed=<n>`, `?invulnerable=1`), the viewport sizes and the core's units and ticks because the issue, the constitution and specs 001 to 007 fix them as the project's verification contract; the lab's file layout, the TypeScript runner, the bot's "near" gap between body edges, the same for every hero (calibrated so Dash's share of runs reaching the 10-minute cap is between 25% and 65%), the CI seeds within the CI time budget, and how bench arenas are built are left to the plan.
- The changes to earlier specs (Pulse as a constant area with a rhythm and a short push, satellites on a farther ring with tethers, retuned Pulse and Satellite upgrades, Brick's weapon line, the pulse event and sound, the hit sound rate limit, new snapshot fields) are stated once in "Changes to earlier specs" and in FR-001 to FR-005 and FR-008.
- Within the proportionate-rigor budget: 8 functional requirements and 6 success criteria. The issue's four acceptance scenarios map to SC-001 (balance band in the lab, pinned in CI by SC-006), SC-002 (Pulse rhythm and damage unit test), SC-003 (satellite gap at every Extra Satellite level and hugging enemies hit, unit test) and SC-004 (Web QA screenshots at 1280×720 and 390×844 with a crowd).
- Headless checks: the pulse rhythm, the satellite ring and gap and the hit sound rate limit are exposed in `snapshot()` (weapon summary per player, minimum gap per rate-limited sound key) so Web QA does not have to judge them from screenshots or by ear.
- Defaults chosen by the agent (band of 80% to 120% of Dash's median enemies defeated per minute over the first 5 minutes, and ±20 percentage points of Dash's share of runs reaching the cap; the standard bot calibrated so Dash's cap share is between 25% and 65%, with one near gap between body edges for every hero; 4 pulses per second with an 8-unit push, both fixed; ring 60 with a 12-unit minimum gap; tethers for enemies hugging Orbit; at least 100 ms between hit-sound starts; seeds 1 to 20 and a 10-minute cap for the full lab within about 15 minutes; CI checks only the kill measure on its own seeds up to minute 5 and the damage bench floor, within about 3 minutes on a GitHub runner) are listed in Clarifications and Assumptions; exact damage numbers, Pulse's area size and upgrade steps are tuned with the lab within the stated rules.
- Review round 1 (PR #53, its bot and time target replaced in round 2): SC-001 no longer requires every hero's median below the cap, which the bot could not meet; instead the bot's "near" is a fraction of each hero's own weapon reach, calibrated on Dash, and enemies defeated per minute is the measure that must tell the heroes apart. Also fixed: Pulse's rhythm and push are no longer both fixed and tunable; the bench compares with the 0.4 per second per enemy stated in FR-001; median, per-minute and dummy definitions; the hit-sound gap rule and its test window; CI checks its own medians and both bands pass at merge; `sound.started` gains an eleventh key; bench flags stay out of the hashed state.
- Review round 2 (PR #53): Dash's runs either die between minute 2 and 7 or reach the cap, so no median time survived is a stable target. The band now uses the share of runs reaching a 10-minute cap (Dash calibrated to 25% to 65%, Brick and Orbit within 20 percentage points) and median enemies defeated per minute over the first 5 minutes (80% to 120% of Dash's); median, lowest and highest time survived stay in the report as information only. The cap drops to 10 minutes because the wave schedule stops growing there. CI checks only the kill measure on its own seeds plus the damage bench floor; the cap share is checked by the full lab. The bot's near distance is one gap between body edges for every hero, so Brick and Orbit flee too, and it stays below Pulse's reach past Brick's body.
