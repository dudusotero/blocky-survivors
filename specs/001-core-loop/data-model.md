# Data Model: Core loop as Dash

All core state is plain serializable data (no classes, no Phaser objects), defined in `src/core/types.ts`. Units: world units (1 unit = 1 px at camera zoom 1) and ticks (60 per second).

## RunConfig

| Field | Type | Rule |
|---|---|---|
| `seed` | number | unsigned 32-bit |
| `playerCount` | number | 1 in this feature |
| `invulnerable` | boolean | test mode only (`?debug=1&invulnerable=1`); heroes take no contact damage |

## RunState

| Field | Type | Rule |
|---|---|---|
| `tick` | number | starts at 0, +1 per `stepRun` while `phase === 'running'` |
| `phase` | `'running' \| 'over'` | `over` when every player's health is 0; then `stepRun` is a no-op |
| `seed` | number | from config |
| `invulnerable` | boolean | from config |
| `rng` | `Rng` | `{ state }` from `src/core/rng.ts` |
| `nextId` | number | entity id counter, starts at 1 |
| `nextSpawnTick` | number | tick of the next spawn attempt |
| `players` | `Player[]` | ordered by id |
| `cubes` | `Cube[]` | ordered by id, length ≤ `CUBE_CAP` |
| `bolts` | `Bolt[]` | ordered by id |
| `kills` | number | Cubes killed this run |

## Player

| Field | Type | Rule |
|---|---|---|
| `id` | number | small integer, 0..playerCount-1 |
| `hero` | `'dash'` | |
| `x`, `y`, `px`, `py` | number | current and previous-tick position; spawn at (0, 0) |
| `health` | number | `HERO_MAX_HEALTH` → 0; a player at 0 is not living and does not move or fire |
| `cooldown` | number | ticks until Bolt may fire; stays at 0 while no target |

## Cube

| Field | Type | Rule |
|---|---|---|
| `id` | number | from `nextId` |
| `x`, `y`, `px`, `py` | number | spawned on the perimeter of the spawn square around a random living player |
| `health` | number | `CUBE_HEALTH`; removed and `kills + 1` at 0 |

Each tick moves `CUBE_SPEED` toward the nearest living player (ties → lowest player id). Cubes may overlap.

## Bolt

| Field | Type | Rule |
|---|---|---|
| `id` | number | from `nextId` |
| `owner` | number | player id (its target square bounds the Bolt) |
| `x`, `y`, `px`, `py` | number | starts at the owner's position |
| `dx`, `dy` | number | unit direction toward the target at fire time |
| `travelled` | number | removed at `BOLT_RANGE` |

## InputCommand

`{ moveX: number; moveY: number }`, integers in `[-127, 127]`; `stepRun` takes one per player, indexed by player id. `EMPTY_COMMAND = { moveX: 0, moveY: 0 }`.

## Tick order (`stepRun`)

1. If `phase === 'over'`, return. Copy `x/y` to `px/py` for all entities.
2. Move living players by their command.
3. Spawn: if `tick >= nextSpawnTick` and fewer than `CUBE_CAP` Cubes, add one and schedule the next; at the cap, the spawn waits (retried each tick).
4. Move Cubes toward the nearest living player.
   Then recycle: in list order (ascending id), a Cube farther than `RECYCLE_DISTANCE` (1400) from every living player moves to a fresh point on the spawn-square perimeter, drawn as for a spawn (RNG: player index, then the point along the perimeter); it keeps its id and health, and `px/py` are set to the new position.
5. Bolts: advance, remove if out of range or outside the owner's target square, otherwise hit the first overlapping Cube (lowest id), damage it, remove the Bolt; dead Cubes are removed and counted.
6. Weapons: per living player, decrement cooldown; at 0, if a target exists in its target square, fire and reset to `BOLT_COOLDOWN`.
7. Contact: each living player loses `CUBE_CONTACT_DAMAGE` per overlapping Cube (unless `invulnerable`), floored at 0.
8. `tick += 1`; if no player is living, `phase = 'over'`.

## View-only state (not in the core)

`GameScene` holds: `paused` (boolean), the fixed-step accumulator, the touch-seen flag, the game-over input delay, and object pools. The debug snapshot's `phase` is `'over'` once the run has ended, even while `paused` is true; otherwise it is `'paused'` when `paused` is true and `'running'` when not.
