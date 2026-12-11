---

description: "Task list for spec 028, opening first and then a title screen"
---

# Tasks: Opening first, then a title screen that waits for a key

**Input**: Design documents from `specs/028-opening-first/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: constitution VI: unit tests for the pure logic and one check per acceptance scenario (Web QA per quickstart). No tests for hypothetical timing.

**Organization**: grouped by user story. No file under `src/core/` changes in any task (FR-008).

## Slices

| Slice | Tasks | Risk | Label | Depends on | What a player gets |
|---|---|---|---|---|---|
| 1. Opening first and the title screen | T001 to T018 (Phases 1 to 5: US1, US2, US3) | high (input, timing, page hidden and shown, audio) | `ui` | nothing; the docs of this plan ship in its PR | the whole new start of the page, without the version and links |
| 2. Version, links and docs | T019 to T029 (Phases 6 and 7: US4, polish) | high (press and release of the links) | `ui` | slice 1 | the version and the two links on the title screen |

Slice 1 stays whole on purpose: moving the opening to the front, the title screen, the loop and the room-link route each leave a broken start of the page without the others. The slices merge in order. Slice 2's pure tasks T019 to T021 touch no file of slice 1, so a worker may build them while slice 1 is in review; T022 and everything after it waits for the merge.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US4 of spec.md

---

## Phase 1: Setup

**Purpose**: the pure rule and the shared loading the new start needs. Nothing changes for players yet.

- [x] T001 [P] Create `src/ui/firstScreen.ts` (`firstScreen({ debug, opening, joinsRoom })`, data-model.md "First screen") and `tests/ui/firstScreen.test.ts` with the table's four rows, a room link winning over `debug` and `opening` (FR-001, FR-008; US3 AS1)
- [x] T002 [P] Move the atlas loading and the texture filters from `TitleScene.preload` to `loadAtlases(scene)` in `src/scenes/atlases.ts`, unchanged, and call it from `src/scenes/TitleScene.ts` (research.md R4)
- [x] T003 [P] Export `holdPose(layout)` from `src/render/opening/poses.ts` (research.md R2) and test it in `tests/render/openingPoses.test.ts` at 1280×720, 390×844 and 844×390: the name and the prompt visible with alpha at least 0.9, three heroes at alpha 1, no visible shape (FR-003)

---

## Phase 2: Foundational (blocking)

**Purpose**: the title screen's place in the page's status and in test mode.

- [x] T004 Add `TitleScreenSnapshot` (for now data-model.md `Title screen snapshot.width`, `Title screen snapshot.height`, `Title screen snapshot.name`, `Title screen snapshot.prompt`) and the top-level `titleScreen` to `src/debug/api.ts`, read through a new last parameter of `createDebugApi` and `installDebugApi` that defaults to null, returned as a frozen copy; extend `tests/debug/api.test.ts`: null on every scene by default, and the given screen with `select` null while scene `opening` is on top (contracts/debug-api.md; FR-008)
- [x] T005 Add `titleScreen` (data-model.md `Opening status.titleScreen`) to `OpeningStatus` and `createOpeningStatus` in `src/scenes/OpeningScene.ts`, starting null, and pass `() => openingStatus.titleScreen` to the debug API in `src/main.ts`
- [x] T006 [P] Add `textRects()` to `OpeningDrawing` in `src/render/opening/draw.ts`: the bounds of the shot's texts as drawn, in pose order (the name, then the prompt on the logo shot)

**Checkpoint**: the game plays exactly as before; `snapshot().titleScreen` is null everywhere.

---

## Phase 3: User Story 1 - The page opens on the opening, one input at a time to a run (Priority: P1) 🎯 MVP

**Goal**: load → opening → title screen → select → run, one input each.

**Independent Test**: quickstart A1 to A4.

- [x] T007 [US1] Split `src/scenes/OpeningScene.ts` into the phases of data-model.md "Opening phases" (research.md R1, R2): `create` builds what both share and calls `play()`; `play()` starts the opening from 0 with its theme; `hold()` replaces the stop-and-resume of `end()`: it sets the music as today for a skip, the natural end and a hidden page, hides the flash, resets the camera effects, builds `holdPose`, shows the CRT overlay and sets `status.titleScreen` from `textRects()`; a resize in `held` lays it out and reports it again
- [x] T008 [US1] Input in `src/scenes/OpeningScene.ts` (research.md R5): `ignoreBefore` raised at `create`, `play()` and `hold()`; a key (not a repeat, not older, not already handled) or a press (by `pointer.event.timeStamp`) ends the opening in `playing` and leaves in `held`; leaving acts once, sets `status.titleScreen` null and calls `scene.start(TitleScene.KEY)` (FR-002, FR-005)
- [x] T009 [US1] Load ahead of the opening in `src/scenes/OpeningScene.ts` (research.md R4): `preload` calls `loadAtlases`; `create` calls `gameSound.loadTheme(OPENING_THEME)` after the first frame is laid out (FR-001, FR-007)
- [x] T010 [US1] In `src/main.ts`, put the scene `firstScreen` names first in the Phaser scene list, with `joinsRoom` true only for a valid `?room=` code and a known relay address, Options still last (research.md R3); update the comment of `opening` in `src/debug/flags.ts`
- [x] T011 [US1] In `src/main.ts`, the M listener returns before `toggleMute()` also while `openingStatus.titleScreen` is not null (research.md R5)
- [x] T012 [US1] Remove from `src/scenes/TitleScene.ts` everything about the opening: the opening flags, `openedAtLoad`, the idle count and its restarts, `startOpening`, the `loadTheme` parameter, the `VISIBLE` and `POINTER_MOVE` listeners and the `OpeningScene` import, with the matching arguments in `src/main.ts`; keep the resume from Options and the key and pointer guards on input older than the scene, which now also drop the input that left the title screen (FR-005, FR-006)
- [x] T013 [US1] Run quickstart A1 to A4 on `pnpm preview` (US1 AS1, AS2; SC-001, SC-002) and fix what fails

**Checkpoint**: three inputs from page load to a run on desktop and touch.

---

## Phase 4: User Story 2 - The title screen loops the opening while nobody plays (Priority: P1)

**Goal**: 15 s without input on the title screen plays the opening again, with the theme once the page has had an input.

**Independent Test**: quickstart B1 to B4.

- [x] T014 [US2] Run the idle count in the `held` phase of `src/scenes/OpeningScene.ts` (research.md R6; data-model.md "Idle count"): advanced in `update`, restarted by `hold()`, every key press, `POINTER_DOWN` and `POINTER_MOVE`; when due, `play()`; update the comments of `src/ui/openingIdle.ts` (FR-006)
- [x] T015 [US2] A hidden page in `src/scenes/OpeningScene.ts`: `HIDDEN` in `playing` goes to `hold()` with the theme stopped at once, in `held` it changes nothing; `VISIBLE` restarts the count; both listeners removed on shutdown (FR-006)
- [x] T016 [US2] Run quickstart B1 to B4 (US2 AS1, AS2; SC-003; SC-006's hidden page) and fix what fails

**Checkpoint**: the attract loop runs by itself.

---

## Phase 5: User Story 3 - Everything else keeps today's start (Priority: P2)

**Goal**: room links, `?debug=1` and returning players never meet the opening (built by T001, T010 and T012).

**Independent Test**: quickstart C1 to C3.

- [x] T017 [US3] Run quickstart C1 to C3 with `pnpm relay` (US3 AS1, AS2; SC-004) and fix what fails
- [x] T018 [US3] Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, and check that `git diff --stat origin/main -- src/core` is empty

**Checkpoint**: slice 1 is complete and can be released on its own.

---

## Phase 6: User Story 4 - The version and the links on the title screen (Priority: P3)

**Goal**: the version and two links that open in a new tab, also on a phone, and never cover the prompt.

**Independent Test**: unit tests for the layout and the press; quickstart D1 to D4.

- [ ] T019 [US4] Add the link texts "Source on GitHub" and "by Eduardo Sotero" to `TEXT` in `src/ui/text.ts`
- [ ] T020 [P] [US4] Add `footer` to `openingLayout` in `src/ui/openingLayout.ts` and raise the prompt where the row goes below it (research.md R8; data-model.md `Footer.size`, `Footer.version`, `Footer.links`); in `tests/ui/openingLayout.test.ts`, at the file's six sizes plus 375×548, 640×280, 1024×768 and 320×568: the logo, the prompt, the version and both links lie inside the screen with no overlap, each link is at least 44×44 px, the footer font at least 12 px and below the prompt's, the prompt at least 16 px, and the heroes' feet stay above the row (SC-002; FR-003, FR-004)
- [ ] T021 [P] [US4] Create `src/ui/titleLinks.ts` (research.md R7): `TITLE_LINKS` (data-model.md `Title link.text`, `Title link.url`), `pressLink` and `releaseLink` (data-model.md `Link press.pointerId`, `Link press.index`); `tests/ui/titleLinks.test.ts`: the two exact addresses; a press opens nothing; the same pointer's release on the same link gives its address; a release elsewhere, on the other link, by another pointer, cancelled or without a press gives none
- [ ] T022 [US4] Create `src/scenes/TitleScreenView.ts`: draws the version (`v` + `GAME_VERSION`) and the underlined links at the footer's places, above the CRT overlay; shown by `hold()`, laid out again on a resize, removed by `play()` (FR-004, research.md R8)
- [ ] T023 [US4] Wire the links in `src/scenes/OpeningScene.ts` (research.md R7): in `held`, a press on a link only records it and any other press leaves as before; `POINTER_UP` and `POINTER_UP_OUTSIDE` call `window.open(url, '_blank', 'noopener')` synchronously for the address `releaseLink` gives; `play()`, `hold()` and a resize drop the press (FR-004, FR-005)
- [ ] T024 [US4] Add `version` and `links` (data-model.md `Title screen snapshot.version`, `Title screen snapshot.links`) to `TitleScreenSnapshot` and its frozen copy in `src/debug/api.ts`, filled by `src/scenes/OpeningScene.ts`; extend `tests/debug/api.test.ts` (contracts/debug-api.md)
- [ ] T025 [US4] Run quickstart D1 to D4 (US4 AS1; SC-005, SC-002), D2 with `channel: 'chromium'` and the popup blocker on, and fix what fails

**Checkpoint**: all stories complete.

---

## Phase 7: Polish and cross-cutting

- [ ] T026 [P] Update `README.md`: How to play (the page opens on the opening, the title screen, the loop, the version and links; the select no longer starts the opening), Debug and test mode (`&opening=1`, `snapshot().titleScreen`) and the Roadmap (move "Opening first" from Next to Done and renumber)
- [ ] T027 [P] Update `CLAUDE.md`: the opening's lines under `src/render/`, `src/audio/` and Debug and test mode (the opening starts the page, the title screen phase, the flags' table, `titleScreen`, the theme fetched by the opening), the files added here and the 028 contract in the lists of contracts
- [ ] T028 Run quickstart E1 and E2 (SC-006)
- [ ] T029 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`

---

## Dependencies and execution order

- Phase 1: T001, T002 and T003 in parallel.
- Phase 2 needs nothing from Phase 1: T004 → T005; T006 in parallel.
- US1 needs Phases 1 and 2: T007 → T008 → T009 → T010 → T011 → T012 → T013 (one worker: they share `OpeningScene.ts`, `TitleScene.ts` and `main.ts`).
- US2 needs US1: T014 → T015 → T016. US3 needs US1 and US2: T017 → T018.
- US4 needs slice 1 from T022 on: T019, then T020 and T021 in parallel (both read its texts), then T022 → T023 → T024 → T025.
- Polish needs US4: T026 and T027 in parallel, then T028 → T029.

## Parallel example

```text
Slice 1: T001 (src/ui/firstScreen.ts), T002 (src/scenes/atlases.ts), T003 (src/render/opening/poses.ts) and T006 (src/render/opening/draw.ts) together.
Slice 2: T020 (src/ui/openingLayout.ts) and T021 (src/ui/titleLinks.ts) together after T019; T026 (README.md) and T027 (CLAUDE.md) together.
```

## Implementation strategy

Slice 1 is the MVP: it changes the start of the page in one merge and can be released without slice 2. Slice 2 adds the version and links to a title screen that already works, and closes the feature with the docs.
