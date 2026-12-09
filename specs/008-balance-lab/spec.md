# Feature Specification: Balance lab, and Brick and Orbit as strong as Dash

**Feature Branch**: `dudusotero/spec-008-balance-lab`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #42, "Balance lab, and Brick and Orbit as strong as Dash". The issue body is the source of truth. It builds on `specs/001-core-loop/` to `specs/006-collisions/` (issues #1 to #4, #14 and #15). Owner feedback after playing v0.5.0: Dash's Bolt feels very good, Brick and Orbit do not. Brick's Pulse becomes a constant area that hurts every enemy inside it several times per second; Orbit's satellites circle farther out and still hit enemies pressed against Orbit; a headless balance lab, a dev tool that never ships, measures the three heroes with a standard bot so Brick and Orbit are tuned to be about as strong as Dash, and a short version of it runs in CI so later changes cannot quietly break the balance.

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 007 stays as written.

- **Pulse** (spec 003, FR-003, User Story 2 and its acceptance scenario 1, the edge cases "Pulse fires with no Cube within reach" and "A Cube pushed back by Pulse", the assumptions "Pulse fires every two to three seconds" and "the push moves each Cube a short fixed distance", and SC-002's Pulse half): the square shockwave that expands every few seconds becomes a constant square area around Brick that pulses 4 times per second (FR-001), hurting every enemy inside it on each pulse for less damage than the old pulse and pushing it back only a short distance (FR-002). The area is always drawn and flashes on every pulse instead of expanding and fading. Each enemy is still hit at most once per pulse.
- **Pulse push-back** (spec 006, "Pulse push-back"): the push still passes on to the enemies a pushed enemy runs into, as spec 006 says, but it happens on every pulse and is much shorter (FR-002).
- **Satellites** (spec 003, FR-004, User Story 3 and its acceptance scenario 1, and the assumption "a satellite circles Orbit about once per second"; spec 006, "What the Satellites reach"): the satellites circle on a ring more than twice as far from Orbit's centre as before, with a clear gap from Orbit's body, and each satellite is held by a tether from Orbit's centre that hits like the satellite (FR-003), so the first ring of a crowd pressed against Orbit is hit by the tethers and the rings farther out by the satellites. The per-weapon re-hit interval and Orbit's passive keep working as spec 003 says.
- **Weapon upgrades** (spec 003, FR-006): Wide Pulse, Heavy Pulse, Extra Satellite and Swift Orbit keep their names, their weapons and their maximum level, and get new per-level effects tuned with the lab (FR-004); a description that states a number changes with it.
- **Character select text** (spec 003, FR-001): Brick's weapon line no longer says a shockwave; it describes the area (the exact text is in the central text module).
- **Pulse sound and hit sounds** (spec 005, FR-001, FR-002 and FR-003): Pulse no longer records a weapon-fired event and an enemy-hit event per enemy; it records one pulse event per pulse that reaches at least one enemy, played as Pulse's own soft sound, and its hits play no hit sound of their own. The enemy-hit sound of every weapon keeps at least 100 ms between two starts (FR-005).
- **Test mode** (spec 001, FR-008, and the `snapshot()` contracts of specs 001 to 007): `snapshot()` gains each player's weapon summary and the sound start limits (FR-008). The pulse sound key gives `sound.started` an eleventh key, replacing spec 005's "all ten keys" (`specs/005-sound/contracts/debug-api.md`, `specs/005-sound/data-model.md`). State hashes of runs as Brick or Orbit differ from spec 006's for the same seed and inputs; Dash's play and Dash's state hash do not change (FR-004), because the bench arena's setup flags (FR-007) stay out of the hashed state.

## Clarifications

### Session 2026-12-09

- Q: How close is "about as strong as Dash"? → A: Two measures in the full lab with the standard bot and seeded random picks, both directions, so neither hero ends up much stronger either. Kills: each hero's median enemies defeated per minute over the first 5 minutes of each run lies between 80% and 120% of Dash's; it catches a hero much weaker than Dash early in the run and stays clear of the late-game snowball, but it saturates near the spawn ceiling once both heroes survive, so the cap share is what catches a hero that is too strong or weak only later. Time: each hero's share of runs that reach the 10-minute cap lies within 20 percentage points of Dash's, and the standard bot is calibrated so that Dash's share is between 25% and 65%. A median time survived is not used for the band, because each Dash run either dies between minute 2 and 7 or reaches the cap, so a median depends on where the middle seeds fall. Dash's rows do not change at all, because no rule or number Dash uses changes. (auto-answered by agent; revised after review rounds 1 and 2)
- Q: How often does the constant Pulse area hit, and does a hit still push enemies back? → A: 4 pulses per second (one every 15 ticks), each hitting every enemy inside the area once; a surviving enemy is pushed back 8 units per pulse, so 32 units per second, less than half of a Cube's walk (72 units per second): Cubes and Chips still reach Brick's body, Slabs (36 units per second) are almost held off. The rhythm and the push are fixed; only the damage per hit, the area size and the upgrade numbers are tuned with the lab. (auto-answered by agent; revised after review)
- Q: How far out do the satellites circle, and how are enemies hugging Orbit hit? → A: On a ring of 60 units from Orbit's centre (28 today), which leaves a gap of at least 12 units between Orbit's body and every satellite at every angle. A thin tether joins each satellite to Orbit's centre and damages what it passes over like the satellite does, sharing the weapon's re-hit memory, so an enemy pressed against Orbit is swept by every tether once per turn. This keeps the gap the owner asked for and is easy to read on screen. (auto-answered by agent)
- Q: How many seeds and what time cap do the full lab and the CI version use? → A: The full lab plays seeds 1 to 20 per hero with a cap of 10 minutes of run time (the last wave entry applies from minute 9, and in the review's measurements no run alive at minute 10 died later) and finishes within about 15 minutes on a development machine. The CI version checks only the kill measure, on its own few seeds per hero played up to minute 5, plus the damage bench floors; the plan picks those seeds so that the CI balance tests finish in under about 3 minutes on a GitHub runner. Seeds may run in parallel worker threads. (auto-answered by agent; revised after review rounds 1 and 2)
- Q: What does the standard bot treat as "near"? → A: One distance for every hero, measured as the gap between the hero's body edge and the enemy's body edge, so every hero actually flees; the plan picks it (with any reaction delay shared by every hero) to meet Dash's 25% to 65% cap share. Brick's Pulse reaches farther past Brick's body than this gap, so fleeing does not keep enemies out of the area. (auto-answered by agent; revised after review round 2)
- Q: How often may hit sounds play? → A: At least 100 ms between the starts of two enemy-hit sounds, whatever weapon caused them, on top of spec 005's limit of sounds playing at once; hits beyond it are dropped, never delayed. Tested as at most 10 starts in any 60 consecutive ticks. (auto-answered by agent; revised after review)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Brick's Pulse hurts all the time (Priority: P1)

As Brick, the player sees a square area around Brick at all times. Four times a second it flashes, and every enemy inside loses a little health and is nudged back. Enemies that crowd into the area melt steadily instead of waiting seconds between shockwaves, and Slabs barely make it to Brick's body.

**Why this priority**: it is the owner's first complaint after playing; Brick is one of three heroes and today it feels weak and slow.

**Independent Test**: start a run as Brick, stand still and watch the area flash and enemies inside it lose health; in a unit test, keep an enemy inside the area and read its health every tick.

**Acceptance Scenarios**:

1. **Given** a run as Brick with an enemy inside the area, **When** the enemy stays inside for one second, **Then** it loses health 4 times, each time by Pulse's damage per hit, which is less than the old pulse's damage (unit test on the rhythm and damage).
2. **Given** a run as Brick with no enemy near, **When** time passes, **Then** the area is drawn around Brick all the time and flashes on every pulse.

---

### User Story 2 - Orbit's satellites circle farther out (Priority: P1)

As Orbit, the player sees the satellites circling well away from Orbit's body, each held by a thin tether, with a clear gap between Orbit and the satellites. Enemies that press against Orbit are still swept by the tethers, and enemies farther out are hit by the satellites.

**Why this priority**: it is the owner's second complaint; satellites glued to Orbit look wrong and hit only the first ring of a crowd.

**Independent Test**: start a run as Orbit and watch the satellites and tethers; in a unit test, place an enemy against Orbit's body and check it is hit within one turn, and check the gap at every satellite count.

**Acceptance Scenarios**:

1. **Given** Orbit with any number of satellites from 2 to 7 (every Extra Satellite level), **When** the satellites circle, **Then** every satellite keeps a gap of at least 12 units from Orbit's body at every angle (unit test).
2. **Given** an enemy pressed against Orbit's body, **When** the satellites make one turn, **Then** the enemy is hit (unit test).

---

### User Story 3 - The heroes are about equally strong (Priority: P1)

Whichever hero the player picks, a run lasts about as long and defeats about as many enemies as with the others: Brick and Orbit are tuned with the lab until they match Dash, and Dash stays exactly as it is.

**Why this priority**: three heroes are only a real choice if none of them is a trap.

**Independent Test**: run the full lab and read the band line of the report; the CI balance tests pin the band on a few seeds.

**Acceptance Scenarios**:

1. **Given** the full lab with the standard bot and random picks, **When** it runs, **Then** Dash's share of runs that reach the 10-minute cap is between 25% and 65%, Brick's and Orbit's shares are each within 20 percentage points of Dash's, their median enemies defeated per minute over the first 5 minutes are each between 80% and 120% of Dash's, and Dash's rows are identical to the report before this feature.

---

### User Story 4 - A developer measures balance before changing it (Priority: P2)

A developer (or factory agent) runs one command and gets a Markdown report: per hero, how often the standard bot reaches the cap and how long it survives, the level it reaches, enemies defeated and damage dealt per minute, and a damage bench of every weapon bare and fully upgraded against one enemy, a small group and a dense crowd. They paste the report's tables, before and after, into any PR that changes balance numbers.

**Why this priority**: the next features (build slots, new weapons, fusions) all change balance; without a shared measure, each one guesses.

**Independent Test**: run the command twice and compare the two reports (identical); check that the production build contains nothing of the lab.

**Acceptance Scenarios**:

1. **Given** a checkout of the repo, **When** a developer runs the lab command, **Then** a Markdown report prints with the settings, the per-hero table, the band line and the damage bench, without a browser.

---

### User Story 5 - Frequent hits do not flood the sound (Priority: P2)

With Brick's area hitting a crowd 4 times a second, or Orbit's tethers sweeping a crowd, the player hears one soft pulse sound per pulse and a capped trickle of hit sounds, never a buzz.

**Why this priority**: the new weapons hit far more often; without a limit they would make the sound unbearable and players would mute it.

**Independent Test**: a unit test feeds the sound selection many hit events per tick for a second and counts the sounds started; in play, listen to Brick and Orbit in a crowd.

**Acceptance Scenarios**:

1. **Given** a crowd inside Brick's area, **When** a pulse hits 30 enemies, **Then** one pulse sound starts and no hit sound.
2. **Given** hit events every tick for one second, **When** the sounds are chosen, **Then** at most 10 hit sounds start in any 60 consecutive ticks (unit test).

---

### Edge Cases

- An enemy walks into Brick's area between two pulses: it is hit on the next pulse, never more than once per pulse.
- Brick's area pulses with no enemy inside: it still flashes, so the rhythm is visible, but no sound plays.
- An enemy is both touched by a satellite and crossed by a tether in the same tick: it is hit once, then the weapon's re-hit interval applies as in spec 003.
- Brick is surrounded by Slabs: the push nearly or fully holds them at bay inside the area while Cubes and Chips still reach Brick's body, so Brick's armor and contact damage keep mattering.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Pulse** (Brick) MUST be a constant square area centred on Brick, with a half side before upgrades near today's pulse reach (80 units, tuned with the lab), that pulses 4 times per second (every 15 ticks) from the start of the run, whether or not an enemy is inside. On each pulse every enemy overlapping the area takes Pulse's damage per hit once. Damage per hit before upgrades MUST be lower than today's pulse damage (1) and Pulse's damage per second against an enemy inside the area MUST be at least twice today's (1 per 150 ticks, 0.4 per second per enemy in reach, so at least 0.8 per second); the exact damage is tuned with the lab to meet the band of FR-004. The area MUST be drawn around Brick at all times, faint enough not to hide the enemies inside it, and flash briefly on every pulse (the flash ends before the next pulse), through visual keys of the asset manifest.
- **FR-002**: Each pulse MUST push every enemy it hit and that survived 8 units straight away from Brick, passing the push on to the enemies it runs into as spec 006 requires. The push per second (push per pulse times pulses per second) MUST stay below a Cube's walking speed per second, so Cubes and Chips still reach Brick's body. The rhythm (4 pulses per second) and the push (8 units) are fixed core constants; of Pulse's numbers only the damage per hit, the area size and the upgrade effects are tuned with the lab.
- **FR-003**: **Satellites** (Orbit) MUST circle on a ring of 60 units from Orbit's centre (today 28), keeping a gap of at least 12 units between Orbit's body and each satellite's square at every angle and at every satellite count from 2 to 7. Each satellite MUST be joined to Orbit's centre by a thin tether, drawn through a visual key of the asset manifest, and an enemy that a satellite overlaps or that its tether crosses is hit by the Satellites, under the per-weapon re-hit interval and Orbit's passive of spec 003. So an enemy pressed against Orbit's body is hit at least once per turn of the satellites. Satellite damage, speed and re-hit interval are tuned with the lab to meet the band of FR-004.
- **FR-004**: With the lab's full run (FR-006) and the standard bot with seeded random picks, two measures MUST hold. Kill measure: Brick's and Orbit's median enemies defeated per minute over the first 5 minutes of each run (a run's enemies defeated by minute 5 divided by 5, or, for a run that dies before minute 5, its enemies defeated divided by its own time survived; the median over seeds, the mean of the two middle values for an even count) MUST each lie between 80% and 120% of Dash's; it catches a hero much weaker than Dash early in the run, and since it saturates near the spawn ceiling once both heroes survive, the cap share below is what catches a hero that is too strong or weak only later. Cap share: Brick's and Orbit's share of runs that reach the 10-minute cap MUST each lie within 20 percentage points of Dash's, and the bot is calibrated so that Dash's share is between 25% and 65% (FR-006). Median time survived is reported but is not part of the band. Tuning MUST change only Pulse's and the Satellites' numbers and the per-level effects of Wide Pulse, Heavy Pulse, Extra Satellite and Swift Orbit (each upgrade keeps its name, its weapon and its maximum level of 5); Bolt, its upgrades, Dash, the general upgrades, the heroes' stats and passives, the enemies and the wave schedule MUST NOT change, so Dash's report rows stay identical. Upgrade descriptions that state a number, and Brick's weapon line on the character select, are updated in the central text module.
- **FR-005**: **Sound**: Pulse MUST record one pulse event per pulse that reaches at least one enemy, instead of a weapon-fired event and one enemy-hit event per enemy; enemies it defeats still record their defeat. The pulse event plays Pulse's own short, soft, original synthesized sound, under its own sound key, once per event. The enemy-hit sound, whatever the weapon, MUST keep at least 100 ms between two starts (so at most 10 starts in any 60 consecutive ticks), on top of spec 005's limit of sounds playing at once; hits beyond it are dropped, never delayed. Which sounds start stays a pure, unit-tested rule.
- **FR-006**: **Balance lab**: one dev-only command (`pnpm balance`) MUST run the deterministic core headlessly, with no browser, Phaser or DOM, and print a Markdown report. For each hero it plays one single-player run per seed (seeds 1 to 20 by default) up to a time cap (10 minutes of run time by default), driven by the standard bot, one rule for every hero: each tick it moves away from the enemies within its near distance, one distance for every hero measured as the gap between the hero's body edge and the enemy's body edge (not centre to centre and not a fraction of weapon reach, so every hero actually flees), walks to the nearest gem when no enemy is near, and takes each level-up offer with a pick drawn from its own random generator seeded from the run's seed. The plan picks that distance, and any other bot parameter shared by every hero such as a reaction delay, so that Dash's share of runs reaching the cap in the full lab is between 25% and 65%; the distance MUST stay smaller than the Pulse area's reach past Brick's body before upgrades (half side minus Brick's half size: 60 units at today's half side of 80, 40 at the planned 60), so fleeing does not keep enemies out of Pulse's area. Options choose other seeds, the cap and other pick policies (always the first card, or always a named upgrade when offered). The bot only reads the run state and produces input commands like a player; the lab only creates, reads and steps runs, and no game rule lives in it (constitution III). The report shows the settings, then per hero: how many runs reached the cap and their share, time survived (median, lowest and highest, informative only; a run that reaches the cap counts as the cap), median level reached, the kill measure of FR-004 and median damage dealt per minute over the first 5 minutes, computed the same way (health actually removed from enemies), then a band line with Brick's and Orbit's cap share difference to Dash in percentage points and kill measure ratio to Dash, and whether each is inside the band. The median of an even count is the mean of the two middle values. The same code and options MUST print the same report byte for byte. The full lab finishes within about 15 minutes on a development machine; seeds may run in parallel worker threads as long as the report stays the same. The lab MUST NOT be part of the production bundle.
- **FR-007**: **Damage bench**: the report MUST end with a table of each weapon (Bolt, Pulse, Satellites), held by its own hero with its passive, with no upgrades and with all of that weapon's own upgrades at level 5 (general upgrades at 0), against three dummy groups of Cubes: one enemy, a small group of 5 and a dense crowd of 30. Each bench lasts 30 seconds of run time with the hero standing still and taking no damage, no wave spawns, and dummies that walk and collide like Cubes, start evenly spaced on a circle 100 units from the hero (placed with the core's `turnCosSin`) and have health so large that none is defeated in 30 seconds (no new rule); it reports damage per second. The bench floor is Pulse with no upgrades dealing at least 0.8 damage per second to the single dummy (FR-001). Bench arenas are run setups created by the core, never reachable from the game; their setup flags (no wave spawns, no damage to the hero) stay out of the hashed state, so the state hash of every ordinary run is unchanged.
- **FR-008**: **CI, PRs and the core**: a short version of the lab MUST run as unit tests in CI that checks only the kill measure of FR-004, on its own few seeds per hero played up to minute 5, and the damage bench floors (FR-007, SC-002), and fails when Brick or Orbit leaves the kill measure band on those seeds or a weapon falls below its floor; the plan picks the seeds so that the balance tests together finish in under about 3 minutes on a GitHub runner. The cap share is checked only by the full lab. When a PR that changes balance merges, both the CI checks and the full lab's band MUST pass; no report snapshot is committed. This feature's PR and every later PR that changes a balance number MUST paste the lab's before and after per-hero table and damage bench in its description. The new Pulse and Satellites rules stay in `src/core/` with deterministic math only (the tether test uses only `+ − × /`), all their state is plain serializable data in the run state and the state hash, and the same seed, heroes and input commands give the same state hash on every supported browser. In test mode, `window.__blocky.snapshot()` MUST also return, per player, a weapon summary (for Pulse: area half side, ticks between pulses, damage per pulse, push per pulse and ticks until the next pulse; for Satellites: count, ring distance, the smallest gap between Orbit's body and a satellite, and each satellite's position), and in `sound` the minimum time between starts of each rate-limited sound key (100 ms for the enemy-hit sound).

### Key Entities

- **Pulse area** (replaces spec 003's shockwave): the square around Brick that Pulse hits; has a half side (grown by Wide Pulse), a rhythm in ticks between pulses, a damage per pulse (grown by Heavy Pulse) and a push per pulse; the ticks until the next pulse are part of the player's state.
- **Satellite and tether** (extends spec 003): each satellite sits on the ring around Orbit at its angle; its tether is the segment from Orbit's centre to the satellite's centre; satellite and tether share the weapon's re-hit memory.
- **Bot**: the lab's stand-in player for one hero in one run: reads the run state, produces one input command per tick, picks upgrades by its policy; deterministic, lab-only.
- **Lab report**: the Markdown output: settings, per-hero table, band line and damage bench.
- **Bench arena**: a core run setup with one hero, its chosen upgrade levels and a fixed group of dummy Cubes with health too large to defeat, no wave spawns and no damage to the hero; its setup flags are not hashed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the full lab (seeds 1 to 20, 10-minute cap, standard bot, random picks), Dash's share of runs that reach the cap is between 25% and 65% (5 to 13 of 20 runs); Brick's and Orbit's shares are each within 20 percentage points of Dash's; Brick's and Orbit's median enemies defeated per minute over the first 5 minutes are each between 80% and 120% of Dash's; Dash's rows are byte-identical to the report produced before this feature's weapon changes.
- **SC-002**: Unit tests show that an enemy kept inside Brick's area loses health exactly every 15 ticks (4 times per second) by a damage per hit below 1; that a Cube walking at a standing Brick reaches Brick's body despite the push; and, in the damage bench, Pulse with no upgrades deals at least 0.8 damage per second to the single dummy (twice the 0.4 per second per enemy in reach that FR-001 states for the old pulse).
- **SC-003**: Unit tests show that, for every satellite count from 2 to 7, every satellite keeps a gap of at least 12 units from Orbit's body at every angle of a full turn, and that a Cube, a Chip and a Slab pressed against Orbit's body are each hit within one turn of the satellites.
- **SC-004**: Web QA, in `?debug=1&seed=<n>&invulnerable=1` mode with a run stepped until a crowd surrounds the hero (for example 2 minutes, 7200 ticks), takes screenshots as Brick and as Orbit at 1280×720 and at 390×844: Brick's area is visible around Brick with the enemies inside it readable, and Orbit's satellites and tethers are visible with a clear gap from Orbit's body; the snapshot's weapon summaries match (4 pulses per second, ring 60, gap at least 12); no console error appears, and the frame rate stays steady with the maximum number of enemies.
- **SC-005**: A unit test feeding the sound selection 50 enemy-hit events every tick for several seconds starts at most 10 hit sounds in any 60 consecutive ticks, with at least 100 ms between two starts; a pulse that hits 30 enemies starts exactly one pulse sound and no hit sound. In a live run of about 10 seconds as Orbit in a crowd, the snapshot's started count for the hit sound rises by at most 10 per second of play, and in a live run as Brick in a crowd the pulse sound count rises while the hit sound count does not.
- **SC-006**: `pnpm balance` prints the full report without a browser within about 15 minutes on a typical development machine, and two runs print identical reports; the CI balance tests finish in under about 3 minutes on a GitHub runner, check the kill measure band on their own seeds and the damage bench floors, and fail when Brick or Orbit is moved out of the band or a weapon below its floor; the production build contains no lab code (no lab-only text found in `dist/`); the same seed, heroes and input commands give the same state hash (unit test), and a run as Brick and a run as Orbit stepped 3 minutes (10800 ticks) without input under `?invulnerable=1` give the same state hash in Chromium and in WebKit.

## Assumptions

- The exact damage per pulse and the Pulse area's half side, Satellite damage, speed and re-hit interval, and the per-level effects of Wide Pulse, Heavy Pulse, Extra Satellite and Swift Orbit are original values tuned with the lab in the implementation, within the rules of FR-001 to FR-004; fractional damage and health are fine, since the core already keeps health as a number. As a guide, Pulse starts near 0.25 damage per pulse (1 per second, 2.5 times today) and Heavy Pulse adds a fraction of that per level.
- The ring (60), the minimum gap (12) and the satellite size (unchanged) hold at every count; the gap is measured between the two axis-aligned squares (Orbit's body and a satellite), so it is smallest at the diagonal angles: 60 × 0.707 − (15 + 12) ≈ 15 units.
- The tether is a line of no thickness for hits (it crosses an enemy when the segment from Orbit's centre to the satellite's centre meets the enemy's square) and is drawn thin and faint so it does not hide enemies.
- The standard bot's "near" distance is one gap between body edges for every hero (the distance between the hero's square and the enemy's square), so Dash, Brick and Orbit all flee; a centre-to-centre distance or a fraction of weapon reach would sit below Brick's and Orbit's contact distance, and they would never flee. Brick's Pulse reaches farther past Brick's body (40 units at the planned half side of 60, before upgrades) than this gap, so fleeing does not keep enemies out of the area, and Orbit's tethers and satellites reach from its body to beyond the ring. The bot moves directly away from the sum of the directions to the enemies within the gap, quantized to the input command's integer axes, and stands still when there is neither a near enemy nor a gem. The plan calibrates the gap (and any other parameter shared by every hero, such as a reaction delay) on Dash alone, before the weapon changes, to put Dash's share of runs reaching the 10-minute cap between 25% and 65% on seeds 1 to 20; a measurement in review round 2 (edge-gap bot, 10-minute cap) put Dash's share in that range for gaps of about 0 to 15 units and reaction delays of 1 to 8 ticks.
- The kill measure looks only at the first 5 minutes because a Dash that survives the wave ramp snowballs to its maximum upgrades and defeats about four times as many enemies per minute as one that dies; over the whole run, the measure would flip with the cap share.
- The bot's pick generator is separate from the run's seeded generator, so the bot never changes what the core draws; with the same seed and policy the bot makes the same picks.
- The lab lands before the weapon changes in the implementation, so the same lab produces both the "before" and the "after" tables of this feature's PR.
- If the band of FR-004 cannot be met by tuning only the numbers FR-004 allows, the implementer escalates to the Coordinator with the lab report instead of changing other numbers.
- The first pulse of a run comes one rhythm interval (15 ticks) after the run starts, like every later one.
- Single-player runs only; co-op balance waits for co-op.
- Damage dealt counts health actually removed from enemies (not overkill), measured by the lab from the run state between steps; the core needs no damage counter for it.
- The lab runs on the Node.js version the repo already requires; any tool to run TypeScript headlessly is dev-only and justified in the plan.
- The lab's full run may take minutes, so CI uses only the short version; the full lab is run by hand (or by an agent) before and after a balance change, and its before and after tables in the PR description are how the cap share is checked at merge.
- Every player-facing string stays in the central text module; the lab's report is developer-facing and in English, not in the text module.

## Later

Not in this feature; neither built nor tested here.

- From the issue: weapon slots and many more upgrades, new weapons and fusions (their own issues; they reuse the lab).
- Several bots of different skill, co-op balance, and balance per enemy kind or per minute of the wave schedule.
- Charts or a web page for the report, history of past reports, or running the full lab in CI.
- Retuning Dash, Bolt, the general upgrades, the enemies or the wave schedule.
- Hero-specific hit sounds or a hit sound that varies with the number of enemies hit.
