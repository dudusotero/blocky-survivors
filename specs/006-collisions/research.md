# Research: Collisions between enemies and crowds slowing the hero

All numbers below were checked with a throwaway prototype of these rules on the real core (`createRun`, `spawnEnemies`, `moveEnemies`, `recycleEnemies`, weapons, gems and offers from `src/core/`, in the tick order of data-model.md). The prototype is not committed (R10).

## R1. Separation between two enemies

- **Decision**: bodies stay axis-aligned squares of the kind's half (Cube 12, Chip 10, Slab 22). For a pair (a, b) with `reach = halfA + halfB`, the penetrations are `px = reach − |b.x − a.x|` and `py = reach − |b.y − a.y|`, and the pair overlaps when both are > 0. It separates fully along the axis of the smaller penetration (x when equal). a moves `−sign × pen × wB / (wA + wB)` and b moves `+sign × pen × wA / (wA + wB)`, with `w = half × half` (area / 4; only ratios matter). `sign` is the sign of the offset on that axis. An offset of exactly 0 takes `+1` when `(a.id + b.id) % 2 === 0` and `−1` otherwise, so two enemies on exactly the same spot separate along x in a direction fixed by their ids (spec Edge Cases).
- **Rationale**: the minimum-translation axis is the cheapest exact separation of two squares, needs no square root, and keeps contact, weapons and collisions on one shape (spec Assumptions). Weighted by area, a Slab (484) against a Cube (144) moves 23% of the gap and the Cube 77% (US1-2).
- **Alternatives considered**: circles (a second shape beside the squares weapons use, rejected by the spec); separating along the centre line (needs a square root per pair and leaves corner overlaps on squares); partial separation with relaxation (more passes for the same result).

## R2. A hero is an immovable body

- **Decision**: after each enemy pass, for each living hero in id order and each enemy in id order, an enemy overlapping the hero's body (same `px`/`py` test with `reach = heroHalf + enemyHalf`) is placed exactly at `hero ± reach` on the axis of least penetration. Ties go to x, and the sign of a zero offset comes from `enemy.id % 2`. The hero is never moved. Fallen heroes are skipped. Since this runs last in every pass, no enemy overlaps a single living hero at the end of a tick (FR-002, SC-002).
- **An enemy in the way of a moving hero (PR #41 review)**: the axis of least penetration for an enemy met head-on is the hero's own move axis, so that rule pushed the enemy ahead of a walking hero, where it walked back into it and hurt it every tick (one unkillable Cube against Dash walking right for 5 s: 259 health lost, against 20 before collisions). So the hero pass uses the hero's move of this tick (`x − px`, `y − py`): when the hero moved and the enemy is ahead of that move (dot product of its offset and the move > 0), it is placed at the reach on the axis the hero moved less on (y for a mostly horizontal move, x for a mostly vertical one), on the side of its offset (zero offset: `enemy.id % 2`). It thus ends beside the hero's path and the hero walks past it, as FR-003 asks. An exact diagonal move keeps the axis of least penetration, which already slides the enemy off, since the hero moves on the other axis too. A still hero, and an enemy beside or behind a moving one, keep the least-penetration rule, so SC-002 is unchanged. With the rule, the same probe costs Dash 19, Brick 7.6 and Orbit 25 health (20, 15.8 and 29 before collisions), and Brick walking right with no other input again lasts 3 minutes on seeds 12345, 1 and 2.
- **Co-op squeeze (review note 9)**: an enemy pushed out of one hero into another ends outside the later hero by id and may overlap the earlier one. Co-op is not playable yet, so no player meets this. It is settled when co-op is specified and is not tested here.
- **Alternatives considered**: giving heroes an infinite weight in the pair rule (same result, but mixes two lists in one grid for no gain).

## R3. Number of passes per tick

- **Decision**: `COLLISION_PASSES = 12`, each pass being enemy pairs and then heroes.
- **Evidence** (prototype, `?invulnerable=1`-style run, no input, 10800 ticks, pairs over tolerance at the end):

| Passes | Dash, 100 enemies (seeds 1, 2, 3, 4, 5, 12345) | 50 Cubes around a still hero, 600 ticks | Worst pair checks in one tick |
|---|---|---|---|
| 2 | 31, 35 (seeds 1, 12345) | 10 | 2,713 |
| 4 | 6, 6 | 4 | 4,753 |
| 8 | 0, 0 | 1 | 9,676 |
| 10 | 0, 0, 0, 2, 0, 0 | 0 | 11,951 |
| 12 | 0, 0, 0, 0, 0, 0 | 0 | 14,219 |

  Brick (51 to 65 enemies) and Orbit (38 to 45) end at 0 pairs from 4 passes on. A still hero's position stayed exactly (0, 0) and no enemy overlapped it in every run.
- **Rationale**: every Cube walks 1.2 units per tick into the crowd, so inner rings are compressed each tick. A Gauss–Seidel pass in id order moves the compression outward by about one ring, so a 100-enemy crowd needs about 10 passes to settle within the tolerance. 12 passes leave margin, and their worst tick (about 14,000 pair checks of a few arithmetic operations) stays far below a millisecond. Measured on the implemented core with desktop Node, a whole tick at the cap of 100 enemies (collisions, weapons and the rest) costs about 0.3 to 0.7 ms on average and 0.6 to 1.2 ms at the 99th percentile, depending on the machine; `resolveCollisions` is most of it. That is bounded (12 passes, plus 4 single passes on a Pulse tick, nothing stored) and well within a 16.7 ms frame; SC-004 measures the frame rate in the browser.
- **Tolerance scope (review note 3)**: the tolerance (a quarter of the smaller half) holds on a settled crowd, which is what SC-001 and SC-002 measure. While a hero pushes through a crowd, enemies it moves aside may overlap others beyond the tolerance for a few ticks. FR-002 and FR-003 hold on every tick.
- **Alternatives considered**: an adaptive pass count until settled (unbounded work, rejected by constitution VII); stopping enemies at the hero's body (tried: no fewer passes needed, because the second ring still presses on the first).

## R4. Spatial grid

- **Decision**: `COLLISION_CELL = 48` units, at least the largest reach (Slab + Slab = 44), so two enemies overlapping at the start of a pass are in the same or neighbouring cells. Cell `(floor(x / 48), floor(y / 48))`, key `cx × 2^26 + cy`, which is exact and unique while |cx|, |cy| < 2^25 (1.6 billion units, far beyond any run). A `Map<number, number[]>` holds enemy indices in index order and is rebuilt at the start of each pass from current positions. For enemy i, the pass visits the 9 cells in a fixed order (dx −1..1, then dy −1..1) and separates i from every index j > i there, so each pair is handled once per pass in a fixed order. The map is only looked up, never iterated, and it is local to the call, not part of the state or the hash.
- **Cost bound**: per pass, building the grid is O(N), and the checks are N × (bodies in 9 cells). In a settled crowd a 48-unit cell holds at most about 4 Cubes or 6 Chips, so an enemy sees at most a few dozen neighbours. With N ≤ 100 (spec 004 cap) and 12 passes, the work per tick is bounded by a constant. The worst tick measured was 14,219 pair checks.
- **Positions moving during a pass**: an enemy may leave its cell during the pass. Pairs are tested on current positions, and a pair missed because of a move is found in the next pass (12 per tick).
- **Alternatives considered**: brute force over all pairs (4,950 pairs per pass at the cap, 59,400 per tick; fine today, but FR-007 asks for a grid so that work grows linearly); a sorted sweep (more code, no gain at this size).

## R5. Crowd speed factor

- **Decision**: at the start of `movePlayers`, for a living player with a non-zero command, n = the number of enemies with `touches(hero, enemy)` and `(enemy.x − hero.x) × moveX + (enemy.y − hero.y) × moveY > 0`. Then `crowd = max(CROWD_MIN_PERCENT, 100 − CROWD_STEP_PERCENT × n) / 100`, with 40 and 15. This gives 1, 0.85, 0.7, 0.55 and 0.4 (exact IEEE results of one division, the same on every engine). The hero moves `heroSpeed × crowd` in the command's direction, as today. A still or fallen player gets `crowd = 1`. The enemies it moves into are pushed out by `resolveCollisions` in the same tick (FR-003).
- **Sign test (review note 7)**: the classification is the sign of a dot product of exact values. An enemy at a corner counts when it lies in the half-plane ahead of the move; an enemy exactly beside the move (dot = 0) does not. No angles are used.
- **Never trapped**: enemies never move a hero (R2), so a hero with input moves exactly `heroSpeed × crowd ≥ 0.4 × heroSpeed > 0` every tick (US3-2). In the prototype, a hero walking through a 100-enemy crowd for 600 ticks moved on every tick.
- **Alternatives considered**: counting all touching enemies (a hero walking away from a crowd would be slowed, against the clarification); weighting by kind (Later).

## R6. Touching and the contact margin

- **Decision**: `CONTACT_MARGIN = 1`. `touches(hero, enemy)` is `|dx| ≤ reach + 1 && |dy| ≤ reach + 1`. `applyContactDamage` replaces its `overlaps` test with `touches`, keeping the `invulnerable` early return, Brick's armor and the `hurt` event. An enemy pressed against a hero sits exactly at `reach` and so touches it.
- **Evidence**: 3 to 7 enemies touched a still Dash or Brick at 3:00 in the prototype.

## R7. Pulse push in steps

- **Decision**: `firePulse` keeps its damage, defeat and direction rules. Survivors are collected with their unit push direction, and the push is applied in `PULSE_PUSH_STEPS = 4` steps. Each step moves every survivor `PULSE_PUSH / 4 = 8` units, which is no more than the smallest half (Chip 10), so a pushed enemy cannot jump over a neighbour. After each step, `resolveCollisions(state, 1)` runs one pass, enemies and then heroes. The enemies it runs into are pushed by the FR-001 rule, so the push propagates (FR-005), and no hero is moved.
- **Spec 003 SC-002 (review note 4)**: still holds. In the prototype, 0 of 1,623 pulsed survivors ended the pulse closer to Brick than they started. A survivor can stop short of 32 when it shares the push with a heavier neighbour. The existing assertion in `tests/core/pulse.test.ts` stays.
- **Alternatives considered**: a swept push (exact but more code); one pass after the full 32 (lets a Cube or Chip tunnel through a neighbour, as review note 4 says).

## R8. Test-mode counts

- **Decision**: `collisionStats(state)` (pure, read-only) returns, for each player in id order, `touching` (enemies with `touches`) and `overlapping` (enemies whose penetration `min(px, py)` exceeds `min(heroHalf, enemyHalf) / 4`). Both counts are 0 for a fallen player. It also returns the run's `overlapPairs`, the enemy pairs whose `min(px, py)` exceeds `min(halfA, halfB) / 4`; it uses the grid, and a unit test compares it with brute force. The function ignores `state.invulnerable`, so the snapshot is right under `?invulnerable=1` (review note 6). `crowdFactor` is `Player.crowd`. The debug API calls `collisionStats` only when `snapshot()` is called, never per frame.

## R9. Balance and earlier specs

- **Decision**: no balance number changes. Prototype no-input game over (spec 001 SC-003), in ticks, on seeds 12345, 1 and 2: Dash 7992, 2384, 2393; Brick 1725, 1899, 3141; Orbit 4809, 4753, 6923. All are below 10800. The existing test `tests/core/balance.test.ts` (all three heroes, seed 12345) is the guard. If it fails after implementation, the spec's escape hatch applies: raise contact damage per kind, not the cap.
- **Orbit comments (review note 5)**: `CHIP_HALF`, `SLAB_HALF` and the `SATELLITE_*` comment argue from "an enemy on Orbit's centre". They are rewritten to say that a crowd pressed against Orbit has its first ring at 15 + half (a Cube at 27, a Chip at 25, a Slab at 37), inside the Satellites' reach of 28 + 12 = 40, while later rings are mostly out of reach. The numbers do not change.

## R10. Prototype

A throwaway copy of the rules above (12 passes, 48-unit grid, 1-unit margin, 4 Pulse steps), driven through the real core's tick order, was run for all three heroes on several seeds and then deleted. It is evidence for R3, R5, R7 and R9, not code to copy.
