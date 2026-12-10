# Data Model: Pixel art for the heroes, enemies and item icons

View and manifest data only. The run state (`src/core/types.ts`) does not change (FR-007, SC-006).

## Manifest (`src/assets/manifest.ts`)

```ts
interface ShapeVisual {
  readonly kind: 'rect' | 'ellipse';
  readonly color: number;      // 0xRRGGBB
  readonly size: number;       // side (rect) or width (ellipse) at camera zoom 1
  readonly height?: number;    // ellipse height; `size` when left out
  readonly alpha?: number;
}

interface SpriteVisual {
  readonly kind: 'sprite';
  readonly texture: 'characters' | 'icons';
  readonly still: string;              // frame shown without an animation (`dash/south-east`, `icon/bolt`)
  readonly frameSize: number;          // 32, 40, 56 or 64 (characters), 32 (icons)
  readonly anchor?: { readonly x: number; readonly y: number };  // feet point in art px, from idle/0 (R3)
  readonly walk?: { readonly frames: readonly string[] };        // 6 frames
  readonly idle?: { readonly frames: readonly string[] };        // 4 frames
  readonly shadow?: number;            // shadow width in art px (about the body's)
}

type Visual = ShapeVisual | SpriteVisual;
```

- Six character keys: sprites of `characters` with anchor, walk, idle and shadow. Anchors (art px): Dash (17, 29), Brick (28, 53), Orbit (21, 34), Cube (15.5, 26), Chip (16, 28), Slab (33.5, 57).
- 20 icon keys (`icon.<item>`, `icon.breather`): sprites of `icons`, `still: 'icon/<item>'`, `frameSize: 32`.
- New `shadow.character`: `{ kind: 'ellipse', color: 0x000000, size: 16, height: 6, alpha: 0.35 }`, scaled per character to `shadow / 16`.
- New constants: `TINTS = { hit: 0xffffff, hurt: 0xff3030 }`, `UI_COLORS.healthBarFlash`, and the animation rates `IDLE_FPS = 5`, `WALK_UNITS_PER_FRAME = 15`, `WALK_FPS_MIN = 6`, `WALK_FPS_MAX = 14`, `HIT_TICKS = 6`, `HURT_FULL_TICKS = 12`, `HURT_FADE_TICKS = 12`, `FACING_DEAD_ZONE = 4` (in `src/render/characterView.ts`, view constants, not core).
- Validation (unit test): every frame name in a sprite entry exists in its atlas JSON; every character frame's size equals `frameSize`; the anchor lies inside the frame.

## DrawnCharacter (view memory, `src/render/characterView.ts`)

One per character id alive, kept in a `Map<number, DrawnCharacter>` by `GameScene`; dropped when the id leaves the run.

| Field | Type | Rule |
|---|---|---|
| `flipX` | boolean | R4 facing; false at first |
| `animation` | `'walk' \| 'idle'` | moved since the previous tick |
| `phase` | number | frames elapsed; reset to `id mod frameCount` on an animation change |
| `frameRate` | number | idle 5; walk `clamp(dist × 4, 6, 14)` |
| `lastHealth` | number | health at the last applied tick |
| `lastDrop` | number \| null | run tick of the last health drop |
| `tick` | number | last run tick applied |

Derived per frame: shown frame `frames[floor(phase) mod count]`; tint `hit` (enemy, age < 6), `hurt` (hero, age < 24; full red below 12, fading after); `healthBarFlash` (local hero, age < 12).

## DrawnFrame (`window.__blocky.drawn()`)

See [contracts/debug-api.md](./contracts/debug-api.md). Built per call from the scene's objects and `DrawnCharacter` memory; never stored.
