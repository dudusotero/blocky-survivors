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
- **Pulse sound and hit sounds** (spec 005, FR-001, FR-002 and FR-003): Pulse no longer records a weapon-fired event and an enemy-hit event per enemy; it records one pulse event per pulse that reaches at least one enemy, played as Pulse's own soft sound, and its hits play no hit sound of their own. The enemy-hit sound of every weapon starts at most 10 times per second (FR-005).
- **Test mode** (spec 001, FR-008, and the `snapshot()` contracts of specs 001 to 007): `snapshot()` gains each player's weapon summary and the sound start limits (FR-008). State hashes of runs as Brick or Orbit differ from spec 006's for the same seed and inputs; Dash's play does not change (FR-004).

## Clarifications

### Session 2026-12-09

- Q: How close is "about as strong as Dash"? → A: In the full lab with the standard bot and seeded random picks, Brick's and Orbit's median time survived and median enemies defeated per minute each lie between 80% and 120% of Dash's (a band of ±20% on both measures, both directions, so neither hero ends up much stronger either). Dash's rows do not change at all, because no rule or number Dash uses changes. (auto-answered by agent)
- Q: How often does the constant Pulse area hit, and does a hit still push enemies back? → A: 4 pulses per second (one every 15 ticks), each hitting every enemy inside the area once; a surviving enemy is pushed back 8 units per pulse, so 32 units per second, less than half of a Cube's walk (72 units per second): Cubes and Chips still reach Brick's body, Slabs (36 units per second) are almost held off. The lab may move the rhythm between 3 and 5 pulses per second and the push between 0 and 8 units if the band needs it, as long as the push per second stays below a Cube's walk. (auto-answered by agent)
- Q: How far out do the satellites circle, and how are enemies hugging Orbit hit? → A: On a ring of 60 units from Orbit's centre (28 today), which leaves a gap of at least 12 units between Orbit's body and every satellite at every angle. A thin tether joins each satellite to Orbit's centre and damages what it passes over like the satellite does, sharing the weapon's re-hit memory, so an enemy pressed against Orbit is swept by every tether once per turn. This keeps the gap the owner asked for and is easy to read on screen. (auto-answered by agent)
- Q: How many seeds and what time cap do the full lab and the CI version use? → A: The full lab plays seeds 1 to 20 per hero with a cap of 20 minutes of run time. The CI version plays the first 3 to 5 of those seeds per hero (the plan picks the count) with a cap of 10 minutes and must finish in under 30 seconds on CI. (auto-answered by agent)
- Q: How often may hit sounds play? → A: At most 10 enemy-hit sounds start per second, whatever weapon caused them: a hit sound starts only when at least 100 ms have passed since the last one started, on top of spec 005's limit of sounds playing at once; hits beyond it are dropped, never delayed. (auto-answered by agent)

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

1. **Given** the full lab with the standard bot and random picks, **When** it runs, **Then** Brick's and Orbit's median time survived and median enemies defeated per minute are each between 80% and 120% of Dash's, and Dash's rows are identical to the report before this feature.

---

### User Story 4 - A developer measures balance before changing it (Priority: P2)

A developer (or factory agent) runs one command and gets a Markdown report: per hero, how long the standard bot survives, the level it reaches, enemies defeated and damage dealt per minute, and a damage bench of every weapon bare and fully upgraded against one enemy, a small group and a dense crowd. They paste the report's tables, before and after, into any PR that changes balance numbers.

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
2. **Given** hit events every tick for one second, **When** the sounds are chosen, **Then** at most 10 hit sounds start (unit test).

---

### Edge Cases

- An enemy walks into Brick's area between two pulses: it is hit on the next pulse, never more than once per pulse.
- Brick's area pulses with no enemy inside: it still flashes, so the rhythm is visible, but no sound plays.
- An enemy is both touched by a satellite and crossed by a tether in the same tick: it is hit once, then the weapon's re-hit interval applies as in spec 003.
- Brick is surrounded by Slabs: the push nearly or fully holds them at bay inside the area while Cubes and Chips still reach Brick's body, so Brick's armor and contact damage keep mattering.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Pulse** (Brick) MUST be a constant square area centred on Brick, with the half side of today's pulse reach (80 units) before upgrades, that pulses 4 times per second (every 15 ticks) from the start of the run, whether or not an enemy is inside. On each pulse every enemy overlapping the area takes Pulse's damage per hit once. Damage per hit before upgrades MUST be lower than today's pulse damage (1) and Pulse's damage per second against an enemy inside the area MUST be at least twice today's (1 per 150 ticks, so at least 0.8 per second); the exact damage is tuned with the lab to meet the band of FR-004. The area MUST be drawn around Brick at all times, faint enough not to hide the enemies inside it, and flash briefly on every pulse (the flash ends before the next pulse), through visual keys of the asset manifest.
- **FR-002**: Each pulse MUST push every enemy it hit and that survived 8 units straight away from Brick, passing the push on to the enemies it runs into as spec 006 requires. The push per second (push per pulse times pulses per second) MUST stay below a Cube's walking speed per second, so Cubes and Chips still reach Brick's body. The lab may tune the rhythm between 3 and 5 pulses per second and the push between 0 and 8 units per pulse; both stay core constants.
- **FR-003**: **Satellites** (Orbit) MUST circle on a ring of 60 units from Orbit's centre (today 28), keeping a gap of at least 12 units between Orbit's body and each satellite's square at every angle and at every satellite count from 2 to 7. Each satellite MUST be joined to Orbit's centre by a thin tether, drawn through a visual key of the asset manifest, and an enemy that a satellite overlaps or that its tether crosses is hit by the Satellites, under the per-weapon re-hit interval and Orbit's passive of spec 003. So an enemy pressed against Orbit's body is hit at least once per turn of the satellites. Satellite damage, speed and re-hit interval are tuned with the lab to meet the band of FR-004.
- **FR-004**: With the lab's full run (FR-006) and the standard bot with seeded random picks, Brick's and Orbit's median time survived and median enemies defeated per minute MUST each lie between 80% and 120% of Dash's. Tuning MUST change only Pulse's and the Satellites' numbers and the per-level effects of Wide Pulse, Heavy Pulse, Extra Satellite and Swift Orbit (each upgrade keeps its name, its weapon and its maximum level of 5); Bolt, its upgrades, Dash, the general upgrades, the heroes' stats and passives, the enemies and the wave schedule MUST NOT change, so Dash's report rows stay identical. Upgrade descriptions that state a number, and Brick's weapon line on the character select, are updated in the central text module.
- **FR-005**: **Sound**: Pulse MUST record one pulse event per pulse that reaches at least one enemy, instead of a weapon-fired event and one enemy-hit event per enemy; enemies it defeats still record their defeat. The pulse event plays Pulse's own short, soft, original synthesized sound, under its own sound key, once per event. The enemy-hit sound, whatever the weapon, MUST start at most 10 times per second (a new hit sound only when at least 100 ms passed since the last one started), on top of spec 005's limit of sounds playing at once; hits beyond it are dropped, never delayed. Which sounds start stays a pure, unit-tested rule.
- **FR-006**: **Balance lab**: one dev-only command (`pnpm balance`) MUST run the deterministic core headlessly, with no browser, Phaser or DOM, and print a Markdown report. For each hero it plays one single-player run per seed (seeds 1 to 20 by default) up to a time cap (20 minutes of run time by default), driven by the standard bot: each tick it moves away from enemies near its hero, walks to the nearest gem when no enemy is near, and takes each level-up offer with a pick drawn from its own random generator seeded from the run's seed; options choose other seeds, the cap and other pick policies (always the first card, or always a named upgrade when offered). The bot only reads the run state and produces input commands like a player; the lab only creates, reads and steps runs, and no game rule lives in it (constitution III). The report shows the settings, then per hero: time survived (median, lowest, highest, and how many runs reached the cap), median level reached, median enemies defeated per minute and median damage dealt per minute (health actually removed from enemies), then a band line with Brick's and Orbit's ratios to Dash on both measures of FR-004 and whether they are inside the band. The same code and options MUST print the same report byte for byte. The lab MUST NOT be part of the production bundle.
- **FR-007**: **Damage bench**: the report MUST end with a table of each weapon (Bolt, Pulse, Satellites), held by its own hero with its passive, with no upgrades and with all of that weapon's own upgrades at level 5 (general upgrades at 0), against three dummy groups of Cubes: one enemy, a small group of 5 and a dense crowd of 30. Each bench lasts 30 seconds of run time with the hero standing still and taking no damage, no wave spawns, and dummies that walk and collide like Cubes but cannot be defeated; it reports damage per second. Bench arenas are run setups created by the core, never reachable from the game.
- **FR-008**: **CI, PRs and the core**: a short version of the lab MUST run as unit tests in CI, playing the first 3 to 5 lab seeds per hero (the plan picks the count) with a 10-minute cap, and fail when Brick or Orbit leaves the band of FR-004 on its own medians; the balance tests together finish in under 30 seconds on CI. This feature's PR and every later PR that changes a balance number MUST paste the lab's before and after per-hero table and damage bench in its description. The new Pulse and Satellites rules stay in `src/core/` with deterministic math only (the tether test uses only `+ − × /`), all their state is plain serializable data in the run state and the state hash, and the same seed, heroes and input commands give the same state hash on every supported browser. In test mode, `window.__blocky.snapshot()` MUST also return, per player, a weapon summary (for Pulse: area half side, ticks between pulses, damage per pulse, push per pulse and ticks until the next pulse; for Satellites: count, ring distance, the smallest gap between Orbit's body and a satellite, and each satellite's position), and in `sound` the minimum time between starts of each rate-limited sound key (100 ms for the enemy-hit sound).

### Key Entities

- **Pulse area** (replaces spec 003's shockwave): the square around Brick that Pulse hits; has a half side (grown by Wide Pulse), a rhythm in ticks between pulses, a damage per pulse (grown by Heavy Pulse) and a push per pulse; the ticks until the next pulse are part of the player's state.
- **Satellite and tether** (extends spec 003): each satellite sits on the ring around Orbit at its angle; its tether is the segment from Orbit's centre to the satellite's centre; satellite and tether share the weapon's re-hit memory.
- **Bot**: the lab's stand-in player for one hero in one run: reads the run state, produces one input command per tick, picks upgrades by its policy; deterministic, lab-only.
- **Lab report**: the Markdown output: settings, per-hero table, band line and damage bench.
- **Bench arena**: a core run setup with one hero, its chosen upgrade levels and a fixed group of undefeatable dummy Cubes, no wave spawns and no damage to the hero.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In the full lab (seeds 1 to 20, 20-minute cap, standard bot, random picks), Brick's and Orbit's median time survived and median enemies defeated per minute are each between 80% and 120% of Dash's; each hero's median time survived is below the cap (the bot is weak enough that most runs end); Dash's rows are byte-identical to the report produced before this feature.
- **SC-002**: Unit tests show that an enemy kept inside Brick's area loses health exactly every 15 ticks (4 times per second) by a damage per hit below 1; that a Cube walking at a standing Brick reaches Brick's body despite the push; and, in the damage bench, Pulse with no upgrades deals at least twice the damage per second of the pre-feature pulse against each dummy group (the "before" bench, run with the lab on the code before this feature's weapon changes).
- **SC-003**: Unit tests show that, for every satellite count from 2 to 7, every satellite keeps a gap of at least 12 units from Orbit's body at every angle of a full turn, and that a Cube, a Chip and a Slab pressed against Orbit's body are each hit within one turn of the satellites.
- **SC-004**: Web QA, in `?debug=1&seed=<n>&invulnerable=1` mode with a run stepped until a crowd surrounds the hero (for example 2 minutes, 7200 ticks), takes screenshots as Brick and as Orbit at 1280×720 and at 390×844: Brick's area is visible around Brick with the enemies inside it readable, and Orbit's satellites and tethers are visible with a clear gap from Orbit's body; the snapshot's weapon summaries match (4 pulses per second, ring 60, gap at least 12); no console error appears, and the frame rate stays steady with the maximum number of enemies.
- **SC-005**: A unit test feeding the sound selection 50 enemy-hit events every tick for one second starts at most 10 hit sounds; a pulse that hits 30 enemies starts exactly one pulse sound and no hit sound. In a live run of about 10 seconds as Orbit in a crowd, the snapshot's started count for the hit sound rises by at most 10 per second of play, and in a live run as Brick in a crowd the pulse sound count rises while the hit sound count does not.
- **SC-006**: `pnpm balance` prints the full report without a browser in under 10 minutes on a typical development machine, and two runs print identical reports; the CI balance tests finish in under 30 seconds and fail when Brick or Orbit is moved out of the band; the production build contains no lab code (no lab-only text found in `dist/`); the same seed, heroes and input commands give the same state hash (unit test), and a run as Brick and a run as Orbit stepped 3 minutes (10800 ticks) without input under `?invulnerable=1` give the same state hash in Chromium and in WebKit.

## Assumptions

- The exact damage per pulse, Satellite damage, speed and re-hit interval, and the per-level effects of Wide Pulse, Heavy Pulse, Extra Satellite and Swift Orbit are original values tuned with the lab in the implementation, within the rules of FR-001 to FR-004; fractional damage and health are fine, since the core already keeps health as a number. As a guide, Pulse starts near 0.25 damage per pulse (1 per second, 2.5 times today) and Heavy Pulse adds a fraction of that per level.
- The ring (60), the minimum gap (12) and the satellite size (unchanged) hold at every count; the gap is measured between the two axis-aligned squares (Orbit's body and a satellite), so it is smallest at the diagonal angles: 60 × 0.707 − (15 + 12) ≈ 15 units.
- The tether is a line of no thickness for hits (it crosses an enemy when the segment from Orbit's centre to the satellite's centre meets the enemy's square) and is drawn thin and faint so it does not hide enemies.
- The standard bot's "near" is a fixed distance of the lab (the plan sets it, around 150 units centre to centre); it moves directly away from the sum of the directions to the enemies within it, quantized to the input command's integer axes, and stands still when there is neither a near enemy nor a gem. The plan tunes the distance only so that the median run of every hero ends before the cap; the bot is the same for every hero.
- The bot's pick generator is separate from the run's seeded generator, so the bot never changes what the core draws; with the same seed and policy the bot makes the same picks.
- The lab lands before the weapon changes in the implementation, so the same lab produces both the "before" and the "after" tables of this feature's PR.
- If the band of FR-004 cannot be met by tuning only the numbers FR-004 allows, the implementer escalates to the Coordinator with the lab report instead of changing other numbers.
- The first pulse of a run comes one rhythm interval (15 ticks) after the run starts, like every later one.
- Single-player runs only; co-op balance waits for co-op.
- Time survived of a run that reaches the cap counts as the cap; per-minute measures divide by the time survived.
- Damage dealt counts health actually removed from enemies (not overkill), measured by the lab from the run state between steps; the core needs no damage counter for it.
- Dummies in the bench start evenly spaced on a circle 100 units from the hero and have health so large that none is defeated in 30 seconds.
- The lab runs on the Node.js version the repo already requires; any tool to run TypeScript headlessly is dev-only and justified in the plan.
- The lab's full run may take minutes, so CI uses only the short version; the full lab is run by hand (or by an agent) before and after a balance change.
- Every player-facing string stays in the central text module; the lab's report is developer-facing and in English, not in the text module.

## Later

Not in this feature; neither built nor tested here.

- From the issue: weapon slots and many more upgrades, new weapons and fusions (their own issues; they reuse the lab).
- Several bots of different skill, co-op balance, and balance per enemy kind or per minute of the wave schedule.
- Charts or a web page for the report, history of past reports, or running the full lab in CI.
- Retuning Dash, Bolt, the general upgrades, the enemies or the wave schedule.
- Hero-specific hit sounds or a hit sound that varies with the number of enemies hit.
