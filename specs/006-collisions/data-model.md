# Data Model: Collisions

Extends the data models of specs 001 to 005; everything there still holds unless changed here.

## Changed state

### Player (`src/core/types.ts`)

| Field | Type | Rule |
|---|---|---|
| `crowd` | number | New. The crowd speed factor of the player's last move: 1 at `createRun`, while it stands still and once it has fallen; otherwise `max(40, 100 − 15 × n) / 100` (R5). Plain data, part of the hash. Placed after `py` in the object literal so key order stays fixed. |

No other state changes. The spatial grid is transient (built inside `resolveCollisions` and `collisionStats`, never stored). Enemy, Bolt and Gem are unchanged.

## Derived values (not stored)

| Name | Definition |
|---|---|
| Body | Axis-aligned square of half `heroHalf(player)` or `ENEMY_STATS[kind].half` around the entity's centre. |
| Weight | `half × half` of an enemy's body. |
| Reach | `halfA + halfB` for a pair of bodies. |
| Penetration | `px = reach − |dx|`, `py = reach − |dy|`; bodies overlap when both are > 0. |
| Tolerance | `min(halfA, halfB) / 4` (3 for two Cubes, 2.5 with a Chip). A pair is overlapping beyond the tolerance when `min(px, py) > tolerance`. |
| Touching | `|dx| ≤ reach + CONTACT_MARGIN` and `|dy| ≤ reach + CONTACT_MARGIN` between a hero and an enemy. |
| In the way | Touching and `(enemy.x − hero.x) × moveX + (enemy.y − hero.y) × moveY > 0`, measured before the hero moves. |

## New constants (`src/core/balance.ts`)

| Constant | Value | Meaning |
|---|---|---|
| `COLLISION_PASSES` | 12 | Separation passes per tick (R3). |
| `COLLISION_CELL` | 48 | Grid cell size; at least the largest reach, Slab + Slab = 44 (R4). |
| `CONTACT_MARGIN` | 1 | A hero touches an enemy within this gap (R6). |
| `CROWD_STEP_PERCENT` | 15 | Percentage points of speed lost per enemy in the way (R5). |
| `CROWD_MIN_PERCENT` | 40 | Lowest crowd speed factor, in percent (R5). |
| `PULSE_PUSH_STEPS` | 4 | Steps of a Pulse push; `PULSE_PUSH / PULSE_PUSH_STEPS = 8` is no more than `CHIP_HALF` (R7). |

## Tick order (changes in bold)

1. Copy previous positions.
2. **Move players**: for each living player in id order, compute `crowd` from the enemies in the way (end-of-last-tick positions), then move `heroSpeed × crowd` along the command. Still or fallen players get `crowd = 1`.
3. Spawn enemies.
4. Move enemies toward the nearest living hero (unchanged).
5. Recycle far enemies.
6. **Resolve collisions**: `COLLISION_PASSES` passes, each made of (a) the enemy pairs through the grid, in index order, and (b) every enemy out of every living hero, heroes in id order.
7. Bolts.
8. Weapons. **Pulse**: damage and defeats as before, then the survivors' push in `PULSE_PUSH_STEPS` steps with one collision pass after each.
9. **Contact damage** with `touches` (unchanged when invulnerable: no damage).
10. Regeneration, gems, tick, game over, offers (unchanged).

Invariants at the end of a tick: no enemy overlaps a single living hero (the last action of steps 6 and 8 is a hero pass, and later steps move no enemy); hero positions change only in step 2; every pair over tolerance is transient while a hero pushes through a crowd (research.md R3).

## Validation rules from requirements

- FR-001 / US1-2: in a pair, the lighter enemy moves `wHeavy / (wA + wB)` of the penetration, which is more than the heavier.
- FR-002 / US2-1: no step but 2 writes `player.x` or `player.y`.
- FR-003 / US3: `0.4 ≤ crowd ≤ 1`, and it does not rise as n rises.
- FR-007: everything is iterated in array (id) order; the grid map is only looked up by key.
