# Data Model: Opening with sound

All of it is view data: nothing enters the run state, the state hash or browser storage.

## Title phase (`src/ui/titleFlow.ts`)

| Phase | On screen |
|---|---|
| `toStart` | the title screen of a page load |
| `starting` | the same screen while the start waits for the sound or the music |
| `playing` | the opening |
| `toPlay` | the title screen after an opening |
| `left` | the select takes over; final |

`nextPhase(phase, event)`; an event not listed leaves the phase as it is:

| Event | `toStart` | `starting` | `playing` | `toPlay` |
|---|---|---|---|---|
| `key` (`accepted`) | `starting` if accepted | `left` | `left` | `left` |
| `press` (outside the links, where shown) | stays | `left` | `left` | `left` |
| `release` (`accepted`; of a press recorded in `toStart`, not cancelled) | `starting` if accepted | stays | stays | stays |
| `start` (`startsNow` is true) | stays | `playing` | stays | stays |
| `end` (29.124 s) | stays | stays | `toPlay` | stays |
| `hidden` | stays | `toStart` | `toPlay` | stays |
| `replay` (15 s idle and `mayReplay`) | stays | stays | stays | `playing` |

A press on a link, mouse movement and the page being shown again are not events of this table.

Entering a phase, in `OpeningScene`: every change raises `ignoreBefore` and forgets the recorded press.

| Change | Also |
|---|---|
| to `starting` | remember the time; the screen stays as drawn |
| to `playing` | `play()` as today: the clock and the theme start, the title screen goes |
| `playing` → `left` | the theme fades over 0.5 s; the select starts |
| `playing` → `toPlay` | the theme stops; the idle count starts at 0; the title screen shows |
| `starting` → `toStart` | the title screen shows with the start prompt |
| `starting` or `toPlay` → `left` | the select starts |

## Start (`OpeningScene`, only in `starting`)

| Field | Type | Rule |
|---|---|---|
| `startedAt` | number | `performance.now()` of the accepted input; the wait is the time since then |

- `startsNow(readiness, waitedMs)`: `readiness !== 'waiting' || waitedMs >= START_LIMIT_MS` (5000).
- `promptFor(phase, waitedMs)`: `toPlay` → "Tap or press a key to play"; `starting` from `LOADING_AFTER_MS` (500) on → "Loading the music…"; otherwise "Tap or press a key to start".

## Start press (`OpeningScene`, only in `toStart`)

| Field | Type | Rule |
|---|---|---|
| `pointerId` | number or null | the pointer of the last press outside the links |

Cleared by that pointer's release (cancelled or not) and by every change of phase.

## Sound (`src/audio/`)

| Field | Rule |
|---|---|
| `usable` (on `SoundPlayer`) | false when the browser has no audio context or creating one threw; true otherwise, also before the first input |
| `themeReadiness` (on `Sound`) | `silent`: output level 0, not usable, no theme loader, or the theme `failed`; `ready`: decoded and the context runs; otherwise `waiting` |
| `mayReplay` (on `Sound`) | the context runs, or the player is not usable |

## Page activation (`src/input/activation.ts`)

`pageActivated(nav)`: `nav.userActivation?.hasBeenActive ?? true`.

## Opening status (`src/scenes/OpeningScene.ts`)

| Field | `toStart`, `starting` | `playing` | `toPlay` |
|---|---|---|---|
| `playing` | false | true | false |
| `shot`, `time` | null | as today | null |
| `music` | `off` | `playing` or `silent` | `off` |
| `titleScreen` | as drawn | null | as drawn |

After a skip `music` goes from `fading` to `off` while the select is shown. `playing` and `titleScreen` keep their last value until the scene shuts down on the next frame (research.md R6).
