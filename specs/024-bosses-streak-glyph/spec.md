# Feature Specification: Bosses (part 2): Streak and Glyph, then the three return stronger

**Feature Branch**: `spec/024-bosses-streak-glyph`

**Created**: 2026-12-11

**Status**: Draft

**Input**: GitHub issue #83, "Bosses (part 2): Streak and Glyph, then the three return stronger". The issue body is the source of truth. It builds on the boss system, the warning language, the fairness rule and Anvil of `specs/019-bosses-anvil/` (#82) and draws Streak and Glyph with the art of #126, in the boss atlas since PR #167 (`src/assets/sprites/bosses.png` with `bosses.json`, at one art pixel per world unit): frame `streak` (96×64, Streak facing east, turned about the frame's centre (48, 32), rotated rather than mirrored), frame `glyph` (72×96, Glyph facing south with its floating shards, anchor (37.5, 91) by the cast's rule) and frame `glyph-rune` (21×21, the rune tile). The schedule becomes Anvil at 3:00, Streak at 6:00 and Glyph at 9:00, and from 12:00 the three return in that order every 3 minutes, each round stronger.

## Changes to earlier specs

This feature changes these statements of spec 019 (and the two of specs 013 and 017 in the last bullet); everything else in specs 001 to 023 stays as written.

- **Schedule** (spec 019 FR-001, "in this feature every boss is Anvil"): the n-th boss's kind follows the order Anvil, Streak, Glyph, repeating; its due tick stays n × 10800 (FR-001).
- **Health growth and pauses** (spec 019 FR-002 and FR-003; `ANVIL_HEALTH_GROWTH` 0.5 per cycle in `src/core/balance.ts`): health and the pause before each attack grow by round (three bosses) instead of by cycle; the 3:00 Anvil keeps its 90 health and 120-tick pause, and the 12:00 Anvil keeps the 225 health it has today (FR-001).
- **Anvil from round 2** (spec 019 FR-003, "attacks alternate Charge, Slam"): from round 2 every third attack is Charge and Slam together (FR-006).
- **Warning language** (spec 019 FR-004): a third shape, the path, joins the circle and the lane; a burning path is a new danger drawn in the danger red; each boss has its own warning and impact sounds (FR-003, FR-006).
- **Sound** (spec 019's 14 sound keys): four new keys bring the count to 18 (FR-006).
- **Balance lab** (spec 019 FR-007): the bot also leaves burning paths, and the boss table covers the 6:00 Streak and the 9:00 Glyph with targets of their own (FR-008).
- **Test mode** (spec 019 FR-008, `?boss=anvil`): `?boss=` also takes `streak` and `glyph` and an optional round; the snapshot gains the round, the path, burning paths and rune tiles (FR-007).
- **Effects and drawn characters** (spec 017 FR-005 and FR-007, spec 013's debug contract): Streak's afterimages are trails within the caps, `effects.started` gains `streakDash`, and `drawn().characters` gains `angle` (FR-003, FR-007).

## Clarifications

### Session 2026-12-11

- Q: The 6:00 Streak flies in within seconds; which (c) window should its median fight meet? → A: 12 to 60 s for the 6:00 Streak (a fast boss), 20 to 60 s kept for the 9:00 Glyph; base health Streak 75 and Glyph 160 (owner default recorded on issue #83 in slice 4).
- Q: How do health and pauses grow, by boss (cycle) or by round? → A: By round r = ⌈n / 3⌉ for the n-th boss: health at arrival is the kind's base health × (1 + 1.5 × (r − 1)) × living heroes (the 12:00 Anvil keeps today's 225 with one hero) and the pause is 120 ticks in round 1, 20 fewer per later round, never under 60 (FR-001). (auto-answered by agent)
- Q: Which attacks come in pairs, and from when? → A: From round 2, Anvil's and Glyph's attacks repeat A, B, then A and B together (Charge, Slam, Charge with Slam; Runes, Beam, Runes with Beam); a pair's warnings start and land on the same tick. Streak never pairs, since its path already has three segments (FR-006). (auto-answered by agent)
- Q: What is the shape of Streak's path, and how long do the warning, the dash and the burn last? → A: Three lanes of half width 24: the first from Streak's centre through the target's position to 80 units beyond it, then 160 units turned 90° to one side, then 160 units onward in the first direction, the side alternating each path; the warning lasts 60 ticks (1.0 s, fairness needs 45), the dash 30 ticks, and the path burns for the 150 ticks after the land tick (the dash plus 2 s) (FR-003). (auto-answered by agent)
- Q: What are the sizes of Glyph's circles and beam, and how long are their warnings? → A: Runes: four circles of radius 56, one on the target and three centred 150 units from it at 60°, 180° and 300° from the direction Glyph faces the target, leaving gaps of 38 units and more; Beam: a lane of half width 24 from Glyph's centre through the target to twice that distance and at least 240 long; both warnings last 66 ticks (fairness needs 61 and 45) (FR-005). (auto-answered by agent)
- Q: How do Streak and Glyph move? → A: Streak flies at 2.4 units per tick (Dash 3, Brick 2) to keep its centre 160 to 200 units from its target and circles it clockwise inside that band; Glyph floats at 1.2 units per tick to keep 200 to 260 units away and stands inside that band, so every hero can close in on it; Glyph has no contact damage (FR-002, FR-004). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Streak marks a path and dashes (Priority: P1)

At 5:55 a red "BOSS · STREAK" banner shows and an alarm sounds; at 6:00 a sharp orange shard arrives and circles the hero at a distance, never quite still. It stops, points at the hero and a dashed red path appears segment by segment: a first line through where the hero stands, a turn to the side and a last line onward, a zigzag. A fill runs along it from Streak; the player steps sideways out of the first line, into the space between the lines. The fill reaches the far end, Streak streaks along the whole path in half a second leaving afterimages, and the path burns for two seconds, defeating the Cubes that wander into it while the hero waits beside it.

**Why this priority**: it is the first new boss of the issue and the new kind of warning, a path with a burning aftermath.

**Independent Test**: unit tests for the path's geometry, its fairness, the hit and the burn; Web QA plays `?debug=1&seed=1&boss=streak` at desktop and phone sizes with the same screenshots as spec 019's Anvil.

**Acceptance Scenarios**:

1. **Given** a Streak path warning, **When** its geometry is checked, **Then** its first segment runs from Streak's centre through the target's position at the warning's start to 80 units beyond it, the second runs 160 units at 90° to the side, the third 160 units in the first direction, and the next path turns to the other side (unit test).
2. **Given** a hero whose body overlaps the path at the land tick, **When** the warning lands, **Then** the hero loses 120 health times its contact damage share; **Given** a hero beside it, **Then** it loses none from the hit, and **When** it then walks across the burning path, **Then** it loses 2 health times its share for each tick it overlaps it (unit tests; Web QA once inside and once outside).
3. **Given** a path's land tick, **When** the run advances, **Then** Streak's centre moves along the three segments and reaches the far end 30 ticks later, the path burns until 150 ticks after the land tick, and a regular enemy overlapping it while it burns is defeated (unit test; Web QA screenshot of the afterimages and of the burning path).

---

### User Story 2 - Glyph's runes and beam (Priority: P1)

At 9:00 a violet prism with one eye floats in, four rune tiles circling it. It keeps its distance and never touches the hero, so the player has to close in for the weapons to reach it. Glyph throws its four runes: four dashed red circles appear, one under the hero and three around it with gaps between them; the player slips into a gap before they fill and explode. Next its eye glows and a dashed red lane runs from Glyph through the hero; when the fill reaches the end a beam fires along it, and the player has already stepped aside.

**Why this priority**: the second new boss, with the issue's two attacks.

**Independent Test**: unit tests for both areas, their fairness, Glyph's distance keeping and its lack of contact damage; Web QA plays `?debug=1&seed=1&boss=glyph`.

**Acceptance Scenarios**:

1. **Given** a Runes warning aimed at a target, **When** its areas are checked, **Then** there are four circles of radius 56, one centred on the target's position and three centred 150 units from it at 60°, 180° and 300° from the direction from Glyph to the target; **Given** a Beam warning, **Then** it is a lane of half width 24 from Glyph's centre through the target's position, twice that distance long and at least 240 (unit tests; Web QA screenshots half filled).
2. **Given** Glyph living and a hero whose body overlaps Glyph's, **When** ticks pass, **Then** the hero loses no health from Glyph's body, and Glyph moves away from its target while nearer than 200 units, toward it while farther than 260 and stands between (unit test).
3. **Given** a hero inside one Runes circle at the land tick, **When** it lands, **Then** the hero loses 120 times its share once, even if it overlaps two circles; outside every circle it loses none from the attack (unit tests; Web QA once inside and once outside).

---

### User Story 3 - The three return stronger (Priority: P2)

At 12:00 Anvil comes back, tougher and quicker to attack; later its Charge lane and Slam circle show together, and Glyph's runes and beam show together, and each time there is a place the slow Brick can reach in time.

**Why this priority**: the issue's long-run peak; the first round is playable without it.

**Independent Test**: unit tests for the schedule, health, pauses, pairs and their fairness; Web QA with `?boss=glyph:2` and `?boss=anvil:2`.

**Acceptance Scenarios**:

1. **Given** a run, **When** bosses arrive, **Then** the kinds go Anvil, Streak, Glyph, Anvil, Streak, Glyph, … at 3:00, 6:00, 9:00, 12:00, …, each boss's health at arrival is its base health × (1 + 1.5 × (r − 1)) × living heroes and its pause 120, 100, 80, 60, 60 ticks in rounds 1 to 5 (unit test).
2. **Given** Anvil or Glyph in round 2 or later, **When** it attacks three times, **Then** the third attack shows both of its attacks' areas with the same start and land ticks (unit test; Web QA screenshot of both pairs).
3. **Given** every attack and pair at rounds 1 to 5, **When** its warning time and areas are checked, **Then** each meets spec 019's fairness bound, and Brick placed at the centre of any of its areas when the warning starts, standing 18 ticks and then walking straight at full input in the direction the test gives, is outside every area of that attack or pair at the land tick (unit tests).

---

### User Story 4 - The lab measures all three (Priority: P3)

The balance lab's report shows, per hero, how long the 3:00 Anvil, the 6:00 Streak and the 9:00 Glyph take to defeat, so tuning keeps each a fight worth having.

**Why this priority**: the issue asks for the table; play works without it.

**Independent Test**: run `pnpm balance` and compare with FR-008.

**Acceptance Scenarios**:

1. **Given** the full lab, **When** it prints the report, **Then** each hero's boss table shows the median times to defeat the 3:00 Anvil (30 to 60 s), the 6:00 Streak (12 to 60 s) and the 9:00 Glyph (20 to 60 s), and spec 008's band still holds.

---

### Edge Cases

- Streak is defeated during its dash or while its path burns: its warnings and burning path vanish with it, as spec 019 removes a defeated boss's warnings (FR-003).
- A boss is due while the previous one lives: it waits, as in spec 019, so a slow Streak fight delays Glyph.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Schedule and rounds**: the n-th boss of a run MUST be due at n × 3:00 (tick n × 10800) as in spec 019, of kind Anvil, Streak, Glyph for n mod 3 = 1, 2, 0, in round r = ⌈n / 3⌉ (round 1 is the 3:00, 6:00 and 9:00 bosses). Its health at arrival MUST be its kind's base health × (1 + 1.5 × (r − 1)) × the number of living heroes (base health: Anvil 90 as on main, Streak 75, Glyph 160, the last two tuned by FR-008), and the pause before each of its attacks 120 ticks in round 1, 20 fewer in each later round and never under 60, counted from the end of the previous attack as in spec 019. Warning times never change with the round. The alarm, banner ("BOSS · STREAK", "BOSS · GLYPH"), edge pulse, edge arrow, health bar (names "STREAK", "GLYPH"), halved spawn rate, chest and results count of spec 019 apply to every kind unchanged.
- **FR-002**: **Streak**: Streak's body MUST be a square of half side 24, drawn from frame `streak` under the visual key `boss.streak`, rotated about the frame's centre toward its movement (toward its first segment while it warns), never mirrored. While it walks it flies at 2.4 units per tick toward the point that keeps its centre 160 to 200 units from its target (the nearest living hero, chosen each tick as Anvil's is), circling the target clockwise while inside that band, so it is seldom still; its contact damage is 2 per tick, taken as enemy contact damage is, and it stops against a hero's body as enemies do except during its dash. Pushes, the crowd and enemy collision passes never move it, as with Anvil.
- **FR-003**: **Streak's Path**: after its pause, at the first tick its target lies within 300 units of its centre on both axes (as Anvil's attacks), Streak MUST lock a path of three lanes of half width 24: the first from Streak's centre through the target's position to 80 units beyond it, the second 160 units long at 90° to one side, the third 160 units long in the first lane's direction, joined end to end; the side alternates with each path of that Streak, starting clockwise (screen right of the first lane's direction). Its warning lasts 60 ticks (1.0 s; fairness needs ⌈(24 + 29) / 2⌉ + 18 = 45): the whole path is locked at the start and its three dashed segments appear one after the other at ticks 0, 6 and 12 of the warning, while the fill runs along the path from Streak's end and reaches the far end at the land tick. At the land tick the path hits as one attack (spec 019's hit of 120 health reduced by the contact damage share, regular enemies inside losing 20); then Streak dashes along the three segments in 30 ticks, its centre reaching the far end at the strike's end, with afterimages along the way, and the whole path burns from the tick after the land tick until 150 ticks after it: each tick it burns, every living hero whose body overlaps it loses 2 health times its contact damage share (nothing in invulnerable mode) and every regular enemy overlapping it loses 2 health. The burning path is drawn in the danger red; the afterimages in Streak's orange, outside the red band of spec 019 FR-004, as trails within spec 017's effect caps. The next path lands at least 150 ticks after the previous one (the 30-tick dash, a pause of at least 60 ticks and a 60-tick warning), when the previous one burns its last tick, so at most one burning path exists per Streak. A defeated Streak's warnings and burning path disappear at once.
- **FR-004**: **Glyph**: Glyph's body MUST be a square of half side 26, drawn from frame `glyph` under the visual key `boss.glyph` with anchor (37.5, 91), floating (a view-only bob, never mirrored), with four rune tiles (frame `glyph-rune`, visual key `boss.glyphRune`) circling it while they are not thrown. While it walks it floats at 1.2 units per tick away from its target when its centre is nearer than 200 units, toward it when farther than 260, and stands still between; its target is the nearest living hero, except that it keeps its current target while that hero lives unless another living hero is nearer by more than 40 units (so in co-op it does not jitter between two heroes); it has no contact damage, so it never hurts a hero by touch, and it does not stop against a hero's body. Pushes, the crowd and enemy collision passes never move it.
- **FR-005**: **Runes and Beam**: Glyph's attacks start under the same conditions as Streak's and alternate Runes, Beam, starting with Runes; θ is the direction from Glyph's centre to the target's position at the warning's start. **Runes**: four circles of radius 56, one centred on the target's position and three centred 150 units from it at θ + 60°, θ + 180° and θ + 300°; the rune tiles fly from Glyph to the four centres during the warning, the circles explode at the land tick and the tiles return to Glyph during the strike of 20 ticks. **Beam**: a lane of half width 24 from Glyph's centre along θ, twice the distance to the target and at least 240 long; Glyph's eye glows during the warning and the beam fires along the lane for the 20-tick strike, hitting only at the land tick. Both warnings last 66 ticks (fairness needs 61 for Runes and 45 for Beam), and Glyph stands still during warning and strike.
- **FR-006**: **Pairs, warning language, fairness and sounds**: from round 2, Anvil's and Glyph's attacks MUST repeat in the order A, B, then A and B together (Anvil: Charge, Slam, Charge with Slam; Glyph: Runes, Beam, Runes with Beam); a pair's areas are locked on the same tick, both warnings last 66 ticks and land on the same tick, and after Anvil's pair lands it rushes along the lane as after a Charge. Streak never pairs. Every area (circle, lane, path) follows spec 019 FR-004's warning language and danger red and its fairness bound at every round, and for every attack and pair a safe spot exists: Brick placed at the centre of any of its areas (a lane's or segment's midpoint, a circle's centre) when the warning starts, standing 18 ticks and then walking straight at full input in a direction given per area, is outside every area of that attack or pair at the land tick. **Hit rule**: a hero takes an attack's damage at most once per attack however many of its areas (circles, segments) it overlaps at the land tick; in a pair each of the two attacks hits on its own. Streak and Glyph each MUST have their own warning sound (rising over the warning time) and impact sound, played once per attack or pair: four new sound keys, `sound.streakWarn`, `sound.streakImpact`, `sound.glyphWarn`, `sound.glyphImpact` (18 keys in all), while Anvil keeps `sound.attackWarn` and `sound.attackImpact`; impacts flash and shake the camera within Reduce effects as in spec 019.
- **FR-007**: **Multiplayer-ready core and test mode**: each boss's kind and round, Streak's path side, the locked path (four points and half width), the burning paths (points, half width and end tick) and the pair state MUST be plain serializable data in the run state and its hash, with only deterministic math in `src/core/` (angles in `trig.ts` turn units: 90° is 1260, 60° is 840); the warning and impact events carry the boss's kind so the view picks the sounds, and the same seed, heroes and input commands give the same state hash on every supported browser. With `?debug=1`, `?boss=<kind>` for `anvil`, `streak` or `glyph`, optionally followed by `:<round>` (a whole number 1 to 9), MUST make the first boss of every run in the page load that kind in that round (round 1 without it), due at 0:10 (tick 600, alarm from tick 300), later bosses keeping the schedule; other values are ignored. `snapshot().run.bosses[i]` and `bossNext` gain `round`; a boss's `attack` is one of `'charge'`, `'slam'`, `'charge+slam'`, `'path'`, `'runes'`, `'beam'`, `'runes+beam'`; `warnings` gain the shape `'path'` with `points` (the four points from start to far end) and `halfWidth`, and attack `'path'`, `'runes'` or `'beam'`; `run.burns` lists burning paths (`{ boss, points, halfWidth, end }`); `drawn().characters` lists `boss.streak` (with its rotation in degrees as `angle`) and `boss.glyph`, `drawn().runes` counts the rune tiles drawn, `effects.started` gains `streakDash` (afterimage trails started), and `sound` counts the 18 keys.
- **FR-008**: **Balance lab and README**: the standard bot MUST leave burning paths as it leaves warning areas (sideways out of a segment by the shortest way), before its other rules. The boss table MUST show per hero the median time from arrival to defeat of the 3:00 Anvil, the 6:00 Streak and the 9:00 Glyph (over runs whose hero lives at that arrival, an undefeated boss counting as longer than 60 s), and median damage from attack hits and burns per run. Targets: (a) spec 019's 30 to 60 s for the 3:00 Anvil still holds; (c) each hero's median time to defeat the 6:00 Streak lies between 12 and 60 s (Streak is a fast boss: it flies in within seconds and has no walk-in floor) and to defeat the 9:00 Glyph between 20 and 60 s; (b) spec 008's band and spec 009 FR-008's targets still hold. Tuning MAY change only Streak's and Glyph's base health; if (a), (b) and (c) cannot all hold that way, the implementer escalates to the Coordinator with the report. The implementing PR pastes the per-hero table, the boss table and the damage bench before and after. The last slice's PR brings `README.md` up to date (Streak, Glyph, the return rounds, the Roadmap moving this feature to Done).

### Key Entities

- **Round**: three consecutive bosses, Anvil, Streak and Glyph; the round sets health growth, the pause and whether pairs happen.
- **Path**: Streak's locked area, three joined lanes with their start and land ticks, drawn segment by segment.
- **Burning path**: a landed path that hurts heroes and regular enemies touching it until its end tick.
- **Pair**: two attacks of one boss warned and landing together, from round 2.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests show the kinds Anvil, Streak, Glyph, Anvil at ticks 10800, 21600, 32400 and 43200, health at arrival of base × (1 + 1.5 × (r − 1)) × living heroes (the 12:00 Anvil at 225 with one hero), pauses of 120, 100, 80, 60, 60 ticks in rounds 1 to 5, Glyph never taking health from a hero by touch and moving away from its target inside 200 units, toward it beyond 260 and standing between, Streak's walking step moving it toward the 160 to 200 band and circling clockwise inside it, and the same seed, heroes and input commands giving the same state hash with a Streak and a Glyph fight in the run.
- **SC-002**: Unit tests show, for Path, Runes, Beam and both pairs at rounds 1 to 5, the areas and warning times of FR-003, FR-005 and FR-006, the fairness bound met, and Brick, placed at the centre of each area and walking out as FR-006 says, outside every area of that attack or pair at the land tick; a hero overlapping the area by one unit at the land tick loses 120 (75 as Brick) once, one just outside loses none; a hero on a burning path loses 2 times its share per tick until the end tick and a regular enemy on it is defeated; Streak reaches the path's far end 30 ticks after the land tick.
- **SC-003**: Web QA at 1280×720 with the keyboard, as Dash with `?debug=1&seed=1&boss=streak` and then `?debug=1&seed=1&boss=glyph`, stepping the run, takes for each boss the screenshots of spec 019 SC-004 (banner "BOSS · STREAK" or "BOSS · GLYPH" with the edge pulse, edge arrow, health bar named "STREAK" or "GLYPH") plus each warning half filled (`warnings` matching the drawn contour: a path, four circles, a lane), each impact, Streak's afterimages (`effects.started.streakDash` grown) and its burning path (`run.burns` not empty), and Glyph with four rune tiles (`drawn().runes` 4 while walking); with the hero held inside one area its health drops by at least 120 at that `land` tick, and held outside the next it drops by less than 120 (contact damage aside); `sound` shows `sound.streakWarn`, `sound.streakImpact`, `sound.glyphWarn` and `sound.glyphImpact` started at least once; no console error.
- **SC-004**: Web QA at 390×844 by touch repeats SC-003's warnings, impacts and health inside and outside as Brick (losing 75), and at 1280×720, 390×844, 844×390 and 640×280 `bossHud.bar.rect` with "STREAK" and with "GLYPH" lies inside the screen and overlaps neither `bossHud.timer` nor `bossHud.pauseButton`.
- **SC-005**: Web QA with `?debug=1&seed=1&boss=glyph:2` and `?debug=1&seed=1&boss=anvil:2` steps to each boss's third attack and screenshots the pair (`warnings` holding both attacks' areas with one `start` and one `land`), with the hero walked into a gap losing less than 120 at the `land` tick; spec 012's frame rate measure (SC-005) run with `&boss=streak` added and without `build=` (so Streak lives to attack), stepped until the snapshot shows 100 enemies and `warnings` is not empty before the 10 s recording, still gives a median interval of at most 18 ms and none above 50 ms.
- **SC-006**: The full lab's report shows the boss table for each hero with FR-008 (a), (b) and (c) met, spec 019's CI lab tests still pass, and the implementing PR pastes the tables before and after.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec; the other defaults follow.
- Numbers come from main (b777c08): 60 ticks per second, Brick's speed 2 and half side 20 (half diagonal 29), Dash's speed 3 and 600 health, Chip's half side 10 and speed 3.3, Anvil's half side 30, base health 90 and 120 to 60 tick pauses, the 66-tick warnings, 20-tick strikes, 120 hit damage and 20 enemy damage, the target square of half side 300, `trig.ts`'s 5040 turn units, the boss frames of PR #167.
- Health grows by round so all three bosses of a round share a step: 1.5 per round keeps today's 12:00 Anvil (cycle 4 at 0.5 per cycle) at 225. Round 2's pause is 100 ticks where today's 12:00 Anvil has 60: the round, not the boss count, now sets the pace.
- Streak is "a bigger and meaner relative of Chip": half side 24 (Chip 10, the art's body is 50 units tall), speed 2.4 (faster than Brick's 2, close to Orbit's 2.5 and slower than Dash's 3, so it outpaces the slow heroes but turns to circle and stops to attack, and every hero reaches it at times), little health (base 60 against Anvil's 90). It hovers 160 to 200 units out, inside Bolt's reach and the view.
- The path fits in the target square: its far end lies 240 units along and 160 across from the target, under 300 on both axes in any direction (√(240² + 160²) ≈ 288), and with Streak within 300 the whole path is in view. With 90° turns the hero leaving the first lane sideways stays 80 units from the second lane's centre line, so "between the lines" is safe.
- The path hits once at the land tick like every warning; the burn then punishes crossing it (2 per tick, Slab's contact damage), and regular enemies die in it within 3 ticks (their health is at most 6). The whole path burns at once from the land tick, so what is drawn burning is what hurts.
- Glyph's distance (200 to 260) is outside the melee reach and inside the target square; its speed 1.2 is below every hero's, so any hero can close in. Its base health (160 after tuning) is above Anvil's because it arrives at 9:00 against stronger builds; the lab tunes it.
- The Runes circles leave gaps of 150 − 2 × 56 = 38 units between the centre circle and each outer circle and about 148 between outer circles; the gaps at θ ± 120° lead away from the beam, so the same layout works alone and in the pair.
- Pairs use the longer of the two warning times (66 ticks), and the pair's union passes the walk-out test: Anvil's pair needs 93 units to leave the Slam circle sideways and Brick walks 96 in the 48 ticks after the reaction margin.
- `?boss=<kind>:<round>` exists so Web QA reaches pairs at 0:10 instead of stepping to 12:00; the boss counts as round `<round>` while the schedule's n stays 1.
- Each boss's warning and impact sound is distinct (synthesized, original); a pair plays one warning and one impact. Burning has no sound of its own.

## Later

Not in this feature; neither built nor tested here.

- From the issue: elite enemies (#46's elite chests), boss music, a final boss.
- Streak attacks in pairs (two paths at once), shorter warnings in later rounds, a burning sound.
- Lab measures and tuning of the return rounds (the lab plays to 10:00 by default).
- An arrow to an off-screen chest, co-op tuning beyond health per living hero.
