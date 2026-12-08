# Data model: Experience gems, levels and upgrades

Extends `specs/001-core-loop/data-model.md`. All state stays plain serializable data in `RunState` (no classes, no engine objects), is covered by `hashState`, and new arrays are kept in id order. Constants are in `src/core/balance.ts` (values in [research.md](./research.md)).

## New and changed types (`src/core/types.ts`)

### `UpgradeKind`

`'damage' | 'cooldown' | 'multishot' | 'speed' | 'vitality' | 'reach'`. `UPGRADE_KINDS` lists them in this order; the order is part of the rules (pool order for the RNG draw, key order of `Player.upgrades`).

### `UpgradeLevels`

`{ damage: number; cooldown: number; multishot: number; speed: number; vitality: number; reach: number }`, each an integer in `[0, UPGRADE_MAX_LEVEL]` (5). Created with the keys in `UPGRADE_KINDS` order so `JSON.stringify` (and the hash) is stable.

### `Player` (extended)

| Field | Type | Rule |
|---|---|---|
| `level` | integer ≥ 1 | starts at 1 |
| `xp` | integer ≥ 0 | experience toward the next level; always `< xpToNext(level)` after a collection |
| `upgrades` | `UpgradeLevels` | all 0 at the start |
| `offersOwed` | integer ≥ 0 | levels gained whose offer has not been drawn yet |
| `offer` | `UpgradeKind[] \| null` | the pending offer: 1–3 different kinds, none at max level; `null` when no offer is shown |

`health` keeps its meaning; its maximum is now `maxHealth(player)` (no stored field). Derived stats (pure functions in `src/core/upgrades.ts`): `boltDamage = 1 + damage`, `boltCooldown = 45 − 6 × cooldown`, `boltsPerShot = 1 + multishot`, `heroSpeed = 2.5 + 0.25 × speed`, `maxHealth = 600 + 100 × vitality`, `pickupRadius = 64 + 24 × reach`; `xpToNext(level) = 5 + 4 × (level − 1)`.

### `Gem` (new)

| Field | Type | Rule |
|---|---|---|
| `id` | integer | from `RunState.nextId` |
| `x`, `y` | number | drop position: the dead Cube's position |
| `px`, `py` | number | position at the previous tick, for drawing |
| `target` | integer | id of the player it flies to, or `-1` while it waits |

Every gem is worth `GEM_XP` (1); the value is a constant, not a field, since all gems are equal (spec assumption).

### `RunState` (extended)

| Field | Type | Rule |
|---|---|---|
| `gems` | `Gem[]` | id order; length ≤ `GEM_CAP` (200); a drop beyond the cap removes `gems[0]` |

`invulnerable` (test mode only) now also means heroes collect no gems (research.md R8).

### `InputCommand` (extended)

| Field | Type | Rule |
|---|---|---|
| `choice` | integer, optional | index in the player's pending offer; ignored unless the player has an offer and `0 ≤ choice < offer.length` |

`EMPTY_COMMAND` stays `{ moveX: 0, moveY: 0 }` (no choice).

## Tick order (`stepRun`)

0. **Decision step**: if any player has an `offer`: for each player in id order with an offer and a valid `choice`, apply the upgrade (`upgrades[kind] += 1`; for `vitality`, also `health += 100` if the hero is alive, `health > 0`), set `offer = null`, and if `offersOwed > 0` draw the next offer at once (rule below). Then return: nothing else changes, `tick` included.
1. If `phase === 'over'`, return. Copy `x/y` to `px/py` for players, Cubes, Bolts and gems.
2. Move living players by their command at `heroSpeed(player)`.
3. Spawn (unchanged).
4. Move and recycle Cubes (unchanged).
5. Bolts: advance and hit as before, with damage `boltDamage(owner)`; a Cube that reaches 0 health is removed, counted, and **drops a gem** at its position (cap rule above).
6. Weapons: per living player, decrement cooldown; at 0, if a target exists, fire `boltsPerShot(player)` Bolts (research.md R4) and reset the cooldown to `boltCooldown(player)`.
7. Contact damage (unchanged).
8. **Gems** (skipped entirely when `invulnerable`): in id order, a gem whose target is not a living player gets `target = -1`; a gem with `target = -1` takes the nearest living player whose `pickupRadius` contains it (squared distance, ties lowest id). A gem with a target moves `GEM_SPEED` toward it, or, when its distance is at most `GEM_SPEED + GEM_COLLECT`, is removed and gives `GEM_XP` to that player. On each gain: `xp += GEM_XP`; while `xp >= xpToNext(level)`: `xp -= xpToNext(level)`, `level += 1`, `offersOwed += 1`.
9. `tick += 1`; if no player is living, `phase = 'over'`.
10. **Offers**: if `phase === 'running'`, for each player in id order with `offer === null` and `offersOwed > 0`, draw an offer.

**Drawing an offer**: `pool` = kinds in `UPGRADE_KINDS` order whose level is below `UPGRADE_MAX_LEVEL`. If `pool` is empty, `offersOwed = 0` and no offer. Otherwise repeat `min(3, pool.length)` times: `i = nextInt(rng, pool.length)`, append `pool[i]` to the offer and remove it from `pool`. Then `offersOwed -= 1`.

## View-only state (not in the core)

In `GameScene`: the time the current offer became ready for input (`offerShownAt`, scene time, or null), the highlighted card index, the pointer id and card index of a tap in progress, and the local player's choice waiting to be sent in the next decision step. None of it is in the run state or the hash.
