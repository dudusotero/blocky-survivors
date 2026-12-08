# Data model: Enemy variety, growing waves, a run timer and a results screen

Extends `specs/001-core-loop/data-model.md`, `specs/002-xp-levels/data-model.md` and `specs/003-heroes/data-model.md`. All run state stays plain serializable data in `RunState`, covered by `hashState`; arrays keep their stated order. Values are in [research.md](./research.md).

## New and changed types (`src/core/types.ts`)

### `EnemyKind` (new)

`'cube' | 'chip' | 'slab'`. `ENEMY_KINDS` in `src/core/enemies.ts` lists them in this order (the order of the schedule weights and of `enemiesByKind`).

### `Enemy` (was `Cube`)

| Field | Type | Rule |
|---|---|---|
| `id` | integer | from `state.nextId`, unchanged rule |
| `kind` | `EnemyKind` | new; set at spawn, never changes (recycling keeps it) |
| `x`, `y`, `px`, `py` | number | unchanged |
| `health` | number | starts at `ENEMY_STATS[kind].health` |

Derived from the kind (not stored): `half`, `speed`, `contactDamage` (`ENEMY_STATS[kind]`, research.md R1).

### `Rehit` (changed)

`{ enemy: number; until: number }`: the field `cube` becomes `enemy` (an enemy id of any kind).

### `RunState` (changed)

| Field | Change |
|---|---|
| `cubes: Cube[]` | becomes `enemies: Enemy[]`, ordered by id, never longer than `ENEMY_CAP` (100, all kinds together) |
| `nextSpawnTick` | unchanged field; now set from the wave entry in force |

No wave index and no cap are stored (review note c): the entry in force is `waveAt(tick)`, and the cap is the constant `ENEMY_CAP`.

## Constants and tables

- `src/core/enemies.ts`: `ENEMY_KINDS`, `ENEMY_STATS: Record<EnemyKind, { half, speed, health, contactDamage }>` built from `balance.ts` constants (`CUBE_*` kept, new `CHIP_*` and `SLAB_*`).
- `src/core/waves.ts`: `WAVE_TICKS` (3600), `WAVES: readonly { interval: number; group: number; weights: Record<EnemyKind, number> }[]` (ten entries, research.md R3), `waveAt(tick)` returning `WAVES[min(floor(tick / WAVE_TICKS), WAVES.length − 1)]`, and `drawKind(rng, weights)`.
- `src/core/balance.ts`: `CUBE_CAP` renamed `ENEMY_CAP` (100); `SPAWN_INTERVAL_START`, `SPAWN_INTERVAL_MIN`, `SPAWN_RAMP_TICKS` removed; `SPAWN_FIRST_TICK` (30) kept.

## Tick order (`stepRun`)

Only steps 3 to 7 change, and only in what they read; the order is as in spec 003.

3. **Spawn**: if `tick ≥ nextSpawnTick` and `enemies.length < ENEMY_CAP`: with `wave = waveAt(tick)`, repeat `wave.group` times while `enemies.length < ENEMY_CAP`: draw the kind (`nextInt(sum of weights)`, walked over `ENEMY_KINDS`), then the spawn point (anchor player, then perimeter, as before); push `{ id: nextId++, kind, x, y, px: x, py: y, health }`. Then `nextSpawnTick = tick + wave.interval`. With no living player nothing is drawn (as before).
4. **Move and recycle**: each enemy walks `ENEMY_STATS[kind].speed` toward the nearest living player, snapping onto its centre when within one step; recycling unchanged (keeps id, kind, health).
5. **Bolts**: hit the first enemy by id overlapping at the enemy's half.
6. **Weapons**: Pulse and Satellites overlap at the enemy's half; push and re-hit rules unchanged for every kind.
7. **Contact damage**: each living player loses the sum over touching enemies (overlap at the hero's half and the enemy's half) of `ENEMY_STATS[kind].contactDamage × contactFactor`, floored at 0; skipped when invulnerable.

A defeated enemy of any kind is removed by `defeatEnemy`: `kills += 1` and one gem dropped where it stood.

## Outside the core

### Best times (`src/save/bestTimes.ts`)

`BestTimes = Partial<Record<HeroKind, number>>`, whole seconds. Stored as `JSON.stringify(best)` under `localStorage['blocky-survivors.best']`; nothing else is saved.

| Rule | Detail |
|---|---|
| Parse | `parseBestTimes(raw)`: keeps entries with a `HeroKind` key and a non-negative safe integer value; everything else is dropped (counts as no best) |
| Record | `recordRun(best, hero, seconds)`: `isNew` when `best[hero]` is missing or `seconds > best[hero]`; then `best[hero] = seconds`; other heroes untouched |
| Store | `createBestTimeStore(storage)`: in-memory copy; reads and writes try storage inside `try/catch` and fall back to the copy without logging |

### Results (view state of `GameScene`)

`{ hero, seconds, level, kills, best, isNew }`, computed once on the first frame of the results screen from the run state and the store; not in the run state or the hash. `seconds = floor(tick / 60)`, the same value `formatTime(tick)` shows.

### Layout helper (`src/ui/resultsLayout.ts`)

`resultsLayout(width, height, buttonWidth)` returns the heading centre, the five row positions (label left x, value right x, y) and the two button rects (`CardRect`), stacked or side by side.

## Test mode

`RunSnapshot.enemiesByKind: { cube: number; chip: number; slab: number }` (new); `enemies` is the total, `kills` counts every kind (contracts/debug-api.md).

## Tests by rule

| Rule | Test |
|---|---|
| Kind numbers (R1) | Chip faster and Slab slower than a Cube over equal ticks; Chip falls to one Bolt, Slab survives five; contact damage per kind; Slab overlaps a hero from farther away |
| Chip on Orbit's centre (R1) | a Chip on Orbit's centre is hit within one turn at every Swift Orbit level and satellite count |
| Earlier Cube rules (R2 table) | each weapon kills a Chip and drops a gem; Pulse pushes a Slab away; Satellites do not re-hit a Slab within the interval |
| Schedule (R3) | Cubes only before 1:00; `group / interval` grows each minute; last entry applies after 10:00 |
| Cap (R3, SC-002) | a 20-minute invulnerable run never has more than `ENEMY_CAP` enemies |
| SC-001 (unit part) | an invulnerable run without input has a Chip alive before 2:00, a Slab before 3:00, more enemies at 3:00 than at 1:00 |
| Balance (spec 001 SC-003) | every hero without input reaches game over before 3:00 |
| Determinism (SC-006) | same seed and commands give the same hash after every tick over 3 minutes |
| Best times (R6) | parse, record and store rules above, including blocked storage |
| Layout (R5, note b) | results fit and do not overlap at 1280×720, 390×844, 844×390 |
