# Contract: test mode for the opening

Adds to `specs/001-core-loop/contracts/debug-api.md` and its later extensions; everything else is unchanged.

## URL flag

| Flag | Honoured | Effect |
|---|---|---|
| `?opening=1` | only with `?debug=1` | The opening starts at once when the select is first shown in the page load (not when a `?room=` link opens the friend menu); afterwards the select counts 15 s without input as in normal play. Without it, in test mode the select never starts the opening. |

Without `?debug=1` the flag is ignored and the opening starts after 15 s idle as in normal play.

## `snapshot().opening`

Present on every scene, before and after any run.

```ts
opening: {
  playing: boolean;              // the opening scene is shown
  shot: 'horde' | 'burst' | 'dash' | 'brick' | 'orbit' | 'trio' | 'chase' | 'clear' | 'bosses' | 'logo' | null; // null when not playing
  time: number | null;           // seconds since the opening started, null when not playing
  music: 'silent' | 'playing' | 'fading' | 'off';
}
```

- `music` is `silent` while an opening plays without the theme: before the page's first input, without Web Audio, before the theme is decoded, muted or at volume 0; `time` then follows the scene clock.
- `playing` while the theme plays; `time` then follows its playback position.
- `fading` during the 0.5 s fade after a skip, then `off`; `off` when no opening theme plays (also after a natural end or a hidden page).

## `snapshot().scene` and `select`

`scene` is `opening` while the opening is on top; `select` is null then (it is non-null only while scene `title` is on top), and is again the select as drawn, with the same `highlight`, once the opening ends.

## `drawn()`

While scene `opening` is on top, `drawn().characters` lists the characters the opening draws (at most 40), each with `key` (for example `hero.dash`, `enemy.slab`, `boss.streak`), `id` null, `texture`, `frame`, `flipX`, `angle` 0, `animation` (`walk` or `idle`) and `frameRate`, `tint` null, feet point `x`, `y` and `width`, `height` in CSS px. For every entry `width / frameWidth` and `height / frameHeight` are the same whole number, where `frameWidth = frameSize` and `frameHeight = frameHeight ?? frameSize` of its visual (Streak 96×64, Glyph 72×96). The other `drawn()` fields are empty.

## `pause()`, `resume()`, `step()`

Unchanged: they act on runs only and do nothing to the opening.
