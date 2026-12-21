# Data model: Pause screen on very small screens

No run state, saved data or debug field changes. The only new things are inside `src/ui/pauseLayout.ts`.

## Art modes (`ArtMode`, module-private)

| Mode | Left half of the side-by-side frame | Centred buttons over the art | List block tested against the art |
|---|---|---|---|
| `clear` (`main`) | ends `HUD_MARGIN` before the art | split around it (`flankArt`) or moved under it | the pair of columns, also when one column is drawn |
| `reach` | ends before the art or at 272 px, whichever is further right, never past the middle | as `clear` | the block drawn |
| `cross` | as `reach` | left where the layout without the art puts them; the centred frame no longer needs them clear of the art | the block drawn |

Every mode keeps the list boxes clear of the art (`clearTop`). With `art = null` the three modes give the same layout: the reference.

## The check a layout passes ("keeps the reference")

For a pause layout `L`, the reference `R = pauseLayout(…, null)` and the art `A`:

- hint: `L`'s hint box is clear of the hero square, or `R`'s is not (FR-001);
- rows: `L` shows at least `R`'s rows when `R` shows every row (FR-003) or when `R`'s buttons, rows and "+n more" rows are clear of `A` (FR-004);
- art: `L`'s rows and "+n more" rows are clear of `A` (FR-005).

`pauseLayout` returns the first of `clear`, `reach`, `cross` that passes, else `reach`.

## Confirmation

`giveUpLayout` returns `clear`'s layout unless its heading or hint box crosses the hero square while `R = giveUpLayout(…, null)` keeps them clear; then the layout with the `reach` left half and the `tight` hint (8 px under the heading's box).
