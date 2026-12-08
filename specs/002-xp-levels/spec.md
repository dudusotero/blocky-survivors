# Feature Specification: Experience gems, levels and a choice of three upgrades

**Feature Branch**: `dudusotero/spec-002-xp-levels`

**Created**: 2026-12-08

**Status**: Draft

**Input**: GitHub issue #2, "Experience gems, levels and a choice of three upgrades". The issue body is the source of truth. It builds on the core loop of `specs/001-core-loop/` (issue #1): defeated Cubes drop experience, Dash levels up, and every level-up offers a choice of three upgrades, computed by the core from the run's seed and chosen through a player input command.

## Clarifications

### Session 2026-12-08

- Q: What happens to the gems when Dash leaves many of them uncollected? → A: Gems never expire, but the field keeps at most a fixed number of them; when a new gem would exceed it, the oldest gem disappears with its experience, which keeps the work per frame bounded (constitution VII) with the simplest rule. (auto-answered by agent)
- Q: Does the time spent choosing an upgrade count toward the time survived and the run's tick count? → A: No; while an offer waits, the simulation does not advance, so the tick count and the time survived stay the same until the choice is made. (auto-answered by agent)
- Q: How does the test mode tell that the run is waiting for an upgrade choice? → A: By the pending offer in `snapshot()` (each player's offer, none when no offer is shown); the run phases of spec 001 keep their meaning and no new phase is added. (auto-answered by agent)
- Q: How are the three upgrades laid out on a phone in portrait and in landscape? → A: As three large cards stacked vertically in portrait and side by side in landscape and on desktop; the arrow keys move the highlight in either direction (up/left to the previous card, down/right to the next). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Collect experience and level up (Priority: P1)

During a run, every Cube that Bolt defeats leaves a small green gem where it died. When Dash comes near a gem, it flies to Dash and is collected; the HUD shows an experience bar filling up and the current level. Each level needs a bit more experience than the one before.

**Why this priority**: it makes defeating enemies matter and gives the run a sense of progress; the upgrade choice depends on it.

**Independent Test**: start a run on desktop, let Bolt defeat a Cube, walk next to the gem it leaves and watch it fly to Dash and the experience bar fill.

**Acceptance Scenarios**:

1. **Given** a running run, **When** Bolt defeats a Cube, **Then** a gem appears where the Cube died; **When** Dash walks near the gem, **Then** it flies to Dash, disappears, and the experience bar fills by its value.
2. **Given** a run where the experience bar is almost full, **When** Dash collects enough gems to fill it, **Then** the level shown in the HUD goes up by one and the bar restarts with the leftover experience, now toward a larger requirement.

---

### User Story 2 - Choose one of three upgrades (Priority: P1)

When Dash reaches a new level, the run pauses and three different upgrades appear, each with its name, the level it will reach and a short description of its effect. The player picks one with 1, 2 or 3, with the arrow keys and Enter, or with a tap, and the run resumes with the upgrade in effect.

**Why this priority**: the choice is what makes each run different and lets the player shape Dash; it is the core of the survivor genre loop.

**Independent Test**: play until the first level-up on desktop and pick an upgrade with the keyboard; repeat at a phone-sized touch viewport and pick with a tap.

**Acceptance Scenarios**:

1. **Given** a run on desktop where Dash reaches the next level, **When** the offer appears, **Then** the run is paused (nothing moves and the time survived does not advance) and three different upgrades are shown; **When** the player presses 1, 2 or 3, or moves the highlight with the arrow keys and presses Enter, **Then** that upgrade is applied and the run resumes.
2. **Given** a run on a phone-sized touch screen where Dash reaches the next level, **When** the player taps one of the three upgrades, **Then** that upgrade is applied and the run resumes.

---

### User Story 3 - Reproducible offers (Priority: P1)

The offer is computed by the core from the run's seed, and the player's choice enters the core as a player input command, so the same seed and the same inputs, choices included, always give the same offers and the same run.

**Why this priority**: it keeps runs verifiable by the factory and keeps the core ready for online co-op, where the choice is sent over the network (constitution III).

**Independent Test**: a unit test plays the same seed with the same input commands, choices included, twice and compares the offers and the state hash.

**Acceptance Scenarios**:

1. **Given** the same seed and the same sequence of input commands including upgrade choices, **When** the simulation is run twice, **Then** every level-up offers the same three upgrades in the same order and both runs end with the same state hash.

---

### User Story 4 - Level reached at game over (Priority: P2)

The game-over screen shows the level Dash reached next to the time survived, so the player can compare runs.

**Why this priority**: a small but visible payoff; the run works without it.

**Independent Test**: play until game over after at least one level-up and read the level on the game-over screen.

**Acceptance Scenarios**:

1. **Given** a run in which Dash reached level 3, **When** Dash's health reaches zero, **Then** the game-over screen shows level 3 together with the time survived; **When** the player chooses Restart, **Then** the new run starts at level 1 with an empty experience bar and no upgrades.

---

### Edge Cases

- One gem or several gems collected together give enough experience for more than one level: the levels are offered one after another, one offer per level gained.
- Every upgrade has reached its maximum level except one or two: the offer shows only those that remain; when none remain, the level still goes up but the run does not pause.
- The player is holding a movement key or has a thumb on the joystick when the offer appears: the offer ignores input for a short moment, so a held key or a lifted thumb does not pick an upgrade by accident.
- The page is hidden (switching apps or tabs) while the offer is shown: the offer is still there when the page is shown again, and the run resumes only after a choice.
- Many gems are left uncollected far from Dash: the field keeps at most a fixed number of gems; beyond it, the oldest gem disappears, so the work per frame stays bounded.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every defeated Cube MUST drop an experience gem where it died, a small green square drawn with the visual key `pickup.xp`, worth a fixed amount of experience. Gems stay on the field until collected; at most a fixed number of gems exist at once, and when a new gem would exceed it the oldest gem disappears.
- **FR-002**: A gem within a hero's pickup radius MUST fly toward that hero and be collected when it reaches the hero, adding its experience to that player.
- **FR-003**: Each player MUST start a run at level 1 with no experience. Each level MUST need more experience than the one before, following a simple growing curve; reaching the requirement raises the level by one and the leftover experience carries over. The HUD MUST show an experience bar (progress toward the next level) and the current level, readable on a phone.
- **FR-004**: On each level gained, the run MUST pause until the choice is made (the simulation does not advance: no movement, spawning, attacks or damage, and the tick count and the time survived stay the same) and the core MUST compute an offer of three different upgrades drawn from the player's available pool with the run's seeded random number generator. When fewer than three upgrades are available the offer shows those that remain; when none remain, the level goes up without an offer.
- **FR-005**: The offer screen MUST show each upgrade with its name, the level it will reach and a short description of its effect. The player MUST be able to choose with 1, 2 or 3, with the arrow keys and Enter, or with a tap or click on an upgrade; touch targets are large enough for a thumb. The offer accepts input only after a short moment. The choice MUST enter the core as a player input command, never as UI code changing the state; the core applies the upgrade and the run resumes.
- **FR-006**: The starting pool MUST hold six upgrades with original names and numbers: Bolt damage, Bolt cooldown (Bolt fires more often), an extra Bolt projectile on each shot, move speed, max health (which also heals), and pickup radius. Each upgrade MUST have a maximum level, and an upgrade at its maximum level leaves that player's pool. All new player-facing strings (upgrade names and descriptions, level, level-up) go through the central text module.
- **FR-007**: The game-over screen MUST show the level reached together with the time survived. Restart MUST start a fresh run at level 1 with no experience, no upgrades and no gems.
- **FR-008**: The new rules MUST follow the multiplayer-ready core (constitution III): each player's experience, level, upgrade levels and pending offer, and the gems on the field, are part of the plain serializable run state and of the state hash, so the same seed and the same input commands, choices included, give the same offers and the same state hash. In test mode, `window.__blocky.snapshot()` MUST also return each player's experience, level and pending offer (none when no offer is shown), and the pending offer is how the test mode sees that the run waits for a choice (the run phases of spec 001 are unchanged); a choice is made through the normal input (keyboard or tap), and `step(ticks)` never makes a choice.

### Key Entities

- **Experience gem**: a pickup left by a defeated Cube; has an id, a position and an experience value; moves toward a hero once inside that hero's pickup radius and disappears when collected.
- **Player** (extends spec 001): also has experience, a level, the level of each upgrade it took, a pickup radius and at most one pending offer.
- **Upgrade**: one of the six kinds in the pool; has an original name, a short description, an effect per level and a maximum level.
- **Offer**: the list of up to three different upgrades the core drew for one level gained, waiting for the player's choice.
- **Input command** (extends spec 001): may also carry an upgrade choice (the position of the chosen upgrade in the pending offer), a small plain value that can travel over the network unchanged.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a run on desktop, when Bolt defeats a Cube a gem appears where it died, and walking Dash within the pickup radius collects it within about one second; the experience bar fills and the experience in the test-mode snapshot goes up by the gem's value.
- **SC-002**: A player who walks to the gems of the Cubes Bolt defeats reaches level 2 within the first minute of a run; each level needs more experience than the one before (unit test).
- **SC-003**: At each level-up the run pauses with three different upgrades shown, and the tick count does not change while the offer is shown; at 1280×720 a single key press (1, 2 or 3, or Enter after the arrow keys) and at 390×844 by touch, in portrait and landscape, a single tap applies the chosen upgrade and resumes the run.
- **SC-004**: The same seed and the same input commands, choices included, give the same offers at every level-up and the same state hash (unit test); every offer holds three different upgrades, none of them at its maximum level, as long as three are available.
- **SC-005**: The game-over screen shows the level reached, matching the level in the test-mode snapshot; Restart starts a run at level 1 with no experience and no upgrades.
- **SC-006**: With the maximum number of Cubes alive and the maximum number of gems on the field, the game keeps a steady frame rate on a mid-range phone, with no visible stutter while moving.

## Assumptions

- Balance numbers (gem value, the maximum number of gems on the field, the pickup radius and gem flying speed, the experience curve, each upgrade's effect per level and maximum level) are original values chosen in the plan and tuned so the success criteria hold; as a guide, the first level-up comes within the first minute and each upgrade has about five levels.
- Every Cube drops one gem and all gems are worth the same, since Cubes are the only enemy type.
- Upgrades are drawn with equal weight from the upgrades still below their maximum level; the three are always different.
- Experience, levels, upgrades and offers belong to each player, not to the team; with one player today this is the same, and co-op may revisit sharing later.
- With several players, the run stays paused while any player has a pending offer; today only one player exists.
- A gem flies to the nearest hero whose pickup radius it is inside, and the experience goes to the hero that collects it.
- The extra Bolt upgrade fires one more Bolt on each shot, aimed at a different nearby Cube when there is one, otherwise spread around the same target; the exact pattern is chosen in the plan.
- The max health upgrade raises maximum health and heals by the same amount.
- The upgrades appear as large cards, stacked vertically in portrait and side by side in landscape and on desktop. The arrow keys move the highlight in either direction (up or left to the previous card, down or right to the next) and Enter picks the highlighted one; the first upgrade is highlighted when the offer appears. A mouse click on desktop works like a tap.
- Gems never expire; when the maximum number of gems is reached, the oldest gem disappears with its experience.
- The offer accepts input only after a short delay (about half a second), like Restart on the game-over screen.
- The pause key (P or Escape) and the touch pause button do nothing while the offer is shown, since the run is already paused; hiding and showing the page leaves the offer as it was.
- In test mode, `step(ticks)` with a pending offer does not advance the run and never picks; Web QA makes the choice with `resume()` and the normal keyboard or tap input.
- The gem color is a green distinct from Dash's cyan, the Cube color and the background, chosen in the asset manifest.

## Later

Not in this feature; neither built nor tested here.

- From the issue: new weapons as level-up choices, rerolls or skips, upgrade synergies.
- Gems of different values, gems merging, or a magnet pickup that pulls every gem.
- Shared team experience or a shared offer for online co-op.
- A list of the upgrades taken so far during the run or on the game-over screen.
- Sound or particle effects for pickups and level-ups.
