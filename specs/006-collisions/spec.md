# Feature Specification: Collisions between enemies and crowds slowing the hero

**Feature Branch**: `dudusotero/spec-issue-15`

**Created**: 2026-12-08

**Status**: Draft

**Input**: GitHub issue #15, "Collisions: enemies push each other and crowds slow the hero down". The issue body is the source of truth. It builds on `specs/001-core-loop/` (issue #1), `specs/002-xp-levels/` (issue #2), `specs/003-heroes/` (issue #3) and `specs/004-waves/` (issue #4): enemies stop stacking on one spot. They collide with and push each other, they cannot overlap a hero, and a crowd slows a hero down instead of pushing it around. Collision is a rule of the deterministic core.

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 005 stays as written.

- **Enemies overlapping each other** (spec 001, FR-003; spec 004, FR-001): enemies used to walk toward the nearest living hero through each other and could all end on the same spot. Now no two enemies overlap: they push each other apart and form a crowd.
- **Enemies reaching a hero** (spec 001, FR-003 and FR-005; spec 004, FR-001): an enemy used to walk onto the hero and stop on the hero's centre. Now it stops against the hero's body and crowds around it, and never overlaps it.
- **What "touching" means for contact damage** (spec 001, FR-005; spec 003, FR-003 for Brick's armor; spec 004, FR-001): an enemy used to touch a hero only while their bodies overlapped. Since they no longer overlap, an enemy now touches a hero when their bodies overlap or meet within a small contact margin. The damage for each touching enemy does not change. Fewer enemies fit around a hero than could stack on it, so a dense crowd hurts less than a stack used to.
- **Hero move speed** (spec 001, FR-002; spec 003, FR-002 and FR-005; spec 002's Quick Step upgrade): a hero used to always move at its hero's speed, with Quick Step on top. That speed is now multiplied by a crowd speed factor. The factor is 1 when no enemy is in the hero's way, so movement in the open field does not change.
- **Pulse push-back** (spec 003, FR-003; spec 004, "Cubes in gem and weapon rules"): an enemy pushed by Brick's Pulse used to move the full push distance and could land on other enemies. Its push now passes on to the enemies it runs into, and they share the movement by size, so the pushed enemy can stop short of the full distance. Pulse's damage, reach and push distance do not change.
- **What the Satellites reach** (spec 003, FR-004): the Satellites' rules do not change, but enemies no longer stack on Orbit's centre: the Satellites hit the first ring of a crowd pressed against Orbit and mostly miss the rings behind it.
- **State and test mode** (spec 001, FR-007 and FR-008; the `snapshot()` contracts of specs 001 to 005): enemy positions now depend on collisions, so the state hash for a given seed and inputs differs from spec 005's. `snapshot()` gains the collision fields of FR-008.

## Clarifications

### Session 2026-12-08

- Q: How slow can a crowd make a hero (the minimum speed factor)? → A: 40% of the hero's current speed (its hero speed with Quick Step). Every enemy in its way lowers the factor by 15 percentage points: 85% with one enemy, 70% with two, 55% with three, and 40% with four or more. The plan may tune these numbers but keeps the minimum above zero and the factor going down as enemies are added. (auto-answered by agent)
- Q: Which enemies count as "in the way" of a moving hero? → A: Enemies that touch the hero's body on the side it is moving toward, measured at the start of its move. Enemies behind it or to the side of its movement do not slow it. A hero that stands still has no enemies in its way, so its factor is 1. Every enemy kind counts the same. (auto-answered by agent)
- Q: How much overlap is allowed (the tolerance in acceptance scenario 1)? → A: Two bodies count as overlapping only when one reaches into the other deeper than a quarter of the smaller body's half size (3 units for two Cubes). The same tolerance applies between an enemy and a hero. (auto-answered by agent)
- Q: How does a bigger enemy push a smaller one "more"? → A: Each enemy has a weight that comes from its body size (its area). When two enemies overlap, each moves away from the other by a share of the separation inversely proportional to its weight, so the lighter enemy moves more. There is no other mass or knockback resistance per enemy kind. (auto-answered by agent)
- Q: Does a fallen hero in co-op still block enemies? → A: No. Enemies collide with every living hero; a fallen hero's body is not an obstacle, the same way enemies already stop targeting it. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Enemies form a crowd (Priority: P1)

A horde chasing the hero no longer collapses into one square. The enemies bump into each other, spread out and form a crowd that the player can read: how many there are, where the gaps are and which kinds are in front. A Slab shoves Cubes and Chips aside more than they shove it.

**Why this priority**: a horde stacked on one point hides how many enemies there are and looks broken. A visible crowd is the core of the change and the base for the other stories.

**Independent Test**: unit test of a group of Cubes chasing a still hero. In test mode, step a run with `?invulnerable=1`, read the overlap count in the snapshot and look at the crowd in a screenshot.

**Acceptance Scenarios**:

1. **Given** a large group of Cubes chasing a hero, **When** the crowd has settled, **Then** no two enemies overlap beyond the tolerance (unit test), and on screen they form a crowd instead of one spot.
2. **Given** a Slab and a Cube that overlap, **When** collisions push them apart, **Then** the Cube moves farther than the Slab (unit test).
3. **Given** Brick's Pulse pushing an enemy back into other enemies, **When** the push lands, **Then** the enemies it runs into are pushed too, and the enemies end up not overlapping (unit test).

---

### User Story 2 - Enemies press against a hero but never move it (Priority: P1)

Enemies that reach a hero stop against its body and crowd around it. However many there are and however big they are, they never push the hero. Every enemy pressed against the hero still hurts it, as before.

**Why this priority**: the player must always control where the hero goes. A hero shoved around by enemies feels unfair, and enemies overlapping the hero hide it.

**Independent Test**: unit test of a still hero surrounded by enemies. In test mode, step a run without input and compare the hero's position, the enemies overlapping the hero and the enemies touching it in the snapshot.

**Acceptance Scenarios**:

1. **Given** a hero standing still among enemies, **When** the run is stepped for many ticks, **Then** the hero's position never changes (unit test), and Cubes press around it without overlapping it.
2. **Given** several enemies pressed against a hero that can be hurt, **When** a tick passes, **Then** the hero loses the contact damage of every touching enemy, with Brick's armor applied as before (unit test).

---

### User Story 3 - A crowd slows the hero but never traps it (Priority: P1)

A hero walking into enemies slows down and pushes through them. The enemies it walks into are moved aside. The more enemies in its way, the slower it goes, but it never stops: steering into a crowd is a choice with a cost, never a trap.

**Why this priority**: it makes positioning matter and keeps the hero from being stuck for good, which would end runs unfairly.

**Independent Test**: unit tests of the speed rule. In test mode with `?invulnerable=1`, `resume()` with a direction held toward a crowd and read the speed factor and position in the snapshot at every new tick (`step()` runs without input, so it cannot move the hero).

**Acceptance Scenarios**:

1. **Given** a hero walking into enemies, **When** more enemies are in its way, **Then** it moves more slowly, and with any number of enemies in its way it moves at least at the minimum speed (unit tests for the speed rule).
2. **Given** a hero surrounded on every side, **When** the player moves it in any direction, **Then** it moves forward every tick, and the enemies in its way are moved aside (unit test).

---

### User Story 4 - A full crowd stays smooth on a phone (Priority: P2)

With the enemy cap reached, the game keeps a steady frame rate on a phone, so collisions never make play stutter.

**Why this priority**: collisions add work every tick; a stuttering game on a phone breaks constitution VII.

**Independent Test**: Web QA plays the production build at phone size with the enemy cap reached and notes the frame rate once.

**Acceptance Scenarios**:

1. **Given** a run at 390×844 with touch and the enemy cap reached, **When** the hero moves through the crowd for 10 seconds, **Then** Web QA notes a steady frame rate, as SC-004 sets.

---

### Edge Cases

- Enemies that appear at the same time near the same point, or two enemies on exactly the same spot: they are pushed apart in the tick they meet, in a direction that comes from their ids, the same on every browser.
- A hero completely surrounded: it still moves at the minimum speed or faster in the direction the player chooses.
- A Slab in the hero's way: it slows the hero like any other enemy and is moved aside. The hero is never moved by it.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Enemies MUST collide with each other: each enemy's body is the square of its kind's half size that contact and weapons already use (Cube, Chip, Slab). When two bodies overlap, both enemies move apart until they no longer overlap beyond the tolerance; the tolerance holds once a crowd has settled, and enemies a hero has just pushed aside may overlap briefly while it pushes through. The lighter enemy, by body size, moves more than the heavier one, so a Slab shoves Cubes and Chips more than they shove it. Enemies keep walking toward the nearest living hero, so a horde forms a crowd instead of collapsing onto one point.
- **FR-002**: Enemies MUST NOT overlap a living hero beyond the tolerance: an enemy that reaches a hero stops against its body. A hero MUST NEVER be moved by enemies, whatever their number, kind or size: only its player's input moves it.
- **FR-003**: A moving hero MUST move at its current speed (its hero speed with Quick Step) times a crowd speed factor. The factor is 1 with no enemy in its way, gets smaller with each enemy in its way, and never goes below a minimum above zero, so the hero always moves when the player moves it. Enemies in the way are enemies touching the hero's body on the side it moves toward. The enemies the hero walks into are moved aside, out of its body.
- **FR-004**: Contact damage MUST keep working for every enemy touching a hero: an enemy touches a hero when their bodies overlap or meet within a small contact margin. Each touching enemy costs its kind's contact damage, with Brick's armor and `?invulnerable=1` working as before. Weapons (Bolt, Pulse, Satellites), gems and spawning are otherwise unchanged.
- **FR-005**: Knockback MUST propagate: an enemy pushed by a weapon (Brick's Pulse) pushes the enemies it runs into, by the same collision rule as FR-001. The push never moves a hero.
- **FR-006**: In co-op, heroes MUST NOT collide with each other, and enemies MUST collide with every living hero by FR-002 and FR-003. A fallen hero is not an obstacle.
- **FR-007**: Collision MUST follow the multiplayer-ready core (constitution III): it runs in the core within each fixed tick, processes entities in a fixed order by entity id and uses only deterministic math, and it depends on no screen size, orientation or frame rate. Neighbour search uses a uniform spatial grid, so the work per tick grows linearly with the number of enemies and fits the frame budget with the enemy cap of spec 004 on a mid-range phone. Any collision state is plain serializable data and part of the state hash, so the same seed, heroes and input commands give the same state hash on every supported browser.
- **FR-008**: In test mode, `window.__blocky.snapshot()` MUST also return, for each player, its current crowd speed factor (1 when nothing is in its way), the number of enemies touching it and the number of enemies overlapping it beyond the tolerance. For the run, it MUST return the number of enemy pairs overlapping beyond the tolerance. Web QA can then check stories 1 to 3 without seeing the bodies.

### Key Entities

- **Body**: the square of an entity's half size (heroes and the three enemy kinds), already used for contact and weapon hits; collisions now use it as well.
- **Weight**: an enemy's share in a push, from its body size; a larger body is heavier and moves less.
- **Crowd speed factor**: for each player, the multiplier on its hero's speed in a tick, from the number of enemies in its way, between the minimum and 1.
- **Spatial grid**: a uniform grid of fixed-size cells over the field that the core uses to find an entity's neighbours without checking every pair; it is rebuilt or updated from the state and never depends on the screen.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In a unit test, 50 Cubes starting in a tight group chase a still hero for 600 ticks (10 seconds); afterwards no two enemies overlap beyond the tolerance. In test mode as Dash with `?invulnerable=1`, a run stepped without input for 3 minutes (10800 ticks) shows 0 overlapping enemy pairs in the snapshot, and a screenshot shows a crowd, not a stack.
- **SC-002**: In a unit test, a still hero among enemies keeps exactly the same position for 600 ticks, and no enemy overlaps it beyond the tolerance. In test mode as Dash with `?invulnerable=1`, the hero's position does not change while the run is stepped without input for 3 minutes (10800 ticks), and the snapshot then shows 0 enemies overlapping it and at least one enemy touching it.
- **SC-003**: Unit tests for the speed rule show: factor 1 with no enemy in the way; a smaller factor with each extra enemy in the way down to the minimum; never below the minimum, which is above zero; and a hero completely surrounded moves forward every tick it is given movement input. In test mode as Dash with `?invulnerable=1`, after `resume()` with a direction held toward the crowd, every snapshot whose tick is later than the previous one shows a different hero position, and at least one shows a speed factor below 1.
- **SC-004**: Web QA, once, at 390×844 with touch in Chromium, plays the production build as Dash with `?debug=1&invulnerable=1` until the snapshot shows the enemy cap of spec 004 reached. It then moves the hero through the crowd for a 10-second window and notes the frame rate the page measured over that window. The average is at least 55 frames per second, and play shows no visible stutter.
- **SC-005**: Unit tests show that every enemy touching a hero (bodies overlapping or within the contact margin) costs its kind's contact damage as before, and that an enemy pushed by Pulse into another enemy moves that enemy too.
- **SC-006**: The same seed, heroes and input commands give the same state hash (unit test), and in test mode the same seed stepped for 3 minutes (10800 ticks) without input under `?invulnerable=1` gives the same state hash in Chromium and in WebKit.

## Assumptions

- Bodies stay the squares of the existing half sizes (no circles), so contact, weapons and collisions use one shape; the plan decides the push direction between two squares, which stays deterministic.
- Minimum crowd speed factor: 40% of the hero's current speed. Each enemy in the way lowers the factor by 15 percentage points (85%, 70%, 55%, then 40% for four or more). The plan may tune these values within those rules: the minimum stays above zero, and the factor never rises when enemies are added.
- Enemies in the hero's way are those touching its body on the side it moves toward, measured at the start of its move; every enemy kind counts the same, and a still hero's factor is 1.
- Overlap tolerance: a reach deeper than a quarter of the smaller body's half size counts as overlapping (3 units for two Cubes), between two enemies and between an enemy and a hero.
- Contact margin: an enemy whose body edge is within 1 unit of a hero's body touches it.
- An enemy's weight is its body area. In a push, each enemy's share of the separation is inversely proportional to its weight. There is no other mass or knockback resistance per kind.
- Two enemies on exactly the same spot separate in a fixed direction chosen from their ids, the same way Pulse already pushes an enemy standing on Brick's centre.
- A fallen hero in co-op is not an obstacle for enemies.
- Balance: fewer enemies can touch a hero at once than could stack on it, so contact damage per enemy may be raised in the plan if needed, so that a player who gives no input still reaches game over within 3 minutes (spec 001, SC-003). The enemy cap stays at 100 (spec 004); the plan may lower it only if a mid-range phone cannot hold the frame rate of SC-004.
- The frame rate in SC-004 is measured once by the page (for example by counting animation frames over the window) on the QA machine's Chromium at phone size, as a stand-in for a mid-range phone. No repeated or statistical runs (constitution VI).
- Collision changes nothing that the player sees outside the run: no new strings, screens or settings.

## Later

Not in this feature; neither built nor tested here.

- From the issue: masses or knockback resistance per enemy type beyond size, obstacles on the field, heroes colliding with each other.
- Enemies of different kinds counting differently toward the crowd speed factor (for example a Slab slowing the hero more than a Chip).
- Bolts or Satellites knocking enemies back, and knockback upgrades.
- Enemies steering around a crowd or flanking the hero instead of pushing straight toward it.
- Gems colliding with enemies or with each other.
