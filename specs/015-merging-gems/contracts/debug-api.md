# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 014 (latest: `specs/014-auto-pick-breather/contracts/debug-api.md`). Everything not listed here is unchanged. State hash values of a given seed and input differ from their values before this feature (each gem gains two fields and the run state gains `merges`).

## `snapshot()`

```ts
interface DebugSnapshot {
  // ...existing fields...
  readonly run: {
    // ...existing fields...
    /** Number of gems on the field (unchanged). */
    readonly gems: number;
    /** Every gem on the field in id order (FR-007). */
    readonly gemList: readonly {
      readonly id: number;
      readonly x: number;
      readonly y: number;
      /** Dropped gems it stands for, at least 1. */
      readonly value: number;
      /** Ticks spent waiting since it dropped or last started flying. */
      readonly waited: number;
      /** True while it flies to a hero. */
      readonly flying: boolean;
    }[];
    /**
     * The merges of the last step that changed the run, in the order they happened (cap merges, then
     * the merge pass); empty after a decision or give-up step. `into` is the gem the absorbed gem
     * joined at that moment; a later record of the same step may absorb that gem in turn, so follow
     * the records in order to find the gem that remains.
     */
    readonly merges: readonly {
      readonly id: number;
      readonly x: number;
      readonly y: number;
      readonly into: number;
    }[];
  } | null;
}
```

`?invulnerable=1`: heroes still collect nothing, but gems still wait, ripen and merge. `step(ticks)` is unchanged and plays no merge effects.
