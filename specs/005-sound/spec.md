# Feature Specification: Sound effects and an options screen with volume and mute

**Feature Branch**: `dudusotero/spec-005-sound`

**Created**: 2026-12-08

**Status**: Draft

**Input**: GitHub issue #14, "Sound effects and an options screen with volume and mute". The issue body is the source of truth. It builds on `specs/001-core-loop/` (issue #1), `specs/002-xp-levels/` (issue #2), `specs/003-heroes/` (issue #3) and `specs/004-waves/` (issue #4): the game gets original sound effects, synthesized in the browser, for the main moments of a run, and players control them from an Options screen (effects volume and mute) reachable from the character select and the pause screen, with a quick mute on the pause screen and the M key. The core never plays sound: it records each tick's game events in its state, and an audio adapter turns them into sounds.

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 004 stays as written.

- **Character select** (spec 003, FR-001): the character select gains an **Options** entry next to the hero cards, opened with a tap or click or with the O key. Choosing a hero works as before.
- **Pause screen** (spec 001, FR-006 and its clarification on resuming): the pause screen gains an **Options** entry and a quick **mute** toggle. A tap on either of them does that action and does not resume the run; a tap anywhere else on the pause screen, and the keys of spec 001 (P, Escape, Enter or Space), still resume it. With the keyboard, O opens Options and M toggles mute.
- **M and O keys** (new): on desktop, M toggles mute on every screen, and O opens Options from the character select and the pause screen. No earlier spec uses either key.
- **Run state** (spec 001, FR-007 and its Run entity): the run state gains the game events of the last simulation step (for example an enemy defeated or a hero hurt), recorded by the core at each tick and at each decision step that applies an upgrade choice; like the rest of the run state they are part of the state hash, so hash values differ from those of the same run before this feature. No rule of specs 001 to 004 changes because of them.
- **Saved data** (spec 004, FR-006, where one best time per hero is the only data the game saves): the sound settings (effects volume and mute) are saved too, in their own entry. Nothing else is added.
- **Test mode** (spec 001, FR-008): `snapshot()` also reports the current game events, the sound settings, the output level the game applies and the sounds the game has started.

## Clarifications

### Session 2026-12-08

- Q: Do the per-tick game events take part in the state hash? → A: Yes. Spec 001 hashes the whole run state and constitution III keeps that state plain serializable data; the events are part of it, decided only by the seed and the input commands, rebuilt every tick and read by no rule, so including them cannot make two browsers drift, keeps the single rule "the hash covers the whole run state", and lets a desync check also catch two browsers that would play different sounds. (auto-answered by agent)
- Q: How does a keyboard player open and use Options? → A: O opens Options from the character select and from the pause screen (each also shows an Options button for a tap or click). In Options, the up and down arrows (or W and S) move the highlight between the volume, the mute toggle and Back; the left and right arrows (or A and D) lower and raise the volume; Enter or Space toggles mute or picks Back; Escape also goes back. By touch, the volume has large minus and plus buttons, and mute and Back are large buttons. Leaving Options opened from the pause screen returns to the pause screen; the run resumes only from there. (auto-answered by agent)
- Q: How is the limit on sounds of one kind counted: per tick, or by sounds still playing? → A: By sounds still playing: at most a fixed number of sounds of one kind play at the same time; an event of that kind starts a sound only while fewer are playing, otherwise it is dropped, never delayed. Many events in one tick therefore start at most that number of sounds, and a steady stream (a hero hurt every tick) stays a few overlapping sounds. (auto-answered by agent)
- Q: Exactly what is saved for sound, and where? → A: Only the volume step and whether mute is on, in one storage entry of the game's own, separate from the best times of spec 004, so a damaged or blocked entry never affects the other. They are saved in every mode, test mode included, so Web QA can check a reload. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Hear the run (Priority: P1)

While playing, the player hears short, soft, original sounds for the main moments: their hero's weapon firing, an enemy hit and an enemy defeated, the hero taking damage, a gem collected, a level-up and the upgrade chosen, the run starting and game over. Pausing the run, or switching to another tab or app, silences the game until the run continues. On a phone, sound starts with the first tap, so tapping a hero to start a run turns it on.

**Why this priority**: sound makes hits, danger and progress felt without looking at the HUD; it is what the issue is for.

**Independent Test**: on desktop, start a run and play until game over, listening for each moment and pausing once; repeat on a phone-sized touch viewport after tapping a hero; in test mode, compare the sounds the game reports with the events of the run.

**Acceptance Scenarios**:

1. **Given** a run on desktop, **When** the hero's weapon fires, an enemy is defeated, the hero takes damage, the hero levels up and the run ends, **Then** each of these moments plays its sound; **When** the run is paused, **Then** no sound plays until it resumes.
2. **Given** a phone-sized touch screen showing the character select, **When** the player taps a hero card to start a run, **Then** the same moments play their sounds during that run.

---

### User Story 2 - Set the volume or mute (Priority: P1)

From the character select or the pause screen, the player opens Options, lowers or raises the effects volume or mutes the sound, and goes back. On the pause screen a mute toggle is one tap away, and on desktop M mutes and unmutes at any time. The settings are still there the next time the player opens the game.

**Why this priority**: game sound in a public place or late at night must be easy to turn down; without control, players mute the whole device or leave.

**Independent Test**: open Options from the character select, lower the volume and hear the sample get quieter, mute, reload the page and check the settings are kept; pause a run, use the quick mute and press M.

**Acceptance Scenarios**:

1. **Given** the Options screen, **When** the player lowers the effects volume, **Then** the sounds become quieter; **When** the player turns mute on, **Then** no sound plays; **When** the page is reloaded, **Then** the volume and mute are as the player left them.
2. **Given** a paused run, **When** the player taps the quick mute (or presses M on desktop), **Then** sound is muted, the pause screen shows it, and the run stays paused; doing it again unmutes.

---

### User Story 3 - Sound never piles up (Priority: P2)

When a Pulse defeats a crowd or dozens of gems are collected at once, the player hears a few sounds of that kind rather than a wall of noise, even with the maximum number of enemies on the field.

**Why this priority**: the survivor genre puts hundreds of hits on screen; without a limit, sound becomes unpleasant and the game is muted for good.

**Independent Test**: a unit test feeds the sound selection many events of one kind in the same tick and counts the sounds it starts.

**Acceptance Scenarios**:

1. **Given** many enemies defeated in the same tick, **When** the sounds for that tick are chosen, **Then** only a limited number of defeat sounds start (unit test).

---

### Edge Cases

- The first input on a phone is a tap on Options rather than on a hero: sound starts with that tap, so the volume sample plays as soon as the player changes the volume.
- The phone is in silent mode or its volume is down: the game follows the device and plays nothing audible; the in-game settings are unchanged.
- The player switches apps and comes back: the run is paused (spec 001) and silent; sound comes back when the run resumes, on a phone at the latest with the tap that resumes it.
- The hero is surrounded and takes damage every tick: the hurt sound is limited like every other kind, so it does not become a constant buzz.
- The volume is changed while mute is on: the new volume is kept and mute stays on.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The game MUST play an original sound effect, synthesized in the browser (no recorded or third-party audio, constitution II), for each of these moments: a hero's weapon firing (Bolt and Pulse; Satellites, which never fire, sound through their hits), an enemy hit, an enemy defeated, the hero taking damage, a gem collected, a level-up, an upgrade chosen, a run starting and game over. Each moment has a sound of its own that a player can tell apart from the others; every sound is short and soft enough not to tire with the maximum number of enemies on the field. Sounds are referenced by sound keys in the asset manifest, one key per moment, like visual keys, so original recorded sounds can replace them later without changing game code.
- **FR-002**: The core MUST NOT play sound. It MUST record in the run state the game events of each simulation step (the moments of FR-001 that the simulation decides, such as a weapon fired, an enemy hit or defeated, a hero hurt, a gem collected, a level-up, an upgrade chosen and game over, with the player and enemy kind they concern): the events are replaced at every tick and at a decision step that applies an upgrade choice (which does not advance the tick and records the upgrade-chosen event); a decision step without a valid choice leaves them unchanged, as it leaves the rest of the run state and its hash. They are part of the state hash like the rest of the run state, and the list of one step is bounded by the entity caps of specs 001 to 004. An audio adapter outside the core plays the events produced by each step once, right after that step, so several ticks simulated in one frame lose no sound and an offer shown for many frames does not repeat its level-up sound. No rule reads the events, and sound and its settings never change the simulation.
- **FR-003**: At most a fixed small number of sounds of one kind MUST play at the same time: an event starts its sound only while fewer sounds of that kind are playing, otherwise it is dropped and never played later. So when many events of one kind happen in the same moment, only a limited number of sounds start. Which sounds start for a tick's events is decided by a pure, unit-tested rule.
- **FR-004**: No sound MAY play while the run is paused (including while Options is open from the pause screen, apart from the volume sample of FR-005) or while the page is hidden; sounds that are playing stop when the run pauses or the page is hidden, and sound continues with the run. Browsers block sound until the player interacts with the page, and some phones suspend it again after an app switch, so the game MUST start sound, and bring it back after the browser suspended it, on every gesture the browsers accept for that, anywhere on the page and on every screen: the release of a tap or click, or a key press (not only the press of a tap). So on a phone the tap on a hero card that starts the run turns sound on and its run-start sound plays, and after an app switch the tap that resumes the run brings sound back. If the browser cannot play sound, the game MUST play silently without an error.
- **FR-005**: An **Options** screen MUST be reachable from the character select and from the pause screen. It shows the effects volume, adjustable in steps from silent to full, and a mute toggle, and a Back action that returns to the screen it was opened from (from the pause screen, the run is still paused). It MUST be operable with the keyboard (O opens it; the arrows or WASD move the highlight and change the volume; Enter or Space toggles mute or picks Back; Escape goes back) and by touch (minus and plus buttons for the volume, a mute button and a Back button), with touch targets large enough for a thumb and text readable on a phone in portrait and in landscape. Changing the volume plays a short sample at the new volume, unless mute is on. A key used in Options acts only on Options, never also on the screen underneath: leaving Options from the pause screen with Escape or Back leaves the run paused, and no key or tap in Options opened from the character select starts a run. All new player-facing strings (Options, volume, mute, Back and the hints) go through the central text module.
- **FR-006**: The pause screen MUST show a quick mute toggle that shows whether sound is muted, and on desktop the M key MUST toggle mute on every screen. Mute and volume are independent: muting silences every sound, and unmuting restores the volume set before. While mute is on, no sound starts: events are dropped, not played at zero volume. A change of volume or mute takes effect at once, also on sounds already playing.
- **FR-007**: The sound settings (the effects volume step and whether mute is on, nothing else) MUST be saved in the browser's local storage, in one entry of the game's own separate from the best times, when they change, and restored on the next visit; with nothing saved, sound starts on at a moderate volume. They are the only addition to what the game saves (besides spec 004's best time per hero): nothing personal is stored and nothing is sent anywhere. The settings live in a small, unit-tested module whose storage access is isolated; the core never reads them. If the storage cannot be used or the saved value cannot be read (missing, damaged or from an unknown format), the game MUST keep working without an error shown, using the defaults for anything unreadable; without storage the settings last only until the page is reloaded.
- **FR-008**: The new rules MUST follow the multiplayer-ready core (constitution III): the events are plain serializable data in the run state, the same seed, heroes and input commands give the same events at the same ticks on every supported browser, and the same state hash whatever the sound settings. In test mode, `window.__blocky.snapshot()` MUST also return the events of the last simulation step, the sound settings (volume step and mute), the output level the game applies to sound (0 while muted or at the silent step, otherwise higher with each volume step) and, for each sound key, how many sounds the game has started since the page loaded, so Web QA can check which moments sounded, and how loud, without listening; `step(ticks)` runs while paused, so it plays no sound.

### Key Entities

- **Game event**: something the simulation decided during one step (a tick, or a decision step that applies an upgrade choice) that a player may hear: its kind (weapon fired, enemy hit, enemy defeated, hero hurt, gem collected, level-up, upgrade chosen, game over) and the player, weapon or enemy kind it concerns. Recorded in the run state for that step only, and part of the state hash.
- **Sound key**: the name of one sound in the asset manifest (one per moment of FR-001); today it maps to a sound synthesized in the browser, later possibly to an original recorded sound.
- **Sound settings**: the effects volume (a step from silent to full) and whether sound is muted; kept in the browser in an entry of their own, outside the run state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On desktop at 1280×720 with the keyboard, during a run that reaches a level-up and game over, the weapon firing, an enemy defeated, the hero taking damage, the level-up and game over each start their sound (the test-mode count for that sound key rises when the event happens); while the run is paused or the page is hidden, no count rises, which is how Web QA checks that nothing is heard.
- **SC-002**: At 390×844 by touch, in Chromium and in WebKit, no sound starts before the first tap, and after tapping a hero card the same moments as in SC-001 start their sounds; no console error appears either way.
- **SC-003**: Checked once by keyboard at 1280×720 with Options opened from the pause screen, once by touch at 390×844 with Options opened from the character select, plus a check that Options is readable and its buttons reachable at 844×390 landscape. Each step down of the volume lowers the output level reported in test mode and each step up raises it; turning mute on (in Options, by M in the keyboard pass, by the pause screen's quick mute in the touch pass) makes the reported level 0, and while a run plays muted no sound count rises; unmuting restores the level set before. Leaving Options from the pause screen with Escape or with Enter on Back leaves the run paused (snapshot tick unchanged), and in Options opened from the character select, toggling mute or picking Back with Enter or Space does not start a run (scene stays `title`). After a page reload the volume and mute are as left; with nothing saved, sound is on at the default moderate level.
- **SC-004**: A unit test that gives the sound selection many events of one kind in the same tick (for example 50 enemies defeated) gets at most the limit of sounds of that kind, and no more than the limit of one kind ever play at once over a stream of such ticks.
- **SC-005**: With storage blocked, or with a damaged value saved in place of the settings, the game loads, plays a run and opens Options with no console error, using the defaults; the browser storage holds nothing from the game but the best times and the sound settings, and changing settings makes no network request.
- **SC-006**: `src/core` imports nothing from the audio or sound settings modules (lint), so the same seed, heroes and input commands give the same events and state hash whatever the sound settings; in test mode the same seed stepped 3 minutes (10800 ticks) without input under `?invulnerable=1` gives the same state hash in Chromium and in WebKit; with the maximum number of enemies alive and sound on, the game keeps a steady frame rate on a mid-range phone.

## Assumptions

- Exact sound designs (waveforms, pitches, lengths), the limit of sounds of one kind, the number of volume steps and the default volume are chosen in the plan; as a guide, each sound lasts well under half a second, the limit is a handful per kind, the volume has about ten steps and the default is a little above the middle.
- One sound per weapon firing, not per projectile: an extra Bolt from the Split Bolt upgrade does not add a second shot sound.
- The level-up sound plays when the level goes up (when the offer appears, or when no offer is left to show); the upgrade-chosen sound plays when the choice enters the core. The offer holds the run but is not a pause, so these sounds play.
- The run-start sound plays when a run starts (a hero chosen or Restart); in test mode, where every run starts paused, it is not played.
- Sound follows the device: silent mode and system volume are respected, and the game never asks for audio permission.
- The game keeps playing silently, with no message, if the browser cannot produce sound.
- The per-tick events are part of the state hash (see Clarifications); since the run state grows, the state hash of a given seed and input differs from its value before this feature, which matters only to tests that pin hash values, never between browsers.
- The O key and the Options button on the character select do not move the hero highlight; the pause screen's hint names O and M next to the resume keys, and the plan chooses where the Options entry and the quick mute sit on each screen.
- The quick mute and M toggle the same saved mute as the Options screen; muting while a sound plays silences it at once.
- Apart from game over, whose sound comes from the run's last tick, the volume sample is the only sound that plays outside a running run, and only as a direct answer to the player changing the volume.
- Changing the volume while mute is on keeps mute on and plays no sample.
- Every player-facing string goes through the central text module, as in specs 001 to 004.

## Later

Not in this feature; neither built nor tested here.

- From the issue: background music and its own volume, haptics on phones, and screen-shake or reduced-motion options.
- Original recorded sounds replacing the synthesized ones (the sound keys are ready for it).
- A mute indicator in the HUD during a run, and sounds for menus (moving the highlight, buttons).
- Hero-specific or enemy-kind-specific variations of the same moment, and positional (left/right) sound.
- A sound for "New best" on the results screen.
- In online co-op, which players' events each browser plays.
- Keeping settings in step between two open tabs or across devices.
