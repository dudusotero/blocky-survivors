---

description: "Task list for spec 026, numbers on the health and experience bars"
---

# Tasks: Numbers on the health and experience bars, with slightly bigger bars

**Input**: Design documents from `specs/026-hud-bar-numbers/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/debug-api.md](./contracts/debug-api.md), [quickstart.md](./quickstart.md)

**Tests**: constitution VI: unit tests for the pure logic (format functions, HUD layout, snapshot fields) and one check per acceptance scenario (unit tests for US1 AS2's and US2 AS3's format cases and US3 AS1, Web QA per quickstart for the others). No test checks the Text object's box against its bar (research.md R4).

**Organization**: two slice PRs. Slice 1 is Phase 1 (taller bars, HUD moved down). Slice 2 is Phases 2 to 6 (the numbers, test mode, docs). No file under `src/core/` changes in any task (FR-005, SC-005).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1, US2 or US3 of spec.md

---

## Phase 1: Foundational — taller bars, HUD moved down (slice 1, blocking)

**Purpose**: the new bar heights and the 10 px shift, with the boss bar and the pause screen following the HUD's bottoms (FR-003, FR-004). Covers US3 AS1 and SC-002.

- [x] T001 In `src/ui/hudLayout.ts`: set `HEALTH_BAR_HEIGHT` to 16 and `XP_BAR_HEIGHT` to 14; export `HEALTH_TEXT_SIZE = 14` and `XP_TEXT_SIZE = 12`; export `LEVEL_BOTTOM` (78) and `SLOTS_BOTTOM` (182) computed from the existing constants (`HUD_MARGIN`, `BAR_GAP`, the bar heights, `LEVEL_LABEL_SIZE.height`, `SLOTS_GAP`, `SLOT_PITCH_Y`, `SLOT_ICON`, `SLOT_LABEL_GAP`, `SLOT_LABEL_HEIGHT`), not typed in; update `buildSlots`'s comment to "y 82 to 182" (research.md R1; data-model.md `HUD layout.health`, `HUD layout.xp`, `HUD layout.level`, `HUD layout.slots`)
- [x] T002 [P] In `src/ui/bossHudLayout.ts`: delete the local `SLOTS_BOTTOM = 172` and import `SLOTS_BOTTOM` from `./hudLayout` (research.md R2)
- [x] T003 [P] In `src/ui/pauseLayout.ts`: delete the local `LEVEL_BOTTOM = 68` and import `LEVEL_BOTTOM` from `./hudLayout` (research.md R2)
- [x] T004 Extend `tests/ui/hudLayout.test.ts` at its five sizes (US3 AS1, SC-002): health bar `{ x: 16, y: 20, width: 240, height: 16 }`, experience bar `{ x: 16, y: 40, width: 240, height: 14 }`, each bar's height ≥ its text size + 2 (`HEALTH_TEXT_SIZE`, `XP_TEXT_SIZE`), level label at y 58, slots from y 82 (first row's icon top) to 182 (second row's label bottom) and equal to `SLOTS_BOTTOM`, `LEVEL_BOTTOM` equal to the level label's bottom, timer and pause button at their current rectangles; the existing inside and no-overlap checks stay
- [x] T005 [P] In `tests/ui/bossHudLayout.test.ts:122` compare with the imported `SLOTS_BOTTOM` instead of 172, so at 390×844 the bar is under the new slots' bottom
- [x] T006 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; the pause (`sideBySide` at 640×280 and 600×300), offer and boss HUD layout tests pass unchanged apart from T005, and `git diff origin/main --stat -- src/core` is empty
- [x] T007 Run quickstart A1 to A3 on `pnpm preview` at 1280×720, 390×844 and 844×390 and fix what fails

**Checkpoint**: slice 1 is shippable: taller bars without numbers, HUD 10 px lower, boss bar and pause screen clear of it.

---

## Phase 2: Foundational — the two numbers and test mode (slice 2, blocking for US1 to US3)

**Purpose**: the Text objects drawn over the bars and the test-mode fields every story's Web QA reads.

- [ ] T008 In `src/scenes/GameScene.ts` `createInterface()`: create `healthText` and `xpText` with the scene's `style()` helper at `HEALTH_TEXT_SIZE` and `XP_TEXT_SIZE` (bold, `TEXT_STYLE.color`), plus `stroke` `#0b0c10` from `UI_COLORS.overlay` and `strokeThickness` 3, origin 0.5; add them to the returned UI list right after `this.xpFill` so they draw above the fills; in `layout()` put each at its bar's centre (`rect.x + rect.width / 2`, `rect.y + rect.height / 2`) from `hudLayout` (research.md R4; data-model.md `Bar text.fontSize`)
- [ ] T009 Test mode (contracts/debug-api.md; research.md R5): add `hudBars(): HudBarsSnapshot` to the `GameSession` interface and implement it in `src/scenes/GameScene.ts` from `healthText.text`, `xpText.text`, the two text sizes and `hudLayout(this.scale.width, this.scale.height)`'s `health` and `xp` rects; in `src/debug/api.ts` add `HudBarsSnapshot`, `hudBars` to `DebugSnapshot` (read only when scene `game` is on top, else null, frozen like `bossHud`) and `maxHealth: maxHealth(p)` to each `run.players[i]` next to `xpToNext` (data-model.md `Bar text.text`, `Bar text.bar`)
- [ ] T010 Extend `tests/debug/api.test.ts` (FR-006): `hudBars` null on scene `title` and equal to the fake session's value on scene `game`; `run.players[0].maxHealth` 600 for a fresh Dash run and 620 with `startItems` `sturdyFrame:1`; add `hudBars()` to the test's fake session

**Checkpoint**: the numbers exist on screen (empty until US1 and US2 fill them) and test mode reports them.

---

## Phase 3: User Story 1 - The player reads how much health is left (Priority: P1) 🎯 MVP

**Goal**: `⌈health⌉ / maxHealth` in the health bar, following the run and the flash.

**Independent Test**: unit tests on `healthBarText`; quickstart B1, B4 to B6.

- [ ] T011 [P] [US1] Add `healthBarText(health: number, max: number): string` to `src/ui/text.ts` returning `` `${Math.ceil(health)} / ${max}` `` (research.md R3; data-model.md `Bar text.text`)
- [ ] T012 [P] [US1] In `tests/ui/text.test.ts` (US1 AS2, SC-001): 600 of 600 → `600 / 600`, 449.2 of 600 → `450 / 600`, 0.3 of 600 → `1 / 600`, 1000 of 1000 → `1000 / 1000`, and 0 of 600 → `0 / 600` (a down co-op hero, spec Edge Cases)
- [ ] T013 [US1] In `src/scenes/GameScene.ts` `drawInterface()`: next to the health fill, `this.healthText.setText(healthBarText(player.health, maxHealth(player)))` every frame (Phaser skips an unchanged string, research.md R4); the flash keeps changing only `healthFill`
- [ ] T014 [US1] Run quickstart B1 and B4 to B6 (US1 AS1 to AS3: seed 1 at tick 0 and after contact damage; the Sturdy Frame scenario on seed 1 as the spec writes it, with its `?debug=1&seed=1&build=sturdyFrame:1` fallback reading `620 / 620`, reported; then seed 2's pick in the middle of a run reading `531 / 620` as an extra check) and fix what fails

**Checkpoint**: US1 complete.

---

## Phase 4: User Story 2 - The player reads how far the next level is (Priority: P1)

**Goal**: `⌊xp⌋ / xpToNext(level)` in the experience bar.

**Independent Test**: unit tests on `xpBarText`; quickstart B1 to B3.

- [ ] T015 [US2] Add `xpBarText(xp: number, level: number): string` to `src/ui/text.ts` returning `` `${Math.floor(xp)} / ${xpToNext(level)}` `` with `xpToNext` from `src/core/stats.ts` (research.md R3; data-model.md `Bar text.text`)
- [ ] T016 [P] [US2] In `tests/ui/text.test.ts` (US2 AS3, SC-001): 0 at level 1 → `0 / 5`, 3.5 at level 2 → `3 / 9`, 12.96 at level 10 → `12 / 41`
- [ ] T017 [US2] In `src/scenes/GameScene.ts` `drawInterface()`: next to the experience fill, `this.xpText.setText(xpBarText(player.xp, player.level))` every frame
- [ ] T018 [US2] Run quickstart B1 to B3 (US2 AS1 to AS3: `0 / 5` at tick 0, a first number above 0 after the first gem, `/ 9` after the first level-up) and fix what fails

**Checkpoint**: US1 and US2 complete.

---

## Phase 5: User Story 3 - The numbers fit on a phone (Priority: P1)

**Goal**: both numbers readable at phone sizes with the HUD clear (layout done in Phase 1, T004).

**Independent Test**: quickstart B7 to B9.

- [ ] T019 [US3] Run quickstart B7 to B9 (US3 AS2, SC-004: screenshots at 1280×720, 390×844 and 844×390 with at least three items, font sizes 14 and 12, the number readable over the white flash, `hudBars` null on the select) and fix what fails

**Checkpoint**: all stories complete.

---

## Phase 6: Polish and cross-cutting (slice 2)

- [ ] T020 [P] Update `README.md` (research.md R7): how to play (around line 19) says the health bar shows the health left out of the maximum and the experience bar the experience gathered out of what the next level needs; Roadmap moves #170 from Next to Done
- [ ] T021 [P] Update `CLAUDE.md`'s debug list: `snapshot().hudBars` (health and xp text, font size and bar rect, only while scene `game` is on top), `run.players[i].maxHealth`, and `specs/026-hud-bar-numbers/contracts/debug-api.md` in the contract list
- [ ] T022 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; `git diff origin/main --stat -- src/core` is empty (SC-005); the determinism and state hash tests pass unchanged

---

## Dependencies and execution order

- Phase 1 (T001 to T007, slice 1): T001 first; T002, T003 and T005 in parallel after it; T004 after T001; T006 → T007 last.
- Phase 2 (T008 to T010) needs Phase 1 merged; T008 → T009 → T010.
- US1 (Phase 3) and US2 (Phase 4) need Phase 2; T011, T012 and T016 can be written in parallel; T013 and T017 touch the same method of `GameScene.ts`, one after the other; T015 follows T011 in `text.ts`.
- US3 (Phase 5) needs US1 and US2 (it screenshots both numbers).
- Polish needs every story; T020 and T021 in parallel.

## Parallel example

```text
Slice 2, after T009: T011 + T012 + T015 + T016 (src/ui/text.ts and tests/ui/text.test.ts) in parallel with T013 + T017 (src/scenes/GameScene.ts, drawInterface), then the Web QA runs T014, T018, T019.
```

## Implementation strategy

Slice 1 (Phase 1) ships the taller bars and the moved HUD on their own, checked by the layout tests and screenshots. Slice 2 adds the numbers (MVP: US1's health number), then the experience number, the phone check and the docs. Each phase ends at a checkpoint that runs on its own.
