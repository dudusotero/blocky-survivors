# Contract: `window.__blocky` (test mode) — changes

Extends `specs/001-core-loop/contracts/debug-api.md`, `specs/002-xp-levels/contracts/debug-api.md` and `specs/003-heroes/contracts/debug-api.md`; everything there still holds unless changed here.

## `snapshot()`

```ts
interface RunSnapshot {
  // ... all fields of specs 001 to 003
  /** Enemies alive, every kind together (was: Cubes alive). */
  readonly enemies: number;
  /** New: enemies alive of each kind; the three counts add up to `enemies`. */
  readonly enemiesByKind: { readonly cube: number; readonly chip: number; readonly slab: number };
  /** Enemies defeated in this run, every kind together. */
  readonly kills: number;
}
```

`hash` now also covers each enemy's kind, so its values differ from spec 003's for the same seed and inputs.

## URL flags, `pause()`, `resume()`, `step(ticks)`

Unchanged. `?invulnerable=1` (with `?debug=1`) still means no contact damage and no gems collected; such a run never ends, so it never sets a best time. Best times are saved in every mode, test mode included. There is no flag to clear or set best times: Web QA uses a fresh browser context, or sets `localStorage['blocky-survivors.best']` before loading the page (for the damaged-value check).
