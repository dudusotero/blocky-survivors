# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 012 (latest: `specs/012-new-weapons-2/contracts/debug-api.md`). `snapshot()`, `pause()`, `resume()` and `step()` are unchanged: same fields, same values, same state hash (FR-007, SC-006).

## `drawn(): DrawnFrame` (new)

Installed with `?debug=1` only, available on every scene, before and during runs. Returns a frozen description of what the scene on top draws in the current frame.

```ts
interface DrawnFrame {
  /** Back to front. Scene `game`: the run's heroes and enemies; scene `title`: the three heroes; otherwise []. */
  readonly characters: readonly {
    readonly key: 'hero.dash' | 'hero.brick' | 'hero.orbit' | 'enemy.cube' | 'enemy.chip' | 'enemy.slab';
    readonly id: number | null;          // entity id; null on the select
    readonly texture: string;            // 'characters'
    readonly frame: string;              // atlas frame shown, e.g. 'chip/walk/3'
    readonly flipX: boolean;
    readonly animation: 'walk' | 'idle';
    readonly frameRate: number;          // frames per second of that animation now
    readonly tint: null | 'hit' | 'hurt';  // 'hurt' through the fade, null from 24 ticks after the last drop
    readonly x: number;                  // feet point (middle of the square's bottom edge), CSS px
    readonly y: number;
    readonly width: number;              // drawn frame size, CSS px (frame size × camera zoom; × 1 on the select)
    readonly height: number;
  }[];
  /** Scene `game`: one per offer card icon and per filled HUD slot shown; otherwise []. */
  readonly icons: readonly {
    readonly key: string;                // 'icon.<item>' or 'icon.breather'
    readonly texture: string;            // 'icons'
    readonly frame: string;              // 'icon/<item>'
    readonly place: 'card' | 'slot';
    readonly size: number;               // CSS px: 32
  }[];
  /** Whether the local hero's health bar is flashing (12 ticks from a health drop). */
  readonly healthBarFlash: boolean;
}
```

Notes:

- Hidden objects are not listed: HUD slots are hidden under an offer, the pause screen and the give-up confirmation (research R9), so `place: 'slot'` entries appear only during play.
- Empty HUD slots are not icons and are not listed.
- Enemies are listed only while drawn (alive and inside the pool, at most the enemy cap).
