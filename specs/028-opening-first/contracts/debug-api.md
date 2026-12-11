# Contract: test mode for the opening first and the title screen

Changes `specs/025-title-opening/contracts/debug-api.md`; everything else is unchanged.

## URL flags

| Address | What the page opens on |
|---|---|
| no `?debug=1` | the opening, then the title screen |
| `?debug=1` | the select; no opening or title screen in that page load |
| `?debug=1&opening=1` | the opening, then the title screen, as in normal play |
| `?room=<code>` (valid code, relay address known), with any of the above | the friend menu joining that room; no opening or title screen in that page load |

`?opening=1` without `?debug=1` is ignored, as before.

## `snapshot().titleScreen`

Present on every scene; null unless the title screen is shown.

```ts
titleScreen: {
  width: number; height: number;          // screen size in CSS px
  name: Rect;                             // drawn bounds of the game's name
  prompt: Rect;                           // drawn bounds of "Tap or press a key to play"
  version: { text: string; rect: Rect };  // 'v' + package.json's version
  links: { text: string; url: string; rect: Rect }[]; // touch rectangles: "Source on GitHub", "by Eduardo Sotero"
} | null
```

While it is non-null, `scene` is `opening`, `opening.playing` is false, `opening.shot` and `opening.time` are null, `opening.music` is `fading` or `off`, and `select` is null. `version` and `links` arrive with the slice that draws them (tasks.md, slice 2).

## `snapshot().scene`, `select` and `opening`

`scene` is `opening` both while the opening plays and while the title screen is shown; tell them apart with `opening.playing` and `titleScreen`. `select` stays null until the select is first shown. `opening` keeps its four fields.

## `drawn()`

While the title screen is shown, `drawn().characters` lists the three heroes of the logo shot as the opening does, always in the same frame.

## `pause()`, `resume()`, `step()`

Unchanged: they act on runs only.
