# Research: Opening with sound

Facts from `main` at 4aae7d2 (game version 0.25.0, constitution 1.0.3) and Phaser 4.2.1. Measurements in Playwright 1.65.2 on Windows, on that commit's production build and on a throwaway prototype of this plan that was removed before the commit. No item was left as NEEDS CLARIFICATION.

## R0. What main does today

- `OpeningScene` (key `opening`) is the first scene in normal play and with `?debug=1&opening=1`. `create` calls `play()` and then `loadTheme`. Its phases are `playing`, `held` and `left`; every input acts on the press, and only a link acts on the release.
- `src/main.ts` calls `player.unlock()` (create the audio context once, `resume()` it when it does not run) and `theme.prepare()` in capture listeners on `window` for `pointerup`, `touchend`, `click` and `keydown`. Nothing else creates or resumes the context.
- A capture listener on `window` runs before Phaser's handlers for the same event. Phaser handles `keydown`, `touchend`, `touchcancel` and `mouseup` synchronously inside the DOM event.
- The theme loader fetches once, decodes once a context exists and reports `failed` after a failed fetch or decode. Without audio support it stays at `fetched` for good, so its state alone cannot tell "not yet" from "never" (R4).

## R1. The phases are a pure function

- **Decision**: `src/ui/titleFlow.ts` exports `TitlePhase`, `TitleEvent`, `nextPhase(phase, event)`, `promptFor(phase, waitedMs)` and `startsNow(readiness, waitedMs)` ([data-model.md](./data-model.md)). `OpeningScene` has one method, `go(event)`, that asks `nextPhase`, returns when the phase stays, and otherwise does the side effects of leaving the old phase and entering the new one.
- **Rationale**: the feature is mostly a table of what an input does where, and the table can be tested without Phaser. The time and the sound stay at the edges as plain values.
- **Alternatives**: more `if`s in the scene's handlers (the rules would be spread over four listeners and `update`, with no unit test); a second scene for the first title screen (duplicates the drawing, as spec 028 R1 found).

## R2. Which input is accepted

- **Decision**: `pageActivated(nav = navigator)` in `src/input/activation.ts` returns `nav.userActivation?.hasBeenActive ?? true`. The scene reads it inside the key or release handler and passes the result in the event. No key is named.
- **Measured**: the report is already up to date inside the handlers Phaser calls, for `keydown`, `mouseup` and `touchend` in Chromium and for `keydown` in WebKit. Esc as the first key leaves it false.
- **Note**: the report stays true for the whole page load. After a press on a link, Esc starts the opening too, with music (spec, Assumptions).

## R3. Where the browser is asked for sound

- **Decision**: only the four listeners of `src/main.ts` call `unlock()`, as today. `OpeningScene` never does, not when the 15 s end, not on `VISIBLE` and not while a start waits.
- **Rationale**: Chrome lets a page resume its context at any moment after one input, so a call outside an input would bring back sound the browser had stopped and replay the opening against FR-005 and SC-004. It is also the only place where Safari accepts the call. Order works out by itself: `unlock()` runs in the capture listener of the event that starts the opening, before Phaser hands that event to the scene.
- **Consequence**: an input that is not accepted, such as Esc, also calls `unlock()`, and Chrome writes its warning that the context was not allowed to start. It is a warning, expected by SC-005. The next accepted input resumes the same context.

## R4. When the opening starts

- **Decision**: `Sound.themeReadiness()` returns `silent` when nothing is to be waited for (output level 0, no audio support, theme `failed`), `ready` when the theme is decoded and the context runs, else `waiting`. While `starting`, each frame starts the opening unless the answer is `waiting` and less than 5000 ms have passed since the input, by `performance.now()`. `play()` then calls `startTheme` as today, which plays the music if it can.
- **Audio support**: `SoundPlayer.usable()` is false when the browser has no `AudioContext` or creating one threw.
- **Rationale**: one question covers the normal case (the context needs about 0.15 s), a slow download, mute, a failed download and no audio, and the 5 s limit covers the rest, such as a context that never runs. `performance.now()` and not the frame delta, because Phaser caps the delta of a slow frame.
- **The download** starts in `create`, after the title screen is laid out (`loadTheme`, unchanged, at most once).
- **Measured on the prototype**: start with the music at hand under 0.3 s; muted 70 ms; failed download 61 ms; no answer 5067 ms; no audio support (WebKit) 91 ms.

## R5. One press, one step

- **Keyboard**: acts on `keydown` only, never on a repeat, on an event older than the phase or on an event already handled (Phaser replays its key queue). Unchanged from spec 028 R5.
- **Mouse and touch on the `toStart` screen**: a press outside the links only records its pointer (the last one wins). The release of that pointer, anywhere, is the `release` event. `pointer.wasCanceled` (a `touchcancel`) forgets the press and starts nothing.
- **Mouse and touch elsewhere**: act on the press. The release of the press that started the opening does nothing, because by then the phase has changed and only a link acts on a release.
- **The click after a tap**: Phaser cancels `touchend` on the canvas, so the browser adds no mouse events and no click. If a `click` does come, only `unlock()` listens to it.
- **The select**: it already ignores keys and presses older than its `create`, repeats, and releases without a press of its own (spec 028 R5). That now also covers the input that skips the opening; its code stays as it is.
- **A link's press** survives the redraw that puts "Loading the music…" on the screen 0.5 s after a start: only a resize, the start of an opening or its end drops it. Today every redraw drops it, so that line moves.
- **Measured on the prototype**: 20 key repeats over 1 s start and never skip; a finger down for 1 s starts nothing, its release does; a cancelled touch starts nothing; a mouse click starts on release and the opening goes on; a tap on a hero card's place during the opening picks nothing.

## R6. The skip leads to the select

- **Decision**: leaving `playing` by an input fades the theme (0.5 s) and starts the select with `scene.start(TitleScene.KEY)`. The theme's `onEnded` callback sets `status.music` to `off` although the scene has shut down; it belongs to the audio source, not to the scene's clock.
- **M**: the listener in `src/main.ts` mutes unless `status.playing` is true or `status.titleScreen` is not null. Phaser swaps scenes on the next frame, so `playing` (like `titleScreen` today) keeps its value until the scene's `SHUTDOWN`. An M in that frame then never mutes.

## R7. The replay

- **Decision**: `Sound.mayReplay()` is `running() || !usable()`. In `toPlay` the 15 s count runs as today and, once due, the replay starts in the first frame in which `mayReplay()` is true. The count is not reset while the sound is stopped, so a sound that comes back by itself plays the opening then (spec, Assumptions).
- A replay never waits: `play()` starts the theme if it is decoded and is silent otherwise.
- `openingTime` and the switch to the frame clock when the context stops in the middle of an opening stay as they are.

## R8. The prompts

- **Decision**: `TEXT.startPrompt`, `TEXT.loadingPrompt` beside `TEXT.openingPrompt`; `holdPose(layout, prompt)`. The scene keeps the text it drew and reports it as `promptText`.
- **`openingLayout` stays**: its box is 14.3 times the font size wide (26 characters at 0.55 em), and the longest prompt measures 11.3 times (316 px at 28 px). Widening the box for the 27th character would push the prompt up at 640×280, where the footer fits beside it with 3 px to spare.
- **Checks**: a unit test that each prompt, at half an em per character, fits the box at the three sizes; screenshots in Web QA.

## R9. Measuring the sound

- **Decision**: the script in [quickstart.md](./quickstart.md). It puts an analyser in front of the speakers, and the page writes the level and the snapshot to the console every 100 ms, so the test reads both without running anything in the page.
- **Tried on today's production build**: the first opening is silent in every sample, with no context; the replay after a key gives −43.8 to −33.7 dBFS in every sample from 0.2 to 1 s of the opening; 1 s after a skip every sample is silent.
- **Tried on the prototype**: every check of the script passes, including the hidden page through plain CDP and the room link. The end came 29.2 s after the start and the replay 15.0 s after the end.
- **A suspended context** keeps the analyser's last block, so the meter reports silence whenever the context does not run.

## Review notes of PR #222

| # | Note | Where it went |
|---|---|---|
| 1 | FR-003: a muted game waits for nothing; a link's new tab hides the page | spec.md FR-003; R4 |
| 2 | FR-005: `resume()` only inside an input | spec.md FR-005; R3 |
| 3 | FR-002: a browser without `userActivation` | spec.md Terms, "Accepted input"; R2 |
| 4 | FR-004: which edge counts while a start waits | spec.md FR-004; R5 |
| 5 | Three more statements of spec 025 no longer hold | spec.md "Changes to earlier specs"; checked against spec 025: User Story 3's second scenario (skip, then replay) no longer holds either |
| 6 | Links count only where they are shown | spec.md Terms, "Input" |

The spec's section on principle I now refers to constitution v1.0.3 (#223), which was merged after the spec.

## Questions answered by the agent

- Which mouse buttons start the opening? Any, as every button skips it today. (auto-answered by agent)
- What if two fingers press on the first title screen? The last press counts, so a release the browser never reported cannot block the next one. (auto-answered by agent)
- Does slice 1 go to `main` with rules that nothing calls yet? Yes: it keeps slice 2, which touches input and audio start, small enough to build and review in one go. (auto-answered by agent)
