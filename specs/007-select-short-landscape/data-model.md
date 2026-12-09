# Data model: Hero select cards fit short landscape screens

No game state, saved data or core type changes. The only new data is view data: the select layout computed by a pure UI function and its read-only copy in the test-mode snapshot.

## Rect

`{ x, y, width, height }` in CSS pixels, top-left origin (the existing `ButtonRect` / `CardRect` shape).

## SelectLayout (`src/ui/selectLayout.ts`)

Result of `selectLayout(width, height, measure)`; the same width, height and measure always give the same layout.

| Field | Meaning |
|---|---|
| `mode` | `'regular'` (v0.6.0 rules) or `'compact'` (short landscape, research.md R3) |
| `title` | centre x, bottom y, font size (bold), and its rectangle from `measure` |
| `hint` | centre x, top y, font size, wrap width, rectangle |
| `options` | button rectangle and label size (20 px bold) |
| `cards` | three entries in the order Dash, Brick, Orbit: `hero` kind, card `rect`, hero square centre, `sweep` box (research.md R4), name position and size, weapon and passive positions, sizes and wrap width, and `content` (union of the sweep box and the three text rectangles) |

Validation (`selectFits(layout, width, height)`, used by the layout and the tests): every rectangle lies inside the screen; title, hint, Options and the three cards are pairwise apart; each card's `content` lies inside its card. Unit tests also check text ≥ 12 px, each card and the Options button ≥ 44 × 44 px, and cards left to right at the same y.

## Measure

`measure(text, size, bold, wrapWidth?) → { width, height }`: the drawn size of a text at that font size, wrapped to `wrapWidth` when given. The scene backs it with a hidden Phaser text object; tests use the calibrated and wide text models (research.md R5).

## SelectSnapshot (test mode)

Copy of the drawn layout plus the highlighted hero, published by `TitleScene` after every layout and highlight change and read by `window.__blocky.snapshot().select` (see [contracts/debug-api.md](./contracts/debug-api.md)). It is `null` when scene `title` is not on top.
