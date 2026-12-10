# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 017 (latest: `specs/017-power-glow/contracts/debug-api.md`); everything there still holds unless changed here (FR-008).

## `snapshot().run.players[i]`

```ts
type FusedKind =
  | 'rivetstorm' | 'plateshock' | 'lodestar' | 'forkwire' | 'quakeblock'
  | 'scatterskim' | 'crosscut' | 'cinderpath' | 'entourage';

// offer cards: a fusion card
{ item: FusedKind; card: 'fusion'; level: 1 }

// build.weapons: a fused form in its weapon's slot
{ item: FusedKind; level: 1 }
```

### `weapons` (one summary per weapon slot, in slot order)

Every summary gains `item`: the slot's item (the base weapon, or the fused form). A fused form's summary has its base weapon's `kind` and fields, computed from its fused row, plus:

| Fused form | `kind` | Extra fields |
|---|---|---|
| rivetstorm | `'bolt'` | `count` (rivets per shot), `pierce` (enemies a rivet may hit), `rivets: { id, x, y, pierce }[]` in flight |
| plateshock | `'pulse'` | `nextHeavy` (pulses to the next heavy pulse; 0 means the next pulse is heavy), `heavyFactor` |
| lodestar | `'satellites'` | `outerRing`, `outer: { x, y }[]` (second ring, turning the other way) |
| forkwire | `'hopwire'` | `forks`; `lastStrike.from` (index in `points` each hit came from; also present for Hopwire) |
| quakeblock | `'stamper'` | `wideHalf`, `shock` |
| scatterskim | `'skimmer'` | `shards`; `active` entries gain `shard: boolean` (also present for Skimmer, always false) |
| crosscut | `'swath'` | none new: `swipes` is the bar count (4 to 6) |
| cinderpath | `'emberstep'` | `interval` (ticks between burns); `tiles` include those laid by defeats |
| entourage | `'tagalong'` | `splashHalf`, `splash`; `lastVolley.shots[i].splash` (ids hit by the splash; also present for Tagalong, always empty) |

## `snapshot().pause`

Gains `rows`: one entry per build list row in order (weapons then passives, as drawn; a "+n more" row has none):

```ts
readonly rows: readonly { readonly item: ItemKind; readonly partner: PassiveKind | null; readonly partnerHeld: boolean }[];
```

`partner` is the fusion partner of a weapon or fused form, null for a passive; `partnerHeld` is true when that passive is in the build.

## `drawn()`

- `icons[i]` gains `fused: boolean` (true for `icon.<fused form>`).
- New `weaponKeys: readonly { readonly key: string; readonly count: number }[]`: the visual keys of the weapon shapes visible in the current frame (`projectile.bolt`, `effect.pulse` and every key starting with `weapon.`, fused forms' keys included), each with how many are visible, in key order; empty outside scene `game`. A fused form draws only its own keys, never its base weapon's (for example Rivetstorm draws `weapon.rivet`, not `projectile.bolt`; Plateshock `weapon.plateshockArea`, not `effect.pulse`).

## URL flag `?build=`

Accepts the nine fused forms at level 1 only. A fused form replaces its base weapon wherever that is held (the hero's own weapon included), else takes the next free weapon slot; a fused form and its base named together count as one weapon slot. Examples: `/?debug=1&seed=1&build=bolt:8,tightSpring:5` (SC-003, as Dash), `/?debug=1&seed=1&invulnerable=1&build=plateshock:1,forkwire:1,quakeblock:1,scatterskim:1,crosscut:1` (SC-004, as Dash).

## Unchanged

`pause()`, `resume()`, `step(ticks)` (stops at a level-up whose offer holds the run; an offer with a fusion card holds it), `select`, `offerScreen`, the event kinds (a fusion choice records `upgrade`; fused forms record the events of their base weapon), `sound` and `effects`.
