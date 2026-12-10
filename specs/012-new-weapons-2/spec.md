# Feature Specification: Three more weapons for the build (part 2)

**Feature Branch**: `012-new-weapons-2`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #45, "Three more weapons for the build (part 2)". The issue body is the source of truth. It builds on `specs/008-balance-lab/` (#42: the lab, the damage bench and its bands), `specs/009-build-slots/` (#43: build slots, cards, passives, weapon levels 1 to 8, the balance targets) and `specs/011-new-weapons-1/` (#44: Hopwire, Stamper, Skimmer, the player's facing and the fire sound's gap). Three more weapons that any hero can take at a level-up, each with 8 levels, an original design and look, balanced with the lab, so a build has 9 weapons to choose from: a wide, short swipe in front of the hero (working name Sweep), glowing floor tiles left behind as the hero moves (Hot Tiles) and a small cube that follows the hero and shoots the toughest enemy in range (Drone Cube). This spec names them **Swath**, **Emberstep** and **Tagalong**.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 011 stays as written.

- **Weapons of a build** (spec 009, FR-001, FR-003 and Key Entities Item; spec 011, "Changes to earlier specs", "there are six weapons … the weapon slots are full exactly when every weapon is owned"): there are nine weapons for six weapon slots, so the weapon slots can fill before every weapon is owned; spec 009's rule "with every weapon slot full no NEW weapon card is drawn" now happens in normal play. The three new weapons belong to no hero; every hero still starts with its own weapon.
- **Passives** (spec 009, FR-004 and "Passive items"; spec 011, FR-004): Hard Edge, Tight Spring, Wide Grid and Spare Parts also apply to the new weapons as FR-004 here says; Orbit's shorter weapon timers (spec 009, FR-005) shorten the new weapons' timers too. No passive is added (see Assumptions).
- **Balance targets and bench** (spec 011, FR-006 and the assumption "All three new weapons have the crowd role, so Bolt stays the build's single-target weapon"): the bench reports nine weapons at levels 1 to 8; target (a) uses the median of the nine; Tagalong is a second single-target weapon and takes Bolt's target (b), Swath and Emberstep take the crowd role's (b). Tuning for this feature changes the numbers of this spec's three level tables and, only if spec 008's band needs it, enemy and wave numbers (FR-006), as spec 011 did.
- **Sound** (spec 008, FR-005 "The pulse event plays Pulse's own … sound"; spec 011, FR-007): Emberstep's burns record the `pulse` event too, and the pulse sound keeps at least 100 ms between two starts, like the hit and fire sounds (FR-007 here); no new event kind or sound key.
- **State and test mode** (spec 011, FR-005 and FR-008): the run state holds the new weapons' state; the snapshot's `weapons` summary gains one shape per new weapon and `sound.minGap` lists `sound.pulse` (FR-008). Because every offer draws from more cards, the state hash of a run with a given seed and inputs differs from before this feature, and the lab's rows change for every hero.

## Clarifications

### Session 2026-12-09

- Q: What is "in front of the hero" for Swath, and what shape is the swipe, given that only deterministic math is allowed? → A: In front is the player's facing from spec 011 (the direction of its last non-zero movement command, right at the start), so a hero standing still keeps swiping where it last moved. The swipe is a rectangle starting at the hero's centre, `reach` units long along the facing and `width` units wide across it; an enemy is hit when its centre lies within the rectangle grown by the enemy's half size, tested with dot and cross products of the facing (no trigonometry). (auto-answered by agent)
- Q: When does Emberstep lay a tile, and what happens while the hero stands still? → A: Each tick, if no live tile of the weapon covers the holder's centre, a new tile is laid centred on it. Walking lays a trail of overlapping tiles (one about every half tile side), standing still keeps a single tile under the hero (a new one is laid as soon as it expires), and walking back over a live trail lays nothing. This rewards moving without making the weapon useless when standing. (auto-answered by agent)
- Q: Which enemy is "the toughest in range" for Tagalong, and does the drone fire a projectile? → A: The enemy with the most health left whose centre is within the drone's range and inside the holder's target square (half side 300, as Bolt), ties to the nearest to the drone, then the lowest id; so a Slab (health 6) is chosen over Cubes and Chips until it is hurt. The shot hits at once and is drawn as a short tracer, so no projectile state is needed. With several drones, each drone of a volley takes the toughest enemy not yet chosen in that volley, and when none is left it shares the toughest. (auto-answered by agent)
- Q: What role does each new weapon have in the balance tables? → A: Tagalong has the single-target role and takes Bolt's band (90% to 110% of 142.0 damage per second against one dummy at level 8); Swath and Emberstep have the crowd role (3 to 15 against one dummy at level 8), Swath strong against the crowd pressed in front of the hero and Emberstep against the crowd on its trail. Only the two roles of spec 009 exist, as the issue asks for "the bands from #43". (auto-answered by agent)
- Q: Does Emberstep need a new passive for longer effects, as the issue allows? → A: No. Its tile lifetime grows with its own levels, and Spare Parts (the build's "amount" passive) makes each tile last longer, which means more tiles alive at once; a new passive would take a passive slot and a table row for one weapon. A duration passive is listed under Later. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Take and level a new weapon (Priority: P1)

At a level-up, a NEW Swath, Emberstep or Tagalong card can appear for any hero, with its icon, its name and a one-line description. The player takes it; it lands in the next free weapon slot and starts working at once next to the other weapons. Later offers bring its level cards up to level 8, each showing what it adds.

**Why this priority**: it is the issue: more weapons for the build, for every hero.

**Independent Test**: unit tests give each new weapon to each hero through an offer and take it level by level to 8, checking each level's numbers against the tables; Web QA takes one from a real offer.

**Acceptance Scenarios**:

1. **Given** a run as any hero with a free weapon slot, **When** an offer is drawn, **Then** NEW cards of the new weapons are eligible like any NEW weapon card; **When** the player takes one, **Then** the snapshot `build` lists it at level 1 and it acts from the next tick (unit test; Web QA reads the card and the snapshot).
2. **Given** a new weapon at level n below 8, **When** the player takes its level card, **Then** its stats are those of level n + 1 in its table (unit test for every level of every new weapon).

---

### User Story 2 - Swath clears the way ahead (Priority: P1)

A wide flat bar flashes in front of the hero, in the direction it moves, and every enemy under it loses health; it hits the crowd pressing on the hero's front hard, but reaches only a short way.

**Why this priority**: one of the three weapons of the issue, and the only one aimed by moving.

**Independent Test**: a unit test places enemies ahead, beside and behind a hero facing right and checks which ones a swipe hits and for how much.

**Acceptance Scenarios**:

1. **Given** Swath at level 1 and a hero that last moved right, with one Cube 40 units ahead, one 40 units behind and one 150 units ahead, **When** it swipes, **Then** only the Cube 40 units ahead takes level 1's damage, once (unit test).

---

### User Story 3 - Emberstep leaves a burning trail (Priority: P1)

As the hero walks, glowing tiles appear on the floor behind it and fade after a few seconds; enemies that follow the hero across them burn.

**Why this priority**: one of the three weapons of the issue, and the one that rewards moving.

**Independent Test**: a unit test walks the hero in a straight line, then stops, and follows the tiles and burns tick by tick.

**Acceptance Scenarios**:

1. **Given** Emberstep at level 1 and a hero walking right, **When** it walks for 60 ticks and then stands still, **Then** a trail of tiles lies along its path, each tile disappears 120 ticks after it was laid, one tile stays under the standing hero, and on each burn every enemy overlapping at least one live tile takes level 1's damage once (unit test).

---

### User Story 4 - Tagalong picks on the toughest (Priority: P1)

A small cube hovers next to the hero and zaps the toughest enemy around, so a slow Slab in a crowd of Chips melts first; later a second cube joins it.

**Why this priority**: one of the three weapons of the issue, and the build's second single-target weapon.

**Independent Test**: a unit test places a Slab, two Cubes and a Chip around the hero and checks which enemy each volley hits.

**Acceptance Scenarios**:

1. **Given** Tagalong at level 4 (two drones) with a Slab, two Cubes and a Chip in range, **When** it fires, **Then** the first drone hits the Slab and the second a Cube (the nearer one to it), each for level 4's damage (unit test).

---

### User Story 5 - Balanced with the lab (Priority: P1)

The lab's damage bench and hero runs include the new weapons; at level 8 each fits spec 009's bands with its role, every level is a real gain, and the heroes stay about equally strong.

**Why this priority**: the issue asks for it; a dominant or useless new weapon would spoil the build.

**Independent Test**: run `pnpm balance` and the CI balance tests and compare the bench rows and the band lines with FR-006.

**Acceptance Scenarios**:

1. **Given** the lab's report, **When** it is compared with FR-006, **Then** every target holds and the bench targets are pinned by unit tests in CI.

---

### User Story 6 - Readable and smooth on a phone (Priority: P2)

With six weapons including the new ones at level 8 and a full crowd, the player can still tell the weapons apart and the game stays smooth on a mid-range phone.

**Why this priority**: the game is played on phones (constitution VII); weapons that cannot be seen or that stutter are no gain.

**Independent Test**: Web QA screenshots and a frame-rate measure with a full build at the enemy cap.

**Acceptance Scenarios**:

1. **Given** a run with `?build=` giving the new weapons at level 8 at the enemy cap, **When** Web QA looks at 1280×720 and 390×844, **Then** Swath's bar, Emberstep's tiles and Tagalong's drones and tracers are visible and distinct from enemies, gems and the other weapons, and the frame rate stays steady (SC-005).

---

### Edge Cases

- The hero stands still: Swath keeps swiping toward the last facing; Emberstep keeps one tile under the hero.
- No enemy in range: Tagalong waits at 0 like Bolt and fires as soon as one enters; Swath swipes and Emberstep burns anyway, hitting nothing (and record no sound, FR-007).
- Six weapons are owned while other weapons are left: no NEW weapon card appears, only level cards and passives (spec 009's rule).
- Two weapons defeat the same enemy in one tick: it is defeated once and drops one gem (spec 009).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **New weapons in the build**: Swath, Emberstep and Tagalong MUST be weapons of the build of spec 009 with levels 1 to 8, open to every hero: NEW cards while a weapon slot is free, level cards up to 8, one weapon slot each, acting every tick in slot order with their own timers and state, like the other weapons. A new weapon taken during a run starts with its timer at its level's ticks between actions (its first swipe, burn or volley comes one interval after it is taken; Emberstep lays its first tile at once). Each level MUST follow its table in "Weapon level tables"; the numbers are starting values tuned with the lab within FR-006, and tuning may change any number of a level but not which kind of stat it raises.
- **FR-002**: **Names, looks and text**: each new weapon MUST have its own visual keys in the asset manifest, drawn as flat original shapes (constitution II): an icon for cards and HUD slots (24 px, as spec 009); Swath's bar (a flat rectangle of the swipe's size and direction, shown for 10 ticks after each swipe); Emberstep's tile (a translucent square of the tile's size drawn under enemies, brighter for a moment on each burn); Tagalong's drone (a 12 px cube at each drone's spot) and its tracer (a line from the drone to its target, shown for 8 ticks after each shot). Each new shape MUST be at least 3 px thick or wide on screen at zoom 1 and use a color different from the heroes, enemies, gems and the other weapons. The names and one-line descriptions (Swath: "A wide swipe ahead of you"; Emberstep: "Your steps leave burning tiles"; Tagalong: "A drone zaps the toughest enemy") and every card addition text MUST come from the central text module.
- **FR-003**: **Rules of each weapon**: **Swath**: when its timer reaches 0 it swipes, whether or not an enemy is near: its first rectangle points along the player's facing (spec 011) and each extra swipe of Spare Parts is turned by an equal share of a full turn; every enemy whose centre lies inside any rectangle grown by its half size (along the direction from 0 to reach, across within half the width) takes the damage once per swipe; then the timer resets. **Emberstep**: each tick, if no live tile of the weapon covers the holder's centre, it lays a tile centred there, of its level's half side, that lives its level's lifetime; at most 100 tiles live at once, and laying one more removes the oldest; when its burn timer reaches 0, every enemy overlapping at least one live tile takes the damage once, and the timer resets. **Tagalong**: its drones hover at fixed spots 40 units from the holder's centre, spread evenly around it starting straight up; when its timer reaches 0 and an enemy is in range of any drone, every drone with an enemy in its range fires at once (a drone with no enemy in its range does not shoot): each takes the enemy with the most health left among those whose centre is within the range of the drone's centre and inside the holder's target square (ties to the nearest to the drone, then the lowest id), not already chosen in this volley (when none is left, the toughest in its range again), and hits it at once; then the timer resets. Without an enemy in range of any drone it waits at 0. A defeated enemy is removed, counted and drops a gem, as for every weapon.
- **FR-004**: **Passives**: Hard Edge MUST multiply each new weapon's damage; Tight Spring and Orbit's passive MUST shorten Swath's ticks between swipes, Emberstep's ticks between burns and Tagalong's ticks between volleys, floored once as spec 009 says (never below 1 tick); Wide Grid MUST grow Swath's reach and width, Emberstep's tile half side and Tagalong's range; each Spare Parts level MUST add one swipe to Swath, 50% of the level's lifetime to Emberstep's tiles and one drone to Tagalong. Upper limits: 3 swipes, 4 drones, 100 live tiles. Every passive applies from the tick after it is chosen, as in spec 009.
- **FR-005**: **Multiplayer-ready core**: the swipe test, the tile laying and burns, the drones' spots and targets and every hit MUST be decided in the core from the run state, with deterministic math only (`+ − × /`, `Math.sqrt` and the core's turn helpers; no `Math.random`, trigonometric or exponential functions); no new weapon draws from the run's random generator. Each new weapon's timer, Swath's last swipe (tick and directions), Emberstep's live tiles (centre, half side, ticks left) and Tagalong's last volley (tick and each shot's drone and target) MUST be plain serializable data in the run state and the state hash. The same seed, heroes and input commands MUST give the same state hash on every supported browser. The work per tick stays bounded by the enemy cap and the upper limits of FR-004.
- **FR-006**: **Balance**: the lab's damage bench MUST report each new weapon at every level from 1 to 8 against 1, 5 and 30 dummies, held by Dash with no other weapon and no passive item, as spec 011 does for its weapons, next to the existing rows; the full lab's bot MUST be offered and take the new cards under its random policy, and the `--pick` policy accepts the new item names. These targets MUST hold: (a) at level 8 against 30 dummies, each of the nine weapons lies between 75% and 125% of the median of the nine; (b) at level 8 against 1 dummy, Tagalong (single-target role) lies between 90% and 110% of 142.0, like Bolt, Swath and Emberstep (crowd role) each between 3 and 15 damage per second, and the six earlier weapons keep their (b) of specs 009 and 011; (c) every level of each new weapon deals at least as much as the level before against every dummy group and more against at least one; (d) in the full lab (seeds 1 to 20, 10-minute cap, standard bot, random picks), spec 009's spread of the heroes' median times survived and spec 008's band still hold. Unit tests in CI MUST pin (a), (b) and (c) for all nine weapons; (d) is read from the full lab, and the implementing PR pastes the before and after per-hero table and damage bench. Tuning MAY change the numbers of this spec's three level tables; if spec 008's band in (d) cannot be met that way, enemy and wave numbers (enemy health, speed, contact damage, wave weights) MAY also be tuned, as spec 011 did under the owner's decision, but never a rhythm or constant fixed by an earlier spec (for example Pulse's fire rhythm, the wave minutes and intervals, the earlier weapons' tables); if the targets still cannot be met, the implementer escalates to the Coordinator with the lab report.
- **FR-007**: **Sound**: Swath MUST record one `fire` event per swipe that hits at least one enemy and Tagalong one per volley; Swath records one `hit` event per enemy it damages without defeating, and Tagalong one per shot that damages without defeating (two drones sharing a surviving target record two). Emberstep MUST record one `pulse` event per burn that reaches at least one enemy and no `hit` events, like Pulse. Defeats record `defeat`, as today; no new event kind or sound key. The pulse sound MUST keep at least 100 ms between two starts, as the hit and fire sounds do (specs 008 and 011), so each of the three starts at most 10 times in any 60 consecutive ticks however many weapons act; occurrences beyond it are dropped, never delayed, and the rule stays pure and unit-tested.
- **FR-008**: **Test mode**: `window.__blocky.snapshot()` MUST list the new weapons in each player's `build.weapons` (`swath`, `emberstep`, `tagalong`, with their levels) and give in `weapons` one summary per new weapon: Swath `{ kind: 'swath', cooldown, swipes, reach, width, damage, lastSwipe }` (`lastSwipe` null or `{ tick, directions, hits }`, `directions` the unit vectors `{ x, y }` and `hits` the ids of the enemies it hit); Emberstep `{ kind: 'emberstep', cooldown, half, life, damage, tiles }` (`tiles` a list of `{ x, y, left }`, `left` the ticks it still lives); Tagalong `{ kind: 'tagalong', cooldown, range, damage, drones, lastVolley }` (`drones` a list of `{ x, y }`, `lastVolley` null or `{ tick, shots }`, each shot `{ drone, target: { id, kind, health, x, y } }` with the target's health just before the shot and its centre). `sound.minGap` MUST list `sound.pulse` at 0.1 next to `sound.hit` and `sound.fire`. `?build=` accepts the new items like the others.

### Weapon level tables

Starting values (FR-001); "ticks" are before hero passives and passive items. Their level 8 is a big step, like the tuned tables of spec 009, so levels 2 to 7 stay modest and the lab tunes level 8 to target (a). The last column is the expected bench damage per second against one dummy, a guide for tuning, not a target.

**Swath** (crowd role: the crowd pressed in front; reach 80 units at every level, before Wide Grid)

| Level | Adds | Damage per swipe | Ticks between swipes | Width | ≈ 1 dummy |
|---|---|---|---|---|---|
| 1 | start | 2.0 | 60 | 90 | 2.0 |
| 2 | +0.5 damage | 2.5 | 60 | 90 | 2.5 |
| 3 | +20 width | 2.5 | 60 | 110 | 2.5 |
| 4 | +0.5 damage, −6 ticks | 3.0 | 54 | 110 | 3.3 |
| 5 | +20 width | 3.0 | 54 | 130 | 3.3 |
| 6 | +0.5 damage, −6 ticks | 3.5 | 48 | 130 | 4.4 |
| 7 | +20 width, −6 ticks | 3.5 | 42 | 150 | 5.0 |
| 8 | +3.5 damage, −12 ticks | 7.0 | 30 | 150 | 14.0 |

**Emberstep** (crowd role: the crowd on the trail; 20 ticks between burns at every level, before passives)

| Level | Adds | Damage per burn | Tile half side | Tile lifetime (ticks) | ≈ 1 dummy |
|---|---|---|---|---|---|
| 1 | start | 0.5 | 24 | 120 | 1.5 |
| 2 | +0.25 damage | 0.75 | 24 | 120 | 2.3 |
| 3 | +4 half side, +60 lifetime | 0.75 | 28 | 180 | 2.3 |
| 4 | +0.25 damage | 1.0 | 28 | 180 | 3.0 |
| 5 | +4 half side, +60 lifetime | 1.0 | 32 | 240 | 3.0 |
| 6 | +0.5 damage | 1.5 | 32 | 240 | 4.5 |
| 7 | +4 half side, +60 lifetime | 1.5 | 36 | 300 | 4.5 |
| 8 | +2.5 damage | 4.0 | 36 | 300 | 12.0 |

**Tagalong** (single-target role: the toughest enemy in range)

| Level | Adds | Drones | Damage per shot | Ticks between volleys | Range | ≈ 1 dummy |
|---|---|---|---|---|---|---|
| 1 | start | 1 | 2.0 | 40 | 200 | 3.0 |
| 2 | +1 damage | 1 | 3.0 | 40 | 200 | 4.5 |
| 3 | −6 ticks | 1 | 3.0 | 34 | 200 | 5.3 |
| 4 | +1 drone | 2 | 3.0 | 34 | 200 | 10.6 |
| 5 | +1 damage, +40 range | 2 | 4.0 | 34 | 240 | 14.1 |
| 6 | −6 ticks | 2 | 4.0 | 28 | 240 | 17.1 |
| 7 | +2 damage | 2 | 6.0 | 28 | 240 | 25.7 |
| 8 | +6 damage, −18 ticks | 2 | 12.0 | 10 | 240 | 144.0 |

### Key Entities

- **Swipe**: one Swath action: its tick, its directions and the enemies it hit, kept until the next swipe for drawing and the snapshot.
- **Tile**: one Emberstep tile: centre, half side and ticks left; up to 100 per weapon.
- **Volley**: one Tagalong action: its tick and, per drone, the enemy it hit; the drones' spots follow from the holder's centre and are not stored.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests show, for each new weapon and each hero, that its NEW card is eligible while a weapon slot is free, that taking it puts it at level 1 in the next free weapon slot, and that every level from 1 to 8 has the numbers of its table and the card text of its additions; with six weapons owned no NEW weapon card is drawn.
- **SC-002**: Unit tests follow each weapon's rule tick by tick (User Stories 2 to 4): Swath's rectangle along the facing, its reach and width, one hit per enemy per swipe and the extra swipes of Spare Parts; Emberstep's tile laying while walking and standing, tile lifetimes, the 100-tile limit and one burn per enemy however many tiles it stands on; Tagalong's drone spots, toughest-first choice with its ties, distinct targets within a volley, range and that it waits without a target; and each passive of FR-004 changing the stat it names.
- **SC-003**: The lab's bench and full report meet every target of FR-006: CI unit tests pin (a), (b) and (c) for all nine weapons, and the implementing PR's before and after tables show (d) inside.
- **SC-004**: Web QA, at 1280×720 with the keyboard and 390×844 with touch, in `?debug=1&seed=<n>&invulnerable=1&build=swath:8,emberstep:8,tagalong:8` as Dash with a run stepped until a crowd surrounds the hero (for example 7200 ticks), then resumed while the hero walks for about 2 seconds and paused, takes screenshots in which Swath's bar, Emberstep's tiles and Tagalong's drones and tracers are each visible and told apart from enemies, gems and Bolts; stepping at most 60 more ticks, the snapshot's summaries show a `lastSwipe` from those ticks, at least 2 `tiles` and a `lastVolley` from those ticks with at least one shot (toughest-first choice is pinned by SC-002's unit tests); in an ordinary run, a NEW card of a new weapon shows its icon, name and description, and taking it adds it to `build.weapons`; no console error.
- **SC-005**: Frame rate, measured as specs 001 to 011 do (Chromium 390×844 touch, 4× CPU throttling; `/?debug=1&seed=12345&invulnerable=1&build=swath:8,emberstep:8,tagalong:8,stamper:8,skimmer:8,spareParts:2`, pick Dash so six weapons are held, `step(600)` until the snapshot shows 100 enemies, `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals): median interval at most 18 ms and none above 50 ms.
- **SC-006**: Sound and determinism: a unit test feeding the sound selection pulse, fire and hit events every tick for several seconds starts at most 10 of each in any 60 consecutive ticks; in a live run of about 10 seconds as Brick in a crowd with `?debug=1&invulnerable=1&build=emberstep:8,tightSpring:5` (Pulse and Emberstep burning together more than 10 times a second) the snapshot's `started` count of `sound.pulse` rises by at most 10 per second and `sound.minGap` lists `sound.pulse` at 0.1; the same seed, heroes and input commands give the same state hash (unit test), and `/?debug=1&seed=7&invulnerable=1&build=swath:1,emberstep:1,tagalong:1` as Dash stepped 10800 ticks gives the same state hash in Chromium and in WebKit.

## Assumptions

- Genre conventions only: a melee swipe, a damaging trail and a helper drone are common in survivor-like games; the names Swath, Emberstep and Tagalong, their looks, their rules (the facing rectangle, the lay-when-uncovered trail, the toughest-first volley) and every number here are original (constitution II), and no other game's names, art or tables are used.
- Spec 011 is built before this feature: Swath uses its facing and the fire sound's 100 ms gap, and the bench and summaries follow its pattern.
- Roles: Tagalong joins Bolt in the single-target role; Swath and Emberstep are crowd weapons, each weak against one enemy (3 to 15 damage per second at level 8) and strong against a crowd in its own place, in front of the hero or behind it. "Strong up close" in the issue is read as strong against the crowd pressed on the hero's front, at the cost of a short reach.
- "Toughest" means the most health left, so Tagalong turns from a hurt Slab to a fresh one; its range is checked from the drone's centre and is also limited to the target square, so no rule depends on screen size. Its instant hit leaves nothing in flight.
- The bench holds the new weapons by Dash alone, as spec 011 does, with the hero standing still: Swath faces right, toward the single dummy the bench places to the hero's right; Emberstep keeps one tile under the hero, so the bench measures it like a small Pulse and its trail only counts in the full lab, whose bot keeps moving.
- The expected bench numbers in the tables assume about 10 of the 30 packed dummies under Swath's level-8 bar or Emberstep's level-8 tile and Tagalong's two drones on one dummy each; the lab measures the real values and tuning brings level 8 against 30 dummies near today's median (144), as spec 011 does.
- Emberstep's 100-tile limit is a safety bound: a hero at top speed (4.25 units per tick) lays about one tile per half side walked, so a level-8 trail with Spare Parts 2 (600 ticks) holds about 70 tiles; when the limit is reached the oldest tile goes first.
- Spare Parts adds lifetime to Emberstep instead of a second trail because a second trail would lie on the first; more lifetime means more tiles alive at once, the passive's "amount".
- Emberstep's burns reuse the soft `pulse` sound because they hurt an area on a rhythm, as Pulse does; the pulse sound's new 100 ms gap does not affect Pulse alone, whose fastest rhythm is 7 ticks (117 ms).
- Swath records `fire` only for a swipe that hits something, so a hero facing an empty field stays quiet; Tagalong only fires with a target.
- `?build=` and the lab's `--pick` take items by name, so the new names work there without a new option.
- Single-player only; in co-op each player's new weapons act on their own, from their own facing and centre, and Emberstep's tiles belong to the player who laid them.

## Later

Not in this feature; neither built nor tested here.

- From the issue: fusions or evolutions (#46).
- A passive that lengthens effects (tile lifetime, swipe and tracer duration) for every weapon.
- Tiles that slow enemies, drones with projectiles or drones that roam, a curved swipe.
- Bench measures of a moving holder, bench passive measures on the new weapons, or a bench holder other than Dash.
- Weapon-specific sounds, original art for the new weapons and their icons.
