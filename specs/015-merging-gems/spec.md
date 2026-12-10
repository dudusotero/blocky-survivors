# Feature Specification: Merging gems

**Feature Branch**: `015-merging-gems`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #89, "Merging gems: gems left on the ground join into bigger ones and no experience is lost". The issue body is the source of truth. It builds on the experience gems, levels and `GEM_CAP` of `specs/002-xp-levels/` (issue #2), Orbit's experience passive of `specs/003-heroes/` (issue #3), Fast Learner of `specs/009-build-slots/` (issue #43), the balance lab of `specs/008-balance-lab/` (issue #44) and the frame-rate check of `specs/012-new-weapons-2/` (SC-005). Owner request (2026-12-09), approved from a concept prototype: gems that wait on the ground for a while join into one bigger gem worth all of them, and the gem cap never deletes experience.

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 014 stays as written.

- **The cap removes the oldest gem** (spec 002, FR-001, the clarification on uncollected gems, the edge case "Many gems are left uncollected" and the assumption "Gems never expire; … the oldest gem disappears with its experience"): at `GEM_CAP` (200) a drop now merges two gems into one first (FR-004), so no gem and no experience is ever removed; the field still never holds more than 200 gems.
- **Every gem is worth the same** (spec 002, FR-001 "worth a fixed amount of experience", Key Entities Experience gem, assumption "Every Cube drops one gem and all gems are worth the same"): a gem now holds a value, the number of dropped gems it stands for (1 when an enemy drops it), and gives its value times one gem's experience (FR-001, FR-005). Spec 002's Later item "Gems of different values, gems merging" is delivered; the magnet pickup stays under Later.
- **Gem look** (spec 002, FR-001 "a small green square drawn with the visual key `pickup.xp`"): `pickup.xp` stays the small gem (value 1); two new visual keys draw medium and large gems (FR-006).
- **Test mode** (spec 002, FR-008 and its debug API contract; the repo guide's `snapshot()` description): `snapshot().run.gems` stays the number of gems on the field; `snapshot().run` gains `gemList` (each gem's id, position, value, waiting time and whether it flies) and `merges` (the merges of the last step) (FR-007). `?invulnerable=1` still stops heroes from collecting gems, but gems still wait and merge (FR-002).
- **Run state and state hash** (spec 002, FR-008): each gem also holds its value and waiting time, and the run state holds the last step's merges, all part of the state hash, so hash values of a given seed and input differ from their values before this feature (this matters only to tests that pin hash values, never between browsers).

## Clarifications

### Session 2026-12-09

- Q: What exact wait, distance and cadence replace the issue's "about 5 seconds", "about 40 units" and "twice a second"? → A: A gem is ripe after waiting 300 ticks (5 s), ripe gems merge within 40 units centre to centre (inclusive), and the merge pass runs on every tick whose count after the step is a multiple of 30 (FR-002, FR-003). (auto-answered by agent)
- Q: What does a drop at the cap do when fewer than two gems wait? → A: The rule in FR-004; it needs 199 flying gems at once, so only a unit test covers it. (auto-answered by agent)
- Q: Does a gem's waiting time start again when it flies, and do gems still merge with `?invulnerable=1`? → A: Waiting time counts consecutive ticks spent waiting and starts again at 0 when a gem starts flying; with `?invulnerable=1` heroes collect nothing but gems still wait and merge, which is what Web QA uses to pile them up (FR-002). (auto-answered by agent)
- Q: Does collecting a gem of value v record one pickup event or v? → A: One `gem` event per collected gem, so one pickup sound; the experience is one gem's share added v times so it is bit-exact with v single gems (FR-005). (auto-answered by agent)
- Q: How does `snapshot()` show gem values without breaking scripts that read `gems` as a count? → A: `gems` stays the count; `gemList` (id, x, y, value, waited, flying) and `merges` (id, x, y, into of the last step) are added beside it (FR-007). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Gems left behind join into bigger ones (Priority: P1)

The hero fights in a crowd and leaves gems on the ground. After a few seconds, gems lying close together slide into the oldest of them, which gives a short pulse and grows: a cluster of small green gems becomes one medium gem, and a field of kills becomes a few large gems. The player sees at a glance where the experience is and how much each gem is worth, and the field holds far fewer objects.

**Why this priority**: it is the visible half of the request and what keeps the field readable and light in long runs.

**Independent Test**: in test mode with `?invulnerable=1` (heroes collect nothing) and a build that kills many enemies near the hero, step the run for two minutes and look at the snapshot and a screenshot: medium and large gems lie on the field, and their values add up to the kills.

**Acceptance Scenarios**:

1. **Given** gems that have waited on the ground (not flying to a hero) for 300 ticks (5 s) within 40 units of each other, **When** the next merge pass runs (every 30 ticks), **Then** the oldest of them (lowest id) keeps its place and id and takes their values, the others disappear, and the step's `merges` lists each absorbed gem with the id it joined.
2. **Given** a gem that flies to a hero, **When** a merge pass runs, **Then** it never merges and its value is unchanged.
3. **Given** gems of value 1, 2 to 9 and 10 or more on the field, **When** they are drawn, **Then** they appear as small, medium and large gems, each bigger and brighter than the one before, at 1280×720 and at 390×844.

---

### User Story 2 - No experience is ever lost (Priority: P1)

In a long run the player leaves hundreds of kills' worth of gems behind. Nothing vanishes: when the field is full, gems join instead of disappearing, and the hero who later walks over a large gem gains exactly the experience of all the gems it stands for, with every level it crosses owing an offer as today.

**Why this priority**: it is the owner's reason for the issue; today up to about a fifth of a long run's gems vanish at the cap.

**Independent Test**: unit tests fill the field past `GEM_CAP` and compare the experience of collecting a merged gem with collecting its gems one by one.

**Acceptance Scenarios**:

1. **Given** a field holding `GEM_CAP` (200) gems, **When** an enemy is defeated, **Then** two gems merge into one (FR-004) and the new gem appears where the enemy died; the field holds 200 gems and the sum of gem values on the field, plus the values collected, still equals the kills of the run.
2. **Given** a hero collecting a gem of value v, **When** it is collected, **Then** the player's experience, level and owed offers are exactly those of collecting v gems of value 1 one after another in that tick, for every hero (Orbit's passive included) and every Fast Learner level.

---

### User Story 3 - Same merges on every browser (Priority: P2)

Merging is a core rule: the same seed, heroes and inputs merge the same gems on the same tick, so a run stays reproducible and every co-op browser sees the same field.

**Why this priority**: required by the deterministic, multiplayer-ready core (constitution III); the player does not notice it directly.

**Independent Test**: a unit test plays the same seed and commands twice and compares state hashes; a merge pass depends on nothing but the run state.

**Acceptance Scenarios**:

1. **Given** the same seed, heroes and input commands, **When** two runs are played, **Then** they have the same gems, values, merges and state hash at every tick (unit test).

---

### Edge Cases

- A hero walks over a large gem: it is collected like any gem and may cross several levels at once; the offers come one after another, as spec 002 already handles.
- New gems drop next to a large gem: they wait their own 300 ticks and then join it at the next merge pass, so a large gem keeps growing where the fighting stays.
- A gem starts flying to a hero while it could merge: flying gems never merge; it reaches the hero with its own value.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Value**: every gem MUST hold a value, a whole number of dropped gems it stands for; a gem dropped by a defeated enemy has value 1, and the value only grows by merging (FR-003, FR-004). Each defeated enemy still drops exactly one gem of value 1 where it died.
- **FR-002**: **Waiting time**: every gem MUST hold its waiting time in ticks: 0 when dropped, raised by 1 in every tick the gem spends waiting (not flying to a hero) and set back to 0 when it starts flying. A gem is ripe when its waiting time is at least `GEM_REST_TICKS` = 300 (5 s at 60 ticks per second). With `?invulnerable=1` heroes still collect nothing, but gems still wait, ripen and merge.
- **FR-003**: **Merging**: the core MUST run a merge pass in every tick after which the run's tick count is a multiple of `MERGE_INTERVAL` = 30 (twice a second), after the gems' movement and pickup of that tick. The pass takes the ripe gems in id order; each ripe gem not yet absorbed in this pass absorbs every ripe gem with a higher id, not yet absorbed, whose centre lies within `MERGE_RADIUS` = 40 units of its centre (distance at most 40, compared on squared distances). The absorbing gem keeps its id, position and waiting time and adds the absorbed gems' values to its own; absorbed gems are removed. Flying gems never merge.
- **FR-004**: **The cap never deletes experience**: `GEM_CAP` stays 200. When a defeated enemy would drop a gem while 200 gems are on the field, the core MUST first merge two gems: if at least two gems wait, the oldest waiting gem (lowest id) merges into the waiting gem nearest to it (smallest centre distance, ties to the lowest id), which keeps its id, position and waiting time; if fewer than two gems wait (practically never: it needs 199 gems flying at once; only a unit test covers it), the second-oldest gem on the field merges into the oldest, whether they wait or fly, and a flying oldest gem carries the sum to its hero. Then the new gem drops. The field never holds more than 200 gems, and the sum of the values on the field plus the values collected always equals the run's kills.
- **FR-005**: **Collecting a gem of value v**: a hero who collects a gem MUST gain one gem's experience for that player (`xpPerGem`: Orbit's passive and Fast Learner as today) v times, one after another, each crossing raising the level, owing one offer and recording `levelUp` as today, so the result is exactly that of collecting v gems of value 1 in that tick. Pickup radius, flight and the collection distance stay as today for every size. One `gem` event is recorded per collected gem, whatever its value.
- **FR-006**: **Look**: gems MUST be drawn through the asset manifest's visual keys as flat shapes, with no new art: small for value 1 (`pickup.xp`, today's gem), medium for 2 to 9 (`pickup.xpMedium`) and large for 10 or more (`pickup.xpLarge`), each bigger and brighter than the one before and distinct from enemies, Bolts and the weapons' shapes. When a step merges gems, the view draws each absorbed gem sliding from its last position into the gem it joined and gives that gem a short pulse (each about 0.2 s, view-time only, never delaying the core). The core records each merge of the step, FR-003 and FR-004 alike, as plain data in the run state: the absorbed gem's id and last position and the id it joined, in the order the merges happened, replaced whenever the step's game events are; no rule reads it. A later record of the same step may absorb the gem an earlier record joined; the view follows the records in order to the gem that remains.
- **FR-007**: **Multiplayer-ready state and test mode**: each gem's value and waiting time and the last step's merges MUST be plain serializable data in the run state and in the state hash; merges run in a fixed order (by id) and depend on no screen size, frame rate or view, so the same seed, heroes and input commands give the same gems and the same state hash on every supported browser and every co-op browser merges the same gems on the same tick. In test mode, `snapshot().run` MUST keep `gems` (the number of gems on the field) and add `gemList`, each gem in id order with `id`, `x`, `y`, `value`, `waited` (its waiting time in ticks) and `flying` (true while it flies to a hero), and `merges`, a copy of the last step's merges with `id`, `x`, `y` and `into`.
- **FR-008**: **Bounded work**: a merge pass and a capped drop MUST do work bounded by `GEM_CAP` (at most 200 gems), so the frame-rate check of spec 012 (SC-005), which piles gems up with `?invulnerable=1`, still meets its targets.

### Key Entities

- **Experience gem** (spec 002, extended): id, position, flight target, and now a value (dropped gems it stands for) and a waiting time (ticks spent waiting since it was dropped or last stopped flying).
- **Merge record**: one per absorbed gem in a step: the absorbed gem's id and last position and the id of the gem it joined; plain data in the run state, for the view only.
- **Merge constants**: `GEM_REST_TICKS` = 300, `MERGE_RADIUS` = 40, `MERGE_INTERVAL` = 30, with `GEM_CAP` = 200 unchanged; core balance constants.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1280×720 with the keyboard, with `?debug=1&seed=1&invulnerable=1&build=pulse:8,swath:8` and Dash, after `step(7200)` (2 minutes; `step(3600)` more, up to twice, if no large gem lies on the field yet): `gemList` holds at least one gem of value 2 to 9 and at least one of value 10 or more, `gems` is at most 200, the sum of `gemList` values equals `kills`, and a screenshot shows small, medium and large gems that are told apart at a glance; the console shows no error.
- **SC-002**: After SC-001, stepping to the next tick count that is a multiple of 30 gives a snapshot whose `merges` is not empty (step again 30 ticks at a time, up to 10 times, until it is): every `id` in it is absent from `gemList`, every `into`, after following the records in order to the gem that remains, is present, and the sum of values still equals `kills`; a short video of the run resumed in real time shows absorbed gems sliding into the gem they join and that gem pulsing.
- **SC-003**: At 390×844 by touch, the same URL and route show the three gem sizes readable on screen in a screenshot taken right after the steps, and the sum of values equal to `kills`; then `resume()` and the joystick for about 30 s show no console error.
- **SC-004**: Unit tests show: ripe gems within 40 units merge into the oldest at a merge pass, which keeps its id and position; unripe and flying gems never merge; a drop at 200 gems merges the oldest waiting gem into its nearest waiting gem (ties to the lowest id), and the rule with fewer than two waiting gems; over a seeded run of several minutes the sum of values on the field plus the values collected equals the kills at every tick, with and without `invulnerable`; collecting a gem of value v gives exactly the experience, level and owed offers of v gems of value 1, for Orbit and with Fast Learner; and the same seed, heroes and input commands give the same state hash.
- **SC-005**: The frame-rate check of spec 012 SC-005 (Chromium 390×844 touch, 4× CPU throttling, its URL, `step(600)` until 100 enemies or 10 minutes, `resume()`, the joystick in a circle for 10 s) still gives a median `requestAnimationFrame` interval of at most 18 ms and none above 50 ms.
- **SC-006**: The PR that implements this feature pastes `pnpm balance`'s per-hero table and damage bench from before and after the change; the full lab's band of spec 008 (FR-004) still holds and the CI balance tests pass. No balance number is expected to change; one is retuned only if that band fails, and then only as spec 008 allows.

## Assumptions

- The issue's "about 5 seconds", "about 40 units" and "twice a second" become exact core constants: `GEM_REST_TICKS` = 300 ticks, `MERGE_RADIUS` = 40 units (centre to centre, inclusive) and a merge pass every `MERGE_INTERVAL` = 30 ticks, on the ticks whose count after the step is a multiple of 30; a pass run every tick would merge the same gems a little sooner at more cost, and a fixed cadence keeps merges easy to see and test.
- Waiting time counts consecutive ticks spent waiting and starts again at 0 when a gem flies; a gem stops flying only when its hero falls (co-op), so in single play a gem that flies is collected and the reset never shows.
- In a merge pass an absorbed gem does not absorb others in the same pass, and the absorbing gem does not move; a gem farther than 40 units from the oldest but close to an absorbed one stays apart until a later pass finds it within 40 units of a ripe gem with a lower id, or forever. This keeps the result independent of chaining order and matches "the oldest of them keeps its place and id".
- The cap rule takes the issue's words: the oldest waiting gem merges into the waiting gem nearest to it, which keeps its place and id (so at the cap the older gem moves into the younger one, the one exception to "the oldest keeps its place"). "Waiting" there means not flying, ripe or not. The rule for fewer than two waiting gems (FR-004) is the simplest deterministic one that still frees a slot without losing value.
- A merged gem gives no extra experience (out of scope in the issue); adding one gem's share v times, rather than multiplying, makes the result bit-exact with collecting v gems one by one, since Fast Learner's share (for example 1.08) is not exact in binary.
- One `gem` event (and so one pickup sound) is recorded per collected gem whatever its value, so a large gem sounds like one pickup and spec 005's sound rules are unchanged.
- Gem sizes and colours are chosen in the plan and the asset manifest (as a guide, small 10 units as today, medium about 16 and large about 22, each a lighter, brighter green); the collection distance keeps using `GEM_HALF` for every size, so a few units of drawing size never change a rule.
- The merge record lives in the run state next to the step's game events and follows the same lifetime, so the view and the snapshot read it the same way and a decision or give-up step leaves it empty; it is part of the state hash only because it is part of the state.
- `snapshot().run.gems` stays a count so existing Web QA scripts keep working; `gemList` and `merges` are added beside it.
- The SC-001 build (`pulse:8,swath:8`) kills many enemies, so many gems pile up near Dash; any hero works, and the step counts are a guide for Web QA, not a rule.
- Balance: experience is no longer lost after the cap (first reached around minute 7:40 to 8:35 in the issue's measurements) and merged experience sits up to 40 units from where it fell, so late-run leveling gets a little faster and the bot's walks change slightly from early in a run; the kill measure covers only the first 5 minutes and the cap share is expected to move little, so no retuning is planned.

## Later

Not in this feature; neither built nor tested here.

- From the issue: a pickup that pulls every gem to the hero (a magnet), extra experience for merged gems, and sprite art for gems.
- Showing a gem's value as a number, more than three sizes, or colours by value range.
- Merging gems that fly to a hero, or a merge radius that changes with the crowd or the run time.
