# Data model: Build slots

Core state stays plain serializable data (constitution III); every field below is part of `hashState`. Types live in `src/core/types.ts`, tables in `src/core/items.ts` and `src/core/balance.ts`, derived stats in `src/core/stats.ts`. Decisions are in [research.md](./research.md).

## Items

```ts
type WeaponKind = 'bolt' | 'pulse' | 'satellites';
type PassiveKind =
  | 'hardEdge' | 'tightSpring' | 'wideGrid' | 'spareParts' | 'quickStep'
  | 'sturdyFrame' | 'gemPull' | 'thickPlating' | 'selfRepair' | 'fastLearner';
type ItemKind = WeaponKind | PassiveKind;
```

- `WEAPON_KINDS` and `PASSIVE_KINDS` fix the canonical order (the order above).
- Top level: every weapon 8; every passive 5 except Spare Parts 2 (`topLevel(item)`).
- `WEAPON_LEVELS` (8 absolute rows per weapon; spec tables, Satellites from research.md R6):
  - Bolt row `{ damage, ticks, count }`; Pulse row `{ half, damage, ticks }` (ticks 15 at every level); Satellites row `{ count, damage, speed, rehit }`.
- `PASSIVE_STATS[passive] = { top, step }`: Hard Edge 0.17, Tight Spring 0.08, Wide Grid 0.08, Spare Parts 1 (Pulse echo 0.20), Quick Step 0.20 units per tick, Sturdy Frame 20, Gem Pull 24, Thick Plating 0.02, Self Repair 0.002 health per tick (0.12 per second), Fast Learner 0.08 (tuned values, slice 4; `src/core/items.ts` is the source).
- `BREATHER_HEAL = 0.05` (share of maximum health).
- `levelAdditions(item, level): { stat: StatKey; amount: number }[]` — level `level − 1` → `level` changes, for card text (R2).

## Build (per player)

```ts
interface WeaponSlot {
  readonly item: WeaponKind;
  level: number;          // 1..8
  timer: number;          // Bolt: ticks until it may fire (waits at 0 without a target); Pulse: ticks until the next pulse
  angle: number;          // Satellites: angle of satellite 0 in turn units [0, TURN); 0 otherwise
  rehits: Rehit[];        // Satellites: re-hit memory (insertion order); [] otherwise
}
interface PassiveSlot {
  readonly item: PassiveKind;
  level: number;          // 1..top
}
interface Build {
  weapons: WeaponSlot[];  // filled slots only, slot order, length ≤ WEAPON_SLOTS (6)
  passives: PassiveSlot[];// filled slots only, slot order, length ≤ PASSIVE_SLOTS (6)
}
```

Validation: each item at most once in a build; items never leave it; a NEW item is pushed at level 1 (first free slot); a level card raises the level by 1, never past `topLevel`.

## Player (changed fields)

```ts
interface Player {
  // … id, hero, position, crowd, health, level, xp, offersOwed unchanged …
  build: Build;           // replaces cooldown, orbitAngle, rehits and upgrades
  offer: Card[] | null;   // 1..3 cards, or null when no offer is pending
}
```

- `Player.build`: created by `createRun` with `weapons = [hero's weapon at level 1]`, `passives = []`, then `RunConfig.startItems` applied (R8); never loses an item during the run.
- `Player.offer`: 1 to 3 different cards (see Card and offer); null while none is shown.

## Card and offer

```ts
type Card =
  | { readonly item: ItemKind; readonly card: 'new'; readonly level: 1 }
  | { readonly item: ItemKind; readonly card: 'level'; readonly level: number } // the level it leads to, 2..top
  | { readonly item: 'breather'; readonly card: 'fallback'; readonly level: null };
```

- `offer`: 1 to 3 different cards, or null. Drawn at the end of a tick for each player with an owed offer and none pending (unchanged timing, spec 002); the rule is research.md R5.
- Choice (input command `choice` = card index) applies the card and draws the next owed offer at once (unchanged decision step); records one `upgrade` event.

## Run config

```ts
interface RunConfig {
  readonly seed: number;
  readonly heroes: readonly HeroKind[];
  readonly invulnerable: boolean;
  /** Test mode and bench only: items given to every player at the start, after the hero's weapon. */
  readonly startItems: readonly { readonly item: ItemKind; readonly level: number }[];
}
```

## Derived stats (`src/core/stats.ts`)

All take a player (hero + build). `L(item)` is the item's level, 0 when absent. Percent passives add per level; sources multiply (R3).

| Function | Value |
|---|---|
| `damageFactor(p)` | `1 + 0.10 × L(hardEdge)` |
| `timerPercent(p)` | `100 − 6 × L(tightSpring)` |
| `areaFactor(p)` | `1 + 0.08 × L(wideGrid)` |
| `weaponTicks(p, base)` | `floor(base × timerPercent × heroPercent / 10000)`, `heroPercent` 75 for Orbit else 100 |
| `boltDamage(p, slot)` | `row.damage × damageFactor` |
| `boltTicks(p, slot)` | `weaponTicks(p, row.ticks)` |
| `boltsPerShot(p, slot)` | `row.count + L(spareParts)` (≤ 8) |
| `boltHalf(p)` | `BOLT_HALF × areaFactor` |
| `pulseHalf(p, slot)` | `row.half × areaFactor` |
| `pulseDamage(p, slot)` | `row.damage × damageFactor × (1 + 0.20 × L(spareParts))` |
| `pulseTicks(p, slot)` | `max(PULSE_MIN_TICKS = 7, weaponTicks(p, row.ticks))` |
| `satelliteCount(p, slot)` | `row.count + L(spareParts)` (≤ 8) |
| `satelliteDamage(p, slot)` | `row.damage × damageFactor` |
| `satelliteSpeed(p, slot)` | `row.speed` |
| `rehitTicks(p, slot)` | `weaponTicks(p, row.rehit)` |
| `satelliteRing(p)` | `(45 + hero half) × areaFactor` (Dash 57, Brick 65, Orbit 60 at Wide Grid 0) |
| `heroSpeed(p)` | hero speed `+ PASSIVE_STATS.quickStep.step × L(quickStep)` (0.20 after tuning) |
| `maxHealth(p)` | hero health `+ PASSIVE_STATS.sturdyFrame.step × L(sturdyFrame)` (20 after tuning) |
| `pickupRadius(p)` | `64 +` hero bonus `+ PASSIVE_STATS.gemPull.step × L(gemPull)` (24) |
| `contactFactor(p)` | (Brick 0.625 else 1) `× (1 − PASSIVE_STATS.thickPlating.step × L(thickPlating))` (0.02 after tuning) |
| `regenPerTick(p)` | (Brick 0.0625 else 0) `+ PASSIVE_STATS.selfRepair.step × L(selfRepair)` (0.002 after tuning); `applyRegeneration` now runs for every living player with a positive value |
| `xpPerGem(p)` | `1 ×` (Orbit 1.5 else 1) `× (1 + 0.08 × L(fastLearner))` |

## Weapon summary (debug)

`weaponSummary(p, slot)` returns spec 008's shapes, one per weapon in the build: Bolt `{ kind, cooldown }` (cooldown = slot timer), Pulse `{ kind, half, interval, damage, push, nextPulse }`, Satellites `{ kind, count, ring, gap, satellites }` with the holder's ring.

## Bench and lab

- `createBench({ hero, items, dummies })`: `createRun({ seed: 0, heroes: [hero], invulnerable: true, startItems: items })` with spawns off and dummies as in spec 008.
- `BenchRow { weapon, level, passive: { item, level } | null, dummies: 1 | 5 | 30, dps }`.
- `PickPolicy = 'random' | 'first' | ItemKind`.
- `HeroSummary` gains `timeMean`; report gains the spread line (research.md R7) and the target checks (a), (b), (c).

## Tick order

Unchanged from spec 008 except step 6: each living player, in id order, fires each weapon in its build in slot order; then contact damage (with `contactFactor`), regeneration (every player with `regenPerTick > 0`), gems (`xpPerGem`), offers.
