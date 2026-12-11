# Feature Specification: An animated opening on the title screen, cut to our own theme

**Feature Branch**: `spec/025-title-opening`

**Created**: 2026-12-11

**Status**: Draft

**Input**: GitHub issue #132, "An animated opening on the title screen, cut to our own theme". The issue body is the source of truth. It depends on #131 (closed), which delivered the theme in PR #138: `src/assets/audio/opening-theme.mp3`, an original instrumental, 29.124 s long, 150 BPM in 4/4 from start to end, so beat b of bar n starts at 0.3 + 1.6 (n − 1) + 0.4 (b − 1) s (one beat every 0.4 s from the first downbeat at 0.3 s), with accents at 6.7, 11.5, 13.1, 14.7, 17.3, 17.9, 21.5 and 22.7 s, an arrangement change at 19.5 s and 12 stop-time stabs on every beat from 24.3 to 28.7 s, mastered at −24 LUFS to sit level with the game's synthesized sounds at gain 1. The opening is an attract mode on the character select (scene `title`, specs 003 and 007), drawn with the art already in the manifest: the hero and enemy atlas of spec 013, Anvil in the boss atlas (spec 019) and Streak and Glyph in the same atlas since PR #167 (#126).

## Changes to earlier specs

This feature changes these statements; everything else in specs 001 to 024 stays as written.

- **The character select** (specs 003 and 007; constitution I): after 15 s with no input the select gives way to the opening, and the next key, tap or click brings it back exactly as it was. A run still starts within a few taps: the opening never comes before the select and never takes an input that picks or starts a hero (FR-001, FR-002).
- **Sound** (spec 005, "every sound is synthesized"; `CREDITS.md`, "the opening theme is the game's only audio file"): the theme is the game's first recorded sound, played through the same output level as the synthesized sounds; the 14 sound keys of spec 019 and `snapshot().sound` stay as they are (FR-005).
- **M mutes on every screen** (spec 005): while the opening plays, M ends it like any other key and does not change mute (FR-002).
- **Shakes and flashes** (spec 017 FR-005 and FR-007): the opening's camera shakes and light flashes count in `effects.started.shake` and `effects.started.flash`, and Reduce effects turns them off as it does in a run (FR-006).
- **Test mode** (the repo guide's debug list): `?debug=1&opening=1` and `snapshot().opening` are added; `snapshot().select` is null while the opening plays, as it is whenever scene `title` is not the one drawn on top (FR-008).

## Clarifications

### Session 2026-12-11

- Q: Which shots, in which order, and where exactly are the cuts? → A: Ten shots in the issue's order, every cut on a bar's first beat of the theme: horde 0 to 5.1 s, burst 5.1 to 6.7, Dash 6.7 to 8.3, Brick 8.3 to 9.9, Orbit 9.9 to 11.5, trio 11.5 to 13.1, chase 13.1 to 16.3, clear 16.3 to 19.5, bosses 19.5 to 24.3 and logo 24.3 to 29.124, the theme's end; the hits inside the shots land on beats or accents too (FR-003). (auto-answered by agent)
- Q: What counts as input for the 15 s count, and what ends the opening? → A: Any key press, pointer press or pointer movement on the select restarts the count; any key press, tap or click ends the opening (pointer movement alone does not), and that input does nothing else (FR-001, FR-002). (auto-answered by agent)
- Q: How is the input that ends the opening swallowed? → A: The key or pointer press ends it on its way down; that key's auto-repeat and release, the pointer's release and that same press never reach the select, so they cannot move the highlight, pick or start a hero, open Options or Play with a friend, or toggle mute; the select only takes input that starts after it is back, as it already does after Options closes (FR-002). (auto-answered by agent)
- Q: How does Web QA hear that the theme plays, when a test page has had no input yet and the next input would end the opening? → A: With `?debug=1&opening=1` the opening starts at once and the select then counts the 15 s as in normal play, so a key or tap ends the first, silent opening and unlocks sound, and the next opening 15 s later plays the theme; `snapshot().opening.music` reports `silent`, `playing`, `fading` or `off` (FR-005, FR-008). (auto-answered by agent)
- Q: What does "the BLOCKY SURVIVORS logo" mean, when the game has no logo art? → A: The game's name from the text module (`Blocky Survivors`), set in capitals in large bold type drawn by code in the hero colours, as all of the opening's effects are drawn by code; no new art file is added (FR-004). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The opening plays while nobody plays (Priority: P1)

A player opens the game and leaves it on the character select. After 15 s the screen cuts to the opening: a crowd of Cubes, Chips and Slabs rushes in over speed lines, an energy burst explodes, Dash, Brick and Orbit slide in one by one on diagonal panels in their colours with their name cards and then stand together, Dash runs from the horde firing Bolts, Brick stands in the middle of the horde and clears it with a Pulse wave while Orbit's satellites spin, Anvil, Streak and Glyph loom from below with their red warnings, and the game's name slams in with coloured lightning, a short shake and a CRT-like look, then "Tap or press a key to play". At the end the select comes back as it was, and 15 s later the opening plays again.

**Why this priority**: it is the feature: a lively attract mode that shows the game's cast and look on its own.

**Independent Test**: unit tests on the shot list; Web QA plays `?debug=1&opening=1` at 1280×720, 390×844 and 844×390 and takes a screenshot of each shot.

**Acceptance Scenarios**:

1. **Given** the shot list, **When** it is checked, **Then** it holds the ten shots of FR-003 in order, every cut lies on a beat of the theme, every hit inside a shot lies on a beat or on the 17.3 s accent, and the shots add up to 29.124 s, the theme's length (unit test).
2. **Given** `?debug=1&opening=1` at each size, **When** each shot reaches its last beat, **Then** a screenshot shows that shot's content filling the screen with nothing cut off that the shot means to show, the characters drawn at a whole-number scale of their art, and the logo shot showing the name and, from 25.9 s, the prompt (Web QA).
3. **Given** the opening reaching its end, **When** 29.124 s have passed, **Then** the select is back with the same highlighted hero and hint, and the opening starts again 15 s later in normal play (Web QA).

---

### User Story 2 - One input takes the player back to the select (Priority: P1)

A player comes back to the computer or picks up the phone while the opening plays and presses a key or taps the screen: the opening stops at once, the music fades, and the select is there exactly as it was, with nothing picked. The next key press or tap works on the select as always.

**Why this priority**: constitution I: the opening must never stand between the player and a run.

**Independent Test**: Web QA ends the opening with a key at 1280×720 and with a tap at 390×844 and then starts a run.

**Acceptance Scenarios**:

1. **Given** the opening playing at 1280×720, **When** the player presses Enter (or an arrow, or M), **Then** the select is back at once with the highlight it had, no run starts, the highlight does not move and mute does not change; **When** the player then presses Enter again, **Then** the run starts with the highlighted hero (Web QA).
2. **Given** the opening playing at 390×844, **When** the player taps where a hero card is on the select, **Then** the select is back with no hero started; **When** the player then taps a card, **Then** that hero's run starts (Web QA).
3. **Given** the select back after a skip, **When** nobody touches it, **Then** the opening starts again 15 s later in normal play (Web QA with `?debug=1&opening=1`).

---

### User Story 3 - The theme plays with it (Priority: P2)

A player who has already pressed something on the page (for example after a run) leaves the select idle: the opening starts with the theme, cut on its beats, at the volume set in Options, silent when muted; when the player skips it the music fades out. On a fresh page with no input yet the opening plays without sound and asks nothing about sound.

**Why this priority**: the music makes the opening, but browsers allow it only after an input, so the picture must stand on its own.

**Independent Test**: Web QA in Chromium with `?debug=1&opening=1`, reading `snapshot().opening.music` and `snapshot().sound`.

**Acceptance Scenarios**:

1. **Given** a fresh page with `?debug=1&opening=1`, **When** the opening plays, **Then** `opening.music` is `silent` and no prompt about sound shows (Web QA).
2. **Given** the first opening skipped by a key, **When** the next opening starts 15 s later, **Then** `opening.music` is `playing`; **When** a key ends it, **Then** `music` is `fading` and is `off` within 0.6 s (Web QA).

---

### Edge Cases

- Options is open over the select: the count does not run while Options is shown and starts again from 15 s when Options closes, so the opening never starts over Options.
- The phone is locked or the tab hidden while the opening plays: the opening ends at once and its music stops, as every sound does on a hidden page; the select is shown when the page is visible again and the count starts again.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **When it plays**: the opening MUST start after 15 s on the character select with no input, counted from when the select is shown (on page load, back from a run, after Options closes, after the opening ends); any key press, pointer press or pointer movement restarts the count. It MUST start only from the select, never during a run, a room, the friend menu, Options or any other screen, and only once the select's art has loaded. In test mode (`?debug=1`) the select never starts it by itself, unless `opening=1` is also given (FR-008).
- **FR-002**: **Ending it**: any key press, tap or click during the opening MUST end it at once: the select is shown again exactly as it was (the same highlighted hero, the same hint or notice line, no Options open) and the count restarts. The input that ends it MUST do nothing else: that press, its auto-repeat and its release never reach the select, so they cannot move the highlight, pick or start a hero, open Options or Play with a friend, or (for M) change mute. When the opening ends by itself, at 29.124 s, the select comes back the same way and the count restarts. A page that becomes hidden ends the opening at once.
- **FR-003**: **The shot list**: the opening MUST play these ten shots, in this order, with these times in seconds from its start, the nine cuts between shots (5.1 to 24.3) on bar downbeats of the theme's beat grid 0.3 + 0.4 k (k a whole number); it starts at 0 and MUST last 29.124 s, the theme's length on main: (1) `horde` 0 to 5.1: Cubes, Chips and Slabs rush across the screen over speed lines from the first downbeat at 0.3; (2) `burst` 5.1 to 6.7: an energy burst grows from the centre and peaks in a flash at the cut; (3) `dash` 6.7 to 8.3, (4) `brick` 8.3 to 9.9 and (5) `orbit` 9.9 to 11.5: each hero slides in on a diagonal panel in its light colour (Dash cyan, Brick red-orange, Orbit gold, the manifest's hero lights) on the shot's first beat, and its name card (the hero's name and weapon line from the text module) lands on the shot's third beat (7.5, 9.1, 10.7); (6) `trio` 11.5 to 13.1: the three panels side by side, landing on 11.5, 11.9 and 12.3; (7) `chase` 13.1 to 16.3: Dash runs from Cubes and Chips and fires a Bolt on every beat from 13.1 to 15.9, enemies hit breaking apart; (8) `clear` 16.3 to 19.5: Brick in the middle of the horde with Orbit's satellites spinning around Orbit nearby, Brick braces on the 17.3 accent and its Pulse wave clears the horde on the 17.9 accent; (9) `bosses` 19.5 to 24.3: Anvil, Streak and Glyph each rise into view from the bottom of the screen, large and seen from below, on 19.5, 21.5 and 22.7, each with its "BOSS · NAME" banner and the dashed danger-red warning contour of spec 019 FR-004 filling under it; (10) `logo` 24.3 to 29.124: the game's name slams in on 24.3 with a flash and a short shake, coloured lightning strikes on each of the 12 stabs from 24.3 to 28.7, the shot has a CRT-like look (scanlines and darkened corners), and the prompt "Tap or press a key to play" shows from 25.9. The shot list, its cut times and these hit times MUST be plain data in the view code, so unit tests check them.
- **FR-004**: **Our own art, drawn crisp**: every character MUST be drawn from the manifest's visual keys and atlases at a whole-number scale of its art (1×, 2×, 3× …), chosen per shot from the screen size: heroes `hero.dash`, `hero.brick`, `hero.orbit`; enemies `enemy.cube`, `enemy.chip`, `enemy.slab`; bosses `boss.anvil` and, from the boss atlas frames `streak` and `glyph` that PR #167 delivered, `boss.streak` and `boss.glyph` as spec 024 defines them (if this feature is built before spec 024 adds those keys and the banner names STREAK and GLYPH, it adds them exactly as spec 024 FR-002 and FR-004 describe). Bolts, Pulse and satellites use their manifest shapes (`projectile.bolt`, `effect.pulse`, `weapon.satellite`); speed lines, the burst, panels, lightning, the warnings and the CRT look are flat shapes drawn by code in manifest colours; text comes from the text module. No new art or audio file is added, and every shot, card and effect is original, copied from no existing show or game.
- **FR-005**: **Music**: the theme MUST start with the opening and fade to silence within 0.5 s when the opening is skipped (at its natural end the theme has already died out). It MUST play through the same output level as every game sound, so the Options volume and mute apply (muted or volume 0 is silent). While it plays, the opening's time MUST follow the theme's playback position, so the cuts stay on its beats. Before the page's first input (when browsers allow no sound), without Web Audio, or while the theme has not finished loading, the opening plays silently from start to end, shows no prompt about sound and logs no error. The theme is referenced through the asset manifest, loaded at most once per page load, never before the select is shown and never delaying it.
- **FR-006**: **Fits every screen, honours Reduce effects**: each shot MUST fill the screen at 1280×720, 390×844 and 844×390 with its content inside the screen, laid out from the screen size by pure layout helpers in `src/ui/`, with text readable on a phone. With Reduce effects on, the opening MUST play with no camera shake and no light flash (the burst's flash, the logo's flash, the lightning's flashes), keeping everything else; the opening's shakes and flashes count in `effects.started.shake` and `effects.started.flash`.
- **FR-007**: **View only, bounded**: the opening MUST live in the scenes, render and interface code (`src/scenes/`, `src/render/`, `src/ui/`, with the sound adapter in `src/audio/` playing the theme, its wiring in `src/main.ts` and `src/debug/` and its references in `src/assets/manifest.ts`); no file in `src/core/` changes, it never creates or advances a run, and nothing new is saved. Each shot draws a fixed set of objects, created at its cut and removed at the next (a resize during a shot lays it out again from the new size), with at most 40 characters on screen at once, so the work per frame never grows.
- **FR-008**: **Test mode**: with `?debug=1`, `?opening=1` MUST start the opening at once when the select is first shown and then let the select count the 15 s as in normal play; without it the select never starts the opening. `window.__blocky.snapshot()` MUST gain a top-level `opening` field, present on every scene: `playing` (boolean), `shot` (the current shot's name from FR-003, null when not playing), `time` (seconds since the opening started, null when not playing) and `music` (`silent` when the opening plays without the theme: before the first input, without Web Audio, theme not loaded, muted or volume 0, its time then following the clock; `playing`, `fading`, `off` when no theme plays). While it plays, `drawn().characters` lists the characters the opening draws, with their keys, frames and drawn sizes in CSS px.

### Key Entities

- **Shot**: a name, a start time and an end time in seconds on the theme's beat grid, and the times of its hits (panel landings, name cards, Bolts, the Pulse wave, boss reveals, lightning strikes, the prompt); view data, never in the run state.
- **Opening state**: whether it plays, the current shot, the time since it started and the music's state; view-only, never saved.
- **Idle count**: the seconds since the select was shown or last had input; view-only, never saved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests pin the shot list: the ten shots in FR-003's order, contiguous from 0, every cut between two shots within 1 ms of 0.3 + 0.4 k, every hit within 1 ms of a beat or of 17.3 s, 12 lightning strikes on 24.3 to 28.7, and a total of 29.124 s; and the layout helpers keep each shot's content inside the screen at 1280×720, 390×844 and 844×390.
- **SC-002**: Web QA plays `?debug=1&opening=1` once at each of 1280×720, 390×844 and 844×390 and screenshots each of the ten shots on its last beat (`snapshot().opening.time` 4.7, 6.3, 7.9, 9.5, 11.1, 12.7, 15.9, 19.1, 23.9, and once more at 27 for the logo shot's prompt): every shot fills the screen with its characters, panels, cards, banners and logo inside it; at every screenshot each `drawn().characters` entry's width is a whole multiple of its atlas frame's width and its height of the frame's height, by the same whole number, and there are at most 40; there is no console error.
- **SC-003**: Web QA with `?debug=1&opening=1`, at 1280×720 with the keyboard: during the opening Enter, then (in a later opening) M, each bring the select back within 0.2 s with `select.highlight` unchanged, `run` still null and `sound.muted` unchanged; the next Enter starts a run with the highlighted hero. At 390×844 with touch: a tap on a card's place during the opening brings the select back with `run` null, and the next tap on a card starts that hero's run. At 1280×720, an opening whose page is hidden (another tab brought to the front) is over when the page is shown again: `opening.playing` false, `opening.music` `off` and the select back. No console error.
- **SC-004**: Web QA with `?debug=1&opening=1`: after a skip, `opening.playing` turns true between 14.5 and 16 s later with no input, and does not while the pointer keeps moving or while Options is open; an opening left to its end turns `playing` false after 29.1 to 29.6 s with the select back; with `?debug=1` alone, 20 s on the select never start it.
- **SC-005**: Web QA in Chromium with `?debug=1&opening=1`: the first opening has `opening.music` `silent` and no sound prompt; the next opening, after a key, has `playing`; a key makes it `fading` and `off` within 0.6 s; with Reduce effects on, a whole opening leaves `effects.started.shake` and `effects.started.flash` unchanged, while with it off they rise.
- **SC-006**: The feature's PRs change no file under `src/core/` and the existing determinism and state hash tests pass unchanged; after a whole opening and a skip, the browser storage holds only the entries it held before (best times, sound and effects settings); spec 012's frame rate measure at 390×844 with 4× CPU throttling, recorded over a whole opening instead of a run, gives a median frame interval of at most 18 ms and none above 50 ms.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec; the other defaults follow.
- Numbers come from main (6abc857) and PR #138: the theme's 29.124 s, 150 BPM grid from 0.3 s, accents and 12 stabs; the 15 s idle time and the three Web QA sizes from the issue; the hero light colours `0x4fe3ff`, `0xff6a3a`, `0xffc83a` and `DANGER_RED` `0xff2020` from `src/assets/manifest.ts`; the banner text "BOSS · NAME" from `bossBanner` in `src/ui/text.ts`; the frames `streak` (96×64) and `glyph` (72×96) of `src/assets/sprites/bosses.json`.
- Streak and Glyph: their art is on main (PR #167); their visual keys and banner names arrive with spec 024's build, which is in progress and will most likely merge first; FR-004 covers either order without new art.
- The cuts sit on bar downbeats (every 4 beats) so each cut also lands where the music phrases; the 17.3 s accent is half a beat off the grid, which is why FR-003 allows it as a hit time but never as a cut.
- The skip fade of 0.5 s is long enough to avoid a click and short enough that the select is quiet when the player acts; at the natural end the theme's own 150 ms fade-out has already ended it.
- A theme that fails to load (offline) leaves the opening silent; this is not tested.
- The CRT-like look is limited to the logo shot so the rest stays crisp; it is not a flash, so it stays with Reduce effects on.
- 40 characters at once is enough for a horde that reads as a horde on a 1280×720 screen at 2× and keeps the phone frame rate; the clear shot's horde is the largest.

## Later

Not in this feature; neither built nor tested here.

- From the issue: an intro before the title screen (needs a constitution change), singing or voice, an AI-made video trailer.
- A way to watch the opening on demand (an Options entry), a debug control to jump to a shot, a second or seasonal opening.
- The theme on the select or in runs, or any other music.
