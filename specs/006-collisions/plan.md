# Implementation Plan: Collisions between enemies and crowds slowing the hero

**Branch**: `006-collisions-plan` | **Date**: 2026-12-08 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/006-collisions/spec.md` (GitHub issue #15), building on `specs/001-core-loop/` to `specs/005-sound/`

## Summary

A new pure core module, `src/core/collision.ts`, gives every body (heroes and the three enemy kinds, the squares of their existing half sizes) a collision rule. Once per tick, after enemies walk and recycle, `resolveCollisions` runs a fixed 12 passes. Each pass separates every overlapping enemy pair along the axis of least penetration, split by weight (body area, so the lighter enemy moves more), and then pushes every enemy out of each living hero's body without ever moving the hero. Pairs are found through a uniform spatial grid of 48-unit cells that is rebuilt each pass and never stored. Before a hero moves, its crowd speed factor is counted from the enemies touching its body on the side it moves toward: 1, 0.85, 0.70, 0.55, then 0.40 for four or more. The factor is stored on the player. Contact damage counts every enemy within a 1-unit contact margin. Pulse moves its push in 4 steps of 8 units with one collision pass after each step, so pushed enemies pass the push on. The debug snapshot gains each player's crowd factor, its touching and overlapping counts, and the run's overlapping pairs. A pure read-only `collisionStats` computes these counts whatever `invulnerable` is. Nothing changes outside the run: no new strings, screens, settings or saved data.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests for `src/core/collision.ts`, the tick (`run.ts`), Pulse and contact damage, plus one test per acceptance scenario; debug API test for the new snapshot fields. Web QA plays the production build with Playwright following [quickstart.md](./quickstart.md).

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS; portrait and landscape)

**Project Type**: static single-page browser game

**Performance Goals**: 60 fps on a mid-range phone with the enemy cap (100) reached (SC-004). Collision work per tick is at most 12 passes × 100 enemies × the enemies in their 3×3 cells. In a prototype on the real core this was at most about 14,000 pair checks in the worst tick at the cap (research.md R3), well under 1 ms.

**Constraints**: deterministic core (only `+ − × ÷`, `Math.abs`, `Math.floor`, `Math.max`/`min`, `Math.sqrt`; fixed order by entity index, which is id order); no new state but one player field; the grid is transient and not part of the state; no rule depends on screen or frame rate

**Scale/Scope**: 1 new core module, about 6 changed core files, the debug API, the `balance.ts` comments about Orbit, CLAUDE.md's snapshot line; no scene, render, UI or save changes

## Key Decisions

Details and alternatives are in [research.md](./research.md), fields and tick order in [data-model.md](./data-model.md), and interfaces in [contracts/](./contracts/).

1. **Separation** (R1): square bodies; an overlapping pair separates fully along the axis of least penetration (x on a tie), each enemy moving its share `otherWeight / (weightA + weightB)`, with weight = half². An exact zero offset on that axis takes its sign from `(idA + idB) % 2`. Two enemies on exactly the same spot thus separate along x, in a direction fixed by their ids.
2. **Hero as an immovable body** (R2): after each enemy pass, every enemy overlapping a living hero is placed exactly at the reach on the axis of least penetration. Sign ties use `enemy.id % 2`. Heroes are processed in id order and enemies in id order. Fallen heroes are skipped (FR-006). An enemy in the way of a moving hero (ahead of the hero's move of this tick) is placed at the reach on the axis the hero moved less on, so it ends beside the hero's path instead of being pushed ahead of it (FR-003; added in slice 3 after the PR #41 review; an exact diagonal keeps the least-penetration axis).
3. **Fixed passes** (R3): `COLLISION_PASSES = 12` per tick. In the prototype, 4 passes left 6 pairs over tolerance in a 100-enemy crowd around a still Dash, 8 passes left 0 to 1 and 12 passes left 0 on every seed tried. The tolerance is a property of a settled crowd (review note 3).
4. **Spatial grid** (R4): `COLLISION_CELL = 48` (≥ the largest reach, Slab + Slab = 44), so every pair overlapping at the start of a pass lies in neighbouring cells. Key `cx × 2^26 + cy` in a `Map<number, number[]>` of enemy indices, rebuilt at the start of each pass. Each enemy checks only higher indices in its 3×3 cells.
5. **Crowd speed factor** (R5): `factor = max(40, 100 − 15 × n) / 100`, where n counts the enemies that touch the hero (contact margin 1) and whose centre offset dotted with the move axes is > 0. The counting is done on exact values before the move. The factor is stored as `Player.crowd` (1 when still or fallen).
6. **Contact** (R6): `touches` = `|dx| ≤ reach + CONTACT_MARGIN` and `|dy| ≤ reach + CONTACT_MARGIN`; `applyContactDamage` uses it. Damage per enemy is unchanged.
7. **Pulse** (R7): damage as before; survivors get their push direction as before. The push is applied in `PULSE_PUSH_STEPS = 4` steps of `PULSE_PUSH / 4 = 8` (≤ the smallest half, Chip 10), with one collision pass (enemies, then heroes) after each step.
8. **Test mode** (R8): `collisionStats(state)` in the core (pure, read-only, independent of `invulnerable`) returns per-player `touching` and `overlapping` counts and the run's `overlapPairs`. The debug API adds them and `crowdFactor` (from `Player.crowd`) to the snapshot.
9. **Balance** (R9): no number changes. Spec 001 SC-003 still holds for Dash, Brick and Orbit in the prototype, on seeds 12345, 1 and 2. The `CHIP_HALF`, `SLAB_HALF` and `SATELLITE_*` comments in `balance.ts` are rewritten for a crowd pressed against Orbit.

### Spec review notes (PR #39)

The Code Reviewer's 9 inline notes on [PR #39](https://github.com/dudusotero/blocky-survivors/pull/39#pullrequestreview-6252605122), each checked against the code and a throwaway prototype of these rules on the real core (research.md R10):

1. **SC-002 "at least one touching" fails with Orbit**: confirmed. With a still Orbit under `?invulnerable=1`, 0 enemies were touching at 3:00 on seed 1, while Dash had 3 to 7 and Brick 3 to 6. The spec's test-mode parts of SC-001, SC-002 and SC-004 now name Dash (wording fix); quickstart.md plays them as Dash. The unit test of SC-002 builds the crowd itself, so it does not depend on a hero's weapon.
2. **SC-003 cannot be driven by `step()`**: confirmed (`src/debug/api.ts` `step` runs `emptyCommands`). SC-003's test-mode part and Story 3's Independent Test now say: as Dash with `?invulnerable=1`, `resume()` with a direction held, and every snapshot whose tick is later than the previous one shows a different hero position, at least one with a factor below 1. quickstart.md scenario 3 does this. Level-up offers are no obstacle because QA takes them with the normal input.
3. **FR-001 tolerance is not a per-tick rule while a hero pushes through**: handled by decision 3, and FR-001 now says so (wording fix, same requirement). The tolerance is checked on a settled crowd, which is what SC-001 and SC-002 measure. While a hero pushes through, enemies it moves aside may briefly overlap others beyond the tolerance, and the next passes and ticks settle them. FR-002 and FR-003 hold every tick, since the hero pass runs last in every pass. The pass count is a fixed constant (12).
4. **Pulse moves 32 units in one tick, more than a Chip or Cube is wide**: handled by decision 7 (4 steps of 8 with a collision pass after each). Spec 003 SC-002 still holds: in the prototype, 0 of 1,623 pulsed enemies ended a pulse tick closer to Brick. The existing test `tests/core/pulse.test.ts` keeps asserting it, and T011 adds the propagation case.
5. **Satellites reach only the first ring**: confirmed (a Cube pressed on Orbit sits at 15 + 12 = 27, and the Satellites reach 28 + 12 = 40). A line was added to the spec's "Changes to earlier specs" (wording fix), and T001 rewrites the `CHIP_HALF`, `SLAB_HALF` and `SATELLITE_*` comments in `src/core/balance.ts`. Orbit's no-input runs end sooner (seed 12345: 4809 ticks in the prototype) and still before 3 minutes.
6. **`applyContactDamage` returns early under `?invulnerable=1`**: confirmed (`src/core/combat.ts`, first line of `applyContactDamage`). The snapshot's touching and overlap counts come from `collisionStats`, a separate read-only function that ignores `invulnerable` (decision 8, contracts/debug-api.md). A unit test checks the counts on an invulnerable run.
7. **"On the side it moves toward" for corners and diagonals**: decision 5 makes this a sign test on exact values, `(enemy.x − hero.x) × moveX + (enemy.y − hero.y) × moveY > 0`, over enemies that touch the hero. No angles are used. An enemy exactly beside the move (dot = 0) does not count.
8. **SC-004 reaches the enemy cap only with Dash**: confirmed in the prototype (at 3:00 under `?invulnerable=1`, Dash had 100 enemies, Brick 51 to 65 and Orbit 38 to 45). SC-004 now names Dash (wording fix), as does quickstart.md scenario 4.
9. **An enemy squeezed between two heroes cannot satisfy FR-002**: true, but co-op is not playable yet, so no player meets it. The hero pass handles heroes in id order, so such an enemy ends outside the last hero and may overlap an earlier one. It is settled when co-op is specified (research.md R2). It is not built or tested here.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, setting, string, flag or dependency; one core module and one player field. |
| II. Original content | PASS | Rule numbers (passes, cell, margin, factor steps) are original; no assets change. |
| III. Deterministic core | PASS | Collision lives in `src/core/collision.ts` with only allowed arithmetic. It processes enemies by index (id order) in a fixed number of passes. The grid is transient, rebuilt from positions, and never iterated as a map. `Player.crowd` is plain data in the hash. No screen or frame-rate input, and it works for any number of players. |
| IV. Spec-driven factory | PASS | Issue #15; spec merged (#39); plan, tasks and slices follow. |
| V. Proof of Done | PASS | Unit tests per rule and per acceptance scenario; the player-visible slice carries Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One unit test per rule and scenario; no tests for co-op squeeze, enemy steering or Bolt knockback (Later); QA once per scenario, frame rate measured once. |
| VII. Desktop and touch | PASS | No input change. Per-tick work is bounded: ≤ 12 passes × 100 enemies (cap) × a bounded neighbour count, since a settled cell holds only a few bodies. That is about 14,000 pair checks in the worst tick measured. |

Post-design re-check (after data-model and contracts): PASS, nothing to add to Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/006-collisions/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1: Web QA and local validation
├── contracts/
│   ├── core-api.md      # collision module and changed core functions
│   └── debug-api.md     # snapshot collision fields
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── balance.ts       # new constants; Orbit comments rewritten
│   ├── types.ts         # Player.crowd
│   ├── collision.ts     # new: bodies, weights, separation, grid, resolveCollisions, crowdFactor, touches, collisionStats
│   ├── run.ts           # createRun crowd = 1; movePlayers uses crowdFactor; stepRun calls resolveCollisions
│   ├── combat.ts        # applyContactDamage uses touches
│   └── weapons.ts       # firePulse pushes in steps with a collision pass each
├── debug/api.ts         # snapshot: crowdFactor, touching, overlapping, overlapPairs
CLAUDE.md                # snapshot line lists the collision fields

tests/
├── core/collision.test.ts   # new: rules and acceptance scenarios
├── core/pulse.test.ts       # propagation case; existing cases kept
├── core/combat.test.ts      # contact margin
├── core/determinism.test.ts # unchanged rules, new hashes
└── debug/api.test.ts        # new snapshot fields
```

**Structure Decision**: same single static web project. Collision gets its own core module next to `combat.ts` and `weapons.ts`, so the separation, grid and stats are unit-tested apart from the tick.

## Complexity Tracking

No violations to justify.
