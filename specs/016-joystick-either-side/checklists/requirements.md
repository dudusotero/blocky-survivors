# Specification Quality Checklist: Touch joystick on either side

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

- Like specs 008 to 015, the spec names the test-mode API (`snapshot()`, `resume()`, the new `joystick` field) and the HUD constants (`HUD_MARGIN`, `THUMB`), because the issue and the constitution (III, V) make the debug API the project's contract for Web QA and the joystick is drawn on a canvas; these are not implementation choices of this spec.
- Numbers checked against the code on `main`: joystick radius 64 CSS px and dead zone 8 CSS px (`JOYSTICK_RADIUS`, `JOYSTICK_DEAD_ZONE` in `src/input/command.ts`), pause button 56×56 CSS px at the top right with a 16 px margin (`THUMB`, `HUD_MARGIN`, `hudLayout` in `src/ui/hudLayout.ts`), two touch pointers (`activePointers: 2` in `src/main.ts`), the left-half test `pointer.x >= screenWidth / 2` in `TouchJoystick.press` (`src/input/joystick.ts`), and the joystick hiding on pause, offer, Options, resize and a new run (`joystick.reset()` in `src/scenes/GameScene.ts`).
- Size: 8 functional requirements and 6 success criteria (constitution VI budget); edge cases limited to normal play on a phone, the rest under "Later".
- Constitution VII still says the joystick appears "on the left half of the screen"; the spec lists it under Changes to earlier specs as needing the owner's PATCH amendment.
- The issue's "Out of scope" list is kept under "Later".
