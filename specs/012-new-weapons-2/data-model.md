# Data model: Three more weapons (part 2)

Changes to `specs/009-build-slots/data-model.md` and `specs/011-new-weapons-1/data-model.md`; everything else there holds. All state is plain serializable data inside `RunState` and therefore in the state hash (`JSON.stringify`).

## Kinds

`WeaponKind = 'bolt' | 'pulse' | 'satellites' | 'hopwire' | 'stamper' | 'skimmer' | 'swath' | 'emberstep' | 'tagalong'`. `WEAPON_KINDS` (`src/core/items.ts`) appends the new kinds in that order, one per weapon slice, which is the order of NEW cards in `eligibleCards`.

## WeaponSlot (new fields, slice 1)

| Field | Type | Used by | Rule |
|---|---|---|---|
| `swipe` | `SwathSwipe \| null` | Swath | Last swipe, kept until the next one; `null` for other weapons and before the first swipe. |
| `embers` | `EmberTile[]` | Emberstep | Live floor tiles, oldest first, at most 100; empty for other weapons; emptied when the holder falls. |
| `volley` | `TagalongVolley \| null` | Tagalong | Last volley, kept until the next one; `null` for other weapons and before the first volley. |

`timer`: Swath's ticks to the next swipe and Emberstep's ticks to the next burn count like Pulse (act at 0 and reset); Tagalong's counts like Bolt (waits at 0 without a candidate). A new weapon given during a run starts with `timer` at its level's ticks.

### SwathSwipe

`{ tick: number; directions: { x: number; y: number }[]; hits: number[] }`: the run tick of the swipe; one unit vector per bar (1 to 3), the first along the facing; the ids of the enemies it hit, in id order (each once).

### EmberTile

`{ x: number; y: number; half: number; left: number }`: centre (the holder's centre when laid); half side at laying (level and Wide Grid); ticks it still lives (its lifetime at laying, removed at 0).

### TagalongVolley

`{ tick: number; shots: { drone: number; target: { id: number; kind: EnemyKind; health: number; x: number; y: number } }[] }`: the run tick; one shot per drone that had a candidate, in drone order; `drone` the drone's index; the target's id, kind, health just before the shot and centre at the shot.

## Item tables (`src/core/items.ts`)

| Row type | Fields per level |
|---|---|
| `SwathRow` | `damage`, `ticks`, `width` |
| `EmberstepRow` | `damage`, `half`, `life` |
| `TagalongRow` | `drones`, `damage`, `ticks`, `range` |

Starting values are the spec's tables; each slice tunes its own table (research.md R12). New `StatKey`s for `levelAdditions`, `WEAPON_STAT_ORDER` and card text: `swathDamage`, `swathTicks`, `swathWidth`; `emberstepDamage`, `emberstepHalf`, `emberstepLife`; `tagalongDrones`, `tagalongDamage`, `tagalongTicks`, `tagalongRange`.

## Constants (`src/core/balance.ts`)

`SWATH_REACH = 80`, `MAX_SWATH_SWIPES = 3`, `EMBERSTEP_BURN_TICKS = 20`, `MAX_EMBER_TILES = 100`, `TAGALONG_DRONE_RADIUS = 40`, `MAX_TAGALONG_DRONES = 4`. Drawing only (`src/render/`): `SWATH_BAR_TICKS = 10`, `TAGALONG_TRACER_TICKS = 8`, `EMBER_GLOW_TICKS = 4`.

## Derived stats (`src/core/stats.ts`)

| Stat | Rule |
|---|---|
| `swathSwipes` | `min(3, 1 + Spare Parts level)` |
| `swathDamage` | `row.damage × damageFactor` (Hard Edge) |
| `swathTicks` | `weaponTicks(p, row.ticks)` (Tight Spring, Orbit, floored once) |
| `swathReach` | `SWATH_REACH × areaFactor` (Wide Grid) |
| `swathWidth` | `row.width × areaFactor` |
| `emberstepDamage` | `row.damage × damageFactor` |
| `emberstepTicks` | `weaponTicks(p, EMBERSTEP_BURN_TICKS)` |
| `emberstepHalf` | `row.half × areaFactor` |
| `emberstepLife` | `floor(row.life × (2 + Spare Parts level) / 2)` |
| `tagalongDrones` | `min(4, row.drones + Spare Parts level)` |
| `tagalongDamage` | `row.damage × damageFactor` |
| `tagalongTicks` | `weaponTicks(p, row.ticks)` |
| `tagalongRange` | `row.range × areaFactor` |
| `tagalongSpots` | drone centres: holder centre + 40 × `(0, −1)` turned by `turnCosSin(i × TURN / n)` |

## Weapon summary (`weaponSummary`, snapshot `weapons`)

See [contracts/debug-api.md](./contracts/debug-api.md). Built from the slot and the derived stats; `cooldown` is the slot's `timer`.

## Visual keys (`src/assets/manifest.ts`)

`icon.swath`, `icon.emberstep`, `icon.tagalong` (24 px), `weapon.swathBar` (flat rectangle, sized and turned per bar), `weapon.emberTile` (translucent square of the tile's size, under enemies, brighter for 4 ticks after a burn), `weapon.tagalongDrone` (12 px cube), `weapon.tagalongTracer` (line, ≥ 3 px). Colors differ from heroes, enemies, gems and the six earlier weapons.
