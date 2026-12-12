# Feature Specification: Harder runs: retune the difficulty so long runs stay a challenge, alone and in co-op

**Feature Branch**: `dudusotero/spec-172-harder-runs`

**Created**: 2026-12-12

**Status**: Draft

**Input**: GitHub issue #172, "Harder runs: retune the difficulty so long runs stay a challenge, alone and in co-op". The issue body is the source of truth: the first minutes play as today, the pressure then keeps rising after the build is full so a strong run still ends, co-op is never easier than playing alone, only numbers change, and the balance lab picks them and learns to play two to four bots in one room. It builds on specs 004 (waves), 008 (balance lab), 019 and 024 (bosses), 021 and 022 (co-op) and 029 (hero skills).

## Today's numbers

Measured on main at 3a9ba29 with `pnpm balance --cap 20` (standard bot, seeds 1-20). The column "Ended before 3:00" is not in the report yet; it was counted from the same 60 runs.

| Hero | At the 20:00 cap | Median time (min) | Ended before 3:00 | Reached 10:00 | 3:00 Anvil, median (s) |
|---|---|---|---|---|---|
| Dash | 11/20 | 20.00 | 6/20 | 11/20 | 38.9 |
| Brick | 13/20 | 20.00 | 5/20 | 13/20 | 42.5 |
| Orbit | 10/20 | 13.25 | 7/20 | 10/20 | 35.7 |

Band passes (Dash's cap share 55%, Brick +10 points, Orbit −5, kills 1.00 and 1.00). Spread fails: 0.66, floor 0.80. Every boss target passes.

What these runs show: every run either ends before 7:00 or lasts to the cap. No run of any hero ends between 7:00 and 20:00.

Where they differ from the issue, whose targets stay as they are:

- **Caps**: Brick reaches the cap in 13 of 20 runs, not 14. Dash (11) and Orbit (10) match.
- **Spread** is 0.66 at the 20 minute cap (the issue says 0.67). The 0.82 in the issue's comment is the same runs read at the lab's default 10 minute cap (`pnpm balance`), so the hero skills did not fix Spread at 20 minutes.

## The chosen numbers

Let **m** be the whole minutes of run time since the growth started, counting the first one as 1. With one living hero the growth starts at 10:00, so m is 1 from 10:00 to 10:59 and 2 from 11:00.

| Knob | Value today | New value |
|---|---|---|
| Health of a regular enemy when it appears | its kind's health (Cube 2, Chip 1, Slab 6), for the whole run | × (1 + g × (m + m²)) once the growth has started |
| Contact damage of every enemy, bosses' bodies included | its kind's damage per tick, for the whole run | × (1 + m) once the growth has started |
| Start of the growth with 1, 2, 3 and 4 living heroes | no growth | 10:00, 5:00, 4:00, 4:00 |
| Health growth factor g with 1, 2, 3 and 4 living heroes | no growth | 1, 1, 2, 4 |

With one living hero:

| Run time | 0:00-9:59 | 10:00 | 11:00 | 12:00 | 13:00 | 15:00 | 19:00 |
|---|---|---|---|---|---|---|---|
| Enemy health | ×1 | ×3 | ×7 | ×13 | ×21 | ×43 | ×111 |
| Contact damage | ×1 | ×2 | ×3 | ×4 | ×5 | ×7 | ×11 |

These knobs keep today's values: enemy speed, the wave schedule (whose last entry, 12 enemies a second from 9:00, keeps applying), the limit of 100 living regular enemies, the bosses' health (base × (1 + 1.5 × (round − 1)) × living heroes), their attacks, and the co-op spawn interval (interval × 2 ÷ (living heroes + 1)).

### What the lab says about them

Tried on a throwaway change to main at 3a9ba29, seeds 1-20, cap 20 minutes. Solo:

| Hero | At the cap (target ≤ 4) | Median time (target 8-14) | Ended before 3:00 (today) | 3:00 Anvil (s) | Longest run |
|---|---|---|---|---|---|
| Dash | 0/20 | 11.22 | 6 (6) | 38.9 | 16.1 |
| Brick | 0/20 | 11.20 | 5 (5) | 42.5 | 14.2 |
| Orbit | 2/20 | 9.32 | 7 (7) | 35.7 | 20.0 |

The lab's own report on these numbers prints Spread 0.83 PASS and `Boss targets` PASS with today's values. Its Band line fails on one check only, Dash's cap share of 0% against 25% to 65%: that range was set for a 10 minute cap (spec 008), and at 20 minutes it contradicts the issue's own "at most 4 of 20". Read at 10:00, where the runs are still today's, the Band passes with today's values (55%, +10, −5), so FR-006 reads it there.

Rooms, played by a throwaway prototype of the mode of FR-005 (n bots of the same hero):

| Hero | Solo median | Two bots | Three bots (informative) | Four bots |
|---|---|---|---|---|
| Dash | 11.22 | 7.10 | 6.42 | 6.15 |
| Brick | 11.20 | 7.75 | 7.31 | 6.71 |
| Orbit | 9.32 | 8.39 | 8.17 | 8.30 |

No room ended before 5:00, and one of the 180 (four Orbits) reached the cap. With today's co-op scaling and the solo growth alone, the two-bot medians on seeds 1-8 were 19.07, 15.77 and 20.00, so without more scaling co-op would be much easier than playing alone. Rooms of mixed heroes, not part of the target, gave medians of 7.39 (Dash and Brick), 8.23 (Dash and Orbit), 8.18 (Brick and Orbit) and 6.36 (two Dashes, Brick and Orbit): each below the solo median of every hero in it.

### How far from the edge

- **Spread** (0.83, floor 0.80) is the fragile one. Half of Orbit's runs end before 7:00, as today, so its median is the mean of a run that ends at 6.5 and one that ends at 12.2. One more early end would bring it under 7 minutes and fail both Spread and the 8 minute floor; one fewer would raise it to about 12.2. Nothing before 10:00 changes in a solo run, so this cannot move unless another feature changes the first ten minutes.
- **Cap**: Orbit has two runs to spare, Dash and Brick four.
- **Median**: Dash and Brick sit near the middle of 8 to 14; Orbit is 1.3 minutes above the floor.
- **Other seeds** (21-40, not used for tuning): the same numbers give 0, 0 and 2 runs at the cap, medians of 11.47, 11.41 and 13.11, Spread 0.87, and Dash and Brick 55% and Orbit 75% of runs alive at 10:00, which passes the Band. Today those seeds reach the cap 11, 11 and 15 times. This is a check of the margin, not a target.

## Changes to earlier specs

Everything else in specs 001 to 029 stays as written.

- **Enemy numbers** (spec 004): a kind's health and contact damage are its values before the growth starts; they then grow (FR-001).
- **Boss attacks and regular enemies** (spec 019 FR-003 and its assumption on enemies hit by an attack, spec 024 acceptance scenario on the burning path, SC-002 and its assumption on the path): an attack still takes 20 health and a burning path 2 per tick from a regular enemy. Those specs say this defeats it because its health is at most 6. Once the growth has started that no longer holds, and tougher enemies can survive both. The attacks are not scaled to keep the old sentences true.
- **Co-op scaling** (spec 022 FR-003): its spawn rule stays, and the growth starts earlier and is stronger with more living heroes (FR-003).
- **Balance lab** (spec 008 FR-004 and FR-006): the Band's cap shares are read at 10:00 whatever the cap; the report gains a column, a line and the rooms mode (FR-005 and FR-006).

## Clarifications

### Session 2026-12-12

- Q: The Band asks that 25% to 65% of Dash's runs reach the cap, while this issue asks for at most 4 of 20 (20%) at 20:00; how can both hold in one report? → A: The Band's cap shares are read at 10:00, the cap spec 008 defined it with, also when the lab plays to 20:00. The values are exactly those `pnpm balance` prints today, and the issue's command then shows Band and Spread together. (auto-answered by agent)
- Q: When does the new growth start to bite? → A: At 10:00 with one living hero, the first set tried that met scenarios 1 to 3. The ten sets tried before it, with starts from 6:00 to 10:00, each failed Spread, the 8 minute floor or the limit of 4 capped runs. (auto-answered by agent)
- Q: How does co-op get harder? → A: The same growth starts earlier and its health part is stronger with more living heroes. Enemies with three or four times the health from the start of the run were tried and ended most rooms before 3:00; twice the health with more spawns left every median of the two-bot rooms above 12 minutes. (auto-answered by agent)
- Q: Which heroes play in the two-bot and four-bot rooms? → A: n bots of the same hero, one kind of room per hero, so every room has exactly one solo median to be compared with. (auto-answered by agent)
- Q: What does a bot do about a down friend? → A: It walks to the nearest one to revive it, once nothing threatens it and before chests and gems; without this the lab would show co-op harder than real friends make it. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A strong solo run meets its end (Priority: P1)

A player fills their build and feels strong. From 10:00 enemies take more hits and hurt more, and each minute is harder than the last. Most strong runs end between about 10 and 15 minutes, and reaching 20:00 is something to tell a friend about.

**Why this priority**: it is the complaint behind the issue: today a run that survives the first seven minutes goes on for as long as the lab plays.

**Independent Test**: run `pnpm balance --cap 20` and read the per-hero table and the `Difficulty`, `Band` and `Spread` lines.

**Acceptance Scenarios**:

1. **Given** the standard bot on seeds 1-20 with a 20 minute cap, **When** the lab plays every hero alone, **Then** at most 4 of 20 runs of each hero reach the cap and each hero's median time is between 8 and 14 minutes (issue scenario 1).
2. **Given** the same report, **When** the Band and Spread lines are read, **Then** both say PASS (issue scenario 3).
3. **Given** the limit of 100 living enemies is reached, **When** the run goes on, **Then** enemies keep getting tougher and hitting harder every minute and their number stays within the limit.

---

### User Story 2 - The opening stays gentle (Priority: P1)

A new player learns the hero, takes the first level-ups and meets Anvil at 3:00 exactly as today.

**Why this priority**: the issue asks for it, and close to half of the bot's runs (26 of 60) already end before 7:00.

**Independent Test**: compare the "Ended before 3:00" column and the Anvil times of `pnpm balance --cap 20` with the table of today's numbers.

**Acceptance Scenarios**:

1. **Given** the standard bot on seeds 1-20, **When** the lab plays every hero alone, **Then** no more runs end before 3:00 than today (Dash 6, Brick 5, Orbit 7) and each hero's median 3:00 Anvil fight takes 30 to 60 s (issue scenario 2).

---

### User Story 3 - Friends make it a bigger fight, not an easier one (Priority: P1)

Two to four friends play a room. They cover and revive each other, so the waves turn on them sooner than on one hero, and the room ends no later than a solo run would.

**Why this priority**: the issue asks that co-op is never easier than playing alone; with the solo growth alone it would be much easier.

**Independent Test**: run `pnpm balance --cap 20 --players 2` and `--players 4` and read the `Rooms` line.

**Acceptance Scenarios**:

1. **Given** rooms of two and of four standard bots of one hero on seeds 1-20, **When** the lab plays them with a 20 minute cap, **Then** for every hero the rooms' median time is at most that hero's solo median on the same seeds and cap (issue scenario 4).

---

### Edge Cases

- A friend falls or leaves in the middle of the growth: the growth follows the living heroes, so new enemies and contact damage ease to the numbers for those who stand, and return on a revive. Enemies already on the field keep the health they appeared with (FR-003).
- A lone survivor of a room before 10:00 meets enemies without growth, as a solo player would, and gets a chance to revive (FR-003).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Growth** (core rule): once the growth has started, a regular enemy MUST appear with its kind's health × (1 + g × (m + m²)) and keep it as its health from then on, and every enemy touching a hero, bosses' bodies included, MUST deal its kind's contact damage × (1 + m) at that tick, before the hero's armor. m, g and the start are those of "The chosen numbers", read from the run time and the number of living heroes at that tick, counted once at the start of the spawn step and once at the start of the contact damage step, so a hero that falls inside a step changes nothing before the next one. Before the start both are × 1.
- **FR-002**: **The opening and the rest stay**: a solo run MUST play exactly as before this feature until 10:00: same enemies, positions, events and results at every tick for the same seed and commands. Every knob "The chosen numbers" lists as kept stays, and there are no new menus, enemies, weapons or player-facing strings.
- **FR-003**: **Co-op**: the start and g MUST follow the number of living heroes (1 to 4) by the table, at every spawn for the health and at every tick for the contact damage, as the spawn interval and the bosses' health already follow it.
- **FR-004**: **No plateau, bounded work**: health and contact damage MUST rise every minute for as long as the run lasts. The limit of 100 living regular enemies MUST stay, so once it is reached the growth of health and damage is what keeps the pressure rising, and the number of enemies the game moves and draws never grows past today's limit. The growth uses only whole-number arithmetic on the run time and the living heroes, with no random draw, so the same seed and commands give the same run.
- **FR-005**: **Rooms in the lab**: `pnpm balance` MUST accept `--players <n>`, n from 1 to 4, 1 by default; any other value is an error as for the other options. With n of 2 or more it plays, for each hero and seed, one room of n heroes of that kind in one run, from the start to every hero down or the cap. Each player is driven by the standard bot reading its own hero (moves, skill and offers), player 1 drawing its picks as the solo bot does on that seed and every other player from its own draw fixed by the seed and its id. Two rules are added for rooms: once no warning, burning path or near enemy moves it, a bot walks to the nearest down hero that has not left, before chests and gems, and stays until it stands; and a down bot sends no move or skill but answers an offer it holds. With `--players 1` the report is the solo report.
- **FR-006**: **What the lab reports**: the per-hero table MUST gain "Ended before 3:00". The Band MUST read its cap shares as the share of runs that reach 10:00 (or the cap, if lower) and keep its ranges, so they equal those of today's default report whatever the cap. A `Difficulty` line MUST say, per hero, the runs at the cap (at most 20%), the median time (8 to 14 minutes) and the runs that ended before 3:00 (at most 6, 5 and 7 for Dash, Brick and Orbit), with PASS or FAIL; it is printed only for solo runs on seeds 1-20 with random picks and a 20 minute cap, which its limits belong to. With `--players` 2 to 4 the report MUST show per hero the rooms at the cap, the median, mean, shortest and longest time, the rooms ended before 3:00, the median of the room's highest level and of its revives, and a `Rooms` line: for each hero the room median and the solo median, which the same command measures on the same seeds, cap and picks, and PASS when no room median is above its solo median, both compared before rounding. Band, Spread, boss tables and the bench are left out of a rooms report. The same options give the same report whatever the thread count.
- **FR-007**: **Tuning in the build**: the targets of SC-001 to SC-004 are what binds. The solo numbers are deterministic and were measured on the real lab, so the build is expected to reproduce them. The co-op numbers come from a prototype bot and are starting values: if the finished mode misses SC-004, the build changes only the start (never before 4:00) and g for 2 to 4 living heroes, until it passes. The pair of Orbits is the likely miss, because its median sits close to the solo one, and raising g for two living heroes is the expected fix. By the owner's decision of 2026-12-12 ([issue #172](https://github.com/dudusotero/blocky-survivors/issues/172#issuecomment-7644524616)), rooms of three and four SHOULD last longer than the starting numbers give, so even when SC-004 passes the build searches for at most 45 minutes for a gentler start (never before 4:00) and g for three and four living heroes, with every median of the rooms of three and of four still at most the same hero's solo median; if it finds none, the starting numbers stay. Solo numbers do not change in that search. `data-model.md` holds the final numbers; the tables of this spec keep the starting ones. If another merged change moves the solo results first, the build changes only the growth's start (never before 5:00) and formula numbers. The implementing PR pastes the `pnpm balance --cap 20` report from before and after and both rooms reports.
- **FR-008**: **Tests and README**: the state hashes recorded in `tests/core/bench.test.ts` and `tests/core/skills.test.ts` are of runs that end before any growth, and no state field is added, so they stay as they are. All 1661 tests of main passed unchanged with the chosen numbers in the core, so no existing expectation about the rules has to change; only the report tests of the lab change with FR-006. The README says in its paragraph on enemies that they grow tougher from 10:00, and sooner with friends, and moves the feature from Next to Done.

### Key Entities

- **Growth**: the two multipliers of a tick, from the run time and the living heroes. It is computed, never stored; only an enemy's health carries it.
- **Room run**: one run of the lab with 2 to 4 bots of one hero; its time is the run's, its level the highest of its players.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: `pnpm balance --cap 20` (seeds 1-20, the default) shows for every hero at most 4 of 20 runs at the cap and a median time from 8 to 14 minutes.
- **SC-002**: In the same report at most 6 Dash, 5 Brick and 7 Orbit runs end before 3:00 and part (a) of the `Boss targets` line, the 3:00 Anvil in 30 to 60 s, is inside for every hero; the `Difficulty` line, which covers SC-001 too, says PASS.
- **SC-003**: In the same report the `Band` and `Spread` lines say PASS.
- **SC-004**: `pnpm balance --cap 20 --players 2` and `pnpm balance --cap 20 --players 4` (seeds 1-20) each end with a `Rooms` line that says PASS: six comparisons, one per hero and room size.
- **SC-005**: `pnpm test` shows: the health and contact damage multipliers with 1 to 4 living heroes just before the start, at it and one minute later; both rising every minute from the start to 60:00; regular enemies never above 100 in a run stepped past 12:00; the same seed and commands giving the same state hash past 10:00 for one and for four players; and the lab's rooms mode giving the same report twice on a short cap.
- **SC-006**: Web QA, on the production build with `?debug=1&seed=7&invulnerable=1` as Dash at 1280×720 and at 390×844 with touch, steps to 11:00 (tick 39600): both show the same state hash and at most 100 regular enemies, with no console errors, and 10 seconds of play from there keep a steady frame rate.

## Assumptions

- **The first ten solo minutes stay as today.** The issue asks for a gentle opening and runs that end between about 10 and 15 minutes; the bot's runs that get past 7:00 now end from 10.6 minutes on. A player who already feels safe at 7:00 waits until 10:00 for the new pressure.
- **The growth steps once a minute**, as the wave schedule does, and the first step is large: at 10:00 new enemies have three times the health and all hit twice as hard.
- **Co-op runs are clearly shorter than solo ones** for Dash and Brick (about 6 to 8 minutes against 11 with the starting numbers; FR-007 looks for longer rooms of three and four). The scenario sets only an upper limit. A start one minute later with two heroes was tried on seeds 1-8: Dash 8.96 and Brick 9.31 passed, but Orbit's 10.93 was above its solo 9.32.
- Best times saved before this feature are kept, so a long one from an easier run may never be beaten.
- The co-op opening has no growth before 4:00 and keeps today's spawn rate.
- Rooms mixing heroes are not part of the target; the prototype's mixed rooms above are informative.
- "The median time" is the lab's: of 20 runs, the mean of the 10th and 11th, a run at the cap counting as 20:00.
- The standard bot stands in for a player. It is crowded in few of its skill presses (3 of 235 in the review of #207), so the lab says little about skills inside a crowd, and it understates Zip slightly, because on odd ticks it can Zip along a move chosen before a warning showed. Neither stops a target from being judged, so the solo bot does not change here.
- Wave speeds and spawn rates could have been raised too; the limit of 100 enemies makes spawn rates flatten late, and Chips are already faster than Dash, so health and damage carry the growth.
- The throwaway runs for this spec used about 36 minutes of their 45 minute time box and are not committed.

## Later

- A difficulty choice, for example an optional Hard mode (from the issue).
- Rewards for very long runs (from the issue).
- Rooms of mixed heroes in the lab, and boss tables for rooms.
