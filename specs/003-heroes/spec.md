# Feature Specification: Heroes Brick and Orbit, passives and character select

**Feature Branch**: `dudusotero/spec-003-heroes`

**Created**: 2026-12-08

**Status**: Draft

**Input**: GitHub issue #3, "Heroes Brick and Orbit with their weapons and passives, and character select". The issue body is the source of truth. It builds on `specs/001-core-loop/` (issue #1) and `specs/002-xp-levels/` (issue #2): two more heroes join Dash, each with its own starting weapon, every hero gets a passive, and the run starts from a character select. The chosen hero is part of each player's run setup.

## Changes to earlier specs

This feature changes three behaviours of the merged specs; everything else in specs 001 and 002 stays as written.

- **Title screen** (spec 001, FR-001 and User Story 1): the title screen with its Play action becomes a character select with the three heroes; Play is replaced by choosing a hero, which starts the run as that hero instead of always as Dash.
- **Game over** (spec 001, FR-005; spec 002, FR-007): the game-over screen offers **Change hero** next to Restart, and Restart starts the fresh run with the same hero as the run that just ended.
- **Upgrade pool** (spec 002, FR-006): the pool is split into general upgrades (move speed, max health, pickup radius), offered to every hero, and per-weapon upgrades, offered only to a hero that has that weapon. The three Bolt upgrades of spec 002 become Bolt's per-weapon upgrades, so only Dash is offered them, and Pulse and Satellites gain upgrades of their own.

## Clarifications

### Session 2026-12-08

- Q: How does a tap on the character select start the run: does the first tap only highlight a hero, or start the run at once? → A: A tap on a hero's card starts the run with that hero at once, like a tap on an upgrade card in spec 002; with the keyboard, the arrow keys or A/D move the highlight and Enter (or Space, the Play keys of spec 001) starts the run with the highlighted hero. (auto-answered by agent)
- Q: How are Restart and Change hero chosen with the keyboard on the game-over screen? → A: Restart is highlighted when the screen appears, so Enter or Space still restarts as in spec 001; the arrow keys or A/D move the highlight to Change hero; each is also a large button for a tap or click. Both accept input only after the short delay of spec 001. (auto-answered by agent)
- Q: Which hero is highlighted when the character select appears? → A: Dash on the first visit of a page load; after Change hero, the hero of the run that just ended. Nothing is saved between page loads. (auto-answered by agent)
- Q: Does Pulse fire when no Cube is within its reach? → A: Yes, it fires on its cooldown whether or not a Cube is near, so the player sees the rhythm of the weapon from the start of the run; unlike Bolt, it needs no target. (auto-answered by agent)
- Q: Does the re-hit interval of Satellites apply per satellite or per weapon? → A: Per weapon: once any satellite hits a Cube, no satellite of that hero can damage that Cube again until the interval has passed, so adding satellites widens the area covered rather than multiplying damage on one Cube. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choose a hero and start a run (Priority: P1)

The game opens on a character select showing Dash, Brick and Orbit, each with its name, its starting weapon and its passive in one short line each. The player picks one with the arrow keys or A/D and Enter, or with a tap, and the run starts with that hero's own look, speed and weapon. Dash plays as before, now with its passive: faster movement and a larger pickup radius.

**Why this priority**: choosing a hero is how every run now starts, and it gives each run a different feel from the first second.

**Independent Test**: on desktop, open the game, move the highlight to each hero in turn and start a run; repeat at a phone-sized touch viewport with a tap on each hero's card.

**Acceptance Scenarios**:

1. **Given** the character select on desktop, **When** the player moves the highlight with the arrow keys or A/D and presses Enter, **Then** a run starts with the highlighted hero, drawn with its own look, moving at its own speed and attacking with its own weapon.
2. **Given** the character select on a phone-sized touch screen, in portrait or in landscape, **When** the player taps a hero's card, **Then** a run starts with that hero.
3. **Given** a run as Dash, **When** Dash moves and walks near a gem, **Then** Dash moves faster than the base hero speed and collects gems from farther away than the base pickup radius.

---

### User Story 2 - Play as Brick with Pulse (Priority: P1)

Brick is a big, slow, sturdy red square. Every few seconds its weapon, Pulse, sends a square shockwave expanding around Brick that damages the Cubes it reaches and pushes them back a little. Brick's armor makes each Cube's touch hurt less, and Brick slowly regains health.

**Why this priority**: it is one of the two new heroes the issue asks for, with a playstyle unlike Dash: standing your ground instead of kiting.

**Independent Test**: start a run as Brick, stand still and watch Pulse damage and push back the Cubes that come close; watch the health bar drop more slowly than Dash's would and climb again when no Cube touches Brick.

**Acceptance Scenarios**:

1. **Given** a run as Brick with Cubes near Brick, **When** Pulse fires, **Then** each Cube the shockwave reaches takes damage and is pushed a little farther away from Brick.
2. **Given** a run as Brick, **When** a Cube touches Brick, **Then** Brick loses less health than a hero without armor would from the same touch; **When** no Cube touches Brick for a while, **Then** Brick's health slowly rises, never above its maximum.

---

### User Story 3 - Play as Orbit with Satellites (Priority: P1)

Orbit is a yellow square. Its weapon, Satellites, is two small squares that circle Orbit all the time and damage the Cubes they touch; the same Cube can be hit again only after a short interval. Orbit's passive shortens its weapon cooldowns (for Satellites, more frequent hits) and gives more experience per gem.

**Why this priority**: it is the other new hero the issue asks for, and its circling weapon is what proves the deterministic circling motion of the core.

**Independent Test**: start a run as Orbit, move around and watch the two satellites circle Orbit and damage the Cubes they touch; collect a gem and compare the experience gained with another hero's.

**Acceptance Scenarios**:

1. **Given** a run as Orbit, **When** the run is running, **Then** two satellites circle Orbit at a constant distance, follow Orbit as it moves, and each Cube a satellite touches takes damage, at most once per re-hit interval.
2. **Given** a run as Orbit, **When** Orbit collects a gem, **Then** Orbit gains more experience than another hero gains from the same gem, and Orbit's Satellites hit the same Cube again sooner than they would without the passive.

---

### User Story 4 - Upgrades for the hero's own weapon (Priority: P2)

At each level-up, the offer draws from the general upgrades and from the upgrades of the weapons the hero has: Brick may be offered Pulse size or Pulse damage, Orbit an extra satellite or faster satellites, Dash the Bolt upgrades of spec 002. A hero is never offered an upgrade for a weapon it does not have.

**Why this priority**: it keeps the level-up choice of spec 002 meaningful for the new heroes; the heroes are playable without it, but their weapons would never grow.

**Independent Test**: a unit test plays many level-ups for each hero and checks every offer; in play, reach a level-up as Brick and as Orbit and read the offered upgrades.

**Acceptance Scenarios**:

1. **Given** a run as Brick or as Orbit, **When** a level-up offer appears, **Then** it holds only general upgrades and upgrades for that hero's own weapon, and choosing a weapon upgrade changes that weapon (for example a larger Pulse, or a third satellite).

---

### User Story 5 - Restart with the same hero or change hero (Priority: P1)

When the run ends, the game-over screen offers Restart, which starts a fresh run with the same hero, and Change hero, which returns to the character select.

**Why this priority**: trying another hero after a run is the natural next step once there is more than one; without it the player would have to reload the page.

**Independent Test**: play a run as Brick until game over, choose Restart and check the new run is as Brick; reach game over again, choose Change hero, pick Orbit and check the run is as Orbit.

**Acceptance Scenarios**:

1. **Given** the game-over screen after a run as some hero, **When** the player chooses Restart (key or tap), **Then** a fresh run starts with the same hero; **When** the player instead chooses Change hero, **Then** the character select appears with that hero highlighted.

---

### Edge Cases

- Pulse fires with no Cube within reach: the shockwave still expands and fades, and nothing is damaged.
- A Cube pushed back by Pulse is still within the next shockwave or walks back in: it is damaged again by the next Pulse, never twice by the same one.
- Brick's health is already full: regeneration does nothing; it never raises health above the maximum, and it stops when Brick's health reaches zero (no coming back from game over).
- A satellite passes over several Cubes at once: each of them takes damage, each subject to its own re-hit interval.
- A level-up offer is shown or the run is paused: Pulse, Satellites and regeneration stop with the rest of the simulation, as spec 001 and 002 already require.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The title screen MUST become a character select (a change to spec 001, FR-001) showing the three heroes, **Dash**, **Brick** and **Orbit**, each with its name, starting weapon and passive in one short line each, readable on a phone in portrait and in landscape. The player MUST be able to move the highlight with the arrow keys or A/D and start the run with Enter (or Space), or start it with a tap or click on a hero's card; touch targets are large enough for a thumb. The run starts as the chosen hero.
- **FR-002**: Each hero MUST have its own look, size, move speed and maximum health, and start every run with exactly one weapon: Dash with **Bolt** (spec 001, unchanged), Brick with **Pulse**, Orbit with **Satellites**. Brick is a big, slow, sturdy red square drawn with the visual key `hero.brick` (the largest and slowest hero, with the most health); Orbit is a yellow square drawn with the visual key `hero.orbit`; Dash keeps `hero.dash`. Each weapon's effects are drawn through their own visual keys in the asset manifest.
- **FR-003**: **Brick**, weapon **Pulse**: every few seconds a square shockwave MUST expand around Brick, damaging each Cube it reaches once per pulse and pushing it back a little, away from Brick. Passive: armor (Brick takes less contact damage than the same touch would cost a hero without armor) and slow health regeneration, never above the maximum health.
- **FR-004**: **Orbit**, weapon **Satellites**: two small squares MUST circle Orbit at a constant distance and speed, following Orbit as it moves, and damage the Cubes they touch; once a Cube has been hit by Orbit's Satellites, it can be hit by them again only after a short interval. Passive: shorter weapon cooldowns (for Satellites, a shorter re-hit interval, so more frequent hits) and more experience per gem collected.
- **FR-005**: **Dash** gets its passive: faster movement and a larger pickup radius than the base values every hero starts from. Bolt and the rest of Dash's behaviour stay as in specs 001 and 002.
- **FR-006**: The level-up pool MUST be split (a change to spec 002, FR-006) into general upgrades offered to every hero (move speed, max health, pickup radius) and per-weapon upgrades offered only to a hero that has that weapon: Bolt keeps its three upgrades from spec 002 (damage, cooldown, extra projectile); Pulse gains size and damage upgrades; Satellites gain count (one more satellite per level) and speed upgrades. All upgrades keep the rules of spec 002 (original names and numbers, a maximum level, drawn by the core with the run's seeded random number generator, chosen through a player input command). All new player-facing strings (hero, weapon and passive lines, new upgrade names and descriptions, Change hero) go through the central text module.
- **FR-007**: The game-over screen MUST offer **Restart**, which starts a fresh run with the same hero, and **Change hero**, which returns to the character select with that hero highlighted (a change to spec 001, FR-005). Both are large buttons for a tap or click; with the keyboard, Restart is highlighted first and the arrow keys or A/D move the highlight, Enter or Space picks it; both accept input only after the short delay of spec 001. The level reached and time survived stay as in spec 002.
- **FR-008**: The new rules MUST follow the multiplayer-ready core (constitution III): the chosen hero is part of each player's run setup (in co-op every player picks their own), so a run is created from the seed and each player's hero; each player's hero kind, weapons and their state (cooldowns, satellite positions, re-hit intervals), health regeneration and the knockback of Cubes are part of the plain serializable run state and of the state hash, so the same seed, heroes and input commands give the same state hash on every supported browser. Circling motion uses deterministic math from `src/core` (no `Math.sin` or `Math.cos`, which can differ between browsers). In test mode, `window.__blocky.snapshot()` MUST also return each player's hero kind.

### Key Entities

- **Hero kind**: one of Dash, Brick or Orbit; sets the visual key, size, move speed, maximum health, starting weapon and passive.
- **Run setup** (extends spec 001): the seed plus, for each player, the hero that player chose; the core creates a run from it.
- **Player** (extends specs 001 and 002): also has a hero kind and the state of its weapons; Brick's health regenerates over time.
- **Pulse**: Brick's weapon; on each cooldown a square shockwave grows from Brick to its maximum size, damaging and pushing back each Cube it reaches once.
- **Satellite**: one of the small squares of Orbit's weapon; has a position on its circle around Orbit; the weapon remembers, per Cube, when it may hit that Cube again.
- **Upgrade** (extends spec 002): is either general or belongs to one weapon; a per-weapon upgrade is in a player's pool only if that player's hero has the weapon.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1280×720 with the keyboard and at 390×844 by touch, in portrait and in landscape, each of the three heroes can be chosen from the character select and starts a run with at most three key presses (moving the highlight, then Enter) or one tap; the run shows the chosen hero's look and weapon, and the hero kind in the test-mode snapshot matches the choice. Over the same number of ticks with the same held direction, Brick moves less far than Orbit and Orbit less far than Dash.
- **SC-002**: Without any player input, Pulse kills at least one Cube within the first 30 seconds of a run as Brick and Satellites kill at least one Cube within the first 30 seconds of a run as Orbit; each Cube a pulse reaches ends that tick farther from Brick than it started, and a satellite never damages the same Cube twice within the re-hit interval (unit tests and test-mode snapshots).
- **SC-003**: Each passive has its effect, shown by unit tests: Brick loses less health from a Cube's touch than a hero without armor; Brick's health rises over time while untouched and never exceeds its maximum; Orbit's Satellites re-hit interval is shorter than the weapon's base interval; Orbit gains more experience from a gem than another hero; Dash's move speed and pickup radius are larger than the base values.
- **SC-004**: In every level-up offer, for every hero, every upgrade is either general or for a weapon that hero has (unit test over many level-ups); choosing a weapon upgrade changes that weapon as described (for example a third satellite appears).
- **SC-005**: On the game-over screen, Restart starts a run at tick 0 with the same hero (snapshot hero kind unchanged), and Change hero shows the character select with that hero highlighted; both work with a key and with a tap.
- **SC-006**: The same seed, heroes and input commands give the same state hash (unit test), and in test mode a run as Orbit with the same seed stepped the same number of ticks without input (for example 3600) gives the same state hash in Chromium and in WebKit; with the maximum number of Cubes alive, each hero keeps a steady frame rate on a mid-range phone.

## Assumptions

- Balance numbers (each hero's size, speed and health; Pulse's cooldown, size, growth, damage and push distance; the satellites' distance, speed, size, damage and re-hit interval; the size of each passive's effect; each new upgrade's effect per level and maximum level) are original values chosen in the plan and tuned so the success criteria hold; as a guide, Pulse fires every two to three seconds, a satellite circles Orbit about once per second, and Brick's armor removes about a third of each touch's damage.
- Dash's look, size and Bolt stay as in spec 001; its passive is expressed as a bonus over the base move speed and base pickup radius shared by all heroes, so Dash plays at least as fast as before.
- Brick is the largest hero, and its size is also its body for contact with Cubes, so Cubes touch it from a little farther away; Brick has the most maximum health, Orbit sits between Brick and Dash in size and speed.
- The character select shows the three heroes as large cards in the order Dash, Brick, Orbit, stacked vertically in portrait and side by side in landscape and on desktop, like the upgrade cards of spec 002; the arrow keys (any direction) and A/D move the highlight, and Enter or Space starts the run. A tap or click on a card starts the run at once.
- Dash is highlighted when the character select first appears in a page load; after Change hero, the hero of the run that just ended is highlighted. The chosen hero is not saved between page loads (no storage).
- The character select accepts input at once on page load; only the game-over screen keeps the short input delay of spec 001, now for both Restart and Change hero.
- Pulse fires on its cooldown whether or not a Cube is within reach; it needs no target. The shockwave is a square centred on Brick, aligned with the field's axes like every other shape in the game, and the push moves each Cube a short fixed distance directly away from Brick.
- The Satellites start evenly spaced around Orbit (two satellites at opposite sides); each Satellite count upgrade adds one satellite and the satellites stay evenly spaced. The Satellite speed upgrade makes them circle faster.
- The re-hit interval belongs to the weapon, not to each satellite: once any of Orbit's satellites hits a Cube, none of them can damage it again until the interval passes.
- "Shorter weapon cooldowns" applies to every weapon Orbit has (today only Satellites, where it shortens the re-hit interval); it also stacks with weapon upgrades.
- "More experience per gem" multiplies the experience Orbit gains from each gem; the gem itself is unchanged and is worth the same to other heroes.
- Health regeneration happens only while the run is running, at a slow steady rate, and stops at zero health.
- Knockback moves Cubes only away from Brick; it does not damage other Cubes, and pushed Cubes may still overlap each other (as in spec 001).
- Restart keeps the hero and, with `?seed=<n>`, the same seed, as spec 001 already requires; in test mode every run, including one started after Change hero, starts paused at tick 0 as before.
- Web QA chooses heroes through the normal keyboard or tap input; no URL flag picks a hero.
- Every player-facing string goes through the central text module, as in specs 001 and 002.

## Later

Not in this feature; neither built nor tested here.

- From the issue: unlocking heroes, picking up other heroes' weapons, more weapons.
- Remembering the last chosen hero between page loads.
- Upgrades for the passives themselves, or passives that change during a run.
- Pulse or Satellites destroying enemy projectiles, or other effects beyond damage and push-back (there are no enemy projectiles yet).
- Hero-specific sounds, animations or particle effects.
- Online co-op hero selection screens (the run setup already carries one hero per player).
