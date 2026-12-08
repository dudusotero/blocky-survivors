# Contract: `window.__blocky` (test mode) — changes

Extends `specs/001-core-loop/contracts/debug-api.md`; everything there still holds unless changed here.

## URL flags

| Flag | Effect |
|---|---|
| `invulnerable=1` | only with `debug=1`: heroes take no contact damage **and collect no gems** (so no offer appears), for the SC-006 frame-rate check with both caps filled |

## `snapshot()`

```ts
interface RunSnapshot {
  // ... all fields of spec 001 (tick, phase, players, enemies, kills, hash)
  readonly gems: number; // gems on the field, at most 200
  readonly players: readonly {
    id: number; x: number; y: number; health: number; // as before
    readonly level: number; // starts at 1
    readonly xp: number; // experience toward the next level
    readonly xpToNext: number; // experience the current level needs
    readonly upgrades: { damage: number; cooldown: number; multishot: number; speed: number; vitality: number; reach: number };
    readonly offer: readonly { kind: UpgradeKind; level: number }[] | null; // level = level the upgrade would reach; null when no offer
  }[];
}
```

`phase` keeps its meaning: an open offer is seen through `offer`, not through a new phase. While an offer is pending and the scene is not paused, `phase` is `running` but `tick` does not change.

## `step(ticks)`

Unchanged contract. With an offer pending, the run does not advance: the remaining ticks of the call are decision steps with no choice, so `tick` stays at the level-up tick and the offer stays. `step()` never makes a choice.

## `pause()` / `resume()`

Unchanged. While an offer is shown the offer screen is drawn instead of the paused screen. If the scene is paused (test mode), the first key press or tap resumes, as in spec 001; the offer accepts input `500` ms after the resume. Web QA calls `resume()` and then chooses with the keyboard or a tap.
