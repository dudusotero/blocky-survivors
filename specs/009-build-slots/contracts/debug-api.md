# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 008; everything there still holds unless changed here (FR-007).

## `snapshot().run.players[i]`

Removed: `upgrades` and `weapon`. Changed: `offer`. Added: `build` and `weapons`.

```ts
type ItemKind =
  | 'bolt' | 'pulse' | 'satellites'
  | 'hardEdge' | 'tightSpring' | 'wideGrid' | 'spareParts' | 'quickStep'
  | 'sturdyFrame' | 'gemPull' | 'thickPlating' | 'selfRepair' | 'fastLearner';

/** What the player holds: items and levels only, in slot order. */
readonly build: {
  readonly weapons: readonly { readonly item: 'bolt' | 'pulse' | 'satellites'; readonly level: number }[];
  readonly passives: readonly { readonly item: Exclude<ItemKind, 'bolt' | 'pulse' | 'satellites'>; readonly level: number }[];
  readonly weaponSlots: 6;
  readonly passiveSlots: 6;
};

/** The pending offer in order, or null. `level` is the level the card leads to (1 for NEW). */
readonly offer:
  | readonly (
      | { readonly item: ItemKind; readonly card: 'new' | 'level'; readonly level: number }
      | { readonly item: 'breather'; readonly card: 'fallback'; readonly level: null }
    )[]
  | null;

/** Spec 008's weapon summary of each weapon in the build, in the same order as build.weapons. */
readonly weapons: readonly WeaponSummary[];
```

`WeaponSummary` keeps spec 008's three shapes (`specs/008-balance-lab/contracts/debug-api.md`) with these value changes: Pulse `interval` is the current ticks between pulses (20 at every level after tuning, before cooldown effects such as Orbit's faster weapons; at least 7) and `half`/`damage` follow the Pulse level and passives; Satellites `ring` is the holder's ring (`(45 + half) × (1 + 0.08 × Wide Grid level)`: Dash 57, Brick 65, Orbit 60), `count` up to 8.

**Two "weapons" paths, on purpose** (FR-007 names): `build.weapons` lists items and levels; `weapons` lists the live summaries. Example for Dash after taking Pulse:

```json
{
  "build": { "weapons": [{ "item": "bolt", "level": 3 }, { "item": "pulse", "level": 1 }], "passives": [], "weaponSlots": 6, "passiveSlots": 6 },
  "weapons": [{ "kind": "bolt", "cooldown": 12 }, { "kind": "pulse", "half": 60, "interval": 20, "damage": 0.27, "push": 8, "nextPulse": 20 }]
}
```

## URL flag `?build=<item:level,...>`

Honoured only with `?debug=1`. Every run of the page load starts with these items given to every player after the hero's own weapon (an item already held gets the given level). Entries with an unknown item, a level outside 1 to the item's top level, or beyond 6 weapons or 6 passives are ignored; compare `snapshot().run.players[0].build` with the request. Example for SC-006: `/?debug=1&seed=12345&invulnerable=1&build=bolt:8,pulse:8,satellites:8,spareParts:2`.

## Unchanged

`pause()`, `resume()`, `step(ticks)` (still stops at a level-up), `sound`, `select`, the scene key and the seed.
