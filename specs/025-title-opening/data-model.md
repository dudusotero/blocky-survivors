# Data Model: An animated opening on the title screen

All of it is view data: nothing enters the run state, the state hash or browser storage.

## Shot (`src/render/opening/shots.ts`)

| Field | Type | Rule |
|---|---|---|
| `name` | `'horde' \| 'burst' \| 'dash' \| 'brick' \| 'orbit' \| 'trio' \| 'chase' \| 'clear' \| 'bosses' \| 'logo'` | FR-003 order |
| `start` | number (s) | 0 for `horde`, else the previous shot's `end` |
| `end` | number (s) | a bar downbeat `beat(k)`, k ∈ {12, 16, 20, 24, 28, 32, 40, 48, 60}; `OPENING_LENGTH` (29.124) for `logo` |
| `hits` | `readonly Hit[]` | in time order, each `start ≤ at ≤ end` |

**Hit**: `{ kind, at, who? }` with `kind` one of `rush`, `flash`, `panel`, `card`, `bolt`, `brace`, `wave`, `reveal`, `slam`, `lightning`, `prompt`; `at` a beat `beat(k)` or `ACCENT_BRACE` (17.3, `brace` only); `who` the hero (`panel`, `card`) or boss kind (`reveal`). The full list is in research.md R5.

Constants: `BEAT_ORIGIN = 0.3`, `BEAT = 0.4`, `beat(k) = BEAT_ORIGIN + BEAT × k` (rounded to 1 ms), `OPENING_LENGTH = 29.124`, `ACCENT_BRACE = 17.3`. `shotAt(t)`: the shot with `start ≤ t < end`, `logo` for `t ≥ 24.3`, null for `t ≥ OPENING_LENGTH`.

## Opening layout (`src/ui/openingLayout.ts`)

`openingLayout(width, height)` returns, for the screen in CSS px:

- `scales`: one whole number ≥ 1 per character group and shot (`hordeEnemy`, `hero`, `panelHero`, `boss`), from `wholeScale(artW, artH, boxW, boxH)` with `artW = frameSize`, `artH = frameHeight ?? frameSize` of each visual; the same number on both axes.
- `panels`: three diagonal panel quads (dash, brick, orbit) for the hero shots and the trio, each with its hero rect and name-card rect.
- `bosses`: per boss, its resting rect (low, about 60 % of the height) and banner rect.
- `logo` and `prompt` rects.

Rule: every rect lies inside `0..width × 0..height` (positions rounded to whole pixels).

## Pose (`src/render/opening/poses.ts`)

`poseShot(shot, time, layout)` returns a `Pose`, pure:

| Field | Type | Rule |
|---|---|---|
| `characters` | `CharacterPose[]` | at most 40 for every shot and time; each `{ key, frame, x, y, scale, flipX, alpha }` with `key` a manifest visual key, `x`, `y` whole pixels and `scale` the layout's whole number for its group |
| `shapes` | `ShapePose[]` | a fixed number per shot; each a rectangle or polyline with a manifest colour and an alpha 0 to 1 |

## Idle count (`src/ui/openingIdle.ts`)

`{ elapsedMs: number }`. `restartIdle` sets 0; `advanceIdle(idle, deltaMs)` adds and returns `elapsedMs ≥ IDLE_MS` (15 000).

Restarted by: select create, select resume (Options closed, opening ended), any key press, pointer press or pointer move on the select, page visible again.

## Opening status (`src/main.ts`, shared)

| Field | Type | Rule |
|---|---|---|
| `playing` | boolean | true from the opening's create until it ends; read by the M listener (R3) |
| `shot` | shot name or null | null when not playing |
| `time` | number (s) or null | null when not playing; theme position while `music` is `playing`, else the scene clock |
| `music` | `'silent' \| 'playing' \| 'fading' \| 'off'` | see transitions |

**Music transitions**:

- opening starts: `playing` if the theme started (first input happened, Web Audio, buffer decoded, output level > 0), else `silent`;
- skip while `playing`: `fading`, then `off` once the 0.5 s fade has stopped the source;
- natural end, skip while `silent`, or hidden page: `off`.

## Theme (`src/audio/theme.ts`, `src/audio/player.ts`)

| Field | Type | Rule |
|---|---|---|
| `state` | `'idle' \| 'fetching' \| 'fetched' \| 'decoded' \| 'failed'` | `idle → fetching → fetched → decoded`, or `failed` (silent, no log); fetched at most once per page load, only after the select is first shown; decoded once the player has a context |
