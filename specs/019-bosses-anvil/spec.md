# Feature Specification: Bosses (part 1): the boss system and Anvil

**Feature Branch**: `spec/019-bosses-anvil`

**Created**: 2026-12-10

**Status**: Draft

**Input**: GitHub issue #82, "Bosses (part 1): the boss system and Anvil, with telegraphed attacks to dodge". The issue body is the source of truth. Runs have no peak today: the lab's bot reaches its 10-minute cap in most runs and the waves stop growing at 9:00. This feature adds the boss system, one warning language shared by every boss attack, and the first boss, Anvil, a hulking iron golem with two attacks to dodge, drawn with the art of #81 (`src/assets/sprites/bosses.png` with `bosses.json`, frames `anvil/south-east`, `anvil/walk/<i>`, `anvil/idle/<i>`, on main since PR #127). It builds on the waves and results screen of `specs/004-waves/`, the collisions of `specs/006-collisions/`, the lab of `specs/008-balance-lab/`, the slots and offers of `specs/009-build-slots/`, the pixel art of `specs/013-pixel-art/`, the auto-pick of `specs/014-auto-pick-breather/`, the lights and Reduce effects of `specs/017-power-glow/` and the fusion place request of `specs/018-fusions/` (FR-003). #83 adds Streak and Glyph with the same system and language.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 018 stays as written.

- **Spawning** (spec 004, FR wave schedule; spec 001's enemy cap): while a boss lives, the spawn interval of the wave in force is doubled (half the spawn rate, same group size and kind weights); a boss never counts toward the enemy cap of 100 (FR-001).
- **Collisions and Pulse** (spec 006; spec 008 FR-002): a boss is never moved by Pulse's push, by the crowd or by the collision passes between enemies; it pushes regular enemies out of its body instead (FR-002).
- **The offer** (spec 002; spec 009 FR-002 and FR-007; spec 014; spec 018 FR-003): besides level-ups, a boss chest gives each living hero an offer, drawn with spec 018's fusion place request set; it holds the run and is auto-picked when it is Breather alone exactly as a level-up offer (FR-005). The offer screen shows the heading "Boss chest!" for it instead of "Level up!". Level-up offers never set the fusion place request, so runs that end before the first alarm draw exactly the same offers as before (the alarm and the halved spawn rate change later draws of the run's seeded generator).
- **HUD and results screen** (spec 004; spec 009 FR-006): while a boss lives a boss health bar shows at the top of the screen; the results screen gains a "Bosses defeated" row (FR-005).
- **Red reserved for danger** (spec 008's Pulse area; spec 017 FR-001 and FR-002, Pulse's shockwave, grid light-up and flash; spec 018's Fusion table, "a crimson cross of bars" for Crosscut): the danger red of the warnings is reserved, so Pulse's red colors and Crosscut's crimson are recolored to hues outside the red band of FR-004; Brick's red-orange light (spec 017 FR-001) already lies outside it and stays (FR-004).
- **Sound** (spec 005; spec 008 FR-005; the repo guide's "11 sound keys"): three new sound keys (boss alarm, attack warning, attack impact) bring the count to 14 (FR-004).
- **Effects** (spec 017 FR-005 and FR-007): attack impacts flash and shake the camera within Reduce effects, and `effects.started` gains `attackWarn` and `attackImpact` (FR-004, FR-008).
- **Balance lab** (spec 008 FR-006 and FR-008; spec 009 FR-008): the standard bot steps out of warning areas and walks to a chest as to a gem, the report gains a boss table per hero, and the targets of FR-007 join spec 008's band (FR-007).
- **Test mode** (CLAUDE.md debug section and the `debug-api.md` contracts of specs 001 to 018): `?boss=anvil`, new run fields, `bossHud`, the offer's source and the boss in `drawn().characters` (FR-008).

## Clarifications

### Session 2026-12-10

- Q: How long must a warning last for the player to escape it, and how is that checked? → A: At least ⌈(w + 29) / 2⌉ + 18 ticks and never under 42 ticks (0.7 s): the walk out of the area from its center at Brick's speed (2 units per tick) with Brick's half diagonal (29) as body reach, plus a 0.3 s reaction margin; Anvil's Charge needs 48 and Slam 65, and both last 66 ticks (1.1 s), checked by unit tests at cycles 1 to 5 (FR-004, SC-002). (auto-answered by agent)
- Q: When does Anvil attack, and which attack comes next? → A: Attacks alternate Charge, Slam, starting with Charge, each after a pause of walking (120 ticks at cycle 1, 20 fewer per later cycle, at least 60) and only when the target is within 300 units on both axes, so the whole warning is on screen (FR-003). (auto-answered by agent)
- Q: How much does an attack hurt, and do armor and Thick Plating reduce it? → A: 120 health (a fifth of Dash's 600) reduced by the hero's contact damage share, so Brick takes 75; regular enemies in the area take 20 and are defeated (FR-003). (auto-answered by agent)
- Q: When a hero picks up the chest while level-up offers are still owed, which offer comes first, and does auto-pick Breather apply? → A: The chest offer comes first, drawn with the fusion place request; it holds the run and is auto-picked when Breather alone exactly as a level-up offer (FR-005). (auto-answered by agent)
- Q: Which existing colors count as the reserved danger red and must change? → A: Any weapon, projectile, gem, pickup, effect, hero or hero light color with a hue within 12° of the danger red and HSV saturation of 50% or more; today that is Pulse's reds and Crosscut's crimson, while Brick's red-orange light (about 15°) and the hurt tint stay (FR-004, SC-002). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Anvil arrives and must be dodged (Priority: P1)

At 2:55 a red "BOSS · ANVIL" banner shows, an alarm sounds and the right edge of the screen pulses. At 3:00 Anvil steps in from the right; an arrow at the edge points to it until it comes into view, and fewer regular enemies arrive while it lives. It walks toward the hero, stops, its eyes glow and it shakes: a dashed red lane appears on the ground from Anvil through where the hero stands and a fill runs along it. The player steps sideways; when the fill reaches the end, Anvil rushes down the lane, crushing the Cubes in it while the hero stands safe beside it. Later Anvil rises, a dashed red circle around it fills from the center, and the player steps out before the shockwave lands.

**Why this priority**: it is the issue: a peak in the run with powers the player reads and dodges.

**Independent Test**: unit tests drive the schedule, both attacks, the fairness rule and the hit rule; Web QA plays `?debug=1&boss=anvil` at desktop and phone sizes, taking screenshots of the banner, arrow, bar, each warning half filled and each impact.

**Acceptance Scenarios**:

1. **Given** a run reaching tick 10500 (2:55) with no boss living, **When** it advances, **Then** the alarm starts with its banner, sound and edge pulse, and Anvil arrives at tick 10800 (3:00) on the spawn square on the warned side (unit test; Web QA screenshot with `?boss=anvil`).
2. **Given** an Anvil attack whose warning starts, **When** the hero's square overlaps the drawn area at the land tick, **Then** the hero loses the attack's damage; **When** it does not overlap it, **Then** the hero loses no health from the attack (unit tests; Web QA once inside and once outside).
3. **Given** each attack at boss cycles 1 to 5, **When** its warning time and area are checked, **Then** they meet the fairness rule of FR-004 and Brick, standing at the area's center when the warning starts and walking straight out at full speed after the reaction margin, is outside the area when it lands (unit tests).

---

### User Story 2 - Defeat Anvil and open its chest (Priority: P1)

The player wears Anvil down while the boss bar at the top of the screen empties. Anvil falls and drops a chest; the hero walks over it and a "Boss chest!" offer of three cards appears, with the ready fusion of the build's level 8 weapon among them. At game over the results screen shows how many bosses the run defeated.

**Why this priority**: the reward makes the fight worth taking on, and the bar shows progress.

**Independent Test**: unit tests for the chest offer and its fusion place; Web QA defeats Anvil with a strong `?build=` and reads the offer and the results.

**Acceptance Scenarios**:

1. **Given** a hero with Bolt at level 8 and Tight Spring in the build, **When** it walks over a boss chest, **Then** its pending offer has source `chest`, three cards and Rivetstorm's fusion card first, and the choice enters as an input command (unit test; Web QA).
2. **Given** a run that defeated one boss, **When** it ends, **Then** the results screen shows "Bosses defeated 1" (Web QA).

---

### User Story 3 - The lab measures the fight (Priority: P2)

The balance lab's bot dodges warnings as a player would and the report shows, per hero, the bosses met and defeated, the time to defeat and the damage taken from attacks, so tuning keeps the 3:00 Anvil a 30 to 60 second fight for every hero.

**Why this priority**: the owner asked for the table and targets; play works without it.

**Independent Test**: run `pnpm balance` and the CI lab tests and compare with FR-007.

**Acceptance Scenarios**:

1. **Given** the full lab, **When** it prints the report, **Then** each hero's boss table shows a median time to defeat the 3:00 Anvil between 30 and 60 seconds and spec 008's band still holds.

---

### Edge Cases

- A boss is due while another lives: it waits, and its alarm starts on the tick after that boss dies (FR-001).
- The player pauses, gives up or has an offer open during a warning: the run does not advance, so the fill and the land tick hold and resume with the run.
- The target walks away during a warning: the area stays where it was drawn (FR-004).
- The hero falls while a boss lives: the results screen counts only the bosses defeated before.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Arrival and schedule**: the n-th boss of a run MUST be due at n × 3:00 of run time (tick n × 10800; 60 ticks per second); in this feature every boss is Anvil, and n is its cycle. Its alarm MUST start 5 seconds (300 ticks) before it arrives, at the first tick at or after its due tick minus 300 at which no boss lives, so only one boss lives at a time and a boss due while another lives waits until that one dies. When the alarm starts, the core draws from the run's seeded generator the side of the spawn square (top, right, bottom, left) and the point along it; at arrival the boss appears at that point of the spawn square (half side 760) around its anchor, the living hero with the lowest player id. During the alarm the screen shows a banner with "BOSS" and the boss's name, the alarm sound plays once and the screen edge on that side pulses. While the boss is out of view, an arrow at the screen edge points to it. While a boss lives, regular enemies spawn at half rate (the wave's spawn interval doubled) and the boss never counts toward the enemy cap. A boss farther than 1400 units from every living hero is moved to a fresh point of the spawn square, keeping its health, as spec 001 recycles enemies.
- **FR-002**: **Anvil**: Anvil's body MUST be a square of half side 30 (Slab's is 22), drawn with #81's art at one art pixel per world unit (88-unit frames), walking and breathing idle and mirrored for the west as spec 013's characters, under the visual key `boss.anvil`. It walks at 1.0 unit per tick (Cube 1.2, Slab 0.6) toward its target, the nearest living hero by center distance (ties to the lowest player id), chosen each tick while it walks. Its health at arrival is its base health (starting value 600, tuned by FR-007) × (n + 1) / 2 for cycle n × the number of living heroes; its contact damage is 3 per tick (Slab's 2), taken as enemy contact damage is. Every weapon hits and damages it as it hits a regular enemy of its size (targeting weapons may pick it as their nearest enemy, with spec 013's hit flash); Pulse's push, the crowd and the collision passes between enemies never move it, it pushes regular enemies out of its body, and it stops against a hero's body as enemies do (spec 006) except during a Charge's rush.
- **FR-003**: **Charge and Slam**: after arriving Anvil walks for its pause, then, at the first tick its target lies within 300 units of its center on both axes (spec 001's target square, so the whole warning is in view), starts its next attack; attacks alternate Charge, Slam, Charge, …, starting with Charge. The pause is 120 ticks at cycle 1, 20 ticks shorter at each later cycle and never under 60 ticks, counted from the end of the previous attack. **Charge**: a lane as wide as Anvil's body (half width 30) from Anvil's center toward the target's position at the warning's start, of length twice that center distance and at least 240; its warning lasts 66 ticks (1.1 s) while Anvil stands still; at the land tick the lane hits, then Anvil rushes along it in 20 ticks until its center reaches the lane's far end. **Slam**: a circle of radius 64 centered on Anvil; its warning lasts 66 ticks while Anvil stands still; at the land tick the shockwave hits, and Anvil stands for 20 more ticks. A hit takes 120 health from each hero it hits (a fifth of Dash's 600), reduced by the same share as contact damage (Brick's armor and Thick Plating; none in invulnerable mode), and takes 20 health from each regular enemy in the area (more than any regular enemy has), which is defeated, drops its gem and counts as an enemy defeated. Warning times do not change with the cycle in this feature.
- **FR-004**: **One warning language for every boss attack** (this feature and #83): when an attack starts, its exact area (a circle, a lane or, in #83, a path) MUST be drawn on the ground under the characters as a dashed contour, locked in place and shape until it lands; a fill grows inside it (from the center of a circle, from the boss along a lane) and reaches the edge exactly at the land tick. Contour and fill use one danger red (a manifest token), pulsing, glowing on spec 017's dimmed field; no other color of a weapon, projectile, gem, pickup, effect, hero or hero light in the manifest lies in the red band (hue within 12° of the danger red with HSV saturation of 50% or more), the hurt tint excepted since it already means damage taken. The boss shows the attack too (Anvil's eyes glow and it shakes before a Charge, it rises before a Slam), a warning sound rises over the warning time and a distinct impact sound plays when it lands; impacts flash and shake the camera, with no flash or shake under Reduce effects (spec 017 FR-005). **Fairness**: every warning MUST last at least ⌈(w + 29) / 2⌉ + 18 ticks and never less than 42 ticks (0.7 s), at every cycle, where w is the area's half width (a circle's radius, a lane's or path's half width), 29 is Brick's half diagonal (20√2, rounded up), 2 is Brick's speed in units per tick and 18 ticks (0.3 s) is the reaction margin; Anvil's Charge needs 48 and Slam 65, and both last 66. **Hit rule**: a hero takes an attack's damage only if its body square overlaps the drawn area at the land tick, tested with `+ − × /` only.
- **FR-005**: **Health bar, chest, results and README**: while a boss lives, a health bar with its name ("ANVIL") and its health share MUST show at the top of the screen, inside the screen and overlapping neither the timer, the pause button nor the HUD of spec 009 FR-006 at 1280×720, 390×844, 844×390 and 640×280, with its name at least 12 px tall; it is filled in the bosses' magenta, not the danger red. A defeated boss drops a chest (half side 12, its own visual key, a flat shape drawn by code) where it fell; it stays until a living hero's body overlaps it (gem pull never moves it), then every living hero gets one extra offer of up to three cards drawn like a level-up with spec 018's fusion place request set, so a hero with a ready fusion gets its fusion card first. A chest offer is drawn before level-up offers still owed, holds the run, is chosen through the input command and is auto-picked when Breather alone exactly as a level-up offer (spec 014); its heading is "Boss chest!". The results screen MUST show "Bosses defeated" with the run's count and still fit as spec 004 and spec 010 require. New player-facing strings go through the central text module. The last slice's PR brings `README.md` up to date (bosses in how to play, Anvil, the Roadmap moving this feature to Done).
- **FR-006**: **Multiplayer-ready core**: the schedule, each boss (kind, cycle, position, health, maximum health, target, next or current attack, phase `walk`, `warn` or `strike` and the tick it ends), the locked warning areas (shape, position, angle, size, start and land ticks), the chests, the count of bosses defeated and each player's owed chest offers MUST be plain serializable data in the run state and in the state hash, with ids from the state's counter. Only deterministic math in `src/core/`: a lane's direction is an integer angle in `trig.ts` turn units (5040 per turn) from a deterministic helper added to `trig.ts`, its corners from `turnCosSin`. The core records game events for the alarm, each attack's warning, each impact, each boss defeated and each chest picked up (hits on heroes also record `hurt`), and the view turns them into sounds and effects, so every co-op browser shows the same warning on the same tick. The same seed, heroes and input commands MUST give the same state hash on every supported browser.
- **FR-007**: **Balance lab**: the standard bot MUST, before its other rules, move its hero straight out of any warning area its body overlaps by the shortest way (away from a circle's center, sideways out of a lane), reading only the run state; it walks to a chest as to a gem, before gems. The report MUST gain a boss table per hero: bosses met (arrived while the hero lived), bosses defeated, median time from arrival to defeat of the 3:00 boss, and median damage taken from attacks per run. Targets: (a) each hero's median time to defeat the 3:00 Anvil, over the runs whose hero lives at its arrival, counting an undefeated boss as longer than 60 s, MUST lie between 30 and 60 seconds; (b) spec 008's band and spec 009 FR-008's targets still hold. Tuning MAY change only Anvil's base health and the per-cycle health growth; if (a) and (b) cannot both hold that way, the implementer escalates to the Coordinator with the lab report. The CI lab tests also check (a) on their seeds (they play to minute 5). The implementing PR pastes the per-hero table, the boss table and the damage bench before and after.
- **FR-008**: **Test mode**: with `?debug=1`, `?boss=anvil` MUST make the first boss of every run in the page load due at 0:10 (tick 600, alarm from tick 300), later bosses keeping the schedule; an unknown value is ignored. `snapshot().run` MUST gain `bosses` (each `{ id, kind, cycle, x, y, health, maxHealth, target, attack, phase, phaseEnd }`), `warnings` (each `{ boss, attack, shape: 'circle' | 'lane', x, y, radius, angle, length, halfWidth, start, land }`, with the fields of the other shape null), `bossNext` (`{ kind, cycle, due, alarm, arrive, side }`, alarm fields null until it starts), `chests` (each `{ id, x, y }`) and `bossesDefeated`; each player gains `offerSource` (`'level'`, `'chest'` or null). A top-level `bossHud`, while scene `game` is on top, gives the banner (`text`, `side`) or null, the bar (`rect`, `name`, `share`) or null, the arrow (`x`, `y`) or null and the `timer` and `pauseButton` rectangles, in CSS pixels. `drawn().characters` lists the boss with key `boss.anvil`; `sound` counts the 3 new keys and `effects.started` gains `attackWarn` and `attackImpact`.

### Key Entities

- **Boss**: a single strong enemy with its own kind, cycle, health, target, attack and phase; at most one lives at a time.
- **Boss schedule**: the next boss's kind, cycle and due tick, and once its alarm starts, the arrival tick and side.
- **Warning area**: the locked shape of one attack (circle or lane in this feature) with its start and land ticks; what hits is what was drawn.
- **Chest**: the reward a defeated boss drops; picking it up gives every living hero a chest offer.
- **Chest offer**: an offer like a level-up's, drawn with the fusion place request, owed per player.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests show that the first boss's alarm starts at tick 10500 and it arrives at tick 10800 on the side drawn at the alarm, the second is due at tick 21600 and waits while the first lives, Anvil's health at arrival is its base health × (n + 1) / 2 × living heroes and its pause 120, 100, 80, 60, 60 ticks at cycles 1 to 5, regular enemies spawn at half rate while it lives, Pulse never moves it, and the same seed, heroes and input commands give the same state hash with a boss fight in the run.
- **SC-002**: Unit tests show, for Charge and Slam at cycles 1 to 5, the area and warning time of FR-003, the fairness bound of FR-004 met, and Brick, placed at the area's center (a lane's midpoint) at the warning's start, standing 18 ticks and then walking straight out at full input, outside the area at the land tick; a hero square overlapping the area by one unit at the land tick loses 120 (75 as Brick) and one just outside loses none; a regular enemy inside is defeated; and a unit test over the manifest colors shows none in the red band of FR-004 except the danger red and the hurt tint.
- **SC-003**: Unit tests show that picking up a chest gives every living hero an offer with `offerSource` `'chest'`, the ready fusion card first for a hero with Bolt at level 8 and Tight Spring, drawn before owed level-up offers, taken only through an input command's choice, and auto-picked when Breather alone with auto-pick on.
- **SC-004**: Web QA at 1280×720 with the keyboard, as Dash with `?debug=1&seed=1&boss=anvil` (Bolt alone cannot defeat Anvil quickly), stepping the run and taking no Thick Plating card, takes screenshots of the banner with the edge pulse (`bossHud.banner` set), the edge arrow (`bossHud.arrow` set while Anvil is out of view), the health bar, a Charge and a Slam warning each half filled (`warnings` matching the drawn contour) and each impact; with the hero held inside one area, its health drops by at least 120 at that warning's `land` tick, and held outside the next area, it drops by less than 120 at its `land` tick (contact damage aside). Then, with `?debug=1&seed=1&boss=anvil&build=bolt:8,tightSpring:5` (taking a card other than the fusion card at any level-up before the chest), Anvil is defeated, walking onto the chest shows the "Boss chest!" offer with Rivetstorm's fusion card first (`offerSource` `'chest'`), and after giving up the results show "Bosses defeated 1"; no console error.
- **SC-005**: Web QA at 390×844 by touch repeats SC-004's first run (warnings, impacts, health inside and outside, Brick losing 75) as Brick, and at 1280×720, 390×844, 844×390 and 640×280 `bossHud.bar.rect` lies inside the screen and overlaps neither `bossHud.timer` nor `bossHud.pauseButton`; spec 012's frame rate measure (SC-005) with `&boss=anvil` added, stepped on until `warnings` is not empty before the 10 s recording, still gives a median interval of at most 18 ms and none above 50 ms.
- **SC-006**: The full lab's report shows the boss table for each hero with FR-007 (a) and (b) met, the CI lab tests check (a) on their seeds and pass, and the implementing PR pastes the tables before and after.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec; they are repeated below with the other defaults.
- Anvil's numbers are original starting values chosen so the issue's descriptions hold against today's code: body half side 30 against Slab's 22 (the art's body is about 60 units wide in its 88-unit frame), speed 1.0 between Slab's 0.6 and Cube's 1.2 and half Brick's 2, contact damage 3 per tick against Slab's 2, hits of 120 (a fifth of Dash's 600 maximum health). Only the base health (600) and its growth are tuned by the lab.
- Each hit is reduced by the hero's contact damage share (Brick's armor 0.625 and Thick Plating), so Brick, the slowest hero, also takes the least (75); invulnerable test mode takes no hit damage.
- The fairness rule measures the walk out from the area's center by the shortest way at Brick's normal speed (2 units per tick, the same in every direction since input is normalized) with Brick's half diagonal as the worst body reach, plus a 0.3 s reaction margin; with 66 ticks (1.1 s, the issue's value) both Anvil attacks pass with 1 to 18 ticks to spare.
- Anvil attacks only when its target is within 300 units on both axes, so the boss, the lane's far end and the whole circle are inside the area every screen shows; a lane at least 240 long keeps a Charge readable when the hero hugs Anvil.
- Attacks alternate starting with Charge, and only the pause shortens with the cycle; warning times stay the same, so the 0.7 s floor matters from #83 on.
- The spawn side is drawn at the alarm and the boss arrives at that point around the anchor hero at arrival, so the warned edge is the edge it comes from even if the hero moved.
- Regular enemies hit by an attack are defeated outright (20 damage against at most 6 health) and count as enemies defeated, so luring the crowd pays.
- The chest offer is drawn first among owed offers, plays the level-up sound and holds the run like any offer; the chest is a flat shape drawn by code, since #81 brought no chest art.
- The danger red is reserved by a measurable band (hue within 12°, saturation of 50% or more); Pulse's reds and Crosscut's crimson change, Brick's red-orange light (hue about 15°) and the hurt tint stay. The plan picks the new colors.
- The boss bar uses the bosses' magenta so the red keeps meaning "this will hit you"; the banner, edge pulse and arrow use the danger red.
- Lab targets: the 3:00 Anvil in 30 to 60 s median per hero, from the issue; the bot dodges by leaving the area, so the time-to-defeat target also proves the fight is winnable by a simple player.

## Later

Not in this feature; neither built nor tested here.

- From the issue: Streak, Glyph, the cycle of three bosses and attacks in pairs (#83); elite enemies; boss music.
- Shorter warnings at higher cycles (allowed down to the fairness bound and the 0.7 s floor).
- An arrow to an off-screen chest, chest art, a chest sound of its own.
- Co-op boss tuning beyond health growing with the number of players; per-player boss targets in co-op views.
