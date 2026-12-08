# Contract: core API, run setup, visual keys and strings (changes)

Extends `specs/001-core-loop/contracts/core-api.md` and `specs/002-xp-levels/contracts/core-api.md`; everything there still holds unless changed here.

## Core (`src/core/`)

Signatures are unchanged; `RunConfig` changes (data-model.md):

```ts
createRun(config: { seed: number; heroes: readonly HeroKind[]; invulnerable: boolean }): RunState
stepRun(state: RunState, commands: readonly InputCommand[]): void
hashState(state: RunState): number
```

Guarantee (unchanged, now including heroes): for an equal seed, equal `heroes` and equal command sequences, every offer and `hashState` after every call are equal in every browser and in Node.

New or changed pure helpers exported for adapters and tests:

```ts
// src/core/heroes.ts
HERO_KINDS: readonly HeroKind[] // 'dash', 'brick', 'orbit'
HERO_STATS: Record<HeroKind, { half: number; speed: number; maxHealth: number; pickupBonus: number; weapon: WeaponKind }>
weaponTicks(p: Pick<Player, 'hero'>, base: number): number // Orbit: floor(base * 0.75)

// src/core/upgrades.ts (now take Pick<Player, 'hero' | 'upgrades'>)
UPGRADE_KINDS, UPGRADE_WEAPON, UPGRADE_MAX_LEVEL, xpToNext
heroHalf, heroSpeed, maxHealth, pickupRadius, boltDamage, boltCooldown, boltsPerShot
pulseHalf, pulseDamage, satelliteCount, satelliteSpeed, rehitInterval
upgradePool(p): UpgradeKind[] // kinds below max level for the hero's weapon and general ones, in UPGRADE_KINDS order

// src/core/trig.ts
TURN: number // 5040 units per full turn
turnCosSin(units: number): { cos: number; sin: number } // deterministic, + - * / only

// src/core/weapons.ts (new)
satellitePositions(p: Player): { x: number; y: number }[] // also used by the view to draw satellites
```

## Visual keys (`src/assets/manifest.ts`)

| Key | Shape | Note |
|---|---|---|
| `hero.dash`, `hero.brick`, `hero.orbit` | existing | Brick 40 px red, Orbit 30 px yellow, Dash 24 px cyan; drawn per player's hero kind |
| `weapon.satellite` | new 18 px pale yellow square (`0xfff1a8`) | Satellites |
| `effect.pulse` | new red square (`0xe5484d`, alpha 0.35), drawn scaled to the wave's current side | Pulse shockwave |

`ShapeVisual` gains an optional `alpha` (default 1). A render helper in `src/render/` sizes the Pulse visual from the core's `pulseHalf`; scenes never set sizes or colors themselves.

## Player-facing strings (`src/ui/text.ts`)

- `HERO_TEXT[hero] = { name, weapon, passive }`: Dash, "Bolt: shoots the nearest Cube", "Quick feet and a long gem pull"; Brick, "Pulse: a shockwave that pushes Cubes back", "Armor and slow healing"; Orbit, "Satellites: two squares circle you", "Faster weapons and more experience" (final wording may be shortened to fit one line on a phone).
- `selectHint`: "Arrows or A/D to pick, Enter to start, or tap a hero".
- `changeHero`: "Change hero".
- `UPGRADE_TEXT` gains `pulseSize` (Wide Pulse, "Pulse reaches farther."), `pulseDamage` (Heavy Pulse, "Pulse deals 1 more damage."), `satelliteCount` (Extra Satellite, "One more satellite circles you."), `satelliteSpeed` (Swift Orbit, "Satellites circle faster.").
- `play` is no longer shown and is removed.
