# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 006; everything there still holds unless changed here.

## `snapshot()`

```ts
interface Rect {
  readonly x: number; // CSS px, left edge
  readonly y: number; // CSS px, top edge
  readonly width: number;
  readonly height: number;
}

interface SelectSnapshot {
  /** Screen (game canvas) size in CSS px. */
  readonly width: number;
  readonly height: number;
  /** Hero whose card is highlighted. */
  readonly highlight: HeroKind;
  /** Drawn bounds of the title and the hint text. */
  readonly title: Rect;
  readonly hint: Rect;
  /** The Options button (its touch area). */
  readonly options: Rect;
  /** The three cards, in the order Dash, Brick, Orbit. */
  readonly cards: readonly {
    readonly hero: HeroKind;
    /** The card (its touch area). */
    readonly rect: Rect;
    /** Smallest rectangle holding the hero square's sweep box (side × √2, centred, research.md R4) and the drawn name, weapon and passive lines. */
    readonly content: Rect;
  }[];
}

interface DebugSnapshot {
  // ... all fields of specs 001 to 006, unchanged
  /** New: the character select's layout while scene `title` is drawn on top; null on any other scene. */
  readonly select: SelectSnapshot | null;
}
```

- The content rectangle uses the sweep box, not the square's rotated bounds, so it is the same at every frame.
- Values are those of the last layout: after a resize they describe the new size as soon as the scene has handled the resize (before the player can act, FR-004). While Options is open over the select, `scene` is `options` and `select` is `null`; on return it reflects the current size.
- Like the rest of the snapshot, the object is frozen and read-only.

## `pause()`, `resume()`, `step(ticks)`, URL flags

Unchanged.
