# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 015 (latest: `specs/015-merging-gems/contracts/debug-api.md`). Everything not listed here is unchanged, and state hash values are unchanged (FR-008).

## `snapshot()`

```ts
interface DebugSnapshot {
  // ...existing fields...
  /**
   * The touch joystick as drawn while scene `game` is on top: present while a touch steers during
   * a running run with no offer, pause screen, give-up confirmation or results screen shown; null
   * otherwise (always null on desktop, FR-004).
   */
  readonly joystick: {
    /** Base centre, where the thumb landed, CSS px (spec FR-006's `x`, `y`). */
    readonly baseX: number;
    readonly baseY: number;
    /** Knob centre, CSS px; at most 64 px from the base. */
    readonly knobX: number;
    readonly knobY: number;
  } | null;
}
```

Centres, not a `Rect`: unlike the other screen fields, `baseX`, `baseY` are not a top-left corner.

## Input (not part of the API, used by Web QA)

- A touch anywhere on the game canvas during a running run starts the joystick under it, except inside the pause button's rectangle (centre at screen width − 44, 44; 56×56 CSS px), which pauses.
- While one touch steers, other touches are ignored except one on the pause button, which pauses and hides the joystick.
- Mouse pointers never start the joystick.
