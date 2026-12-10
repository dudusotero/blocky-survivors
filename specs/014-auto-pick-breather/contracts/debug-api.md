# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 013 (latest: `specs/013-pixel-art/contracts/debug-api.md`). Everything not listed here is unchanged. State hash values of a given seed and input differ from their values before this feature, since each player gains a field (spec, Changes to earlier specs).

## `snapshot()`

```ts
interface DebugSnapshot {
  // ...existing fields...
  readonly run: {
    // ...existing fields...
    readonly players: readonly {
      // ...existing fields...
      /** This player's auto-pick setting: false at the start of every run (FR-006, FR-007). */
      readonly autoBreather: boolean;
    }[];
  } | null;
  /**
   * The level-up offer screen as drawn while scene `game` is on top and the local player's offer is
   * shown; null on every other screen (including while an auto-picked level-up passes).
   */
  readonly offerScreen: {
    readonly width: number;              // screen size, CSS px
    readonly height: number;
    /** Card rectangles in offer order, CSS px. */
    readonly cards: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number }[];
    /** The checkbox's touch rectangle and state; null when the offer holds an item card. */
    readonly checkbox: {
      readonly x: number;
      readonly y: number;
      readonly width: number;            // ≥ 44
      readonly height: number;           // ≥ 44
      readonly ticked: boolean;          // false when the offer appears
    } | null;
  } | null;
}
```

## `step(ticks)`

Unchanged in code. It stops at a level-up only when that level-up's offer holds the run: for a player whose `autoBreather` is true, Breather-alone level-ups are applied inside the tick and `step` runs on. Note that `step` sends no movement, and with a full top-level build a hero standing still collects no gems, so acceptance runs reach offers by walking in real time (research R8).

## Input (not part of the API, used by Web QA)

- Key `B` toggles the checkbox of a shown Breather-alone offer once its 500 ms input delay has passed; it does nothing on any other screen or offer.
- A click or a tap toggles it only when the press starts inside `offerScreen.checkbox` once the offer is ready and is lifted inside it; a cancelled touch does nothing.
- Taking Breather (1, numpad 1, Enter, click or tap on the card) with the box ticked turns `autoBreather` on.
