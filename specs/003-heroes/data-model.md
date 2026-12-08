# Data model: Heroes Brick and Orbit, passives and character select

Extends `specs/001-core-loop/data-model.md` and `specs/002-xp-levels/data-model.md`. All state stays plain serializable data in `RunState` (no classes, no engine objects), is covered by `hashState`, and arrays keep their stated order. Constants are in `src/core/balance.ts`, the hero table in `src/core/heroes.ts` (values in [research.md](./research.md)).

## New and changed types (`src/core/types.ts`)

### `HeroKind` (extended)

`'dash' | 'brick' | 'orbit'`. `HERO_KINDS` lists them in this order (the order of the select cards).

### `WeaponKind` (new)

`'bolt' | 'pulse' | 'satellites'`. Each hero starts with exactly one: Dash `bolt`, Brick `pulse`, Orbit `satellites` (`HERO_STATS[hero].weapon`; not stored on the player, since it follows from the hero).

### `UpgradeKind` / `UpgradeLevels` (extended)

Adds `'pulseSize' | 'pulseDamage' | 'satelliteCount' | 'satelliteSpeed'`. `UPGRADE_KINDS` order: `damage, cooldown, multishot, speed, vitality, reach, pulseSize, pulseDamage, satelliteCount, satelliteSpeed`; `UpgradeLevels` has all ten keys in that order for every hero (all 0 at the start). `UPGRADE_WEAPON: Record<UpgradeKind, WeaponKind | null>` marks general upgrades with `null`.

### `RunConfig` (changed)

| Field | Type | Rule |
|---|---|---|
| `seed` | unsigned 32-bit integer | unchanged |
| `heroes` | `readonly HeroKind[]` | replaces `playerCount`: one hero per player, player ids `0..heroes.length − 1` |
| `invulnerable` | boolean | unchanged (test mode) |

### `Player` (extended)

| Field | Type | Rule |
|---|---|---|
| `hero` | `HeroKind` | from the run setup; never changes during a run |
| `health` | number ≥ 0 | starts at `maxHealth(player)`; may hold binary fractions for Brick (armor, regeneration) |
| `cooldown` | integer ≥ 0 | ticks until the hero's timed weapon fires: Bolt (as before) or Pulse; unused by Satellites (stays 0) |
| `xp` | number ≥ 0 | as before; may hold halves for Orbit (×1.5 per gem) |
| `orbitAngle` | integer in `[0, 5040)` | Satellites: angle of satellite 0 in turn units; 0 at the start; unused (0) for other heroes |
| `rehits` | `{ cube: number; until: number }[]` | Satellites' re-hit memory, in insertion order; at most one entry per live Cube; empty for other heroes |

Derived (pure functions, no stored fields): `heroHalf`, `heroSpeed`, `maxHealth`, `pickupRadius` (research.md R1); `pulseHalf = 80 + 16 × pulseSize`, `pulseDamage = 1 + pulseDamage`; `satelliteCount = 2 + satelliteCount`, `satelliteSpeed = 84 + 14 × satelliteSpeed`, `rehitInterval = weaponTicks(player, 32)`; `xpPerGem = GEM_XP × (orbit ? 1.5 : 1)`; `contactFactor = brick ? 0.625 : 1`; `regenPerTick = brick ? 0.0625 : 0`. Satellite `i` of `count` sits at `(x, y) + SATELLITE_RING × turnCosSin(orbitAngle + i × 5040 / count)`.

### `Cube`, `Bolt`, `Gem`, `RunState`

Unchanged fields. A Cube pushed by Pulse simply has new `x, y` (its `px, py` keep the start-of-tick position, so the view draws the push over one tick).

## Tick order (`stepRun`)

Changes to spec 002's order are in bold.

0. Decision step (unchanged; the pool is filtered by the hero's weapon, rule below).
1. If `phase === 'over'`, return. Copy `x/y` to `px/py` for players, Cubes, Bolts and gems.
2. Move living players by their command at `heroSpeed(player)` (**per-hero base speed**).
3. Spawn (unchanged).
4. Move and recycle Cubes (unchanged; a Cube within one step still snaps onto its hero's centre).
5. Bolts: advance and hit (unchanged).
6. **Weapons**, per living player in id order, by the hero's weapon:
   - **Bolt**: as before, with the cooldown reset to `boltCooldown(player)` (which already applies `weaponTicks`, so the Orbit factor is applied once).
   - **Pulse**: decrement `cooldown` if above 0; at 0, fire: for each Cube in id order overlapping the square of half `pulseHalf` around the player, subtract `pulseDamage`; at 0 health remove it, count a kill, drop a gem; otherwise push it `PULSE_PUSH` (32) along the unit vector from the player to the Cube, or along `PUSH_FALLBACK[cube.id % 8]` when that vector is zero. Reset `cooldown = PULSE_COOLDOWN` (150).
   - **Satellites**: `orbitAngle = (orbitAngle + satelliteSpeed) % 5040`; prune `rehits` (drop entries with `until ≤ tick` or whose Cube no longer exists); then for each Cube in id order with no entry in `rehits` that overlaps any satellite (half `SATELLITE_HALF` 12 vs `CUBE_HALF` 12): subtract `SATELLITE_DAMAGE` (1); at 0 health remove, count, drop a gem; otherwise append `{ cube: id, until: tick + rehitInterval }`.
7. Contact damage: each living player loses `touching × CUBE_CONTACT_DAMAGE × contactFactor` (**armor**), with overlap at `heroHalf(player)` (**per-hero body**), floored at 0; skipped when `invulnerable`.
8. **Regeneration**: each player with `health > 0` and `regenPerTick > 0` gains it, clamped to `maxHealth(player)`.
9. Gems (unchanged rules; collection distance `GEM_SPEED + heroHalf(target) + GEM_HALF`; experience gained per gem `xpPerGem(target)`).
10. `tick += 1`; if no player is living, `phase = 'over'`.
11. Offers (unchanged).

**Drawing an offer** (changed): `pool` = kinds in `UPGRADE_KINDS` order whose level is below `UPGRADE_MAX_LEVEL` **and whose `UPGRADE_WEAPON` is `null` or the hero's weapon**; then as in spec 002.

## View-only state (not in the core)

- Select scene: highlighted hero index, the scene creation time (to ignore older key events), and the pointer id and card index of a press in progress.
- GameScene: the session's hero (from the scene's start data, reused by Restart), the game-over highlight (Restart or Change hero), and the visibility of each Pulse wave, derived from `PULSE_COOLDOWN − cooldown`. None of it is in the run state or the hash.
