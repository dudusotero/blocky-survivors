# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 005; everything there still holds unless changed here.

## `snapshot()`

```ts
interface RunSnapshot {
  // ... all fields of specs 001 to 005
  readonly players: readonly {
    // ... all fields of specs 001 to 005
    /** New: crowd speed factor of the player's last move (Player.crowd): 1, 0.85, 0.7, 0.55 or 0.4; 1 while standing still. */
    readonly crowdFactor: number;
    /** New: enemies touching the hero's body (overlapping or within the 1-unit contact margin); 0 for a fallen hero. */
    readonly touching: number;
    /** New: enemies overlapping the hero beyond the tolerance (a quarter of the smaller half); 0 for a fallen hero. */
    readonly overlapping: number;
  }[];
  /** New: enemy pairs overlapping beyond the tolerance. */
  readonly overlapPairs: number;
}
```

- `touching`, `overlapping` and `overlapPairs` come from the core's `collisionStats` and are computed whatever `?invulnerable=1` says. Contact damage is skipped under that flag, but these counts are not.
- `hash` now also covers `players[].crowd` and collision-driven positions, so its values differ from spec 005's for the same seed and inputs.

## `pause()`, `resume()`, `step(ticks)`, URL flags

Unchanged. `step(ticks)` runs with no input, so the hero stands still and `crowdFactor` is 1 after it. To check a moving hero, use `resume()` with a direction held (quickstart.md scenario 3).
