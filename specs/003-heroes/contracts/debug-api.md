# Contract: `window.__blocky` (test mode) — changes

Extends `specs/001-core-loop/contracts/debug-api.md` and `specs/002-xp-levels/contracts/debug-api.md`; everything there still holds unless changed here.

## `snapshot()`

```ts
interface RunSnapshot {
  // ... all fields of specs 001 and 002
  readonly players: readonly {
    // ... id, x, y, health, level, xp, xpToNext, upgrades, offer as before
    readonly hero: 'dash' | 'brick' | 'orbit'; // new
    // upgrades now has ten keys: damage, cooldown, multishot, speed, vitality, reach,
    // pulseSize, pulseDamage, satelliteCount, satelliteSpeed (all present for every hero)
  }[];
}
```

`health` may hold binary fractions for Brick and `xp` halves for Orbit. `scene` is still `title` while the character select is shown and `game` during a run; after Change hero it is `title` again and `run` is `null`.

## URL flags, `pause()`, `resume()`, `step(ticks)`

Unchanged. There is no flag that picks a hero: Web QA chooses through the select with a key or a tap. Every run, including one started after Change hero, starts paused at tick 0 in test mode.
