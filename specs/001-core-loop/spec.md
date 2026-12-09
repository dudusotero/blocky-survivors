# Feature Specification: Core loop as Dash (move, auto-attack, survive)

**Feature Branch**: `dudusotero/spec-001-core-loop`

**Created**: 2026-12-08

**Status**: Draft

**Input**: GitHub issue #1, "Core loop: move, auto-attack and survive as Dash". The issue body is the source of truth: the first playable run (one hero, one enemy type, one weapon, game over and restart) on a multiplayer-ready deterministic core, with a test mode for automated verification.

## Clarifications

### Session 2026-12-08

- Q: When the player comes back to a hidden page, does the run continue by itself or stay paused until the player resumes? → A: It stays paused, showing the pause state, until the player resumes with P, Escape, Enter or Space, or a tap; on desktop and phone the same rule applies, so nobody loses health while finding their place again. (auto-answered by agent)
- Q: Does `?seed=<n>` fix only the first run of the page, or also every run started with Restart? → A: Every run in that page load uses that seed, so test-mode runs after Restart are reproducible too; without `?seed`, each run gets a new seed. (auto-answered by agent)
- Q: How much of the field does the player see on screens of different shapes (wide desktop, tall phone in portrait)? → A: The core assumes a fixed visible region around the hero; the view is scaled on every screen shape and orientation so it never shows beyond the spawn distance, so Cubes always enter from off-screen and no rule changes with the screen. (auto-answered by agent)
- Q: How many Cubes can be alive at the same time? → A: At most 100; while the cap is reached, new spawns wait. This bounds the work per frame on a mid-range phone (constitution VII). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play a run on desktop (Priority: P1)

A player opens the game on a computer, presses Play on the title screen and controls Dash, a small, fast cyan square, with the keyboard on an open field. Cubes walk in from off-screen toward Dash, and Dash's Bolt shoots the nearest one on its own until it disappears.

**Why this priority**: this is the game; every later feature (experience, heroes, waves, co-op) builds on it.

**Independent Test**: on a desktop browser, start a run from the title screen, hold a movement key, and watch Cubes appear, approach and get killed by Bolt.

**Acceptance Scenarios**:

1. **Given** the title screen on desktop, **When** the player presses Enter or Space (or clicks/taps Play), **Then** a run starts with Dash on the field and the camera following Dash.
2. **Given** a running run, **When** the player holds a movement key (WASD or an arrow key, or two keys for a diagonal), **Then** Dash moves that way for as long as the key is held.
3. **Given** a running run, **When** a few seconds pass, **Then** Cubes appear from outside the visible area and walk toward Dash, and Bolt fires at the nearest Cube and kills it.

---

### User Story 2 - Game over and restart (Priority: P1)

Touching Cubes costs Dash health, shown by a health bar. When it reaches zero the run ends on a game-over screen that shows how long the player survived and offers Restart.

**Why this priority**: without losing and restarting there is no run to survive; it completes the core loop.

**Independent Test**: start a run and stand still until Dash dies; check the time survived and press Restart.

**Acceptance Scenarios**:

1. **Given** a run where the player gives no input, **When** Cubes reach Dash, **Then** the health bar drops, and when it reaches zero a game-over screen shows the time survived.
2. **Given** the game-over screen, **When** the player chooses Restart (key or tap), **Then** a fresh run starts with full health, no enemies and the survival time back at zero.

---

### User Story 3 - Play on a phone by touch (Priority: P2)

On a phone, the player touches the left half of the screen; a virtual joystick appears under the thumb and dragging moves Dash. Releasing hides it. Portrait and landscape both work, and rotating the phone does not interrupt the run.

**Why this priority**: the game is played on whatever is at hand (constitution VII), but the desktop loop is needed first.

**Independent Test**: at a phone-sized touch viewport, start a run, drag on the left half and watch Dash move; on desktop, check that no joystick ever appears.

**Acceptance Scenarios**:

1. **Given** a run on a phone-sized touch screen, **When** the player touches the left half and drags, **Then** the joystick appears under the thumb and Dash moves in the drag direction; **When** the player releases, **Then** the joystick disappears and Dash stops.
2. **Given** a run on desktop with keyboard and mouse, **When** the player plays normally, **Then** no joystick appears.

---

### User Story 4 - Pause without losing the run (Priority: P2)

Switching apps or tabs pauses the run; the player can also pause with P or Escape, or with an on-screen pause button on touch screens. Resuming continues exactly where the run stopped, with no jump in time.

**Why this priority**: on phones, interruptions are normal; losing a run to a notification is frustrating.

**Independent Test**: during a run, hide the page (switch tab or app), come back and resume; the run continues from the same moment.

**Acceptance Scenarios**:

1. **Given** a running run, **When** the page is hidden and then shown again, **Then** the run was paused the whole time and continues without a jump in time once the player resumes.
2. **Given** a running run, **When** the player presses P or Escape (or taps the pause button on a touch screen), **Then** the run pauses; doing it again resumes it.

---

### User Story 5 - Reproducible runs for verification and co-op (Priority: P1)

The rules run as a deterministic, fixed-tick simulation driven only by a seed and per-player input commands, so the same seed and inputs always give the same state. A test mode lets agents read the run state, pause and step it.

**Why this priority**: it is how the factory proves the game works, and the foundation for online co-op later (constitution III); retrofitting it later would mean rewriting the core.

**Independent Test**: a unit test runs the same seed and inputs twice and compares state hashes; in test mode, the same seed stepped the same number of ticks without input gives the same hash in Chromium and in WebKit.

**Acceptance Scenarios**:

1. **Given** the same seed and the same sequence of input commands, **When** the simulation is run twice, **Then** both runs end with the same state hash.
2. **Given** the game opened with `?debug=1&seed=<n>` in Chromium and in WebKit, **When** a run is started, paused and stepped the same number of ticks without input, **Then** `window.__blocky.snapshot()` reports the same state hash in both browsers.

---

### Edge Cases

- No Cube alive or none on the field yet (start of a run): Bolt does not fire and its cooldown waits until there is a target.
- A Bolt's target dies before the Bolt arrives: the Bolt keeps flying in a straight line, can hit another Cube, and disappears after a fixed range.
- Several Cubes touch Dash at once: each touching Cube costs health, so crowds are more dangerous.
- Opposite keys held together (left and right): they cancel out on that axis.
- Keys held or tapped at the moment Dash dies: they do not skip the game-over screen; Restart only accepts input after a short moment.
- Rotating the phone or resizing the window mid-run: the run continues with the same state; only the view adapts.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The title screen MUST offer a Play action (Enter or Space, or a click/tap) that starts a run as **Dash**, a small, fast cyan square drawn with the visual key `hero.dash`, on an open field with a subtle background grid; the camera follows the hero.
- **FR-002**: On desktop, Dash MUST move with WASD or the arrow keys, diagonals included, at the same speed in every direction. On touch screens, touching the left half of the screen MUST show a virtual joystick under the thumb; dragging moves Dash in that direction and releasing hides the joystick. The joystick MUST never appear on desktop (it appears only in response to touch input).
- **FR-003**: **Cubes**, the normal enemy (a square of their own color, visual key `enemy.cube`), MUST appear just outside the visible area at a slowly growing rate and walk toward the nearest living hero; at most 100 Cubes are alive at once, and while the cap is reached new spawns wait.
- **FR-004**: Dash's starting weapon, **Bolt**, MUST fire a small square (visual key `projectile.bolt`) at the nearest enemy after each short cooldown; a hit deals damage, and a Cube whose health reaches zero disappears and counts as a kill.
- **FR-005**: Touching a Cube MUST cost the hero health, shown by a health bar. At zero health the run ends: a game-over screen shows the time survived and offers Restart (keyboard and tap), which starts a fresh run.
- **FR-006**: The run MUST pause when the page is hidden (switching apps or tabs) and with a pause key (P or Escape) or an on-screen pause button on touch screens; after the page is shown again the run stays paused until the player resumes, and resuming continues without a jump in time. Portrait and landscape MUST both be playable, and resizing or rotating MUST NOT interrupt the run.
- **FR-007**: The rules MUST follow the multiplayer-ready core (constitution III): a fixed-tick simulation (for example 60 ticks per second) that the game steps and draws, interpolating between ticks; the run state holds a list of players (one today), and each tick consumes one input command per player, with movement quantized to small integers; enemies target the nearest living player; no rule depends on screen size, orientation or frame rate (the spawn distance and the visible area it assumes are core constants); the state is plain serializable data, and a state hash function gives the same value for the same state, so the same seed and the same inputs give the same state hash. Entities are drawn through visual keys in the asset manifest (`hero.dash`, `enemy.cube`, `projectile.bolt`).
- **FR-008**: In test mode (`?debug=1&seed=<n>`), `window.__blocky.snapshot()` MUST also return the run state (tick, phase, each player's position and health, enemy count, kills and the state hash), and `window.__blocky` MUST gain `pause()`, `resume()` and `step(ticks)`.

### Key Entities

- **Run**: one play session from Play to game over; has a tick counter, a phase (for example running, paused, game over), the seed, the list of players, the enemies and projectiles alive, the kill count and an entity id counter.
- **Player**: a hero controlled by one input source, identified by a small integer id; has a hero kind (Dash), position, health and weapon cooldown.
- **Cube**: the normal enemy; has an id, position and health; walks toward the nearest living player.
- **Bolt**: a projectile fired by a player's weapon; has an id, position, direction and remaining range; disappears on hit or when its range runs out.
- **Input command**: the per-tick, per-player plain value the simulation consumes (movement axes as small integers); the same value on every device.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On desktop, a run starts with a single key press from the title screen; within the first 10 seconds of a run Cubes are on screen walking toward Dash, and within the first 30 seconds Bolt has killed at least one Cube without any player input.
- **SC-002**: At a phone-sized touch viewport, in portrait and in landscape, a touch on the left half shows the joystick under the thumb and a drag moves Dash in that direction; on a desktop viewport played with the keyboard, the joystick never appears; rotating or resizing during a run leaves the tick count, health and kills unchanged.
- **SC-003**: A player who gives no input reaches game over within 3 minutes of run time (within 5 minutes as Orbit, whose far satellites and tethers keep an idle hero alive a little longer since feature 008; owner decision on #42); the game-over screen shows the time survived (minutes and seconds, matching the run's tick count), and Restart starts a run at tick 0 with full health, no enemies and no kills.
- **SC-004**: After the page is hidden for any length of time and shown again, the tick count is the same as when it was hidden, and the time survived does not include the hidden or paused time.
- **SC-005**: The same seed and the same inputs give the same state hash (unit test), and in test mode the same seed stepped the same number of ticks (for example 3600, one minute at 60 ticks per second) without input gives the same hash in Chromium and in WebKit.
- **SC-006**: With the maximum number of Cubes alive and their Bolts in flight, the game keeps a steady frame rate on a mid-range phone, with no visible stutter while moving.

## Assumptions

- Balance numbers (Dash's speed and health, the Cube's speed, health and contact damage, Bolt's cooldown, damage, speed and range, the spawn rate and its growth) are original values chosen in the plan and tuned so the success criteria hold; as a guide, Bolt fires about once per second or faster and a Cube dies in one or two hits.
- The cap of 100 Cubes alive at once (FR-003) is a starting value that bounds the work per frame (constitution VII); the plan may lower it if a mid-range phone cannot hold a steady frame rate.
- When the page is shown again after being hidden, the run stays paused until the player resumes (P, Escape, Enter or Space, or a tap on the pause button or the paused screen).
- The visible area assumed by the core is a fixed region of the field around the hero; the view is scaled on every screen shape and orientation so that it never shows beyond the spawn distance, so Cubes always enter from off-screen.
- Cubes may overlap each other; they do not push each other apart.
- The Cube color is distinct from Dash's cyan and from the background, chosen as part of the asset manifest.
- Time survived counts only ticks in which the run was running (not paused, not hidden) and is shown as minutes and seconds.
- Restart accepts input only after a short delay (about half a second) on the game-over screen, so keys held at the moment of death do not skip it.
- The pause button exists only on touch screens and sits away from the joystick area (on the right half), large enough for a thumb.
- `?seed=<n>` fixes the seed of every run in that page load, including runs started with Restart, so test-mode runs are reproducible; without it, each run gets a new seed.
- The test mode API is read-only apart from `pause()`, `resume()` and `step(ticks)`; `step(ticks)` advances a paused run by exactly that many ticks with no input.
- All new player-facing strings (Play, Restart, Paused, Game over, time survived) go through the central text module.

## Later

Not in this feature; neither built nor tested here.

- From the issue: experience and levels, the other heroes, more enemy types, waves and a run timer, sound, saved records.
- Online co-op and more than one local player (the core is ready for it, but only one player exists).
- Cubes pushing each other apart (crowd separation).
- Pausing when the desktop window loses focus without the page being hidden.
- Gamepad support, key remapping, and a second joystick or multi-touch controls.
- A pause menu with options (volume, quit to title).
