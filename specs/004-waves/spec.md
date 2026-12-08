# Feature Specification: Enemy variety, growing waves, a run timer and a results screen

**Feature Branch**: `dudusotero/spec-004-waves`

**Created**: 2026-12-08

**Status**: Draft

**Input**: GitHub issue #4, "Enemy variety, growing waves, a run timer and a results screen". The issue body is the source of truth. It builds on `specs/001-core-loop/` (issue #1), `specs/002-xp-levels/` (issue #2) and `specs/003-heroes/` (issue #3): two new enemies, Chip and Slab, join the Cubes; a wave schedule in the core makes runs harder over time; the HUD shows a run timer; and a results screen, with the best time for each hero saved in the browser, closes each run.

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 003 stays as written.

- **Spawning and the cap** (spec 001, FR-003 and its clarification on the cap): Cubes appearing "at a slowly growing rate" become enemies of three kinds (Cube, Chip, Slab) appearing as the core's wave schedule says; the cap of 100 Cubes alive becomes a cap on all enemies alive, whatever their kind. Where they appear does not change: just outside the visible area, from the core and the seed, relative to the players.
- **Game over** (spec 001, FR-005; spec 002, FR-007; spec 003, FR-007): the game-over screen becomes the results screen. Besides the time survived and the level reached it shows the enemies defeated, the hero, and the best time for that hero with "New best" when it was beaten. Restart, Change hero and their short input delay stay as in spec 003.
- **Cubes in gem and weapon rules** (spec 002, FR-001; spec 003, FR-003 and FR-004): what those requirements say about Cubes now applies to every enemy kind: each defeated enemy drops one gem of the same value, Pulse damages and pushes back every enemy it reaches, Satellites damage every enemy they touch, and Brick's armor reduces every enemy's touch.
- **Every other Cube rule**: every other rule of specs 001 to 003 about Cubes (for example spec 001 FR-004 and FR-005, spec 003 FR-008 and SC-002) applies to every enemy kind, with that kind's own size, speed, health and contact damage.
- **Test mode** (spec 001, FR-008): `snapshot()` counts all enemies alive, whatever their kind, and the kills count every enemy defeated.

The run timer in the HUD is new; it counts time exactly as spec 001 already counts the time survived, so it adds to the HUD of specs 001 and 002 without changing it.

## Clarifications

### Session 2026-12-08

- Q: Does the first run with a hero, when no best time is saved for that hero yet, show "New best"? → A: Yes; its time becomes that hero's best and the results screen shows "New best", since there was no best to beat. (auto-answered by agent)
- Q: At what precision are run times compared with the best time? → A: In whole seconds, the precision the timer and the results screen show; a run with the same shown time as the best is not a new best and leaves it unchanged. (auto-answered by agent)
- Q: What happens when a run lasts longer than the wave schedule? → A: The schedule's last entry keeps applying until the run ends; the cap on enemies alive still holds. (auto-answered by agent)
- Q: What happens when the browser refuses storage or the saved best times cannot be read? → A: The game plays and shows the results screen as usual, with no error shown; an unreadable value counts as no best saved and is replaced by the next best; without storage the best times last only until the page is reloaded. (auto-answered by agent)
- Q: Do Chips and Slabs drop gems, and do Pulse's push-back and Brick's armor apply to them? → A: Yes; every enemy kind drops one gem of the same value, and every weapon and passive treats all enemy kinds alike, so only their size, speed, health and contact damage differ. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Runs get harder over time (Priority: P1)

A run starts with Cubes as before. Over the first minutes, Chips, small and fast enemies that fall to a single hit or two, start darting in, and later Slabs, big and slow enemies that take many hits, lumber toward the hero. Enemies come more often and in larger numbers as the minutes pass, up to a limit on how many can be on the field at once.

**Why this priority**: without growing pressure every run feels the same after the first minute; it is the heart of the survivor genre.

**Independent Test**: in test mode with `?invulnerable=1`, start a run, step it minute by minute without input and read the enemies in the snapshot; in normal play, survive a few minutes and watch Chips and Slabs appear.

**Acceptance Scenarios**:

1. **Given** a run in test mode with `?invulnerable=1`, **When** it is stepped without input through its first minutes, **Then** Chips and then Slabs join the Cubes, and more enemies are alive at three minutes than at one minute.
2. **Given** a run with Chips and Slabs on the field, **When** the player watches them, **Then** each kind has its own look, Chips move faster than Cubes and fall quickly, and Slabs move slower than Cubes and take several hits to defeat.
3. **Given** the core simulating a long run, **When** the schedule asks for more enemies than the cap allows, **Then** the number of enemies alive never exceeds the cap (unit test).

---

### User Story 2 - See how long you survive (Priority: P1)

During a run, the HUD shows a run timer in minutes and seconds. When the hero falls, the results screen shows the time survived, the level reached, the enemies defeated and the hero, and offers Restart and Change hero.

**Why this priority**: time survived is the score of a survivor run; the player wants to see it while playing and at the end.

**Independent Test**: play a run until game over, watching the HUD timer; compare the results screen with the HUD and the test-mode snapshot.

**Acceptance Scenarios**:

1. **Given** a running run, **When** time passes, **Then** the HUD timer counts up in minutes and seconds; **When** the run is paused, the page is hidden or an upgrade offer is shown, **Then** the timer stops and resumes with the run.
2. **Given** a run that just ended, **When** the results screen appears, **Then** it shows the time survived (the last time the HUD showed), the level reached, the number of enemies defeated and the hero, with Restart and Change hero.

---

### User Story 3 - Beat your best time (Priority: P2)

The results screen also shows the best time for the hero just played. When the run beats it, the screen shows "New best" and the new best time is saved in the browser, so it is still there the next day.

**Why this priority**: a personal record gives a reason to play again; the game works without it.

**Independent Test**: play a run as Dash and note the best time; play a longer one and see "New best"; reload the page, play a run as Dash and see the new best time on the results screen.

**Acceptance Scenarios**:

1. **Given** a run as some hero that lasts longer than that hero's saved best time, **When** the results screen appears, **Then** it shows "New best" with the new time as the best; **When** the page is reloaded and a run with that hero ends, **Then** the results screen shows that best time.
2. **Given** a run that does not beat the hero's best time, **When** the results screen appears, **Then** it shows the saved best time unchanged and no "New best"; the best times of the other heroes are not affected.

---

### Edge Cases

- A run outlasts the last minute of the wave schedule: the schedule's last entry keeps applying, so enemies keep coming at that pace until the run ends.
- The schedule asks for an enemy while the cap is reached: no new enemy appears until enemies are defeated, as spec 001 already does for Cubes.
- The first run with a hero, with no best time saved yet: its time becomes the hero's best and the results screen shows "New best".
- A run ends with the same time as the saved best (in whole seconds): no "New best", and the best stays as it was.
- The browser refuses storage (for example a private window or a setting that blocks site data) or the saved best times cannot be read: the game plays and shows the results as usual, with no error shown; the best times then last only until the page is reloaded.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Two new enemy kinds MUST join the Cube: **Chip**, small, fast and fragile (smaller and faster than a Cube, defeated by one or two hits), drawn with the visual key `enemy.chip`; and **Slab**, big, slow and tough (larger and slower than a Cube, taking several hits), drawn with the visual key `enemy.slab`. Each kind has its own size, speed, health and contact damage, and a color of its own distinct from the heroes, the other enemies, the gems and the background. Otherwise every enemy behaves like a Cube: it walks toward the nearest living hero, its touch costs health, every weapon can hit it, and when defeated it drops one gem and counts as a kill.
- **FR-002**: Enemies MUST appear following a wave schedule owned by the core (a change to spec 001, FR-003): minute by minute of run time it sets which enemy kinds may appear, how many appear at a time and how often. The run starts with Cubes only; Chips join within the first two minutes and Slabs within the first three; over the first minutes enemies appear more often or in larger numbers each minute. After the schedule's last minute, its last entry keeps applying. Spawn positions come from the core and the seed, relative to the living players, just outside the visible area the core assumes, never from the screen.
- **FR-003**: At most a fixed number of enemies, of all kinds together, MUST be alive at once (a change to spec 001, FR-003, where the cap counted Cubes only); while it is reached, no new enemy appears. The cap keeps a steady frame rate on a mid-range phone with any mix of enemy kinds.
- **FR-004**: The HUD MUST show a run timer in minutes and seconds (`m:ss`, for example `2:05`), readable on a phone in portrait and in landscape and not covering the health bar, the experience bar, the level or the pause button. It counts only the time the run was running, exactly as spec 001 counts the time survived: it stops while the run is paused, the page is hidden or an upgrade offer is shown.
- **FR-005**: When the run ends, a results screen MUST replace the game-over screen (a change to spec 001, FR-005, spec 002, FR-007 and spec 003, FR-007). It shows the time survived (the same value the HUD timer last showed), the level reached, the number of enemies defeated (every kind together), the hero played (its name), and the best time for that hero, with "New best" when this run set it. Restart and Change hero stay as in spec 003, with the same keys, buttons and short input delay. All new player-facing strings (results labels, best time, "New best") go through the central text module.
- **FR-006**: The best time for each hero MUST be saved in the browser's local storage when a run ends with a time longer than that hero's saved best (in whole seconds), or when no best is saved yet for that hero. It is the only data the game saves: one best time per hero, nothing else (no name, date, seed or chosen hero), and nothing is sent anywhere. If the storage cannot be used or the saved value cannot be read (missing, damaged or from an unknown format), the game MUST keep working without an error shown: an unreadable value counts as no best saved and is replaced by the next best, and when storage is unavailable the best times last only until the page is reloaded.
- **FR-007**: The new rules MUST follow the multiplayer-ready core (constitution III): each enemy's kind and any wave schedule state the core keeps are part of the plain serializable run state and of the state hash (the cap is a constant of the core), so the same seed, heroes and input commands give the same enemies at the same ticks and positions and the same state hash on every supported browser. The core never reads or writes storage: the best time is kept by the game outside the core, as a view concern. In test mode, `window.__blocky.snapshot()` MUST also return the number of enemies alive of each kind (Cube, Chip, Slab), next to the total of spec 001.

### Key Entities

- **Enemy kind**: one of Cube, Chip or Slab; sets the visual key, size, speed, health and contact damage.
- **Enemy** (extends the Cube of spec 001): has an id, a kind, a position and health; walks toward the nearest living player.
- **Wave schedule**: a fixed table in the core, one entry per minute of run time, saying which enemy kinds may appear, how many appear at a time and how often; how far it has progressed follows from the run's tick.
- **Results**: what the results screen shows at the end of a run: time survived, level reached, enemies defeated, hero, the hero's best time and whether this run set it.
- **Best time record**: kept in the browser, outside the run state: for each hero, the longest time survived in whole seconds; nothing else.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In test mode with `?invulnerable=1`, a run stepped without input has at least one Chip alive at some point within its first two minutes and at least one Slab within its first three, and more enemies alive at 3:00 than at 1:00; a unit test shows the schedule makes enemies appear more often or in larger numbers in each of its first minutes than in the minute before. Each kind is visibly distinct in play.
- **SC-002**: The number of enemies alive never exceeds the cap during a long simulated run in which the schedule asks for more (unit test, for example 20 minutes of run time with heroes that take no damage); with the cap reached by a mix of Cubes, Chips and Slabs, the game keeps a steady frame rate on a mid-range phone, with no visible stutter while moving.
- **SC-003**: The HUD timer shows the run's tick count as `m:ss` and does not change while the run is paused, hidden or waiting for an upgrade choice; at 1280×720 and at 390×844, in portrait and landscape, it is readable and covers no other HUD element.
- **SC-004**: The results screen shows the time survived equal to the last HUD time, the level and the enemies defeated equal to the level and kills in the test-mode snapshot, and the hero matching the snapshot's hero kind; Restart and Change hero work with a key and with a tap as in spec 003.
- **SC-005**: A run that lasts longer than its hero's saved best (or the first run with a hero) shows "New best", and after a page reload the results screen of a run with that hero shows that best time; a shorter run shows the best unchanged without "New best", and the other heroes' best times do not change.
- **SC-006**: With storage blocked, or with a damaged value saved in place of the best times, the game loads, plays a run and shows the results screen with no console error; the browser storage holds nothing from the game but one best time per hero, and playing makes no network request carrying it. The same seed, heroes and input commands give the same state hash (unit test), and in test mode the same seed stepped 3 minutes (10800 ticks) without input under `?invulnerable=1` gives the same state hash in Chromium and in WebKit.

## Assumptions

- Balance numbers (each enemy kind's size, speed, health and contact damage; the wave schedule minute by minute; the number of minutes it covers) are original values chosen in the plan and tuned so the success criteria hold and a player who gives no input still reaches game over within 3 minutes (spec 001, SC-003). As a guide, Chips move about twice as fast as Cubes, Slabs about half as fast with several times a Cube's health, and the schedule covers the first ten minutes or so.
- The cap stays at 100 enemies alive (the value of spec 001), now for all kinds together; the plan may lower it if a mid-range phone cannot hold a steady frame rate.
- A Slab's size is also its body for contact, so it touches heroes and is hit by weapons from a little farther away, like Brick in spec 003.
- Every enemy kind drops one gem of the same value (spec 002 keeps gems of different values for later); Pulse pushes every enemy kind back by the same distance.
- Spawn positions keep spec 001's rule (on the edge of a square around a living player, just beyond the visible area the core assumes); the plan decides how a group of enemies appearing at once is spread out.
- "Enemies defeated" on the results screen is the run's kill count (every kind together); a count per kind is not shown.
- The hero is shown on the results screen by its name; the results screen keeps the layout style of the game-over screen.
- Times are compared and saved in whole seconds, the precision the player sees, so "New best" never appears next to a time that looks equal to the best.
- The best time is saved when the results screen appears, under one storage entry of the game's own; the results screen reads the saved best for that hero before comparing.
- Best times are saved in every mode, test mode included, so Web QA can check them; a run under `?invulnerable=1` never ends, so it never sets a best.
- The HUD timer sits at the top of the screen, apart from the health bar, experience bar, level and pause button; the plan chooses its exact place for portrait and landscape.
- Every player-facing string goes through the central text module, as in specs 001 to 003.

## Later

Not in this feature; neither built nor tested here.

- From the issue: bosses, events, a win condition, difficulty settings.
- Enemy behaviours beyond walking toward the nearest hero (ranged attacks, charging, splitting) and enemies growing tougher over time.
- On-screen wave announcements or a minute marker.
- Kills per enemy kind or upgrades taken on the results screen; best level or most kills as records.
- A records screen, clearing saved records from the game, or online leaderboards.
- Keeping best times in step between two open tabs or across devices, and best times for co-op runs.
