# Feature Specification: Build slots with six weapons and six passive items

**Feature Branch**: `dudusotero/spec-009-build-slots`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #43, "Build slots: up to six weapons and six passive items, with many more upgrades". The issue body is the source of truth. It builds on `specs/001-core-loop/` to `specs/008-balance-lab/` (issues #1 to #4, #14, #15 and #42). Owner request: the level-up choice grows into a build of up to six weapons and six passive items in the genre's usual way, any hero can take the other heroes' weapons, weapons go up to level 8 and passives up to level 5, today's ten upgrades fold into these levels, and the balance lab measures every weapon level so nothing ends up overpowered or useless.

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 008 stays as written.

- **Upgrades and the offer** (spec 002, FR-004, FR-005, FR-006, User Story 2, the edge case "Every upgrade has reached its maximum level except one or two", the assumptions "each upgrade has about five levels" and "Upgrades are drawn with equal weight", Key Entities Upgrade and Offer; spec 003, FR-006, User Story 4 and SC-004): the pool of ten upgrades with level 5 at most, split into general and per-weapon upgrades, is replaced by the build's items (FR-001 to FR-004). The ten upgrade names stop being cards of their own: Heavy Bolt, Rapid Charge and Split Bolt become Bolt's levels, Wide Pulse and Heavy Pulse become Pulse's, Extra Satellite and Swift Orbit become Satellites'; Quick Step, Sturdy Frame and Gem Pull become passives. A hero can now be offered another hero's weapon. When no item card is left, the level-up shows the fallback card instead of going up without an offer.
- **One weapon per hero** (spec 003, FR-002 "start every run with exactly one weapon", Key Entities Player, the Later item "picking up other heroes' weapons"; spec 001's single Bolt per player): every hero still starts with exactly its own weapon, now in weapon slot 1, and can add the other two weapons during the run; each weapon keeps its own timer and state.
- **Orbit's passive** (spec 003, FR-004 and the assumption "Shorter weapon cooldowns applies to every weapon Orbit has (today only Satellites)"): it shortens the timers of every weapon in Orbit's build (FR-005).
- **Pulse rhythm** (spec 008, FR-002 "The rhythm (4 pulses per second) and the push (8 units) are fixed core constants"): the push stays 8 units, but the ticks between pulses are shortened by cooldown effects (Orbit's passive, Tight Spring) down to no fewer than 7, so the push per second stays below a Cube's walk (FR-004).
- **Satellite ring** (spec 008, FR-003, SC-003 and the debug contract "ring: always 60"): the ring is measured from the holder's body, 45 units past its half size (Orbit: 60 as today), grows with Wide Grid, and the gap of at least 12 units now holds for every hero and every satellite count from 2 to 8.
- **Tuning rules and bench** (spec 008, FR-004 "Bolt, its upgrades, Dash, the general upgrades … MUST NOT change", FR-006 pick policies naming upgrade kinds, FR-007 bench rows "no upgrades and all of that weapon's own upgrades at level 5", SC-001 "Dash's rows are byte-identical"): Dash's rows may now change; the bench reports every weapon at levels 1 to 8; the lab's named pick policy names an item instead of an upgrade kind; the balance targets of FR-008 are added to the band of spec 008 FR-004, which still holds.
- **Test mode** (spec 002, FR-008 and `specs/002-xp-levels/contracts/debug-api.md`; spec 008, FR-008 and `specs/008-balance-lab/contracts/debug-api.md`): each player's `upgrades` and `weapon` fields in `snapshot()` are replaced by `build` and `weapons`, and `offer` lists cards instead of upgrade kinds (FR-007).

## Clarifications

### Session 2026-12-09

- Q: How does the Breather card appear on screen and in the test-mode snapshot? → A: As a card with its own icon, the name Breather and the line "Heal 5% of your health" (the tuned `BREATHER_HEAL`; first drafted at 25%), with no NEW or level label; in `snapshot()` it is `{ item: 'breather', card: 'fallback', level: null }`, and it never enters the build. (auto-answered by agent)
- Q: Where does the one-line description of a NEW weapon card come from? → A: From the weapon line the character select already shows for that weapon's hero (for example "Bolt: shoots the nearest enemy"), so a weapon is described the same way everywhere; each passive gets its own one-line description in the central text module. (auto-answered by agent)
- Q: Does a passive taken during the run apply at once, and to weapons taken after it? → A: Yes; every passive applies from the tick after the choice to every weapon in the build, including weapons taken later, and a growing area or ring grows at once. (auto-answered by agent)
- Q: How are the 7th and 8th Bolts of a shot aimed when Spare Parts raises Bolts per shot above today's 6? → A: Like today's extra Bolts: each at a different enemy inside the target square, nearest first, and otherwise spread around the nearest enemy, the spread continuing the same pattern (−30°, then +40°). (auto-answered by agent)
- Q: How does the HUD show an item at its top level? → A: Its level number is replaced by "MAX" (from the central text module), so the player sees at a glance which items will no longer be offered. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A build that grows at every level-up (Priority: P1)

A run starts with the hero's own weapon in the first weapon slot and eleven empty slots shown in the HUD. Each level-up offers three cards: a new weapon, a new passive, or the next level of something already in the build. Each card says NEW or the level it leads to, and what changes. The player picks one as today and the build grows; once all slots are full, only items in the build are offered, and once everything is at its top level a Breather card heals instead.

**Why this priority**: it is the heart of the issue; every other story builds on the slots and the offer.

**Independent Test**: start a run, read the HUD slots, reach the first level-up and read the three cards; unit tests drive the offer rule through full slots and maxed items.

**Acceptance Scenarios**:

1. **Given** a new run with any hero, **When** the run starts, **Then** the HUD shows the hero's weapon in weapon slot 1 at level 1 and the other weapon and passive slots empty; **When** the first level-up comes, **Then** the offer shows 3 cards, each labeled NEW or with the level it leads to (Web QA and the test-mode snapshot).
2. **Given** a build whose weapon slots are all full, **When** an offer is drawn, **Then** no new weapon is offered; **Given** a build with every item at its top level, **When** an offer is drawn, **Then** the Breather card appears (unit tests).

---

### User Story 2 - Take another hero's weapon (Priority: P1)

Dash can take Pulse and fight with an area around it as well as Bolt; Brick can add Satellites; any hero can hold all three weapons, each firing on its own.

**Why this priority**: mixing weapons is what makes a build feel like the player's own, and the owner asked for it.

**Independent Test**: as Dash, take Pulse from an offer and watch Bolt and Pulse both hit enemies; a unit test gives Dash Pulse and checks both weapons deal damage.

**Acceptance Scenarios**:

1. **Given** a run as Dash, **When** the player takes the NEW Pulse card, **Then** Pulse's area appears around Dash and hurts enemies inside it while Bolt keeps firing at the nearest enemy (unit test; Web QA sees both).

---

### User Story 3 - Passives that apply to the whole build (Priority: P1)

Passive items such as Hard Edge (more damage) or Wide Grid (bigger areas) make every weapon in the build stronger in their own way, and the heroes' own passives now apply to every weapon they hold.

**Why this priority**: passives are half the build; without them the six passive slots would be empty.

**Independent Test**: unit tests take each passive level by level and check its effect on each weapon and on the hero.

**Acceptance Scenarios**:

1. **Given** a hero holding Bolt and Pulse, **When** the player takes Hard Edge, **Then** both Bolt's and Pulse's damage per hit rise by its share (unit test).
2. **Given** Orbit holding Bolt, **When** Bolt fires, **Then** the ticks between its shots are shorter than for Dash at the same Bolt level (unit test).

---

### User Story 4 - The build is visible (Priority: P2)

During play the HUD shows twelve small slots with the item icons and their levels; the pause screen lists every item in the build with its name and level, readable on a phone in portrait and in landscape.

**Why this priority**: the player needs to see what the build holds to choose well; the build works without it, but blindly.

**Independent Test**: take a few items, then read the HUD and pause the run at desktop and phone sizes.

**Acceptance Scenarios**:

1. **Given** a run with two weapons and three passives, **When** the player looks at the HUD and then pauses, **Then** the HUD shows the five icons with their levels and the empty slots, and the pause screen lists the five items with names and levels, readable at 1280×720 and at 390×844 in portrait and landscape (Web QA).

---

### User Story 5 - No item overpowered or useless (Priority: P1)

The balance lab measures every weapon at every level and plays each hero with random picks; unit tests pin the targets, so every weapon is worth taking at its top level and every level is a real gain.

**Why this priority**: the owner asked for the balance to be tested; a build feature with a dominant or useless item is a trap.

**Independent Test**: run `pnpm balance` and the CI balance tests and compare the tables with FR-008's targets.

**Acceptance Scenarios**:

1. **Given** the lab's tables, **When** they are compared with FR-008, **Then** every target holds, and the targets that the bench measures are pinned by unit tests in CI.

---

### Edge Cases

- All three weapons are owned while weapon slots are still free: no NEW weapon card appears, since there is no other weapon to offer; the free slots stay empty in the HUD.
- Several levels are gained at once: one offer per level, one after another, as spec 002 says.
- Only one or two item cards are left: the offer shows them plus the Breather card.
- Breather is chosen at full health: it heals nothing and the run resumes; it stays available at every later level-up.
- Two weapons defeat the same enemy in the same tick: the enemy is defeated once and drops one gem.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Slots**: each player MUST have 6 weapon slots and 6 passive slots. A run MUST start with the hero's own weapon at level 1 in weapon slot 1 (Dash: Bolt, Brick: Pulse, Orbit: Satellites) and every other slot empty. Taking a NEW item puts it at level 1 in the first free slot of its kind; each item can be in a build at most once and never leaves it during the run. Every weapon in the build MUST act on its own every tick, in slot order, with its own timer and state; a weapon taken during the run starts as it would at the start of a run (Bolt ready to fire, the first pulse one interval later, satellites evenly spaced from angle 0).
- **FR-002**: **Offer**: at each level gained the core MUST draw, with the run's seeded random number generator, an offer of up to 3 different cards from the eligible cards: a NEW card for each weapon not in the build while a weapon slot is free, a NEW card for each passive not in the build while a passive slot is free, and a level card for each item in the build below its top level. When at least one level card is eligible, the first card MUST be drawn from the level cards only and the others from all remaining eligible cards; every eligible card has equal weight. When fewer than 3 cards are eligible, the offer MUST show all of them plus the **Breather** card (heals `BREATHER_HEAL` of maximum health, 5% after tuning, never above it; no slot, no level), so an offer always has at least one card. Each card MUST show the item's icon and name, NEW or "Level n" (the level it leads to), and what changes: for a NEW weapon, the weapon line of the character select; for a NEW passive, its own one-line description; for a level, that level's additions from the tables below (for example "+1 damage, +1 Bolt per shot"); Breather shows its icon, its name and "Heal 5% of your health" with no NEW or level label. Choosing keeps the rules of spec 002 (keys 1 to 3, arrows and Enter, tap; short input delay; the choice is a player input command; the run waits until a choice is made). All new player-facing strings go through the central text module.
- **FR-003**: **Weapon levels**: each weapon MUST go from level 1 to level 8 following its table in "Weapon level tables"; today's per-weapon upgrades fold into these levels, and Bolt at level 8 MUST match today's fully upgraded Bolt (damage 6, 15 ticks between shots, 6 Bolts per shot). The numbers in the tables are starting values, tuned with the lab within FR-008's targets; tuning may change any number of a level but not which kind of stat a level raises.
- **FR-004**: **Passives**: there MUST be 10 passives with the original names, effects per level and top levels of "Passive items" (top level 5, except Spare Parts at 2), and each MUST apply, from the tick after it is chosen, to every weapon in the build as that table says, including weapons taken later. Damage, cooldown and area effects multiply (with each other, with weapon levels and with the hero passives); a timer is rounded down to whole ticks once, after every factor is applied, and Pulse's ticks between pulses never drop below 7, so its push per second (8 units per pulse) stays below a Cube's walk (72 units per second). Taking Sturdy Frame, NEW or a level, also heals its health gain, as today.
- **FR-005**: **Hero passives**: each hero MUST keep its passive from specs 003 and 008, now applying to the whole build: Dash's faster movement and larger pickup radius; Brick's armor and regeneration (multiplying with Thick Plating and adding to Self Repair); Orbit's shorter weapon timers on every weapon it holds (Bolt's ticks between shots, Pulse's ticks between pulses, Satellites' re-hit interval) and more experience per gem (multiplying with Fast Learner).
- **FR-006**: **Build display**: the HUD MUST show the 12 slots as small icons in two rows (weapons, then passives) under the level label, each filled slot drawn through its item's visual key in the asset manifest with its level next to or under it ("MAX" at the item's top level), empty slots as faint outlines; each icon is at least 24×24 px and its level number at least 12 px tall at 390×844, and the slots never overlap the health bar, the experience bar, the level label, the timer or the pause button at 1280×720, 390×844 and 844×390. The pause screen MUST list every item in the build with its name and level, weapons first, readable at those three sizes without overlapping its buttons.
- **FR-007**: **Multiplayer-ready state and test mode**: each player's build (the items in each slot with their levels, and each weapon's timer, satellite angle and re-hit memory) and pending offer (its cards) MUST be plain serializable data in the run state and in the state hash; offers come only from the run's seeded generator and choices only from input commands, so the same seed, heroes and input commands give the same offers and the same state hash on every supported browser. In test mode, `window.__blocky.snapshot()` MUST return for each player `build` (`weapons` and `passives`, each a list in slot order of `{ item, level }`, plus the slot counts 6 and 6), `offer` (null, or the cards in order, each `{ item, card, level }` with `card` one of `new`, `level` or `fallback` and `level` the level it leads to; Breather is `{ item: 'breather', card: 'fallback', level: null }`) and `weapons` (spec 008's weapon summary for each weapon in the build, in slot order, Satellites with the holder's ring); the `upgrades` and `weapon` fields are removed.
- **FR-008**: **Balance**: the lab's damage bench MUST report each weapon, held by its own hero with that hero's passive and no passive items, at every level from 1 to 8 against the three dummy groups of spec 008 (1, 5 and 30), and these targets MUST hold: (a) at level 8, each weapon's damage per second against 30 dummies lies between 75% and 125% of the median of the three; (b) at level 8 against 1 dummy, Bolt (single-target role) lies between 90% and 110% of today's fully upgraded Bolt (142.0) and Pulse and Satellites (crowd roles) each between 3 and 15 damage per second, so a lone Slab falls within 2 seconds while no crowd weapon nears Bolt on one enemy; (c) every weapon level deals at least as much as the level before against every dummy group and more against at least one; every passive level raises its stat, and each level of Hard Edge, Tight Spring, Wide Grid and Spare Parts raises the bench measure named in "Passive items"; (d) in the full lab (seeds 1 to 20, 10-minute cap, standard bot, random picks over the new cards), the heroes' median times survived lie within 20% of each other (the lowest at least 80% of the highest), and spec 008's band (kill measure and cap share) still holds. Unit tests in CI MUST pin (a), (b) and (c) and spec 008's kill band; (d) is read from the full lab, whose before and after per-hero table and damage bench every PR that changes a balance number pastes in its description. Tuning MAY change only the numbers of this spec's weapon tables, passive table and Breather; if the targets cannot all be met that way, the implementer escalates to the Coordinator with the lab report.

### Weapon level tables

Starting values (FR-003); "ticks" are before hero passives and passive items. Level 1 of each weapon is today's weapon with no upgrades.

**Bolt** (Dash's weapon; single-target role)

| Level | Adds (folded upgrade) | Damage per Bolt | Ticks between shots | Bolts per shot | Damage per second on one enemy (every Bolt hits) |
|---|---|---|---|---|---|
| 1 | start | 1 | 45 | 1 | 1.3 |
| 2 | +1 Bolt per shot (Split Bolt), +1 damage (Heavy Bolt) | 2 | 45 | 2 | 5.3 |
| 3 | +1 damage, −6 ticks (Rapid Charge) | 3 | 39 | 2 | 9.2 |
| 4 | +1 Bolt per shot, −6 ticks | 3 | 33 | 3 | 16.4 |
| 5 | +1 damage, +1 Bolt per shot | 4 | 33 | 4 | 29.1 |
| 6 | +1 damage, −6 ticks | 5 | 27 | 4 | 44.4 |
| 7 | +1 Bolt per shot, −6 ticks | 5 | 21 | 5 | 71.4 |
| 8 | +1 damage, +1 Bolt per shot, −6 ticks | 6 | 15 | 6 | 144.0 |

**Pulse** (Brick's weapon; crowd role; push 8 units per pulse at every level)

| Level | Adds (folded upgrade) | Area half side | Damage per pulse | Ticks between pulses | Damage per second per enemy inside |
|---|---|---|---|---|---|
| 1 | start | 60 | 0.21 | 15 | 0.84 |
| 2 | +0.09 damage (Heavy Pulse) | 60 | 0.30 | 15 | 1.2 |
| 3 | +10 half side (Wide Pulse) | 70 | 0.30 | 15 | 1.2 |
| 4 | +0.15 damage | 70 | 0.45 | 15 | 1.8 |
| 5 | +10 half side, +0.15 damage | 80 | 0.60 | 15 | 2.4 |
| 6 | +0.20 damage | 80 | 0.80 | 15 | 3.2 |
| 7 | +10 half side, +0.20 damage | 90 | 1.00 | 15 | 4.0 |
| 8 | +0.20 damage | 90 | 1.20 | 15 | 4.8 |

**Satellites** (Orbit's weapon; crowd role; ring 45 units past the holder's half size, Orbit 60)

| Level | Adds (folded upgrade) | Satellites | Damage per hit (satellite or tether) | Turn speed (turn units per tick) | Re-hit interval (ticks) |
|---|---|---|---|---|---|
| 1 | start | 2 | 1.25 | 72 | 31 |
| 2 | +1 satellite (Extra Satellite) | 3 | 1.25 | 72 | 31 |
| 3 | +0.25 damage | 3 | 1.50 | 72 | 31 |
| 4 | +1 satellite, +10 speed (Swift Orbit) | 4 | 1.50 | 82 | 31 |
| 5 | +0.25 damage, −3 re-hit ticks | 4 | 1.75 | 82 | 28 |
| 6 | +1 satellite, +10 speed | 5 | 1.75 | 92 | 28 |
| 7 | +0.25 damage, −3 re-hit ticks | 5 | 2.00 | 92 | 25 |
| 8 | +1 satellite, +0.25 damage | 6 | 2.25 | 92 | 25 |

### Passive items

Starting values (FR-004). "Measured by" is the measure each level must raise (FR-008 (c)); the bench measures use the weapon's own hero.

| Passive | Effect per level | Top level (total) | Bolt | Pulse | Satellites | Measured by |
|---|---|---|---|---|---|---|
| **Hard Edge** | +10% damage | 5 (+50%) | damage per Bolt | damage per pulse | damage per hit | Bolt level 8, 1 dummy |
| **Tight Spring** | −6% weapon timers | 5 (−30%) | ticks between shots | ticks between pulses (at least 7) | re-hit interval | Bolt level 8, 1 dummy |
| **Wide Grid** | +8% area | 5 (+40%) | Bolt's hit square | area half side | ring distance (tethers grow with it; satellite size unchanged) | Pulse level 1, 30 dummies |
| **Spare Parts** | +1 amount | 2 (+2) | +1 Bolt per shot | +20% damage per pulse (an echo folded into each pulse) | +1 satellite, kept evenly spaced | Bolt level 8, 5 dummies |
| **Quick Step** (today's upgrade) | +0.25 move speed per tick | 5 | — | — | — | hero speed |
| **Sturdy Frame** (today's upgrade) | +100 maximum health, heals 100 | 5 | — | — | — | maximum health |
| **Gem Pull** (today's upgrade) | +24 pickup radius | 5 | — | — | — | pickup radius |
| **Thick Plating** | −6% contact damage taken | 5 (−30%) | — | — | — | damage taken per touch |
| **Self Repair** | +0.6 health regained per second | 5 (+3 per second) | — | — | — | health regained per second |
| **Fast Learner** | +8% experience per gem | 5 (+40%) | — | — | — | experience per gem |

### Key Entities

- **Build**: per player, 6 weapon slots and 6 passive slots; each filled slot holds one item and its level.
- **Item**: a weapon (Bolt, Pulse, Satellites; levels 1 to 8) or a passive (the 10 of "Passive items"; levels 1 to 5, Spare Parts 1 to 2); has an original name, a one-line description, a visual key for its icon and its additions per level.
- **Card**: one entry of an offer: NEW (an item not in the build), level (the next level of an item in the build) or fallback (Breather).
- **Offer** (replaces spec 002's): 1 to 3 different cards drawn by the core for one level gained, waiting for the player's choice.
- **Weapon state** (extends specs 003 and 008): per weapon in the build, its own timer; for Satellites also the angle and re-hit memory.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For each hero, a new run's snapshot `build` holds only the hero's own weapon at level 1 in weapon slot 1, and the HUD shows it with 11 empty slots; the first level-up's snapshot `offer` holds 3 cards, each `new` or `level` with the level it leads to, matching the labels on screen at 1280×720 and 390×844.
- **SC-002**: Unit tests show that with every weapon slot full or every weapon owned no NEW weapon card is drawn, that with every passive slot full no NEW passive card is drawn, that the first card is a level card whenever one is eligible, that with fewer than 3 eligible cards the offer holds them plus Breather, that with every item at its top level the offer is Breather alone, and that the same seed, heroes and input commands give the same offers and the same state hash.
- **SC-003**: A unit test gives Dash the NEW Pulse card and shows that within 1 second both Bolt and Pulse damage enemies; Web QA, in a run as Dash that takes Pulse, sees Bolts flying and Pulse's area around Dash in the same screenshot, with `weapons` in the snapshot listing Bolt and Pulse.
- **SC-004**: The lab's bench and full report meet every target of FR-008: unit tests in CI pin (a), (b) and (c) and spec 008's kill band, and the full lab's per-hero table, pasted before and after in the implementing PR, shows the heroes' median times survived within 20% of each other and spec 008's band inside.
- **SC-005**: Web QA, at 1280×720, 390×844 and 844×390, with a build of at least 3 weapons and 3 passives, finds every HUD icon and level number readable and clear of the other HUD elements, and the pause list showing every item's name and level matching the snapshot `build`, with no console error.
- **SC-006**: With every weapon at level 8, Spare Parts at level 2 and the maximum number of enemies alive (`?invulnerable=1`), the game keeps a steady frame rate on a mid-range phone; a run that takes all three weapons, stepped the same ticks with the same choices, gives the same state hash in Chromium and in WebKit.

## Assumptions

- Genre conventions only: six weapon and six passive slots, weapons to level 8, passives to level 5, owned items only once the slots are full, and a fallback card when nothing is left are common in survivor-like games; every name, effect and number here is original (constitution II), and other games' items or tables are not used.
- Only three weapons exist, so at most three weapon slots fill until new weapons arrive; the "every weapon slot full" case is tested through the offer rule with full slots supplied by the test (the plan decides how), and in play the same rule shows as "every weapon owned".
- The first card of an offer is a level card whenever one exists, so the hero's own weapon keeps growing at the pace players know (Dash's Bolt feel, which the owner likes) while new items still appear in the other two places; equal weights everywhere else keep the rule simple.
- The fallback is one card, Breather, healing `BREATHER_HEAL` of maximum health (5% after tuning); it fills a missing place only when fewer than 3 item cards are eligible, so it never pushes out an item.
- Bolt's level 8 equals today's Bolt with Heavy Bolt, Rapid Charge and Split Bolt all at 5, so its bench rows at level 8 match today's fully upgraded rows (142.0 on 1 dummy, 144.0 on 5 and 30); level 2 adds two steps so the seven levels hold today's fifteen.
- Pulse and Satellites at level 8 are far stronger than today's fully upgraded rows (37.2 and 86.8 against 30 dummies), because target (a) asks their crowd damage to sit near Bolt's 144; the bench counts raw damage with no overkill, while Bolt's 6 damage per hit is mostly overkill against today's enemies (health 1 to 6), so the hero band (d) is what keeps the heroes fair in play.
- What "area" and "amount" mean: Bolt's area is its hit square, Pulse's the area's half side, Satellites' the ring distance (satellites keep their size so the gap to the body only grows); Pulse has a single area, so its amount is a 20% damage echo per point instead of a second area.
- Bolts beyond today's 6 per shot (Spare Parts) are aimed like today's extra Bolts: each at a different enemy inside the target square, nearest first, otherwise spread around the nearest enemy, the spread continuing the same pattern (−30°, then +40°).
- The satellite ring is 45 units past the holder's half size (Dash 57, Brick 65, Orbit 60 as today), so every hero keeps spec 008's gap of at least 12 at the diagonals; Wide Grid scales the whole ring distance (45 plus the half size).
- Tight Spring and Orbit's passive both shorten Pulse's ticks between pulses; their product (0.75 × 0.70) gives 7 ticks, so the floor of 7 is met by the numbers and the push per second (about 69) stays below a Cube's walk (72).
- Thick Plating multiplies with Brick's armor (0.625), Self Repair adds to Brick's regeneration (3.75 per second), Fast Learner multiplies with Orbit's 1.5 experience per gem.
- Card text states the additions of the level it leads to; the old upgrade names (Heavy Bolt and the others folded into weapons) no longer appear on cards, while Quick Step, Sturdy Frame and Gem Pull keep their names as passives.
- Item icons are flat original shapes behind visual keys in the asset manifest (one key per item and one for an empty slot); art replaces them later.
- The HUD rows sit under the level label on the top left; on 844×390 they may shrink to the 24 px minimum.
- The lab's standard bot, seeds, caps and spec 008 band are unchanged; its random policy now draws among the new cards, `first` takes card 1, and the named policy takes the named item's card when offered.
- The heroes' median time survived uses the full lab only, since a CI run of 10-minute runs per hero would be too slow; CI keeps spec 008's kill band on its own seeds.
- Single-player only; in co-op each player has a build of their own, as experience and offers are already per player.

## Later

Not in this feature; neither built nor tested here.

- From the issue: new weapons and fusions or evolutions of maxed items; luck and a fourth card; reroll, skip and banish (lock-out) of cards; chests from elite enemies; weapon classes with set bonuses; upgrade trees.
- Weights per card kind other than the first-card rule, or weights tuned per item.
- The build on the game-over screen, an item compendium, or descriptions on long press.
- Removing, selling or swapping items during a run.
- Original art for item icons, and sounds for taking a NEW item.
- Shared or traded builds in co-op.
