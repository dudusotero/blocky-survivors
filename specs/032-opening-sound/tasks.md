---

description: "Task list for spec 032, opening with sound"
---

# Tasks: Opening with sound

**Input**: Design documents from `specs/032-opening-sound/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: constitution VI: unit tests for the pure rules and one check per acceptance scenario, run by the script of [quickstart.md](./quickstart.md). The script is not committed as a test.

**Organization**: grouped by user story. No file under `src/core/` changes in any task (FR-008).

## Slices

| Slice | Tasks | Risk | Label | Depends on | What a player gets |
|---|---|---|---|---|---|
| 1. The rules, not used yet | T001 to T008 (Phases 1 and 2) | high (the rules of input and audio start) | none: nothing a player can see or play changes | nothing; ships this plan and the spec's wording notes | the game exactly as before; test mode gains `titleScreen.promptText` and `sound.running` |
| 2. The new start of the page | T009 to T021 (Phases 3 to 6) | high (input, audio start, page hidden and shown) | `ui` | slice 1 merged | the whole feature |

**Workers**: slice 1 fits one worker. In slice 2 one worker does the code and its checks (T009 to T017), nearly all in `src/scenes/OpeningScene.ts`, and a separate fresh worker does the docs and final checks (T018 to T021) on the same branch and pull request, because the code work of an earlier opening feature (#191) filled its workers' context. The new flow itself is not split further: a page that opens on the title screen without the wait, the skip or the replay would be a broken start.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1 to US3 of spec.md

---

## Phase 1: Setup (slice 1)

**Purpose**: the texts and the browser's report.

- [x] T001 [P] Add `startPrompt` ("Tap or press a key to start") and `loadingPrompt` ("Loading the music…") to `TEXT` in `src/ui/text.ts`, beside `openingPrompt` (FR-007)
- [x] T002 [P] Create `src/input/activation.ts` with `pageActivated(nav = navigator)` (data-model.md `Page activation.pageActivated`; research.md R2) and `tests/input/activation.test.ts`: the report true, the report false, and no `userActivation` at all, which counts as accepted (FR-002)

---

## Phase 2: Foundational (slice 1, blocking)

**Purpose**: every rule of the new flow as tested code that the page does not use yet.

- [x] T003 [P] Create `src/ui/titleFlow.ts` (research.md R1): `nextPhase` with the table of data-model.md "Title phase", `startsNow` and `promptFor` with data-model.md "Start" (`START_LIMIT_MS`, `LOADING_AFTER_MS`); `tests/ui/titleFlow.test.ts` covers every cell of the table, an input that is not accepted in each phase, the limits at 499 and 500 ms and at 4999 and 5000 ms, and the three prompts (FR-002 to FR-005, FR-007)
- [x] T004 [P] Let `holdPose` in `src/render/opening/poses.ts` take the prompt's text, `TEXT.openingPrompt` by default, so the opening's own logo shot stays the same; extend `tests/render/openingPoses.test.ts` (each prompt at the same place, size and alpha) and `tests/ui/openingLayout.test.ts` (each prompt, at half an em per character, fits `prompt.rect` at 1280×720, 390×844 and 844×390); `openingLayout` itself does not change (FR-007, SC-001; research.md R8)
- [x] T005 [P] Add `usable()` to `SoundPlayer` in `src/audio/player.ts` (data-model.md `Sound.usable`; false also after creating the context threw) and to the fake players of `tests/audio/sound.test.ts` and `tests/debug/api.test.ts`
- [x] T006 Add `themeReadiness()` and `mayReplay()` to `Sound` in `src/audio/sound.ts` (data-model.md `Sound.themeReadiness` and `Sound.mayReplay`; research.md R4, R7); extend `tests/audio/sound.test.ts`: muted, volume 0, no audio support and a failed theme are `silent`; decoded with a running context is `ready`; decoded with a stopped one, or not decoded, is `waiting`; a replay may start with a running context or without audio support only (FR-003, FR-005, FR-006)
- [x] T007 Add `titleScreen.promptText` and `sound.running` to `src/debug/api.ts` ([contracts/debug-api.md](./contracts/debug-api.md)), fill `promptText` in `showTitleScreen` of `src/scenes/OpeningScene.ts` with the text it drew, and extend `tests/debug/api.test.ts` (FR-008)
- [x] T008 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, the "Slice 1" check of [quickstart.md](./quickstart.md), and check that `git diff --stat origin/main -- src/core` is empty

**Checkpoint**: slice 1 is complete. The game plays exactly as before.

---

## Phase 3: User Story 1 - The first input starts the opening with its music (Priority: P1) 🎯 MVP (slice 2)

**Goal**: title screen → opening with music → select → run, one input each.

**Independent Test**: quickstart checks `sc002`, `sc003`, `sc005`, `mouse`.

- [ ] T009 [US1] Replace the phases of `src/scenes/OpeningScene.ts` with `TitlePhase` and one method `go(event)` that applies `nextPhase` and the side effects of data-model.md "Title phase": `create` enters `toStart` and shows the title screen, then calls `loadTheme`; `showTitleScreen` draws `promptFor`'s text; leaving `playing` fades or stops the theme as `hold` does today; the idle count and the `HIDDEN` and `VISIBLE` listeners carry over to the new phases and get their new conditions in T014 (FR-001, FR-004, FR-005; data-model.md `Opening status.titleScreen`)
- [ ] T010 [US1] Input in `src/scenes/OpeningScene.ts` (research.md R2, R5): keys and presses become `key` and `press` events with today's guards; a press outside the links in `toStart` records its pointer and its release, when not cancelled, becomes `release`; `pageActivated()` is read inside the handler; links work on every title screen and are ignored during the opening (FR-002, FR-004; data-model.md `Start press.pointerId`)
- [ ] T011 [US1] The wait in `update` of `src/scenes/OpeningScene.ts` (research.md R4): `startedAt` from `performance.now()` on entering `starting`, `startsNow(sound.themeReadiness(), …)` each frame, and the loading prompt drawn once when `promptFor` changes; move the drop of `linkPress` out of `showTitleScreen` to the resize, the start of an opening and its end, so this redraw keeps a press on a link (FR-003, FR-006; data-model.md `Start.startedAt`)
- [ ] T012 [US1] Leaving for the select in `src/scenes/OpeningScene.ts` (research.md R6): `status.playing` and `status.titleScreen` keep their values until `SHUTDOWN`, so the M listener of `src/main.ts` never mutes in the frame between; the theme's `onEnded` still sets `music` to `off` (FR-002, FR-004, FR-008; data-model.md `Opening status.playing`, `Opening status.music`)
- [ ] T013 [US1] Run quickstart `sc002`, `sc003`, `sc005` and `mouse` on `pnpm preview` and fix what fails (US1 AS2 to AS4; SC-002, SC-003, SC-005)

**Checkpoint**: three inputs from page load to a run, with music, on desktop and touch.

---

## Phase 4: User Story 2 - The opening comes back with its music while nobody plays (Priority: P2) (slice 2)

**Goal**: the replay after 15 s, only with sound that runs.

**Independent Test**: quickstart checks `sc004`, `sc004stopped`, `hidden`.

- [ ] T014 [US2] The idle count and a hidden page in `src/scenes/OpeningScene.ts` (research.md R7): the count runs in `toPlay` only and fires `replay` once due and `sound.mayReplay()`; `HIDDEN` becomes the `hidden` event (the opening ends, a waiting start is dropped) and `VISIBLE` restarts the count; nothing here calls `unlock()` (FR-003, FR-005; research.md R3)
- [ ] T015 [US2] Run quickstart `sc004`, `sc004stopped` and `hidden` and fix what fails (US2 AS1, AS2; SC-004)

**Checkpoint**: the attract loop runs with music.

---

## Phase 5: User Story 3 - Nobody gets stuck, and the other ways in stay (Priority: P2) (slice 2)

**Goal**: muted, slow, failed and missing music, room links and test mode (built by slice 1 and T009 to T011).

**Independent Test**: quickstart checks `sc001`, `room`, `sc006`.

- [ ] T016 [US3] Run quickstart `sc001`, `room` (with `pnpm relay`) and `sc006` and fix what fails (US1 AS1; US3 AS1 to AS3; SC-001, SC-006)
- [ ] T017 [US3] Bring the comments up to the new flow in `src/ui/firstScreen.ts`, `src/ui/openingIdle.ts`, `src/ui/text.ts`, `src/audio/theme.ts`, `src/audio/sound.ts`, `src/debug/flags.ts`, `src/debug/api.ts`, `src/scenes/OpeningScene.ts` and `src/main.ts`; in `src/main.ts` say that its listeners are the only place that asks for sound, and why (research.md R3); then run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`

**Checkpoint**: all stories work; the code of slice 2 is complete.

---

## Phase 6: Polish and cross-cutting (slice 2, a fresh worker)

- [ ] T018 [P] Update `README.md`: how the page starts (title screen, first input starts the opening with its music, the next shows the select, the replay after 15 s, what Esc does not do, "Loading the music…"), the line on M if needed, Debug and test mode (`&opening=1`, `titleScreen.promptText`, `sound.running`), and move "Opening with sound" from Next to Done in the Roadmap, renumbering Next
- [ ] T019 [P] Update `CLAUDE.md`: the opening's lines under `src/render/`, `src/audio/` and `src/input/`, the section "The opening and the title screen" (flow, the table of addresses, the prompts, `music`), `sound.running` and `promptText` in the list of the debug API, and the 032 contract in the list of contracts
- [ ] T020 Run quickstart `screens` and look at its screenshots (FR-007), then the project's smoke check at the end of "Run the checks"
- [ ] T021 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`, and check that `git diff --stat origin/main -- src/core` is empty

---

## Dependencies and execution order

- Slice 1: T001 and T002 in parallel; T003 and T004 after T001, in parallel; T005 → T006; T007 after T005 (both touch `tests/debug/api.test.ts`); T008 last.
- Slice 2 needs slice 1 merged: T009 → T010 → T011 → T012 → T013 (one file), then T014 → T015, then T016 → T017, then T018 and T019 in parallel, T020 and T021.
- US2 and US3 need US1, because they change or check the same phases.

## Parallel example

```text
Slice 1: T001 (src/ui/text.ts) and T002 (src/input/activation.ts) together; then T003 (src/ui/titleFlow.ts), T004 (src/render/opening/poses.ts) and T005 (src/audio/player.ts) together.
Slice 2: T018 (README.md) and T019 (CLAUDE.md) together.
```

## Implementation strategy

Slice 1 can be merged and released at any time: nothing in the page calls the new rules. Slice 2 changes the start of the page in one merge. US1 is its core; US2 and US3 finish it before the pull request is opened.

## Coverage

| Requirement | Tasks |
|---|---|
| FR-001 | T009, T016 |
| FR-002 | T002, T003, T010, T012, T013 |
| FR-003 | T003, T006, T011, T014, T016 |
| FR-004 | T003, T009, T010, T012, T013 |
| FR-005 | T003, T006, T009, T014, T015 |
| FR-006 | T006, T011, T016 |
| FR-007 | T001, T003, T004, T020 |
| FR-008 | T007, T012, T008, T021 |
