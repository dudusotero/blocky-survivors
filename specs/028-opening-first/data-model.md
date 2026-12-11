# Data Model: Opening first, then a title screen that waits for a key

All of it is view data: nothing enters the run state, the state hash or browser storage.

## First screen (`src/ui/firstScreen.ts`)

`firstScreen({ debug, opening, joinsRoom })` returns `'opening' | 'select'`:

| `joinsRoom` | `debug` | `opening` | Result |
|---|---|---|---|
| true | any | any | `select` (which sends the link on to the friend menu) |
| false | false | false | `opening` |
| false | true | false | `select` |
| false | true | true | `opening` |

`opening` is never true without `debug` (`src/debug/flags.ts`).

## Opening phases (`src/scenes/OpeningScene.ts`)

| From | Event | To | Also |
|---|---|---|---|
| (created) | atlases loaded | `playing` | theme fetched once, after the first frame is laid out |
| `playing` | key press, tap or click | `held` | theme fades over 0.5 s |
| `playing` | `OPENING_LENGTH` reached | `held` | theme has ended |
| `playing` | page hidden | `held` | theme stopped at once |
| `held` | 15 s idle | `playing` from 0 | theme plays if the page had an input |
| `held` | press and release on the same link | `held` | the link's page opens in a new tab |
| `held` | key press, or a press outside the links | (left) | the select starts; the scene never starts again in this page load |

`ignoreBefore` (ms, the clock of `event.timeStamp`) is raised at every entry to `playing` or `held`; input older than it never acts.

## Opening status (`src/scenes/OpeningScene.ts`, created in `src/main.ts`)

| Field | Type | Rule |
|---|---|---|
| `playing`, `shot`, `time`, `music` | as spec 025 | in `held`: false, null, null, and `fading` or `off` |
| `titleScreen` | `TitleScreenSnapshot \| null` | non-null only in `held`; never non-null while `playing` is true |

## Title screen snapshot (`src/debug/api.ts`)

| Field | Type | Rule |
|---|---|---|
| `width`, `height` | number | screen size in CSS px |
| `name`, `prompt` | Rect | bounds of the texts as drawn |
| `version` | `{ text, rect }` | `text` is `v` + `GAME_VERSION` |
| `links` | `{ text, url, rect }[]` | exactly two, in the order of Title link; `rect` is the touch rectangle |

## Title link (`src/ui/titleLinks.ts`)

| Field | Type | Rule |
|---|---|---|
| `text` | string | from `TEXT`: "Source on GitHub", then "by Eduardo Sotero" |
| `url` | string | `https://github.com/dudusotero/blocky-survivors`, then `https://github.com/dudusotero`, opened exactly as written |

## Link press (`src/ui/titleLinks.ts`)

`{ pointerId, index }` (the pointer's id and the link's place in the list), or null. Set by a press on a link's rectangle, cleared by any release of that pointer, a phase change or a resize. It yields the link's `url` only when the same pointer is released, not cancelled, over the same link.

## Footer (`src/ui/openingLayout.ts`)

| Field | Type | Rule |
|---|---|---|
| `size` | number | font px, 12 to 16, smaller than the prompt's |
| `version` | Rect | inside the screen |
| `links` | `[Rect, Rect]` | each at least 44×44, inside the screen; none overlaps the other, `version`, the logo or the prompt |

## Idle count (`src/ui/openingIdle.ts`)

Unchanged (`elapsedMs`, due at `IDLE_MS` 15 000); it now runs in `held` only, restarted by entering `held`, any key press, pointer press or pointer move, and the page shown again.
