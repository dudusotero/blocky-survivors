# Data Model: Harder runs

No field is added to the run state, the commands or the wire. The growth is computed from two values the state already has, the tick and the players' health; only a regular enemy's existing `health` carries it.

## Growth (core)

`src/core/growth.ts`, a leaf module of pure functions over one table in `src/core/balance.ts`.

### The table: `GROWTH_BY_LIVING`

One row per number of living heroes, index `living - 1`. It is the only place these numbers exist, so a change of tuning is a change of data only: no function, and no test except the solo row's, names them.

| Living heroes | `startTick` | Run time | `healthFactor` (g) | Status |
|---|---|---|---|---|
| 1 | 36000 | 10:00 | 1 | fixed: measured on the real lab (SC-001 to SC-003) |
| 2 | 18000 | 5:00 | 1 | final: the starting value from the spec, which passes SC-004 unchanged (T019) |
| 3 | 18000 | 5:00 | 3 | final: found by T020, by the owner's decision of 2026-12-12 (the spec's starting value was 4:00 and 2) |
| 4 | 18000 | 5:00 | 6 | final: found by T020, by the owner's decision of 2026-12-12 (the spec's starting value was 4:00 and 4) |

Rules of a row, for every tuning: `startTick` is a whole number of ticks, at least 14400 (4:00) for rows 2 to 4; `healthFactor` is a whole number, at least 1; from one row to the next `startTick` never rises and `healthFactor` never falls, so one more living hero never makes the growth weaker (FR-003). The table holds the final numbers; the spec keeps its starting values.

### Computed values

`living` is the number of players with `health > 0`. For more than four living heroes the last row applies (the core sets no limit on players). With no living hero both multipliers are 1.

| Function | Value |
|---|---|
| `growthMinute(tick, living)` = m | 0 while `tick < startTick`; else `floor((tick - startTick) / WAVE_TICKS) + 1` |
| `healthGrowth(tick, living)` | `1 + healthFactor × (m + m × m)` |
| `contactGrowth(tick, living)` | `1 + m` |

Both multipliers are exactly 1 before the start, so every product before it is bit for bit today's. All values are whole numbers far below 2^53 for any run length.

### Where they apply

| Place | Reads | Writes |
|---|---|---|
| `spawnEnemies` (`src/core/spawn.ts`) | `state.tick` and the `living` list the step already makes at its start | the new enemy's `health` = kind's health × `healthGrowth` |
| `applyContactDamage` (`src/core/combat.ts`) | `state.tick` and the living heroes counted once, before the loop over the players | each touching enemy's damage = kind's contact damage × `contactGrowth` × the hero's contact factor |

Unchanged: `recycleEnemies` (an enemy keeps its health), `ENEMY_STATS`, a boss's health at arrival, `ATTACK_DAMAGE`, `ATTACK_ENEMY_DAMAGE`, `BURN_DAMAGE`, `BURN_ENEMY_DAMAGE`, the spawn interval and `ENEMY_CAP`.

## Lab

### `LabOptions` (`lab/report.ts`)

Gains `players`: whole number 1 to 4, default 1 (`--players`).

### `Job` (`lab/main.ts`)

Gains `players`: 1 for a solo run, n for a room. With `--players 1` the jobs are today's. With n of 2 or more the solo jobs come first, then the room jobs, each by hero in option order and seed ascending.

### `RoomRow` (`lab/play.ts`)

What `roomOne` returns for one room.

| Field | Meaning |
|---|---|
| `hero`, `seed` | the room's hero kind and seed |
| `players` | n |
| `ticks`, `capped` | as in `RunRow`: the run's length, and whether the cap ended it |
| `level` | the highest level among its players at the end |
| `revives` | `revive` events in the run |

### `HeroSummary` (`lab/report.ts`)

Gains `early` (runs with `ticks` under 10800) and `bandShare` (the percentage of runs that reach the lower of the cap and 10:00). A run counts for `bandShare` when it is `capped` or its `ticks` is above 36000: a run that ends in the very step that reaches 10:00 does not count, as it does not count as capped in a 10 minute report.
