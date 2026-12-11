---

description: "Task list for spec 025, the animated opening on the title screen"
---

# Tasks: An animated opening on the title screen, cut to our own theme

**Input**: Design documents from `specs/025-title-opening/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: constitution VI: unit tests for the pure logic (shot list, layout, idle count, theme loader and clock, flag, snapshot field) and one check per acceptance scenario (unit test for US1 AS1, Web QA per quickstart for the others). No tests for hypothetical timing.

**Organization**: grouped by user story. No file under `src/core/` changes in any task (FR-007, SC-006).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1, US2 or US3 of spec.md

---

## Phase 1: Setup

**Purpose**: references and strings the later phases use.

- [x] T001 [P] Export `OPENING_THEME` (the `?url` import of `src/assets/audio/opening-theme.mp3`, with a comment naming `CREDITS.md`) in `src/assets/manifest.ts`; confirm `boss.streak` and `boss.glyph` are already there (research.md R0) and add nothing else
- [x] T002 [P] Add the prompt "Tap or press a key to play" as `TEXT.openingPrompt` in `src/ui/text.ts` (the logo uses `TEXT.title` in capitals, the cards `HERO_TEXT`, the banners `bossBanner(bossName(kind))`)
- [x] T003 [P] Add `opening: boolean` to `UrlFlags` (`debug && params.get('opening') === '1'`) in `src/debug/flags.ts`, with cases in the existing flags test under `tests/debug/` (honoured only with `?debug=1`)

---

## Phase 2: Foundational (blocking)

**Purpose**: the shot data, the idle count and an opening scene that starts from the idle select (in this phase only with `?debug=1&opening=1`), runs its clock through the ten shots, ends on any key, tap or click without that input reaching the select, and resumes the select at its end, with test mode wired. Nothing is drawn yet but a blank screen, so normal play never starts it until T019.

- [x] T004 [P] Create `src/render/opening/shots.ts`: `BEAT_ORIGIN`, `BEAT`, `beat(k)`, `OPENING_LENGTH`, `ACCENT_BRACE`, the `Shot` and `Hit` types and the frozen `SHOTS` list with every hit of research.md R5 (data-model.md `Shot.name`, `Shot.start`, `Shot.end`, `Shot.hits`, `Hit.kind`, `Hit.at`, `Hit.who`), and `shotAt(t)`
- [x] T005 [P] Create `tests/render/openingShots.test.ts` (US1 AS1, SC-001): ten shots in FR-003 order, contiguous from 0; the nine cuts between shots within 1 ms of `0.3 + 0.4 k` with k a multiple of 4 (bar downbeats); every hit within 1 ms of a beat, or of 17.3 for `brace` only; 12 `lightning` hits on 24.3 to 28.7; eight `bolt` hits 13.1 to 15.9; total 29.124; `shotAt` at each cut and at 29.124
- [x] T006 [P] Create `src/ui/openingIdle.ts` (`IDLE_MS`, `createIdle`, `restartIdle`, `advanceIdle`; data-model.md `Idle count.elapsedMs`) and `tests/ui/openingIdle.test.ts` (due at 15 000 ms of summed deltas, not before; restart sets 0)
- [x] T007 Create the shared opening status in `src/main.ts` (data-model.md `Opening status.playing`, `Opening status.shot`, `Opening status.time`, `Opening status.music`, starting `false`, `null`, `null`, `'off'`) and register `OpeningScene` in the scene list after `TitleScene` and before `OptionsScene`, passing it `sound`, `effects` and the status; pass the `opening` flag and `debug` to `TitleScene`
- [x] T008 Create `src/scenes/OpeningScene.ts` (key `opening`, research.md R1): on create set the status playing with `music` `'silent'`, advance its time by frame deltas, set `shot` from `shotAt(time)`, and at `OPENING_LENGTH` end: `scene.stop()`, `scene.resume('title', { closedAt: performance.now() })` (the `OptionsClosedData` shape), status back to not playing with `music` `'off'`; an empty `drawnFrame()` for now
- [x] T009 End on input in `src/scenes/OpeningScene.ts` (research.md R2): the first `ANY_KEY_DOWN` that is not a repeat, or `POINTER_DOWN`, ends it as at its natural end with `closedAt = performance.now()` taken at that moment
- [x] T010 Guard the select in `src/scenes/TitleScene.ts` (research.md R2): its `onResume` also clears `friendPress`; its `POINTER_DOWN` handler returns at once when `pointer.downTime < ignoreKeysBefore`
- [x] T011 [P] Skip mute in `src/main.ts` (research.md R3): the `window` M listener returns before `sound.toggleMute()` while the opening status is playing
- [x] T012 Start the opening from `src/scenes/TitleScene.ts` (research.md R4): keep an idle count advanced in `update(time, delta)` and restarted in `create`, in the existing `onResume`, on every `ANY_KEY_DOWN` (also ignored keys), `POINTER_DOWN`, `POINTER_MOVE` and the game's `VISIBLE` event (listener removed on shutdown); when due (in this phase only with `?debug=1&opening=1`; T019 opens it to normal play), call `scene.pause()`, `scene.launch('opening')`, `scene.bringToTop('opening')`; with `?debug=1&opening=1` start it at once on the first `create` of the page load only
- [x] T013 Add `opening` to the snapshot (contracts/debug-api.md) in `src/debug/api.ts`, read from the status on every scene, and make `drawn()` return `openingScene.drawnFrame()` while `opening` is on top in `src/main.ts`; extend the snapshot tests under `tests/debug/` (the field present with `playing` false, `shot` and `time` null and `music` `'off'` before any opening)

**Checkpoint**: with `?debug=1&opening=1` the screen goes blank for 29.124 s while `snapshot().opening.shot` walks through the ten names, then the select is back with its highlight; Enter, an arrow, M or a tap end it at once and act on nothing else; with `?debug=1` alone or without `?debug=1` it never starts.

---

## Phase 3: User Story 1 - The opening plays while nobody plays (Priority: P1) 🎯 MVP

**Goal**: the ten shots drawn from the manifest's art at whole scales, filling every screen, with the burst, lightning, flashes, shake and CRT look, honouring Reduce effects.

**Independent Test**: unit tests for the layout; quickstart A1 to A5 at 1280×720, 390×844 and 844×390.

- [ ] T014 [P] [US1] Create `src/ui/openingLayout.ts` (research.md R7): `wholeScale(artW, artH, boxW, boxH)` and `openingLayout(width, height)` returning data-model.md `Opening layout.scales`, `Opening layout.panels`, `Opening layout.bosses`, `Opening layout.logo` and `Opening layout.prompt`, with frame width `frameSize` and height `frameHeight ?? frameSize` read from `VISUALS`, positions rounded to whole pixels, bosses low at about 60 % of the height
- [ ] T015 [P] [US1] Create `tests/ui/openingLayout.test.ts` (SC-001): at 1280×720, 390×844 and 844×390 every rect lies inside the screen, every scale is a whole number ≥ 1, and each character's drawn width ÷ frame width equals height ÷ frame height (Streak 96×64, Glyph 72×96 included); name cards readable (font ≥ 14 px at 390×844)
- [ ] T016 [US1] Create `src/render/opening/poses.ts` for `horde`, `burst`, `dash`, `brick`, `orbit` and `trio` (FR-003 items 1 to 6): pure `poseShot(shot, time, layout)` returning data-model.md `Pose.characters` and `Pose.shapes`; Cubes, Chips and Slabs rushing over speed lines from 0.3; the burst growing to its peak at 6.7; each panel sliding in on its `panel` hit in the hero's light (`LIGHTING.heroes`), the card on its `card` hit; the trio's three panels on 11.5, 11.9, 12.3; at most 40 characters
- [ ] T017 [US1] Add `chase`, `clear`, `bosses` and `logo` to `src/render/opening/poses.ts` (FR-003 items 7 to 10): Dash running from Cubes and Chips with a `projectile.bolt` on each `bolt` hit and the hit enemy breaking apart; Brick braced on 17.3 and the `effect.pulse` wave clearing the horde on 17.9 with `weapon.satellite`s circling Orbit; Anvil, Streak (angle 0) and Glyph (no bob) rising from below on their `reveal` hits with their banner and the dashed `DANGER_RED` contour (`WARNING_DASH`, `WARNING_GAP` of `src/render/warningShape.ts`) filling under each; the name slam on 24.3, lightning polylines in the hero colours on each `lightning` hit, the prompt from 25.9; add to `tests/ui/openingLayout.test.ts` a check that `poseShot` returns at most 40 characters for every shot, sampled on each of its beats at the three sizes (FR-007; data-model.md `Pose.characters`)
- [ ] T018 [US1] Create `src/render/opening/draw.ts`: builds one shot's fixed set of Phaser objects at its cut (characters from their atlas frames with `setOrigin` at the feet point, flat shapes, texts) and applies a pose each frame; destroys them at the next cut
- [ ] T019 [US1] Draw the shots in `src/scenes/OpeningScene.ts`: build the current shot at each cut, apply its pose every frame from the opening time and the layout, re-lay on `Scale.Events.RESIZE` (research.md R6, removed on shutdown); `drawnFrame()` lists the drawn characters per contracts/debug-api.md (`drawn()` section); then let `src/scenes/TitleScene.ts` start it after 15 s idle in normal play as FR-001 says (lifting T012's test-mode-only gate)
- [ ] T020 [US1] Flashes, shake and CRT look in `src/scenes/OpeningScene.ts` (research.md R10): the burst flash at 6.7, the logo flash at 24.3 and a flash per lightning strike as full-screen additive rectangles fading over 0.15 s, the logo's camera shake; skipped under `effects.reduce()`, otherwise each counted with `effects.count('flash')` or `effects.count('shake')`; scanlines and darkened corners on the logo shot always
- [ ] T021 [US1] Run quickstart A1 to A5 locally on `pnpm preview` (US1 AS2, AS3; SC-002, the natural-end part of SC-004) and fix what fails

**Checkpoint**: US1 complete; a whole opening plays and ends by itself.

---

## Phase 4: User Story 2 - One input takes the player back to the select (Priority: P1)

**Goal**: any key, tap or click ends the opening at once and does nothing else (built in Phase 2: T009 to T011, so no opening on `main` is ever unskippable); a hidden page ends it.

**Independent Test**: quickstart B1 to B6.

- [ ] T022 [US2] End on a hidden page in `src/scenes/OpeningScene.ts` (research.md R11): listen to the game's `HIDDEN` event (removed on shutdown) and end at once
- [ ] T023 [US2] Run quickstart B1 to B6 locally (US2 AS1 to AS3; SC-003; SC-004's idle, pointer-move and Options parts) and fix what fails

**Checkpoint**: US1 and US2 complete.

---

## Phase 5: User Story 3 - The theme plays with it (Priority: P2)

**Goal**: the theme starts with the opening after the page's first input, through the game's output level, drives the opening's clock and fades on a skip.

**Independent Test**: unit tests for the loader and the clock; quickstart C1 to C3.

- [ ] T024 [P] [US3] Create `src/audio/theme.ts` (research.md R8; data-model.md `Theme.state`): `loadTheme(url, fetch)` fetching at most once per page load, decoding with the player's context once it exists, failing silently; a pure `openingTime(startAt, now, clockSeconds, playing)` choosing the theme position or the scene clock
- [ ] T025 [P] [US3] Create `tests/audio/theme.test.ts`: one fetch for two loads; no decode without a context; a failed fetch leaves it silent without throwing; `openingTime` uses the theme position while playing and the clock otherwise
- [ ] T026 [US3] Extend `src/audio/player.ts`: `startTheme(buffer)` through the master gain via its own gain node, returning the start time; `fadeTheme(0.5)` ramping that gain to silence and stopping the source; `themeState()`; `stopAll()` also stops the theme (research.md R9)
- [ ] T027 [US3] Extend `src/audio/sound.ts` with the theme: start refused at output level 0 or when the player is not ready or no buffer is decoded (data-model.md `Opening status.music` transitions); `stopAll()` covers it; update the fake players in the existing sound tests under `tests/audio/`
- [ ] T028 [US3] Wire it: the select's first `create` calls `loadTheme(OPENING_THEME)` after its layout (`src/scenes/TitleScene.ts`); `src/scenes/OpeningScene.ts` starts the theme at create (`music` `'playing'` or `'silent'`), takes its time from `openingTime`, fades on a skip (`'fading'`, then `'off'` when the source stops), and sets `'off'` at the natural end or a hidden page
- [ ] T029 [US3] Run quickstart C1 to C3 locally (US3 AS1, AS2; SC-005) and fix what fails

**Checkpoint**: all stories complete.

---

## Phase 6: Polish and cross-cutting

- [ ] T030 [P] Update `CLAUDE.md` (debug list: `?debug=1&opening=1`, `snapshot().opening`, scene `opening` and `drawn()` during the opening, the 025 contract), `README.md` (the opening among the features; Roadmap) and `CREDITS.md` (the theme now plays in the opening)
- [ ] T031 Run quickstart D1 to D3 (SC-006: no `src/core/` change, storage unchanged, frame rate over a whole opening at 390×844 with 4× CPU throttling)
- [ ] T032 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`

---

## Dependencies and execution order

- Phase 1 (T001 to T003): no dependencies, all [P].
- Phase 2 (T004 to T013) needs Phase 1; T004, T005, T006 in parallel; T007 → T008 → T009 → T010 → T012 → T013, T011 in parallel after T007.
- US1 (Phase 3) needs Phase 2; T014 and T015 in parallel, then T016 → T017 → T018 → T019 → T020 → T021.
- US2 (Phase 4) needs Phase 2, not US1.
- US3 (Phase 5) needs Phase 2 (T009, the skip it fades on), not US1; T024 and T025 in parallel with T026.
- Polish needs every story.

## Parallel example

```text
After Phase 2: US1 (T014 to T021: src/ui/openingLayout.ts, src/render/opening/*, drawing in OpeningScene.ts) and US2 + US3 (T022 to T029: src/audio/*, the hidden-page end and the clock in OpeningScene.ts, the theme load in TitleScene.ts) touch different files except OpeningScene.ts and TitleScene.ts, in separate methods.
```

## Implementation strategy

MVP: Phases 1 and 2 (a blank, skippable opening behind the test flag), then US1 (the drawn opening, on in normal play). Then US2 (hidden page and its checks), US3 (music), polish. Each phase ends at a checkpoint that runs on its own.
