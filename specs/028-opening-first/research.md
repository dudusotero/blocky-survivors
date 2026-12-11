# Research: Opening first, then a title screen that waits for a key

Facts from `main` at 2cb4ab9 (after spec 027's last slice, game version 0.22.0, constitution 1.0.2) and from the installed Phaser 4.2.1. No item was left as NEEDS CLARIFICATION.

## R0. What main does today

- `TitleScene` (key `title`, the select) is the first scene of the Phaser config, so Phaser starts it at load. It loads the three atlases in `preload`, sends a room link on to `RoomScene` at the top of `create`, fetches the theme after its layout, counts the 15 s idle in `update` and launches `OpeningScene` over itself, paused. `OpeningScene` ends with `scene.stop()` and `scene.resume('title', { closedAt })`.
- Every scene after a run, a room or Options reaches the select through `TitleScene.KEY` (`src/scenes/GameScene.ts`, `src/scenes/RoomScene.ts`, `src/scenes/OptionsScene.ts`); none refers to the opening.
- Co-op quick chat (spec 027) and the HUD numbers (spec 026) touch `GameScene`, `RoomScene` and the debug API only. `snapshot()` gained `chat` and `hudBars`; nothing in them depends on which scene starts first.
- `GAME_VERSION` (`src/net/version.ts`) is `package.json`'s version, also defined in unit tests through `vite.config.ts`.

## R1. The title screen is a held phase of the opening scene

- **Decision**: `OpeningScene` (key `opening`) has two phases, `playing` (the ten shots) and `held` (the title screen). A skip, the natural end and a hidden page switch it to `held`; 15 s idle there switches it back to `playing` from 0; an input that leaves starts the select with `scene.start(TitleScene.KEY)`, which shuts the opening scene down for the rest of the page load. `create` builds what both phases share (background, flash, CRT overlay, listeners); `play()` and `hold()` switch phases. `snapshot().scene` is `opening` in both phases.
- **Rationale**: the title screen is the logo shot's last frame, so the same drawing, CRT overlay, resize handling and layout are already there; a second scene would have to rebuild them and hand input over between scenes one more time.
- **Alternatives**: a new `titleScreen` scene (duplicates the logo drawing and the CRT look, one more input hand-over); keeping the opening over a paused select (the select would exist and be reported before it is ever shown, against FR-001).

## R2. The held frame

- **Decision**: `poses.ts` exports `holdPose(layout)`: the logo shot posed at `OPENING_LENGTH`. `hold()` builds it from the current layout, hides the flash, forgets the current flash cue, calls `cameras.main.resetFX()` and shows the CRT overlay. A resize builds it again from the new layout.
- **Rationale**: at 29.124 s the last lightning (28.7 + 0.3 s), the last flash (28.7 + 0.15 s), the slam and its shake are over, the three heroes stand at full alpha, and the prompt is 0.024 s past a beat, so it is near its brightest (alpha 0.97). A skip in the middle of the logo shot would otherwise keep a running shake or a half-faded flash. The pose's time never advances, so nothing on the title screen moves and Reduce effects has nothing to turn off (FR-003, FR-007).

## R3. Which screen a page load starts on

- **Decision**: a pure `firstScreen({ debug, opening, joinsRoom })` in `src/ui/firstScreen.ts` returns `'select'` when `joinsRoom`, else `'select'` when `debug && !opening`, else `'opening'`. `src/main.ts` passes `joinsRoom = coop !== null && flags.room !== undefined` and puts the chosen scene first in the Phaser scene list, since Phaser starts only the first one. A room link keeps today's path: the select's `create` sends it on to the friend menu before drawing anything.
- **Rationale**: the rule is one small table, testable without Phaser. The order of `opening` and `title` in the list no longer matters for drawing, because they are never shown together; Options stays last.
- **Consequence**: a reload during a room keeps its `room=<code>` address, so it rejoins with no opening, as today.

## R4. Atlases, room links and the theme move ahead of the opening

- **Decision**: the atlas loading and texture filters move from `TitleScene.preload` to `loadAtlases(scene)` in `src/scenes/atlases.ts`, called from the `preload` of both `OpeningScene` and `TitleScene`; it skips what is already loaded, so whichever scene starts first loads them once. Room links are routed by R3 before any scene starts. `OpeningScene.create` calls `sound.loadTheme(OPENING_THEME)` after its first frame is laid out; `TitleScene` no longer fetches it.
- **Rationale**: FR-001 wants the art loaded before the opening starts and FR-007 wants the theme fetched only once the first opening has started. `loadTheme` already fetches at most once per page load. A page that starts on the select (`?debug=1` alone or a room link) never plays an opening, so it no longer downloads the theme.

## R5. One input, one step: opening → title screen → select

- **Decision**: spec 025's rule (its R2, as fixed in PR #185) carries over to both steps.
  - `OpeningScene` keeps `ignoreBefore = performance.now()`, raised at `create`, `play()` and `hold()`. Its key handler acts only when `!event.repeat`, `event.timeStamp >= ignoreBefore` and the event was not handled before (a `WeakSet`, as the select has, since Phaser replays its key queue when several keys land in a frame). Its pointer handler compares `pointer.event.timeStamp`, never `pointer.downTime`, which Phaser leaves stale after a lost mouse up.
  - The opening and the title screen act on the press. A release acts only on a link whose press was recorded on the title screen (R7), so the release of the press that ended the opening does nothing, wherever it lands.
  - The select already ignores keys and presses older than its `create`, auto-repeats, and releases without a press of its own, so the input that leaves the title screen never acts there. That code stays; only its comments change.
- **M**: the page's `window` M listener runs before Phaser's. It returns while `openingStatus.playing` is true or `openingStatus.titleScreen` is not null, so M only ends the opening or leaves the title screen.

## R6. The idle count and a hidden page

- **Decision**: the count of `src/ui/openingIdle.ts` (unchanged logic) moves from the select to the `held` phase: advanced in `OpeningScene.update`, restarted by `hold()`, any key press, pointer press or pointer move and the game's `VISIBLE` event; when due, `play()`. The select loses its count, its `VISIBLE` and `POINTER_MOVE` listeners and its opening flags. `HIDDEN` during `playing` calls `hold()` with the theme stopped; during `held` it does nothing.
- **Rationale**: Phaser's loop stops on a hidden page, so hidden time never counts, and `VISIBLE` restarts it (FR-006). The select can never start the opening because it no longer knows about it.

## R7. Opening a link on the release

- **Finding** (a probe with the repository's Playwright 1.65.2: a page calling `window.open(url, '_blank', 'noopener')` from one DOM event, tabs opened by one tap or click):

  | Browser launch | `touchstart` | `touchend` | `mousedown` | `mouseup` |
  |---|---|---|---|---|
  | Chromium, default (headless shell) | opens | opens | opens | opens |
  | Chromium, `ignoreDefaultArgs: ['--disable-popup-blocking']` (headless shell) | opens | opens | opens | opens |
  | Chromium, `channel: 'chromium'` and `ignoreDefaultArgs: ['--disable-popup-blocking']` | **blocked** | opens | opens | opens |
  | WebKit | opens | opens | opens | opens |

  Dropping the flag is not enough: the headless shell blocks nothing. Only the full Chromium (`channel: 'chromium'`, installed by the same `playwright install chromium`) with the flag dropped behaves like a phone. Playwright's WebKit never blocks, so Safari on iOS rests on the HTML standard's list of activating events, which has `touchend` and not `touchstart`.
- **Finding**: Phaser 4.2.1 dispatches `POINTER_UP` inside the DOM `touchend` or `mouseup` handler (`TouchManager.onTouchEnd` → `InputManager.onTouchEnd` → `updateInputPlugins`), so a `window.open` called there runs in the real input event. A cancelled touch also arrives as a pointer up, with `wasCanceled`.
- **Decision**: a pure press tracker in `src/ui/titleLinks.ts`: `pressLink(links, pointerId, x, y)` returns a press when the point is on a link, else null; `releaseLink(press, links, pointerId, x, y, canceled)` returns the link's address only when the same pointer is released on the same link and not cancelled. `OpeningScene` calls `window.open(url, '_blank', 'noopener')` synchronously in its `POINTER_UP` handler: no timer, promise or next-frame queue in between. A press on a link never leaves the title screen; a press anywhere else leaves at once. `play()`, `hold()` and a resize drop a pending press.
- **Checks**: a unit test that the press returns no address and only the matching release does (T021), and Web QA in the Chromium that blocks (quickstart D2, T025).
- **Alternatives**: DOM `<a>` elements over the canvas (native activation, but a second layout and input system over the game, focus and Tab handling that "any key leaves" contradicts, and nothing in `drawn()` or the resize path covers them); opening on the press (blocked on phones).

## R8. Where the version and the links go

- **Decision**: `openingLayout(width, height)` gains `footer`: `size` (the font, `clamp(0.6 × prompt size, 12, 16)` px), `version` and `links` (two rectangles), all 44 px high on the bottom edge. The version and "Source on GitHub" stand at the left, "by Eduardo Sotero" at the right, 16 px from the screen's sides (less on screens too narrow for that: 5 px at 320 px wide) and 6 px apart. Widths are estimated at 0.6 of the font size per character (8 for the version), as the prompt's width already is, and never under 44 px. When the space beside the prompt is at least the left group's width, the prompt stays where it is; otherwise its bottom is raised to at most `height − 48`, so the row lies below it. The opening's own prompt uses the same place, so nothing jumps when the title screen appears.
- **Numbers** (px, from the formulas above and main's `logoPlaces`):

  | Screen | Free below the prompt today | Free beside it | Left group needs | Place | Prompt bottom | Row top |
  |---|---|---|---|---|---|---|
  | 1280×720 | 43 | 439 | 259 | beside | 677 | 676 |
  | 390×844 | 51 | 66 | 202 | below | 793 | 800 |
  | 844×390 | 23 | 293 | 202 | beside | 367 | 346 |
  | 360×640 | 38 | 65 | 202 | below | 602 → 592 | 596 |
  | 375×548 | 33 | 65 | 202 | below | 515 → 500 | 504 |
  | 640×280 | 17 | 205 | 202 | beside | 263 | 236 |
  | 768×1024 | 61 | 183 | 259 | below | 963 | 980 |
  | 1024×768 | 46 | 311 | 259 | beside | 722 | 724 |

  The heroes' feet stay above the row at every one of these sizes. The prompt moves only where the row would cover it (360×640 and 375×548 here), by 10 to 15 px.
- **Drawing**: `src/scenes/TitleScreenView.ts` draws the version in the muted text colour and the links in the text colour with a thin underline, above the CRT overlay, so its scanlines and dark corners never dim 12 px text. A separate file, as `ChatView.ts` is, keeps `OpeningScene` to phases and input.

## R9. Test mode

- **Decision**: `OpeningStatus` gains `titleScreen: TitleScreenSnapshot | null`, set by `hold()` and on a resize, null in `play()` and on leaving; the M listener and the debug API both read it. `snapshot().titleScreen` is a frozen copy; `snapshot().opening` still copies only its four fields. `name`, `prompt` and `version.rect` are the bounds of the text objects as drawn, so Web QA sees the real font; each link's `rect` is its touch rectangle. Details in [contracts/debug-api.md](./contracts/debug-api.md).

## R10. Spec wording carried with this plan

Wording only, no change of scope: the notes below marked "spec.md", the constitution reference (v1.0.2), the music check's SC number, and today's version (0.22.0).

## Spec review notes (PR #195, review 6305963907 and its inline comments)

| # | Note | Where it is handled | Tasks |
|---|---|---|---|
| 1 | A link must open on the release, inside the input event; Playwright's Chromium cannot catch a blocked tab | spec.md FR-004 and SC-005; R7 (probe, decision, two checks); quickstart D2 with the launch options that do block | T021, T023, T025 |
| 2 | The 44 px link areas do not fit below the prompt at 1280×720 and 844×390, and may cover it | spec.md FR-004, third clarification and Assumptions; R8 (corners beside the prompt, or a raised prompt with the row below) with the layout test at ten sizes | T020, T022, T025 |
| 3 | SC-004's room check uses `?debug=1&room=<code>`, which never tests FR-001's `?opening=1` | spec.md SC-004 now uses `?debug=1&opening=1&room=<code>`; R3's `joinsRoom` wins over `opening` in the unit test; quickstart C2 | T001, T010, T017 |
| 4 | SC-002 "the highlight unchanged" has no earlier state | spec.md SC-002 now says `select.highlight` `dash`; quickstart A2 | T013 |
| 5 | The music check is SC-003, not SC-004 | spec.md Assumptions; quickstart B2 | T016 |
| 6 | The logo is drawn in capitals, on two lines in portrait; give the version and links a minimum font size | spec.md FR-003 (as the logo shot draws it) and FR-004 (at least 12 px); R2, R8 | T003, T020, T022 |
| 7 | Constitution I, for the owner | Settled by the owner's merge of PR #197 (v1.0.2); spec.md "Changes to earlier specs" cites it; Constitution Check in plan.md | none (docs, done here) |
