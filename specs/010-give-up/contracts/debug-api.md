# Contract: `window.__blocky` (test mode) — changes

Extends the debug API contracts of specs 001 to 009; everything there still holds unless changed here (FR-007). `pause()`, `resume()` and `step()` keep their behaviour, with two notes: `step()` on a run that is over (however it ended) returns the snapshot unchanged, and `resume()` while the confirmation is shown closes it and resumes the run.

## `snapshot().run`

Added:

```ts
/** Why the run ended: null while it is not over. */
readonly endReason: null | 'died' | 'gaveUp';
```

`phase` is `'over'` exactly when `endReason` is not null.

## `snapshot().pause` (new, top level, next to `select`)

The pause screen or the confirmation as drawn, in CSS pixels with a top-left origin; `null` on every other screen (running, level-up offer, Options on top, results, character select).

```ts
interface Rect { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

interface PauseSnapshot {
  /** Which of the two is shown. */
  readonly screen: 'pause' | 'confirm';
  /** Screen (game canvas) size. */
  readonly width: number;
  readonly height: number;
  /** Drawn bounds of the Paused label (pause) or of the heading "Give up this run?" (confirm). */
  readonly label: Rect;
  /** Drawn bounds of the hint text. */
  readonly hint: Rect;
  /** Each button with its touch rectangle: pause → options, mute, giveUp; confirm → giveUp, back. */
  readonly buttons: readonly { readonly name: 'options' | 'mute' | 'giveUp' | 'back'; readonly rect: Rect }[];
  /** Bounds of the build list panel (rows and "+n more" rows with their padding); null on the confirmation. */
  readonly list: Rect | null;
  /** The hero square as drawn on screen (the camera keeps it at the centre). */
  readonly hero: Rect;
  /** Highlighted button on the confirmation; null on the pause screen. */
  readonly highlight: 'giveUp' | 'back' | null;
}
```

Checks Web QA reads from it (SC-004): every rectangle except `hero` is inside `0..width × 0..height`; no two of `label`, `hint`, the buttons and `list` overlap (the `hero` rectangle is set aside: buttons and the list may cover it); every button is at least 44 × 44; `hint` (and on the confirmation `label`) does not overlap `hero`.

Example at 640×280, Brick, starting build, on the pause screen:

```json
{
  "screen": "pause", "width": 640, "height": 280,
  "label": { "x": 112, "y": 76, "width": 96, "height": 32 },
  "hint": { "x": 18, "y": 120, "width": 284, "height": 60 },
  "buttons": [
    { "name": "options", "rect": { "x": 16, "y": 196, "width": 136, "height": 56 } },
    { "name": "mute", "rect": { "x": 168, "y": 196, "width": 136, "height": 56 } },
    { "name": "giveUp", "rect": { "x": 392, "y": 16, "width": 160, "height": 56 } }
  ],
  "list": { "x": 388, "y": 104, "width": 188, "height": 36 },
  "hero": { "x": 310.7, "y": 130.7, "width": 18.7, "height": 18.7 },
  "highlight": null
}
```

(Values are illustrative; the unit tests and the drawn text fix the exact numbers.)

## Unchanged

Keys, flags (`?debug=1`, `?seed=`, `?invulnerable=1`, `?build=`), `select`, `sound` and every other field. No flag gives up a run: tests press Q or tap Give up.
