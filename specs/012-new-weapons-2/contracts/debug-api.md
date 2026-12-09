# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 011 (latest: `specs/011-new-weapons-1/contracts/debug-api.md`); everything there still holds unless changed here (FR-008).

## `snapshot().run.players[i]`

```ts
type WeaponKind =
  | 'bolt' | 'pulse' | 'satellites' | 'hopwire' | 'stamper' | 'skimmer'
  | 'swath' | 'emberstep' | 'tagalong';

/** build.weapons items may be any WeaponKind; offer cards may name the new weapons. */

readonly weapons: readonly (
  | BoltSummary | PulseSummary | SatellitesSummary
  | HopwireSummary | StamperSummary | SkimmerSummary   // unchanged (specs 008, 009, 011)
  | {
      readonly kind: 'swath';
      readonly cooldown: number;   // ticks to the next swipe
      readonly swipes: number;     // bars per swipe, Spare Parts included (≤ 3)
      readonly reach: number;      // along the facing, Wide Grid included
      readonly width: number;      // across the facing, Wide Grid included
      readonly damage: number;     // per enemy per swipe, Hard Edge included
      readonly lastSwipe: null | {
        readonly tick: number;
        readonly directions: readonly { x: number; y: number }[];  // unit vectors, first along the facing
        readonly hits: readonly number[];                          // ids of the enemies hit, each once
      };
    }
  | {
      readonly kind: 'emberstep';
      readonly cooldown: number;   // ticks to the next burn
      readonly half: number;       // half side of new tiles, Wide Grid included
      readonly life: number;       // lifetime of new tiles in ticks, Spare Parts included
      readonly damage: number;     // per enemy per burn
      readonly tiles: readonly { readonly x: number; readonly y: number; readonly left: number }[];  // oldest first, ≤ 100
    }
  | {
      readonly kind: 'tagalong';
      readonly cooldown: number;   // waits at 0 without an enemy in range of a drone
      readonly range: number;      // from each drone's centre, Wide Grid included
      readonly damage: number;     // per shot
      readonly drones: readonly { readonly x: number; readonly y: number }[];  // spots now, first straight up (≤ 4)
      readonly lastVolley: null | {
        readonly tick: number;
        readonly shots: readonly {
          readonly drone: number;  // index into drones
          readonly target: { readonly id: number; readonly kind: 'cube' | 'chip' | 'slab'; readonly health: number; readonly x: number; readonly y: number };
        }[];
      };
    }
)[];
```

`target.health` is the health just before the shot and `x, y` the target's centre at the shot. A drone with no enemy in its range does not shoot, so `shots` may hold fewer entries than `drones`.

## `snapshot().sound.minGap`

Lists `'sound.pulse': 0.1` next to `'sound.hit': 0.1` and `'sound.fire': 0.1`.

## URL flag `?build=`

Accepts `swath`, `emberstep` and `tagalong` with levels 1 to 8, like the other items (same validation). Examples: `/?debug=1&seed=7&invulnerable=1&build=swath:8,emberstep:8,tagalong:8` (SC-004), `/?debug=1&seed=12345&invulnerable=1&build=swath:8,emberstep:8,tagalong:8,stamper:8,skimmer:8,spareParts:2` as Dash (SC-005).

## Unchanged

`pause()`, `resume()`, `step(ticks)` (stops at a level-up), `select`, `pause` view, the scene key, the seed, `facing` and the event kinds (the new weapons record `fire`, `hit`, `pulse` and `defeat` only).
