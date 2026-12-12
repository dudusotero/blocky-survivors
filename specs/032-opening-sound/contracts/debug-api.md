# Contract: test mode for the opening with sound

Changes `specs/028-opening-first/contracts/debug-api.md` and `specs/005-sound/contracts/debug-api.md`; everything else is unchanged.

## URL flags

| Address | What the page opens on |
|---|---|
| no `?debug=1` | the title screen, "Tap or press a key to start" |
| `?debug=1` | the select; no title screen or opening in that page load |
| `?debug=1&opening=1` | the title screen, as in normal play |
| `?room=<code>` (valid code, relay address known), with any of the above | the friend menu joining that room; no title screen or opening in that page load |

## `snapshot().titleScreen`

Gains one field; still null unless the title screen is shown:

```ts
promptText: string; // the prompt as drawn, whose bounds are `prompt`
```

| `promptText` | Meaning |
|---|---|
| `Tap or press a key to start` | the title screen of a page load, no opening yet; also during the first 0.5 s of a start |
| `Loading the music…` | a start has waited 0.5 s or more for the sound or the music |
| `Tap or press a key to play` | the title screen after an opening |

## `snapshot().sound`

Gains one field, present before any run:

```ts
running: boolean; // the page's audio context exists and is in the state 'running'
```

It says whether the browser lets the page play sound, not whether something is audible: a muted game's sound runs too. It is false before the first accepted input and in a browser without audio support.

## `snapshot().opening`

Keeps its four fields. While a start waits, `playing` is false, `shot` and `time` are null and `music` is `off`. `music` is `playing` from the start of an opening with music and `silent` during one without it. After a skip it goes from `fading` to `off` while `scene` is `title`. In the one frame between a skip and the select, `playing` may still be true while `scene` is `opening`.

## `drawn()`, `pause()`, `resume()`, `step()`

Unchanged.
