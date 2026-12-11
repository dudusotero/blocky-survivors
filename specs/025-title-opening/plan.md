# Implementation Plan: An animated opening on the title screen, cut to our own theme

**Branch**: `dudusotero/132-plan` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/025-title-opening/spec.md` (GitHub issue #132), building on `specs/003-heroes/`, `specs/005-sound/`, `specs/007-select-short-landscape/`, `specs/013-pixel-art/`, `specs/017-power-glow/`, `specs/019-bosses-anvil/` and `specs/024-bosses-streak-glyph/`

## Summary

After 15 s without input on the character select, the select pauses (as it does under Options) and a new view-only scene, `opening`, is launched over it. The opening plays ten shots whose cut and hit times are plain data (`src/render/opening/shots.ts`), on the beat grid of the theme `src/assets/audio/opening-theme.mp3`. Every object of a shot is posed as a pure function of the opening's time, so a shot can be built at its cut, laid out again on a resize and stays on the beat whether the time comes from the theme's playback position or from the scene clock. Characters come from the manifest's atlases at a whole-number scale chosen by pure layout helpers in `src/ui/openingLayout.ts`; speed lines, the burst, panels, warnings, lightning and the CRT look are flat shapes drawn by code. Any key press, tap or click ends the opening: the opening scene stops and the select is resumed (not restarted) with the time of the end as its new "ignore input before" mark, so the ending press never reaches it; the page's M listener skips mute while the opening plays. The theme is fetched once after the select is shown, decoded in the page's only audio context and played through its master gain, so volume and mute apply; it fades out in 0.5 s on a skip and stops with every other sound on a hidden page. Test mode gains `?debug=1&opening=1` and `snapshot().opening`. No file in `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (nothing new is saved; FR-007, SC-006)

**Testing**: Vitest unit tests for the shot list (SC-001, US1 AS1), the layout helpers at 1280×720, 390×844 and 844×390 (SC-001), the idle count, the opening clock and music state, the `opening` flag and the `opening` snapshot field; Web QA per [quickstart.md](./quickstart.md) for every other acceptance scenario, once each

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: spec 012's frame measure over a whole opening at 390×844 with 4× CPU throttling: median ≤ 18 ms, none > 50 ms (SC-006); at most 40 characters and a fixed set of shapes per shot

**Constraints**: view only (`src/scenes/`, `src/render/`, `src/ui/`, `src/audio/`, with wiring in `src/main.ts` and `src/debug/` and the theme's reference in `src/assets/manifest.ts`); no file under `src/core/` changes; strings in `src/ui/text.ts`; no new art or audio file; the select keeps working exactly as before when no opening plays

**Scale/Scope**: new `src/scenes/OpeningScene.ts`, `src/render/opening/{shots,poses,draw}.ts`, `src/ui/openingLayout.ts`, `src/ui/openingIdle.ts`, `src/audio/theme.ts`; changes in `src/scenes/TitleScene.ts`, `src/main.ts`, `src/audio/{player,sound}.ts`, `src/assets/manifest.ts`, `src/ui/text.ts`, `src/debug/{api,flags}.ts`, tests, README.md, CLAUDE.md, CREDITS.md

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **A scene over the paused select** (R1): `TitleScene` pauses itself and launches `OpeningScene` on top, as `openOptions` does; a paused scene gets no input and no `update`, so the select's global `POINTER_DOWN` (which moves the highlight) cannot fire during the opening, and the idle count stops. The opening ends by `scene.stop('opening')` and `scene.resume('title', { closedAt })`: `init` and `create` never run again, so the highlight, hint and co-op notice stay as they were.
2. **The ending input does nothing else** (R2): `closedAt` is `performance.now()` at the end, later than the ending event's `timeStamp`; the select's existing `onResume` raises `ignoreKeysBefore` to it and clears its presses, and its `POINTER_DOWN` handler gains the same guard on `pointer.downTime`, so the same press, its auto-repeat and its release never act on the select even if Phaser hands the event to the resumed scene in the same frame.
3. **M while the opening plays** (R3): the page's `window` M listener in `src/main.ts` fires before Phaser's and skips `toggleMute()` while a shared `OpeningStatus.playing` is true; the opening scene then ends on that same key.
4. **Idle count** (R4): a pure count in `src/ui/openingIdle.ts` adds frame deltas in the select's `update` and restarts on create, on resume (Options closed, opening ended), on a key press, pointer press or pointer move, and when the page becomes visible again; due at 15 000 ms. In test mode it never fires without `opening=1`; with it, the first select of the page load starts the opening at once.
5. **Shots as data, poses as functions of time** (R5, R6): the shot list holds names, start and end times and hits on `beat(k) = 0.3 + 0.4 k`; every pose (positions, scales, alphas, which hit has fired) is a pure function of the opening time and the layout, so resize re-lays the current shot (`Scale.Events.RESIZE`) and a time jump never desynchronizes it.
6. **Crisp art** (R7): the layout picks one whole scale per character per shot from the screen size, applied to both axes, from each visual's frame width (`frameSize`) and height (`frameHeight ?? frameSize`); positions are rounded to whole pixels; Streak is drawn unrotated (angle 0) and Glyph without its bob, so their drawn sizes are exact multiples of 96×64 and 72×96.
7. **Theme playback** (R8, R9): `src/audio/theme.ts` fetches the theme's URL from the manifest once, after the select is first shown, and decodes it with the page's audio context when one exists; the player plays it through the master gain. It does not start at output level 0 (muted or volume 0) or before the first input, and the opening then runs on the scene clock with `music` `silent`. While it plays, the opening time is the context time minus the start time. A skip ramps its own gain to silence over 0.5 s and stops it (`fading`, then `off`); `stopAll()` also stops it, so a hidden page silences it.
8. **Effects and Reduce effects** (R10): the burst flash, logo flash and lightning flashes are full-screen additive rectangles, the logo shake a camera shake; each is skipped under Reduce effects and otherwise counted with `effects.count('flash')` or `effects.count('shake')`.
9. **Hidden page** (R11): the opening scene listens to the game's `HIDDEN` event and ends at once (the theme stops through `sound.stopAll()`); the select restarts its count on `VISIBLE`.
10. **Test mode** (R12): `UrlFlags.opening`, `snapshot().opening` on every scene, `drawn()` from the opening while scene `opening` is on top; `select` is already null when `title` is not on top.

## Spec review notes resolved (PR #176, review 6300267436 and inline comments)

| Note | Resolution |
|---|---|
| SC-002 screenshots 0.8 s into each shot miss Streak, Glyph, the clear's wave and catch landings mid-animation | Quickstart A2 screenshots each shot on its last beat, at `opening.time` 4.7, 6.3, 7.9, 9.5, 11.1, 12.7, 15.9, 19.1, 23.9, plus 27 for the prompt (R13); US1 AS2's "When each shot starts" reworded to "on each shot's last beat" in spec.md with this plan (wording only). |
| Streak (96×64) and Glyph (72×96) frames are not square; `frameSize` is one side | The layout scales by one whole number applied to the frame's width and height separately (R7); the unit test and quickstart check width ÷ frame width = height ÷ frame height = a whole number; "seen from below" is a low, looming placement at that uniform scale, never a skew or stretch (R7). |
| "Cut times all on the grid" read literally includes 0 and 29.124 | Wording fixed in spec.md: the nine cuts between shots lie on bar downbeats; the opening starts at 0 and ends at 29.124. The unit test checks the nine inner cuts (T005). |
| FR-007's folder list omits `src/main.ts`, `src/debug/` and the manifest; the M listener must skip `toggleMute` itself | FR-007 wording extended in spec.md; R3 puts the guard in the `window` listener of `src/main.ts` (T011). |
| `opening.music` undefined when muted or at volume 0 | `silent` also when muted or at volume 0; the theme is not started then and the time follows the clock (R8; contract; FR-008 wording in spec.md). |
| Resize during a shot | Poses are functions of time and layout; `RESIZE` re-lays the current shot at once (R6, T019). |
| SC-003 does not name its URL | SC-003 now names `?debug=1&opening=1` (wording); quickstart B uses it. |
| `TitleScene`'s global `POINTER_DOWN` moves the highlight | The select is paused during the opening (R1) and its `POINTER_DOWN` drops presses older than `closedAt` (R2). |
| Resume the select, do not restart it | `scene.resume('title', { closedAt })` (R1). |
| Raise `ignoreKeysBefore` when the opening ends | The existing `onResume` raises it to `closedAt` (R2). |
| A hidden page calls `sound.stopAll()`; the theme must join it | `player.stopAll()` also stops the theme (R9, T026). |
| `?debug=1&opening=1` extends the issue's test-mode sentence | Already in "Changes to earlier specs" (Test mode bullet); no change. |
| "40 characters fill a horde" | Assumption reworded to "reads as a horde" in spec.md (wording). |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | The opening never comes before the select and any input ends it without acting; no new menu, option or dependency; the theme is loaded after the select is shown and never delays it. |
| II. Original content | PASS | Cast, art and theme are the game's own (specs 013, 019, PR #167, PR #138); shots, cards and effects are original; the theme's license is already in `CREDITS.md`. |
| III. Deterministic core | PASS | No file in `src/core/` changes; the opening never creates or steps a run; view code only, unit-tested pure helpers. |
| IV. Spec-driven factory | PASS | Issue #132, spec merged (PR #176); plan, tasks and slices; no deploy change. |
| V. Proof of Done | PASS | Unit tests for the shot list, layout, idle count, clock and flags; Web QA per quickstart at the three sizes for every `ui` slice. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario plus unit tests for pure logic; no hypothetical timing tests; edge cases limited to Options and a hidden page. |
| VII. Desktop and touch | PASS | Keys, taps and clicks end it; laid out at 1280×720, 390×844 and 844×390; at most 40 characters, a fixed set of shapes per shot. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/025-title-opening/
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (Web QA)
├── contracts/
│   └── debug-api.md     # Phase 1 (test mode)
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── main.ts                    # OpeningStatus, M guard, scene list, theme loader, debug wiring
├── assets/manifest.ts         # OPENING_THEME url (boss.streak / boss.glyph already present)
├── audio/
│   ├── player.ts              # theme buffer, start, fade, position; stopAll stops it
│   ├── sound.ts               # startTheme/fadeTheme/themeState/now through the output level
│   └── theme.ts               # fetch once, decode when a context exists
├── render/opening/
│   ├── shots.ts               # shot list, beat(k), hits (pure data)
│   ├── poses.ts               # pure poses per shot from time and layout
│   └── draw.ts                # Phaser objects per shot from poses
├── scenes/
│   ├── OpeningScene.ts        # the opening: clock, shots, input end, hidden end, drawnFrame
│   └── TitleScene.ts          # idle count, pause/launch, resume guard on pointer downTime
├── ui/
│   ├── openingIdle.ts         # pure idle count
│   ├── openingLayout.ts       # pure layout and whole-number scales per shot
│   └── text.ts                # prompt string
└── debug/{api,flags}.ts       # ?opening=1, snapshot().opening, drawn() from the opening
tests/
├── render/openingShots.test.ts
├── ui/openingLayout.test.ts
├── ui/openingIdle.test.ts
├── audio/theme.test.ts
└── debug/                     # existing flags and snapshot tests extended
```

**Structure Decision**: single project, view code only; the existing folders hold every change, plus a `src/render/opening/` folder for the opening's pure data and drawing.

## Later (not built, not tested)

As spec.md's Later list: an intro before the title screen, singing or voice, a video trailer, watching the opening on demand, a debug jump to a shot, other openings, the theme elsewhere.

## Complexity Tracking

Nothing to justify.
