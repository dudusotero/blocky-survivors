# Specification Quality Checklist: Bosses (part 2): Streak and Glyph, then the three return stronger

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-11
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

- Within the size budget of constitution VI: 8 functional requirements and 6 success criteria; each requirement groups one area (schedule and rounds, Streak, its Path, Glyph, Runes and Beam, pairs with the warning language and sounds, core and test mode, lab and README); the two edge cases happen in normal play; everything else is under Later.
- As in specs 019 and earlier, the spec names test-mode observables (`snapshot()` fields, `bossHud`, `drawn()`, `?boss=`), core constants and lab targets, because Web QA, unit tests and the lab verify them.
- Numbers checked against main (b777c08): 60 ticks per second, Brick's speed 2 and half side 20, Dash's speed 3 and 600 health, Anvil's half side 30, base health 90, health growth 0.5 per cycle, pauses 120/20/60, warnings 66 ticks, strikes 20 ticks, hit 120 and enemy damage 20, target square 300, 5040 turn units, frames `streak` 96×64, `glyph` 72×96 with anchor (37.5, 91), `glyph-rune` 21×21. Fairness bounds: Path ⌈(24 + 29) / 2⌉ + 18 = 45 ≤ 60; Runes ⌈(56 + 29) / 2⌉ + 18 = 61 ≤ 66; Beam 45 ≤ 66; Anvil's Charge 48 and Slam 65 ≤ 66; pairs pass the walk-out test (Brick walks 96 units after the margin in 66 ticks, 84 in 60).
- Clarifications were answered by the agent (CLAUDE.md, autonomous mode) and recorded as assumptions.
