# Data Model: Weapon fusions

Extends the run state of specs 001 to 017 (`src/core/types.ts`). Everything is plain serializable data in the state hash (FR-008). Starting numbers below are tuned in the last slice (research.md R17).

## Kinds (`src/core/types.ts`, `src/core/items.ts`)

```ts
type FusedKind =
  | 'rivetstorm' | 'plateshock' | 'lodestar' | 'forkwire' | 'quakeblock'
  | 'scatterskim' | 'crosscut' | 'cinderpath' | 'entourage';
type SlotWeapon = WeaponKind | FusedKind;          // what a weapon slot holds
type ItemKind = WeaponKind | FusedKind | PassiveKind;
```

- `FUSED_KINDS`: the order above (the base weapons' `WEAPON_KINDS` order).
- `isFused(item)`, `baseWeapon(item: SlotWeapon): WeaponKind`, `fusedForm(weapon): FusedKind`, `isSlotWeapon(item)`.
- `topLevel(fused) = 1`.

## Fusion (`src/core/fusions.ts`)

| Field | Type | Notes |
|---|---|---|
| `weapon` | `WeaponKind` | base weapon |
| `partner` | `PassiveKind` | spec "Fusion table"; Fast Learner is no partner |
| `fused` | `FusedKind` | |

`PARTNERS` holds all nine weapon → partner pairs from slice 1; `partnerOf(item)` reads it (null for a passive). `FUSIONS` (grows per slice, research.md R3): bolt/tightSpring/rivetstorm, pulse/thickPlating/plateshock, satellites/gemPull/lodestar, hopwire/selfRepair/forkwire, stamper/sturdyFrame/quakeblock, skimmer/wideGrid/scatterskim, swath/hardEdge/crosscut, emberstep/quickStep/cinderpath, tagalong/spareParts/entourage.

- `readyFusions(build: Build): Fusion[]` — pure; the fusions whose weapon slot holds the base weapon at level 8 and whose partner is in `build.passives` at any level, in weapon slot order.
- `fuse(holder, fused)` — replaces the base weapon's slot at its index with a started slot of `fused` at level 1; false when the base is not held.

## Card (changed)

```ts
type Card =
  | { item: WeaponKind | PassiveKind; card: 'new' | 'level'; level: number }
  | { item: FusedKind; card: 'fusion'; level: 1 }
  | { item: 'breather'; card: 'fallback'; level: null };
```

Offer rule options: `drawCards(rng, eligible, { fusionFirst?: boolean })` (research.md R4); level-ups pass none.

## WeaponSlot (changed)

| Field | Change |
|---|---|
| `item` | `SlotWeapon` (was `WeaponKind`) |
| `level` | 1 for a fused form |
| `beats` | NEW `number`: Plateshock's pulses modulo `heavyEvery`; 0 for every other weapon |

## Entities (changed)

| Entity | New field | Default (base weapon) | Fused use |
|---|---|---|---|
| `Bolt` | `pierce: number` | 1 | Rivetstorm: row `pierce` (3); enemies it may still hit |
| `Bolt` | `hit: number[]` | `[]` | ids already hit, so a rivet hits each enemy once |
| `Bolt` | `rivet: boolean` (readonly) | false | true for a Rivetstorm rivet (look) |
| `HopwireStrike` | `from: number[]` | `[0, 1, …, n − 2]` (each hit from the point before) | Forkwire: index in `points` of the point each hit came from |
| `Tile` | `shard: boolean` | false | Scatterskim shard: flies straight, gone after `SKIMMER_REACH` |
| `TagalongVolley.shots[i]` | `splash: number[]` | `[]` | Entourage: ids hit by the splash, in id order |

## Fused rows (`FUSED_STATS` in `src/core/items.ts`)

Each row has its base weapon's row fields (starting at level 8's numbers) plus its own fields:

| Fused form | Base row (level 8) | Own fields (start) |
|---|---|---|
| rivetstorm | damage 6, ticks 15, count 9 (was 6) | `pierce: 3` |
| plateshock | half 66, damage 1.25, ticks 15 | `heavyEvery: 3`, `heavyFactor: 3` |
| lodestar | count 6, damage 1, speed 92, rehit 14 | `outerGap: 48` |
| forkwire | hits 16 (per-strike limit), damage 6, ticks 30, jump 96 | `forks: 2` |
| quakeblock | blocks 5, half 30, damage 4, ticks 54 | `wideHalf: 60`, `shock: 0.5` |
| scatterskim | tiles 4, damage 4.5, ticks 70, speed 9 | `shards: 3`, `spread: 315` |
| crosscut | damage 4.5, ticks 30, width 210 | `bars: 4` |
| cinderpath | damage 3, half 40, life 416 | `burnTicks: 13` |
| entourage | drones 3, damage 12, ticks 10, range 240 | `splashHalf: 36`, `splash: 0.5` |

Caps (`src/core/balance.ts`): `MAX_RIVETS_PER_SHOT = 11`, `MAX_FORKWIRE_HITS = 20`, `MAX_CROSSCUT_BARS = 6`, `MAX_ENTOURAGE_DRONES = 5`; `SPREAD_TURNS` gains 3 entries.

## Derived stats (`src/core/stats.ts`)

- Row accessors take `Pick<WeaponSlot, 'item' | 'level'>` and read `FUSED_STATS[item]` for a fused slot.
- `weaponSlot(p, weapon)` matches `baseWeapon(slot.item)`.
- New: `rivetsPerShot`, `rivetPierce`, `plateshockHeavy`, `lodestarOuterRing`, `forkwireForks`, `quakeWideHalf`, `quakeShock`, `scatterShards`, `crosscutBars`, `emberstepTicks(p, slot)` (reads `burnTicks` for Cinderpath), `entourageDrones`, `entourageSplashHalf`, `entourageSplash`.

## Offer and choice flow

1. End of a tick: `drawOffers` → `eligibleCards(build)` = level cards, fusion cards (`readyFusions`), NEW cards (no NEW for a weapon whose fused form is held) → `drawCards` (first card from level + fusion cards).
2. Decision step: the player's command carries `choice`; `applyChoices` records `upgrade`, `applyCard` → `fuse` for a fusion card.
3. Next tick: the fused form acts with its base module and its new behaviour.

## Visual keys (`src/assets/manifest.ts`)

Flat shapes, colors different from the base (final colors picked by the implementer, each ≥ 3 px):

| Fused form | Keys |
|---|---|
| rivetstorm | `weapon.rivet` (long white-hot orange bar) |
| plateshock | `weapon.plateshockArea`, `weapon.plateshockEdge` (steel blue, brighter on a heavy pulse) |
| lodestar | `weapon.lodestar` (magenta block), `weapon.lodestarTether` |
| forkwire | `weapon.forkwireLink` (violet) |
| quakeblock | `weapon.quakeShadow`, `weapon.quakeBlock` (dark stone), `weapon.quakeCrack` (wide square) |
| scatterskim | `weapon.scatterTile`, `weapon.scatterShard` (teal) |
| crosscut | `weapon.crosscutBar` (crimson) |
| cinderpath | `weapon.cinderTile` (blue-white) |
| entourage | `weapon.entourageDrone` (gold), `weapon.entourageTracer`, `weapon.entourageSplash` (ring) |

Icons: `icon.<fused>` → `{ kind: 'icon', frame: <base frame>, fused: true }` (gold 2 px frame inside 32 px). Card frame: `card.fusionFrame` (gold).

## Pause rows (`src/ui/pauseLayout.ts`)

`rows[i] = { item: ItemKind, partner: PassiveKind | null, partnerHeld: boolean }`, one per build list row in order; `partner` is the fusion partner of a weapon or fused form, null for a passive.
