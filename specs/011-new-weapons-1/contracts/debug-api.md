# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 010 (latest: `specs/009-build-slots/contracts/debug-api.md` and `specs/010-give-up/contracts/debug-api.md`); everything there still holds unless changed here (FR-008).

## `snapshot().run.players[i]`

```ts
type WeaponKind = 'bolt' | 'pulse' | 'satellites' | 'hopwire' | 'stamper' | 'skimmer';

/** Integer axes of the player's last command with a non-zero move; { x: 1, y: 0 } at the start. */
readonly facing: { readonly x: number; readonly y: number };

/** build.weapons items may now be any WeaponKind; offer cards may name the new weapons. */

readonly weapons: readonly (
  | BoltSummary | PulseSummary | SatellitesSummary   // unchanged (spec 008/009)
  | {
      readonly kind: 'hopwire';
      readonly cooldown: number;   // ticks until it may strike; waits at 0 without a target
      readonly hits: number;       // hits per strike, Spare Parts included (≤ 14)
      readonly jump: number;       // jump range, Wide Grid included
      readonly damage: number;     // per hit, Hard Edge included
      readonly lastStrike: null | { readonly tick: number; readonly points: readonly { x: number; y: number }[] };
    }
  | {
      readonly kind: 'stamper';
      readonly cooldown: number;
      readonly blocks: number;     // blocks per drop (≤ 8)
      readonly half: number;       // impact half side, Wide Grid included
      readonly damage: number;     // per block hit
      readonly falling: readonly { readonly x: number; readonly y: number; readonly landsIn: number }[];
    }
  | {
      readonly kind: 'skimmer';
      readonly cooldown: number;
      readonly tiles: number;      // tiles per throw (≤ 8)
      readonly speed: number;      // units per tick
      readonly damage: number;     // per hit
      readonly facing: { readonly x: number; readonly y: number };
      readonly active: readonly { readonly x: number; readonly y: number; readonly back: boolean }[];
    }
)[];
```

`lastStrike.points[0]` is the hero's centre at the strike, then each hit enemy's centre in hit order. `falling` and `active` are in drop and throw order.

## `snapshot().sound.minGap`

Lists `'sound.fire': 0.1` next to `'sound.hit': 0.1`.

## URL flag `?build=`

Accepts `hopwire`, `stamper` and `skimmer` with levels 1 to 8, like the other weapons (same validation). Example for SC-005: `/?debug=1&seed=12345&invulnerable=1&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8,spareParts:2`, pick Dash.

## Unchanged

`pause()`, `resume()`, `step(ticks)` (stops at a level-up), `select`, `pause` view, the scene key, the seed and the event kinds (the new weapons record `fire`, `hit` and `defeat` only).
