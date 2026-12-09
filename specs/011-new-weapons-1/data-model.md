# Data model: Three new weapons (part 1)

Changes to `specs/009-build-slots/data-model.md`; everything else there holds. All state is plain serializable data inside `RunState` and therefore in the state hash (`JSON.stringify`).

## Kinds

`WeaponKind = 'bolt' | 'pulse' | 'satellites' | 'hopwire' | 'stamper' | 'skimmer'`. `WEAPON_KINDS` (`src/core/items.ts`) appends the new kinds in that order, one per weapon slice, which is the order of NEW cards in `eligibleCards`.

## Player

| Field | Type | Rule |
|---|---|---|
| `facing` (new, slice 3) | `{ x: number; y: number }` | Integer movement axes (−127..127) of the player's last command with a non-zero move; `{ x: 1, y: 0 }` at the start; never `{ 0, 0 }`. |

## WeaponSlot (new fields, slice 1)

| Field | Type | Used by | Rule |
|---|---|---|---|
| `strike` | `HopwireStrike \| null` | Hopwire | Last strike, kept until the next one; `null` for other weapons and before the first strike. |
| `blocks` | `FallingBlock[]` | Stamper | Falling blocks in drop order; empty for other weapons. |
| `tiles` | `Tile[]` | Skimmer | Tiles in flight in throw order; empty for other weapons; emptied when the holder falls. |

`timer` for Hopwire and Stamper counts like Bolt (waits at 0 without a target); for Skimmer like Pulse. A weapon given during a run (`giveItem`) starts with `timer` = its level's ticks between actions.

### HopwireStrike

`{ tick: number; points: { x: number; y: number }[] }`: the run tick of the strike; `points[0]` is the hero's centre, then each hit enemy's centre in hit order (2 to 15 points).

### FallingBlock

`{ x: number; y: number; landsIn: number }`: the mark (chosen enemy's centre at the drop) and ticks left, 24 at the drop, landing at 0.

### Tile

`{ x: number; y: number; dx: number; dy: number; travelled: number; back: boolean; age: number; hit: number[] }`: centre; unit direction of the outward flight; distance flown outward; whether it is flying back; ticks alive (removed at 180); ids of enemies hit on the current way (cleared when it turns back).

## Item tables (`src/core/items.ts`)

| Row type | Fields per level |
|---|---|
| `HopwireRow` | `hits`, `damage`, `ticks`, `jump` |
| `StamperRow` | `blocks`, `half`, `damage`, `ticks` |
| `SkimmerRow` | `tiles`, `damage`, `ticks`, `speed` |

Starting values are the spec's tables. New `StatKey`s for `levelAdditions` and card text: `hits`, `jump`, `blocks`, `impact`, `tiles`, `speed` (reusing `damage` and `ticks`).

## Constants (`src/core/balance.ts`)

`MAX_HOPWIRE_HITS = 14`, `MAX_STAMPER_BLOCKS = 8`, `MAX_SKIMMER_TILES = 8`, `STAMPER_FALL_TICKS = 24`, `SKIMMER_REACH = 180`, `SKIMMER_HALF = 10`, `SKIMMER_LIFE_TICKS = 180`. Drawing only (`src/render/`): `HOPWIRE_LINK_TICKS = 12`, `STAMPER_FLASH_TICKS`.

## Derived stats (`src/core/stats.ts`)

| Stat | Rule |
|---|---|
| `hopwireHits` | `min(14, row.hits + Spare Parts level)` |
| `hopwireDamage` | `row.damage × damageFactor` (Hard Edge) |
| `hopwireTicks` | `weaponTicks(p, row.ticks)` (Tight Spring, Orbit, floored once) |
| `hopwireJump` | `row.jump × areaFactor` (Wide Grid) |
| `stamperBlocks` | `min(8, row.blocks + Spare Parts level)` |
| `stamperHalf` | `row.half × areaFactor` |
| `stamperDamage` | `row.damage × damageFactor` |
| `stamperTicks` | `weaponTicks(p, row.ticks)`; the fall stays 24 |
| `skimmerTiles` | `min(8, row.tiles + Spare Parts level)` |
| `skimmerHalf` | `SKIMMER_HALF × areaFactor` |
| `skimmerDamage` | `row.damage × damageFactor` |
| `skimmerTicks` | `weaponTicks(p, row.ticks)` |
| `skimmerSpeed` | `row.speed` |

## Weapon summary (`weaponSummary`, snapshot `weapons`)

See [contracts/debug-api.md](./contracts/debug-api.md). Built from the slot and the derived stats; `cooldown` is the slot's `timer`.

## Visual keys (`src/assets/manifest.ts`)

`icon.hopwire`, `icon.stamper`, `icon.skimmer` (24 px), `weapon.hopwireLink` (line, ≥ 3 px), `weapon.stamperShadow` (faint square), `weapon.stamperBlock` (solid square), `effect.stamperImpact` (brief flash), `weapon.skimmerTile` (20 px square). Colors differ from heroes, enemies, gems and the existing weapons (`0xeef6ff`, `0xe5484d`/`0xff7a7e`, `0xfff1a8`).
