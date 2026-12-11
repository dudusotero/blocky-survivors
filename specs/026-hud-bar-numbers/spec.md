# Feature Specification: Numbers on the health and experience bars, with slightly bigger bars

**Feature Branch**: `dudusotero/issue-170-is-hud`

**Created**: 2026-12-11

**Status**: Draft

**Input**: GitHub issue #170, "Numbers on the health and experience bars, with slightly bigger bars". The issue body is the source of truth. It builds on the HUD of specs 001 (health bar), 002 (experience bar and level label), 004 (run timer), 009 (build slots, FR-006), 013 (health bar flash), 019 (boss health bar under the slots on narrow screens) and 021/022 (co-op: each screen draws its own hero's HUD). Numbers checked on main (63d6240): Dash's maximum health is 600 (Brick 900, Orbit 700, `src/core/balance.ts`); Sturdy Frame adds 20 maximum health per level, up to level 5 (`src/core/items.ts`); level n needs 5 + 4 (n − 1) experience (`xpToNext` in `src/core/stats.ts`), so level 1 needs 5, level 2 needs 9 and level 10 needs 41, as the issue says; the bars are 12 and 8 px tall and 240 px wide at every supported size (`src/ui/hudLayout.ts`).

## Changes to earlier specs

This feature changes these statements; everything else in specs 001 to 025 stays as written.

- **Health bar flash** (spec 013, Assumptions: "the bar's size and place stay as today"): the health bar becomes 16 px tall and the experience bar 14 px; the flash still changes only the health bar's fill color, and the number stays drawn over it (FR-002, FR-003).
- **Build slots** (spec 009 FR-006, and `buildSlots`: "x 16 to 256 and y 72 to 172"): the level label and the two rows of slots move 10 px down, the slots to y 82 to 182; their size, pitch and x stay as they are (FR-003).
- **Boss health bar on narrow screens** (spec 019, `bossHudLayout`: the bar under the slots, whose bottom it takes as y 172) and **the pause screen and give-up confirmation side by side** (`pauseLayout`: the label under the level label, whose bottom it takes as y 68): both follow the new bottoms (y 182 and y 78), so they keep clear of the HUD as before (FR-004).
- **Test mode** (the repo guide's debug list): `snapshot().hudBars` and `snapshot().run.players[i].maxHealth` are added (FR-006).

## Clarifications

### Session 2026-12-11

- Q: How tall are the new bars, and how big is the text? → A: Health bar 16 px (was 12) with its number in 14 px bold; experience bar 14 px (was 8) with its number in 12 px bold; both 240 px wide as today. Each number is centred in its bar, in the interface text color (`#f5f7fa`) with a 3 px outline in the dark overlay color (`0x0b0c10`), so it reads over the fill, over the empty part and over the white flash (FR-002, FR-003). (auto-answered by agent)
- Q: Where does the rest of the HUD go? → A: The gaps stay 4 px: health bar y 20 to 36, experience bar y 40 to 54, level label y 58 to 78, slots y 82 to 182 (10 px lower than today); the timer and pause button do not move. The boss bar under the slots and the pause screen's side-by-side arrangement start from the new bottoms (FR-003, FR-004). (auto-answered by agent)
- Q: What exactly is shown, and how is it rounded? → A: Health `⌈health⌉ / maxHealth` and experience `⌊xp⌋ / xpToNext(level)`, with a space on each side of the slash, digits without thousands separators (for example `1000 / 1000` for Brick with Sturdy Frame at level 5). Health and experience can be fractional (contact damage and Self Repair; Orbit and Fast Learner), so a living hero never shows 0 and the experience never shows more than it has (FR-001). (auto-answered by agent)
- Q: Which test-mode field exposes the text, and with what? → A: `snapshot().hudBars`, next to `bossHud` and like it present only while scene `game` is on top (else null): `health` and `xp`, each `{ text, fontSize, bar }` with `bar` the bar's rectangle in CSS px. Each player in `snapshot().run.players` also gains `maxHealth`, so Web QA can compare the health text with the run state without working out Sturdy Frame (FR-006). (auto-answered by agent)
- Q: Which sizes count as "every screen the game supports"? → A: The five sizes the HUD layout tests already use: 1280×720, 390×844, 844×390, 640×280 and 375×548; Web QA screenshots 1280×720, 390×844 and 844×390 (SC-002, SC-003). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The player reads how much health is left (Priority: P1)

A player in a run glances at the health bar and reads `450 / 600` inside it, so they can tell how close to death the hero is and how much a Sturdy Frame pick added. A hero at full health shows its maximum on both sides, for example `600 / 600` for Dash.

**Why this priority**: health is what ends a run; a number makes the bar's share exact on a phone, where the bar is small.

**Independent Test**: unit tests on the text format; Web QA plays Dash with `?debug=1&seed=1`, steps the run and compares `hudBars.health.text` with the run state.

**Acceptance Scenarios**:

1. **Given** a Dash run with `?debug=1&seed=1` at tick 0, **When** the snapshot is read, **Then** `hudBars.health.text` is `600 / 600` and `run.players[0].maxHealth` is 600 (Web QA).
2. **Given** that run stepped until Dash has taken contact damage, **When** the snapshot is read, **Then** `hudBars.health.text` is `⌈health⌉ / 600` for the snapshot's `health` (Web QA); and the format function turns health 449.2 of 600 into `450 / 600` and health 0.3 of 600 into `1 / 600` (unit test).
3. **Given** that run stepped through its level-ups, each offer answered with its Sturdy Frame card when it has one and its first card otherwise, **When** the snapshot is read right after Sturdy Frame is picked, **Then** `maxHealth` is 620 and the health text ends in `/ 620`; if no offer holds Sturdy Frame by level 6, Web QA reloads with `?debug=1&seed=1&build=sturdyFrame:1` and reads `620 / 620` at tick 0 instead, and says so (Web QA).

---

### User Story 2 - The player reads how far the next level is (Priority: P1)

A player watches the experience bar count up as gems fly in, `0 / 5` at the start, and after the level-up sees the leftover experience out of 9, so they know how soon the next choice comes.

**Why this priority**: the next level-up is the moment the player waits for; the number tells how many gems are left.

**Independent Test**: Web QA steps a seeded Dash run through the first level-up and compares `hudBars.xp.text` with the run state; unit tests on the format.

**Acceptance Scenarios**:

1. **Given** a Dash run with `?debug=1&seed=1` at tick 0, **When** the snapshot is read, **Then** `hudBars.xp.text` is `0 / 5` (Web QA).
2. **Given** that run stepped until the first gem is collected, **When** the snapshot is read, **Then** `hudBars.xp.text` is `⌊xp⌋ / 5` and its first number has gone up (Web QA).
3. **Given** that run stepped past the first level-up (the offer answered), **When** the snapshot is read at level 2, **Then** `hudBars.xp.text` is `⌊xp⌋ / 9` with the leftover experience (Web QA); and the format function turns experience 12.96 at level 10 into `12 / 41` (unit test).

---

### User Story 3 - The numbers fit on a phone (Priority: P1)

A player on a phone, upright or sideways, reads both numbers without squinting, and the taller bars push the level label and the build slots down without crossing the timer, the pause button or each other.

**Why this priority**: the issue exists for phones; the numbers are useless if they are too small or the HUD overlaps.

**Independent Test**: the HUD layout unit tests at the five sizes; Web QA screenshots at 1280×720, 390×844 and 844×390.

**Acceptance Scenarios**:

1. **Given** the HUD layout at 1280×720, 390×844, 844×390, 640×280 and 375×548, **When** it is computed, **Then** the health bar is 16 px and the experience bar 14 px tall, each bar is at least 2 px taller than its number's font size, and the bars, level label, timer, pause button and the 12 slots are inside the screen and overlap none of the others (unit test).
2. **Given** a run at 390×844 and at 844×390 with a hero that holds a few items, **When** a screenshot is taken, **Then** both numbers are readable inside their bars, `hudBars.health.fontSize` is 14 and `hudBars.xp.fontSize` is 12, and nothing in the HUD overlaps (Web QA).

---

### Edge Cases

- The health bar flashes white while the hero is hurt (spec 013): the number keeps its dark outline, so it stays readable over the white fill.
- In co-op, a down hero has health 0: its screen shows `0 / max` until it is revived; every screen shows only its own hero's numbers, as it shows only its own bars today.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **What the bars say**: the health bar MUST show the local hero's health as `⌈health⌉ / maxHealth` and the experience bar MUST show `⌊xp⌋ / xpToNext(level)`, both whole numbers with a space on each side of the slash and no separators. Both texts MUST come from pure format functions in `src/ui/text.ts`, unit-tested, reading only the run state's `health`, `xp`, `level` and the core's `maxHealth` and `xpToNext`.
- **FR-002**: **How they look**: each number MUST be drawn centred inside its bar (horizontally and vertically) in bold, 14 px in the health bar and 12 px in the experience bar, in the interface text color with a 3 px outline in the dark overlay color, above the bar's fill; it MUST follow the run state on every frame the bars are drawn and be redrawn only when its string changes, so it adds no work per frame while the values hold (constitution VII). It MUST show whenever its bar shows and never change the bars' colors, the health bar flash or the level label.
- **FR-003**: **Taller bars, HUD moved down**: the health bar MUST be 16 px tall (y 20 to 36) and the experience bar 14 px (y 40 to 54), both 240 px wide at x 16 as today; the level label MUST move to y 58 and the build slots to y 82 to 182, keeping their size, pitch and x. The timer and the pause button MUST not move.
- **FR-004**: **Everything still fits**: at 1280×720, 390×844, 844×390, 640×280 and 375×548 the bars, level label, timer, pause button and slots MUST stay inside the screen without overlapping one another, and the boss health bar placed under the slots and the pause screen and give-up confirmation placed beside the level label MUST follow the new bottoms, staying clear of the HUD as their layout tests require today. The HUD layout tests (`tests/ui/hudLayout.test.ts`) MUST cover the new heights and positions.
- **FR-005**: **View only**: the feature MUST change only view, interface and test-mode code (`src/scenes/`, `src/ui/`, `src/debug/`); no file in `src/core/` changes, so every run and its state hash stay as before, and nothing new is saved.
- **FR-006**: **Test mode**: with `?debug=1`, `window.__blocky.snapshot()` MUST gain `hudBars`, null unless scene `game` is on top, else `{ health: { text, fontSize, bar }, xp: { text, fontSize, bar } }` with `text` the string drawn, `fontSize` in CSS px and `bar` the bar's rectangle `{ x, y, width, height }` in CSS px; and each entry of `snapshot().run.players` MUST gain `maxHealth` (the hero's maximum health with Sturdy Frame). The fields MUST be documented in a debug-api contract of this feature.

### Key Entities

- **Bar text**: the string drawn in a bar, its font size and the bar's rectangle; view-only, derived from the run state each frame, never saved and never in the run state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests pin the format: health 600 of 600 gives `600 / 600`, 449.2 of 600 gives `450 / 600`, 0.3 of 600 gives `1 / 600`, 1000 of 1000 gives `1000 / 1000`; experience 0 at level 1 gives `0 / 5`, 3.5 at level 2 gives `3 / 9` and 12.96 at level 10 gives `12 / 41`.
- **SC-002**: The HUD layout tests at 1280×720, 390×844, 844×390, 640×280 and 375×548 check the heights of FR-003 (16 and 14 px, each at least 2 px taller than its font size), the level label at y 58, the slots from y 82 to 182, and that every HUD part is inside the screen and overlaps no other; the existing boss HUD, pause and offer layout tests pass at the new positions.
- **SC-003**: Web QA, Dash with `?debug=1&seed=1` at 1280×720 with the keyboard: at tick 0 `hudBars.health.text` is `600 / 600` and `hudBars.xp.text` is `0 / 5`; after contact damage, a collected gem, the first level-up and a Sturdy Frame pick (stepping the run as in User Story 1, scenario 3), each text equals the FR-001 format of the snapshot's `health`, `maxHealth`, `xp` and `xpToNext` at that moment, with the experience out of 9 at level 2 and the health out of 620 after Sturdy Frame; no console error.
- **SC-004**: Web QA screenshots a run at 1280×720, 390×844 and 844×390 with at least three items held: both numbers are readable inside their bars and no HUD part covers another; at 390×844 `hudBars.health.fontSize` is 14 and `hudBars.xp.fontSize` is 12 (at least 12 CSS px).
- **SC-005**: The feature's PRs change no file under `src/core/`; the existing determinism and state hash tests pass unchanged.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec; the other defaults follow.
- The issue's numbers match main (63d6240): Dash 600, level 1 needing 5 and level 2 needing 9, `12 / 41` at level 10, bars of 12 and 8 px; nothing had to be corrected.
- The issue's "white" text is the game's interface text color `#f5f7fa` (`TEXT_STYLE.color`), the near-white every HUD label already uses; the dark outline is the overlay color `0x0b0c10` (`UI_COLORS.overlay`).
- 14 and 12 px bold digits (about 10 and 9 px tall) with a 3 px outline fit inside 16 and 14 px bars; the longest text, `1000 / 1000`, is far narrower than the 240 px bar at every supported size, so no text is cut or shrunk.
- The core levels a hero up in the same step the experience reaches the need and carries the leftover over (`src/core/gems.ts`), so the experience text never shows a first number at or above the second.
- The health bar flash (spec 013) keeps its white fill; the outline makes a white number readable on it, so the flash needs no change.
- The 10 px shift keeps the slots' bottom at y 182, well above the bottom of the shortest supported screen (280 px), and the slots stay left of the timer (x 256 against at least 295 at 375 px wide).
- The pause screen's side-by-side arrangement still fits at 640×280 after the 10 px shift: with the pause layout tests' hint of three 20 px lines, its buttons end at y 262, inside the 264 px it may use (today 252); a 14 px shift (18 and 16 px bars) would have pushed them to 266 and lost that arrangement, which is why the bars are 16 and 14 px.
- `maxHealth` in the snapshot is a debug field read from the core's existing `maxHealth`; it adds nothing to the run state.

## Later

Not in this feature; neither built nor tested here.

- From the issue: numbers on the boss health bar, and damage numbers over enemies.
- Numbers on other players' heroes in co-op, a setting to hide the numbers, or a percentage instead of values.
