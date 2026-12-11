# Feature Specification: Opening first, then a title screen that waits for a key

**Feature Branch**: `dudusotero/spec-191-opening-first`

**Created**: 2026-12-11

**Status**: Draft

**Input**: GitHub issue #191, "Opening first: play the opening when the page opens, then a title screen that waits for a key". The issue body is the source of truth. It builds on spec 025 (issue #132, the animated opening, shipped in v0.21.0): today the opening (scene `opening`, 29.124 s, ten shots ending with the `logo` shot from 24.3 s, prompt "Tap or press a key to play" from 25.9 s) plays over the paused character select (scene `title`) after 15 s without input there, and it goes back to the select when it ends or is skipped. This feature turns that around, like an arcade attract mode: the opening is the first thing the page shows, its last frame becomes a title screen that waits for a key, and the opening plays again while nobody touches that screen. The title screen also shows the game's version and links to the project and its author on GitHub (the owner's addition to the issue on 2026-12-11, acceptance scenario 7).

Naming: in this spec "title screen" means the new held frame of the logo shot; "the select" is the character select of specs 003 and 007, whose scene key stays `title`.

## Changes to earlier specs

This feature changes these statements; everything else in specs 001 to 027 stays as written.

- **Spec 025 FR-001** (the select starts the opening after 15 s idle): replaced. The select never starts the opening, in normal play or in test mode; the opening starts when the page opens and after 15 s idle on the title screen (FR-001, FR-006).
- **Spec 025 FR-002** (ending the opening shows the select; a hidden page ends it): replaced in part. A skip, the natural end and a hidden page all lead to the title screen, never straight to the select; the rule that the ending input does nothing else stays, and now also covers the input that leaves the title screen (FR-002, FR-005, FR-006).
- **Spec 025 FR-005** (the theme is fetched "never before the select is shown"): the theme is fetched once the first opening has started, never delaying it; everything else in FR-005 stays (FR-007).
- **Spec 025 FR-008** (`?debug=1&opening=1` starts the opening when the select is first shown): replaced. `?debug=1` alone opens on the select with no opening and no title screen; `?debug=1&opening=1` follows this feature's flow from load; `snapshot()` gains `titleScreen` (FR-008).
- **Spec 025 acceptance scenarios** User Story 1 scenario 3, User Story 2 scenarios 1 to 3, SC-003 ("bring the select back") and SC-004 (the count on the select), and its edge cases (the count under Options, the select shown after a hidden page): replaced by this spec's scenarios; the select comes after the title screen instead.
- **Spec 025 Later** ("an intro before the title screen (needs a constitution change)"): this feature adds no screen in front of the title screen. The opening is the title screen's own animation: it ends on the title screen, and one key press, tap or click at any moment of it shows the title screen at once; from there one input shows the select and one more starts a run. Constitution I (v1.0.2, clarified for this feature in PR #197: an attract animation that one input at any moment skips to the title screen counts as the title screen's own animation) holds, with three inputs from page load to a run (for example Enter, Enter, Enter), and the owner asked for this flow in #191.
- **The character select** (specs 003 and 007): it is no longer the first screen of a page load (except with `?debug=1` alone or a room link); it looks and works as today once shown.
- **M mutes on every screen** (spec 005, as spec 025 changed it): on the title screen, as during the opening, M only does what any other key does there and never changes mute.

## Clarifications

### Session 2026-12-11

- Q: Is the title screen a still frame, or does the logo shot keep animating on it (lightning, flashes)? → A: A still, held frame: everything the logo shot shows at its end (name, the three heroes, CRT-like look, prompt) plus the version and links, with no lightning, flash or shake while it is held, so Reduce effects changes nothing on it (FR-003, FR-007). (auto-answered by agent)
- Q: Does moving the mouse without clicking leave the title screen or restart its 15 s count? → A: It restarts the count, as pointer movement restarted the count on the select in spec 025, and never leaves the title screen; only a key press, tap or click leaves it, as the issue says (FR-005, FR-006). (auto-answered by agent)
- Q: Where do the version and links sit, and can the keyboard reach the links? → A: Small along the bottom edge of the screen, in the bottom corners beside the prompt where they fit there and below the prompt otherwise, each link with a touch area of at least 44×44 CSS px; links are reached by click or tap only, because any key leaves the title screen; keyboard focus for links goes to Later (FR-004). (auto-answered by agent)
- Q: How does the debug API expose the title screen? → A: A top-level `snapshot().titleScreen`, null unless the title screen is shown, else the screen as drawn (size, name and prompt rectangles, version text and rectangle, each link's text, address and touch rectangle), following the pattern of `select`, `pause` and `offerScreen`; `snapshot().opening` keeps spec 025's four fields (FR-008). (auto-answered by agent)
- Q: What happens when a phone is rotated or the window resized while the title screen shows? → A: The title screen is laid out again from the new size by the same layout helpers and stays shown, as the opening's shots are laid out again on a resize in spec 025; the 15 s count is not affected (FR-003). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The page opens on the opening, one input at a time to a run (Priority: P1)

A player opens the game. As soon as the art has loaded, the opening plays. The player presses a key (or taps the phone screen): the opening stops at once and the title screen is there, the game's name with its CRT-like look and "Tap or press a key to play". The next key or tap shows the character select as it looks today when the page opens, with nothing picked, and the next Enter or tap on a card starts the run.

**Why this priority**: it is the feature: the game greets the player with its attract mode and a title screen, while a run still starts within three inputs (constitution I).

**Independent Test**: Web QA plays `?debug=1&opening=1` at 1280×720 with the keyboard and at 390×844 with touch.

**Acceptance Scenarios**:

1. **Given** a page opened at 1280×720 with `?debug=1&opening=1`, **When** it loads, **Then** the opening starts; **When** the player presses Enter during it, **Then** the title screen shows with the name and the prompt and no run starts; **When** the player presses Enter again, **Then** the select shows with nothing picked; **When** the player presses Enter a third time, **Then** a run starts with the highlighted hero (issue scenario 1).
2. **Given** a page opened at 390×844 with touch and `?debug=1&opening=1`, **When** the player taps during the opening, **Then** the title screen shows; **When** the player taps on the title screen, **Then** the select shows; **When** the player taps a hero card, **Then** that hero's run starts (issue scenario 2).

---

### User Story 2 - The title screen loops the opening while nobody plays (Priority: P1)

Nobody touches the game: the opening plays to its end and lands on the title screen. After 15 s there with no input, the opening plays again and lands on the title screen again, as long as nobody touches it. A player who comes back to the computer after pressing a key once hears the theme with the next opening.

**Why this priority**: the attract loop is the other half of the issue; the theme only plays from the second opening on, because browsers keep a page silent until its first input.

**Independent Test**: Web QA leaves `?debug=1&opening=1` alone at 1280×720 and reads `snapshot().opening`; Chromium for the music.

**Acceptance Scenarios**:

1. **Given** the opening playing with no input, **When** it reaches its end, **Then** the title screen shows; **When** 15 s pass there with no input, **Then** the opening plays again (issue scenario 3).
2. **Given** a key that skipped the first opening, **When** 15 s pass on the title screen with no input, **Then** the next opening plays with the theme: `opening.music` is `playing` (issue scenario 4).

---

### User Story 3 - Everything else keeps today's start (Priority: P2)

A friend who follows a co-op invite link joins the room at once, with no opening and no title screen. A player back from a run, from Options or from a room is on the select as today, and the select never starts the opening by itself however long it waits. Web QA's existing checks, which open `?debug=1`, still start on the select.

**Why this priority**: the opening must never stand between a friend's invite or a returning player and the game.

**Independent Test**: Web QA with `?debug=1`, with `?room=<code>` next to the local relay, and back from a run with `?debug=1&opening=1`.

**Acceptance Scenarios**:

1. **Given** `?debug=1` alone, **When** the page opens, **Then** the select shows as today with no opening and no title screen; **Given** a `?room=<code>` link, **When** the page opens, **Then** the friend menu opens joining that room with no opening and no title screen (issue scenario 5).
2. **Given** the select shown again after a run, **When** it waits with no input, **Then** the opening does not start by itself, however long it waits (issue scenario 6).

---

### User Story 4 - The version and the links on the title screen (Priority: P3)

On the title screen a player sees, small along the bottom edge, which version they are playing and two links: "Source on GitHub" to the project's page and "by Eduardo Sotero" to the author's GitHub profile. A click or tap on a link opens that page in a new tab and the game stays on the title screen; the next click or tap elsewhere shows the select.

**Why this priority**: the owner's addition to the issue: it credits the project and its author without getting in the way of playing.

**Independent Test**: Web QA on the title screen at 1280×720 and 390×844, reading `snapshot().titleScreen` and the new tab's address.

**Acceptance Scenarios**:

1. **Given** the title screen at 1280×720 and at 390×844, **When** it shows, **Then** the version matches `package.json`'s version; **When** the player clicks or taps each link, **Then** its GitHub page opens in a new tab and the title screen stays; **When** the player then clicks or taps elsewhere, **Then** the select shows (issue scenario 7).

---

### Edge Cases

- The page is hidden (another tab, a locked phone) while the opening plays: the opening ends at once and its music stops; when the page is shown again it is on the title screen and the 15 s count starts again (FR-006).
- The mouse moves over the title screen without a click: the title screen stays and the 15 s count starts again, as pointer movement restarted the count on the select in spec 025 (FR-006).
- A link opened in a new tab hides the game's page on most browsers: back on the game's tab, the title screen is still shown and the count starts again (FR-004, FR-006).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **The page opens on the opening**: in normal play, a page load MUST start the opening as soon as the art the select and the opening draw (the character, icon and boss atlases) has loaded, before the select is ever shown. A room link (`?room=<code>`, when a relay address is known) MUST instead open the friend menu joining that room as today, with no opening and no title screen, also when `?opening=1` is given. In test mode see FR-008.
- **FR-002**: **Skipping**: a key press, tap or click during the opening MUST end it at once and show the title screen, the theme fading over 0.5 s as today (spec 025 FR-005). That input MUST do nothing else: as in spec 025 FR-002, the press, its auto-repeat and its release never reach the title screen or the select, so they never leave the title screen, open a link, move the highlight, pick or start a hero, open Options or Play with a friend, or (for M) change mute.
- **FR-003**: **The title screen**: it MUST be the logo shot's last frame, held: the game's name as the logo shot draws it (in capitals, on two lines in portrait), the three heroes under it as the shot ends, the CRT-like look (scanlines and darkened corners) and the prompt "Tap or press a key to play" (`openingPrompt` in the text module), with no lightning, flash or shake while it is held, plus the version and links of FR-004. The opening MUST also end on it when it plays to its end (29.124 s). It MUST fit 1280×720, 390×844 and 844×390 with the name, the prompt, the version and the links inside the screen and none of them overlapping another, laid out by pure layout helpers in `src/ui/` (the logo shot's own helpers for the name and the prompt) and laid out again when the screen size changes, the prompt at a font size of at least 16 px. No new art file is added.
- **FR-004**: **Version and links**: the title screen MUST show, small along the bottom edge (in the bottom corners beside the prompt where they fit there, below the prompt otherwise) and in a font of at least 12 px, the version being played as `v` followed by `package.json`'s version (the version co-op already sends, for example `v0.22.0`) and two links, "Source on GitHub" to `https://github.com/dudusotero/blocky-survivors` and "by Eduardo Sotero" to `https://github.com/dudusotero`, their texts in the text module. A click or tap on a link MUST open its address, exactly as written here with nothing added, in a new tab that gets no access to the game's page, and MUST NOT leave the title screen. A link opens when a press that started on its touch area is released over that area, inside that input event, because phone browsers allow a new tab only from the release of a touch; a press that starts on a link and is released elsewhere opens nothing and stays on the title screen. Each link's touch area MUST be at least 44 by 44 CSS px, the two areas never overlap, and neither overlaps the name or the prompt. The version and the links MUST NOT show while the opening plays, nor on any other screen.
- **FR-005**: **Leaving the title screen**: a key press, or a tap or click outside the links' touch areas, on the title screen MUST show the character select as a fresh page load shows it today (the first hero, Dash, highlighted, its hint, no Options open). That input MUST do nothing else, under the same rule as FR-002: it never moves the highlight, picks or starts a hero, opens Options or Play with a friend, or (for M) changes mute; the select only takes input that starts after it is shown.
- **FR-006**: **The loop and a hidden page**: after 15 s on the title screen with no input (`IDLE_MS`, the same 15 s as spec 025), the opening MUST play again from its start and end on the title screen again. The count starts when the title screen is shown and starts again on any key press, pointer press (a link's included) or pointer movement and when the page is shown again. A page that becomes hidden MUST end the opening at once, its music stopping, as today; when the page is shown again it MUST be on the title screen; a page hidden while the title screen shows (a link opened in a new tab, for example) stays on it. The select MUST never start the opening: the opening and the title screen come only from a page load, and coming back from a run, from Options or from a room leads to the select as today.
- **FR-007**: **Sound and effects**: the first opening after a page load plays without the theme when the page has had no input yet (`opening.music` `silent`), as today; every later opening after an input MUST play the theme at the Options volume, silent when muted or at volume 0. The theme MUST be fetched at most once per page load, once the first opening has started and never delaying it. Reduce effects MUST still turn off the opening's shakes and flashes (spec 025 FR-006), and the title screen adds none.
- **FR-008**: **Test mode and debug API**: with `?debug=1` alone the page MUST open on the select with no opening and no title screen, as today, and never show them in that page load. With `?debug=1&opening=1` the page MUST follow this feature's flow from load (FR-001 to FR-007). `window.__blocky.snapshot()` MUST gain a top-level `titleScreen` field, present on every scene: null unless the title screen is shown; while it is shown, the title screen as drawn in CSS px: `width`, `height`, the `name` and `prompt` rectangles, `version` (its `text` and rectangle) and `links` (each with its `text`, `url` and touch rectangle, "Source on GitHub" first). While it is non-null, `opening.playing` is false, `opening.shot` and `opening.time` are null and `snapshot().select` is null. View only, like the opening today: no file in `src/core/` changes, no run is created or stepped before a hero is picked on the select, and nothing new is saved.

### Key Entities

- **Title screen**: whether it is shown, and the places of its name, prompt, version and links for the screen size; view-only, never saved.
- **Link**: a text from the text module and a fixed GitHub address; opened in a new tab, never changing the game.
- **Idle count**: the time since the title screen was shown or last had input (spec 025's count, now running on the title screen instead of the select); view-only, never saved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Web QA at 1280×720 with the keyboard and `?debug=1&opening=1` (issue scenario 1): from page load, `opening.playing` turns true within 5 s while `select` has stayed null; Enter during the opening makes `titleScreen` non-null within 0.2 s with `run` null, and a screenshot shows the name and the prompt; Enter again makes `select` non-null within 0.2 s with `select.highlight` `dash`, `titleScreen` null and `run` null; a third Enter starts a run with `dash`. In a second page load, M during the opening and M on the title screen each act as any other key there and leave `sound.muted` unchanged. No console error.
- **SC-002**: Web QA at 390×844 with touch and `?debug=1&opening=1` (issue scenario 2): a tap on the place of a hero card during the opening makes `titleScreen` non-null with `run` null; a tap there on the title screen shows the select with `run` null and `select.highlight` `dash`; a tap on a card then starts that hero's run. Screenshots of the title screen at 1280×720, 390×844 and 844×390 show the whole name, prompt, version and links inside the screen; a unit test of the layout helpers checks at the three sizes that they lie inside the screen without overlapping, the prompt's font size is at least 16 px and each link's touch rectangle is at least 44×44 px.
- **SC-003**: Web QA with `?debug=1&opening=1` and no input at 1280×720 (issue scenario 3): `titleScreen` turns non-null 29.1 to 29.6 s after `opening.playing` turned true, and `opening.playing` turns true again 14.5 to 16 s later, with `titleScreen` null while it plays. In Chromium (issue scenario 4): the first opening has `opening.music` `silent`; after Enter skips it, the next opening, 14.5 to 16 s later with no input, has `opening.music` `playing`.
- **SC-004**: Web QA (issue scenarios 5 and 6): with `?debug=1` alone, `select` is non-null at load, and over 20 s `opening.playing` stays false and `titleScreen` null; with `?debug=1&opening=1&room=<code>` next to the local relay, the page opens the friend menu (`roomScreen` non-null) and `opening.playing` never turns true nor `titleScreen` non-null; with `?debug=1&opening=1`, after a run is ended and Change hero brings back the select, 20 s there with no input leave `opening.playing` false.
- **SC-005**: Web QA on the title screen at 1280×720 with a mouse and at 390×844 with touch (issue scenario 7): `titleScreen.version.text` is `v` followed by `package.json`'s version; with the browser's popup blocker on, a click or tap inside each link's touch rectangle opens one new tab at exactly that link's address (`https://github.com/dudusotero/blocky-survivors`, then `https://github.com/dudusotero`) while `titleScreen` stays non-null and `select` null; the next click or tap outside the links makes `select` non-null with `run` null. During the opening (`opening.playing` true) `titleScreen` is null, and a screenshot of the opening's logo shot at 27 s shows no version or link.
- **SC-006**: Web QA at 1280×720 with `?debug=1&opening=1`: an opening whose page is hidden (another tab brought to the front) is over when the page is shown again, with `opening.playing` false, `opening.music` `off` and `titleScreen` non-null; with Reduce effects on, a whole opening and 5 s on the title screen leave `effects.started.shake` and `effects.started.flash` unchanged. The feature's PRs change no file under `src/core/`, the existing determinism and state hash tests pass unchanged, and after an opening, the title screen and the select the browser storage holds only the entries it held before.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec; the other defaults follow.
- Numbers and names come from main (034a5e9) and spec 025: the 15 s count (`IDLE_MS` in `src/ui/openingIdle.ts`), the opening's 29.124 s (`OPENING_LENGTH`), the logo shot from 24.3 s with the prompt from 25.9 s, the 0.5 s skip fade (`THEME_FADE_SECONDS`), the prompt text (`openingPrompt`) and the name (`title`) in `src/ui/text.ts`, the prompt's font size of 16 to 28 px in `src/ui/openingLayout.ts`, the select's first hero `dash`, the version `GAME_VERSION` (`src/net/version.ts`, package.json's `version`, today `0.22.0`), the debug fields `opening.playing`, `shot`, `time`, `music`, `select.highlight`, `run`, `roomScreen`, `sound.muted` and `effects.started`, and the three Web QA sizes from the issue.
- The title screen is the held last frame of the logo shot, so the lightning and flashes, which belong to moments of the shot, do not repeat on it; the CRT-like look is not a flash and stays with Reduce effects on, as in spec 025.
- The input that ends the opening or leaves the title screen is swallowed the same way spec 025 FR-002 swallows the input that ends the opening today, so a tap on a card's place on the title screen never starts that hero.
- The select shown from the title screen is the select of a fresh page load (Dash highlighted), as the issue says ("as the page shows it today when it opens"); the select shown after a run, Options or a room keeps today's behaviour.
- Pointer movement keeps restarting the 15 s count, as it did on the select in spec 025, so a desktop player moving the mouse over the title screen is not interrupted by a new opening; it does not leave the title screen, since the issue names only a key press, tap or click.
- The 5 s bound for the first opening (SC-001) covers loading the three atlases from the local preview server; on a slow network the opening simply starts later, never before the art has loaded.
- The theme is fetched once the first opening has started (it is silent anyway before any input), so the first skip leaves 15 s for it to load and decode before the next opening (SC-003); a theme that fails to load leaves the openings silent, as today, and is not tested.
- A room link wins over `?opening=1`, since a friend following an invite must join at once.
- The version and the links come from the owner's addition to the issue on 2026-12-11. They sit along the bottom edge of the screen, in the bottom corners beside the prompt where they fit there and below the prompt otherwise, in a small font (smaller than the prompt, at least 12 px); the links are reached by a click or tap only, since any key leaves the title screen, as the issue says. The 44×44 CSS px touch area is the usual minimum for a thumb (constitution VII). The new tab gets no access to the game's page (no opener), so the linked page can never change the game; the addresses carry no tracking parameters, as the issue asks. The author's name is the credit the owner chose for the game; no e-mail or other personal data is shown.
- `snapshot().titleScreen` follows the pattern of `select`, `pause` and `offerScreen` (the screen as drawn, null when not shown) and needs no new name in `snapshot().opening`, whose four fields stay as spec 025 defines them.

## Later

Not in this feature; neither built nor tested here.

- From the issue: going back to the title screen from the select after a long wait, a Skip button, a sound button on the title screen, new art for the title screen, and the version or links anywhere else.
- An animated title screen (a blinking prompt, idle heroes) beyond the held frame.
- Reaching the links with the keyboard (focus and Enter).
- The opening or the title screen after leaving a room or ending a run.
