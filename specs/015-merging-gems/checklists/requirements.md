# Specification Quality Checklist: Merging gems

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

- Like specs 008 to 014, the spec names the test-mode fields (`gems`, `gemList`, `merges`), the `?invulnerable=1` and `?build=` flags, the core constants (`GEM_CAP`, `GEM_REST_TICKS`, `MERGE_RADIUS`, `MERGE_INTERVAL`, `GEM_HALF`), `xpPerGem`, the game events `gem` and `levelUp` and the visual keys, because the issue and the constitution (II, III, V) make the debug API, the deterministic core and the asset manifest the project's contracts; these are not implementation choices of this spec.
- Numbers checked against the code on `main`: `GEM_CAP` = 200 and `GEM_HALF` = 5 (`src/core/balance.ts`), 60 ticks per second (`TICKS_PER_SECOND`), Fast Learner +8% per level (`src/core/items.ts`), Orbit's factor 1.5 (`ORBIT_XP_MULTIPLIER`), `pickup.xp` a 10-unit green square (`src/assets/manifest.ts`), and `snapshot().run.gems` a count today (`src/debug/api.ts`).
- Size: 8 functional requirements and 6 success criteria (constitution VI budget); edge cases limited to normal play, the rest under "Later".
- The issue's "Out of scope" list is kept under "Later".
