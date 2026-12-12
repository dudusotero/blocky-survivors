# Research: Harder runs

Measured on main at a5ca5b8 with a throwaway prototype of the whole design (growth, rooms, the bot as [contracts/lab-cli.md](./contracts/lab-cli.md) pins it), seeds 1-20, cap 20, random picks. It is not committed. Its solo numbers are exactly the spec's: medians 11.22, 11.20 and 9.32, 0, 0 and 2 runs at the cap, 6, 5 and 7 ended before 3:00. If the build follows the contract it should print the same room numbers; the real lab decides where they differ.

| Median time (min) | Solo | Two | Three | Four |
|---|---|---|---|---|
| Dash | 11.22 | 7.49 | 6.15 | 6.18 |
| Brick | 11.20 | 7.56 | 6.95 | 6.38 |
| Orbit | 9.32 | 8.67 | 7.90 | 6.88 |

## R1. One table for the growth

**Decision**: `GROWTH_BY_LIVING` in `src/core/balance.ts`, one row per number of living heroes with its start and g, read only by `src/core/growth.ts`. The last row serves more than four.

**Rationale**: the co-op rows are tuned last and one of them after an owner decision, so a change must be data only. The functions take the tick and the number of living heroes, not the state, so a test calls them directly.

**Alternatives considered**: numbers on each wave entry (the start depends on the living, not only on the minute); a multiplier stored in the state (a new field would change every hash, and it can be computed).

## R2. When the living are counted

**Decision**: the spawn step uses the `living` list it already makes at its start; the contact damage step counts once before its loop over the players. `state.tick` is the tick at the start of the step, so m is 1 in the step that starts at tick 36000.

**Rationale**: counting inside the loop would let the first player's fall change the damage of the second in the same tick, and make the result depend on player order. Spawning already works this way for its interval.

## R3. Boss attacks and burning paths keep their numbers

**Decision**: `ATTACK_ENEMY_DAMAGE` (20) and `BURN_ENEMY_DAMAGE` (2 per tick, 150 ticks) stay, and so do their damage to heroes (120 and 2 per tick). `src/core/bosses.ts` does not change.

**Consequence**: specs 019 and 024 say that an attack or a burning path defeats the regular enemies in it, because their health is at most 6. Once the growth has started, tougher enemies can survive: alone, a Slab that appears at 11:00 has 42 health and a Cube at 12:00 has 26. The lab numbers already include this. A boss's body does deal grown contact damage (FR-001).

**Alternatives considered**: scaling the attacks with the growth, to keep the old sentences true. It would be a new rule that makes late bosses clear the field, and it would move the measured targets.

## R4. The bot in a room, pinned

**Decision**: player `id` draws its picks from `(pickSeed(seed) + id × 0x9e3779b9) >>> 0`, and a reviving bot stands still as soon as its centre is within `REVIVE_RADIUS` of the down hero's.

**Rationale**: the spec fixes neither, and the review measured medians from 9.14 to 9.93 for two Orbits over six readings. Id 0 keeps the solo bot's draws. The offset is a fixed odd constant, so no two players of a room share a generator and seeds 1-20 do not overlap. Standing at the radius is what revives in the core and keeps the bot as far from the crowd around its friend as the rule allows. Both were chosen before the numbers were seen.

**How much it matters**: two Orbits have a median of 8.67 with this bot and 8.48 when it walks on to the centre.

**Alternatives considered**: one generator shared by all players (a pick of one would change the other's); walking on to the centre (crosses the crowd for nothing).

## R5. Rooms beside the solo run

**Decision**: `roomOne` is its own function in `lab/play.ts` and `runOne` is not touched. A rooms report plays the solo jobs with `runOne` too.

**Rationale**: `runOne` measures kills, damage and bosses of one hero, and a rooms report prints none of that. The solo rows, which every target rests on, cannot move. The step loop is a few lines.

**Alternatives considered**: `runOne` for n players, with boss and damage fields that mean player 1 only.

## R6. Two living heroes

**Decision**: check SC-004 on the finished lab and change nothing if it passes. If it misses, try in this order and stop at the first that passes for all three heroes: g = 2 at 5:00; then a start at 4:30 with g = 2; then g = 3 at 5:00. The limits of FR-007 and of data-model.md's table hold throughout.

**Rationale**: FR-007 allows a change only on a miss. g = 2 gives 6.62 (Dash), 6.64 (Brick) and 7.16 (Orbit), all passing with a wide margin; the review measured 6.43, 7.13 and 7.23. Raising row 2 to g = 2 also needs row 3 at g 2 or more, which its starting value meets.

## R7. Three and four living heroes: the search

**Decision** (the owner, 2026-12-12): look for a gentler set, 45 minutes at most, and keep the starting numbers if there is none.

**What is accepted**: for each room size, all three room medians at most the same hero's solo median (the `Rooms` line says PASS) and all three longer than with the starting rows in T018's reports; the four-bot medians also longer than the review's 5.90, 6.27 and 7.22. The two rows are judged one after the other, so a gentler row 3 can be kept while row 4 stays, and the reverse.

**Method**:

1. Row 3 first: rooms of three play with rows 1 to 3 only. Then row 4, with the final row 3.
2. Go from the gentlest candidate to the harshest, so the first accepted one is the gentlest tried, unless the table below already gives an accepted set. The rules between rows bound the candidates: a start from the row before's (5:00) down to 4:00, in steps of 30 s, and g at least the row before's.
3. Orbit decides: its solo median is the lowest (9.32) and its rooms last longest. Try each candidate with `--heroes orbit` first and run all heroes only when Orbit passes. Skip a candidate that is at least as gentle in both numbers as one that failed.

**Where to begin**, from the prototype (Orbit rooms, row 2 at its starting value):

| Living heroes | Start | g | Orbit's median | Against solo 9.32 |
|---|---|---|---|---|
| 3 | 5:00 | 1 | 17.27 | above |
| 3 | 5:00 | 2 | 11.38 | above |
| 3 | 4:30 | 1 | 18.03 | above |
| 3 | 4:30 | 2 | 9.14 | passes, narrowly |
| 4 (row 3 at 4:30, g 2) | 4:30 | 3 | 13.45 | above |
| 4 (row 3 at 4:30, g 2) | 4:30 | 5 | 8.49 | passes |

With row 3 at 4:30 and g 2 and row 4 at 4:30 and g 5, every hero passes and every room is longer than with the starting rows: three bots 6.95 (Dash), 7.24 (Brick) and 9.14 (Orbit); four bots 6.69, 6.82 and 8.49. So the search is expected to succeed. Begin with that set on the real lab; if it is accepted, use the time left only for the candidates between it and the failed ones: g = 3 at 5:00 for three heroes, which fixes row 3, then g = 4 at 4:30 for four. Keep the accepted set with the longest lowest median of its room size. If T019 changed row 2, these numbers no longer hold and the search starts from step 1.

Enemies that live longer fill the arena, so a long Orbit room takes the lab several minutes; `--heroes orbit` matters for the time box.
