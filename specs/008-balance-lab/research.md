# Research: Balance lab, and Brick and Orbit as strong as Dash

Decisions behind [plan.md](./plan.md). Every measurement below comes from a throw-away spike (a copy of `src/core/` with the new weapon rules behind tunable numbers and the bot of R2), time-boxed as the plan worker's task required: about 45 minutes in a first session and about 10 minutes in a second. Nothing of the spike is committed; the lab built in slice 1 re-measures everything.

## R1. Where the lab lives and how it runs TypeScript in Node

- **Decision**: a root folder `lab/`. `pnpm balance` runs `node lab/cli.mjs`, which loads `lab/main.ts` with Vite 8's `runnerImport` (`vite` is already a dev dependency) and spreads (hero, seed) jobs over `worker_threads`; each worker loads `lab/worker.ts` the same way. The report is assembled in job order, so the thread count never changes it. `--threads 1` runs everything in the main thread.
- **Rationale**: no new dependency; `src/` never imports `lab/`, so Vite's bundle (entry `index.html` → `src/main.ts`) cannot contain it, and the check `dist/` contains no lab-only text (the report title "Blocky Survivors balance lab") proves it. The spike used exactly this loader.
- **Alternatives**: `tsx` or `vite-node` (a new dev dependency for what Vite already does); Node's type stripping (Node 22.12 needs a flag, and the core's extensionless imports do not resolve); the lab under `src/` (risk of bundling, browser lint globals); running the full lab through Vitest (slow, and the report is a command output, not a test).

## R2. Standard bot calibration

- **Decision**: edge gap 5 units, measured as `max(|dx| − r, |dy| − r)` with `r` = hero half + enemy half (the gap between the two squares); reaction delay 2 ticks (the move is recomputed when `tick % 2 === 0` and held otherwise); move = minus the sum of the unit directions to the enemies within the gap, else toward the nearest gem, else stand still; the direction is scaled to length 127 and each axis rounded (`Math.round`). A pending offer is answered in the same step with `nextInt(pickRng, offer.length)`, `pickRng = createRng((seed ^ 0x5bd1e995) >>> 0)`, separate from the run's generator. The lab is not core, so `Math.sqrt` and `Math.round` are fine there; both are exact in IEEE arithmetic, so the report is the same on every machine.
- **Measured (today's core, 10-minute cap)**:

| Seeds | Dash capped | Dash dead before minute 5 | Dash median kills/min (first 5 min) | Dash mean |
|---|---|---|---|---|
| 1-20 | 11 (55%) | 5 | 154.1 | 130.3 |
| 21-40 | 13 (65%) | 4 | 157.2 | 135.3 |
| 41-60 | 10 (50%) | 5 | 142.0 | 123.1 |

  Gap 8 and delay 4 gave Dash 11 of 20 capped and 6 of 20 dead before minute 5 on seeds 1-20 (median 161.0). Both sit inside the review's in-band region (gaps 0 to 15, delays 1 to 8). Gap 5 is far below Pulse's reach past Brick's body (60 − 20 = 40 at the tuned half side), as FR-006 requires.
- **Rationale**: the review's round-2 data and this spike agree that gap 5 / delay 2 puts Dash's cap share at 50% to 65% on three disjoint seed sets, with few early deaths (R3).
- **Alternatives**: gap 8 / delay 4 (more Dash runs die before minute 5, so the median is less stable); larger gaps (Dash caps 16 to 20 of 20, outside 25% to 65%).

## R3. The kill measure: median, as the spec says

- **Decision**: keep FR-004's median over seeds of each run's kills per minute over the first 5 minutes; also print the mean as an informative column. The bot is calibrated where few Dash runs die before minute 5 (R2), the Code Reviewer's second option.
- **Rationale**: a spec amendment needs an owner decision or a requirement shown wrong in play (constitution VI). At this calibration Dash against Dash on disjoint seed sets stays at 0.90 to 1.02 (154.1, 157.2 and 142.0), inside 80% to 120%.
- **Known limits, accepted**: the measure saturates near the spawn ceiling (about 160 kills per minute for a run alive at minute 5), so it cannot flag a hero that is too strong once both survive, and today's Orbit (157.0, 0 of 20 capped) passes it. The full lab's cap share is the check that catches it, and it is required at merge (FR-008). FR-004 and the first clarification said the kill measure "tells a weak hero from a strong one", which overstated it; this branch fixes that wording (constitution VI, wording fixes go into the next PR touching the file).
- **Alternatives**: mean over seeds (stabler, 0.91 to 0.97 for Dash against Dash in review, but a spec change); a level-reached measure (not in the spec).

## R4. The damage bench without new state

- **Decision**: `createBench({ hero, levels, dummies })` in `src/core/bench.ts` returns `createRun({ seed: 0, heroes: [hero], invulnerable: true })` with:
  - the hero's weapon upgrade levels set;
  - `nextSpawnTick = Number.MAX_SAFE_INTEGER`, so `spawnEnemies` never adds an enemy and never draws from the generator;
  - `dummies` Cubes of health `BENCH_DUMMY_HEALTH = 1e9`, placed evenly on a circle of 100 around the hero with `turnCosSin(i × TURN / dummies)`, ids from `nextId`.

  `invulnerable` already means no contact damage and no gem pickup, so the hero never levels up. Dummies walk and collide like Cubes; with 100 units between them and the hero they are never recycled. The lab steps the bench 1800 ticks with empty commands and reports the health removed per second.
- **Rationale**: FR-007 asks for no new rule and for setup flags kept out of the hashed state. Using the existing fields adds nothing to `RunState`, so every ordinary run's hash is unchanged.
- **Expected bare single-dummy values**: Pulse 0.21 × 119 pulses / 30 s ≈ 0.833 per second. The dummy walks 28 units (1.2 per tick) before it overlaps the area at half 60, so the pulse at tick 15 misses and the pulse at tick 30 hits; 120 pulses fit in 1800 ticks. Floats summing 0.21 are compared with a 1e-9 tolerance. Bolt about 1.33 per second (1 damage every 45 ticks). Satellites about 1.25 × 60/35 ≈ 2.1 per second against a dummy pressed against Orbit (two satellites pass every 35 ticks at speed 72).
- **Alternatives**: a `bench` flag in `RunState` (changes every hash); a lab-side copy of the stepping order (a game rule outside the core).

## R5. Pulse as a constant area

- **Decision**: `PULSE_INTERVAL = 15` (replaces `PULSE_COOLDOWN = 150`), `PULSE_PUSH = 8`, `PULSE_PUSH_STEPS = 1` (8 ≤ `CHIP_HALF`, so the existing push-then-collision-pass loop still never jumps a neighbour), `PULSE_HALF = 60`, `PULSE_SIZE_STEP = 7`, `PULSE_DAMAGE = 0.21`, `PULSE_DAMAGE_STEP = 0.02`. `createRun` gives a hero whose weapon is Pulse `cooldown = PULSE_INTERVAL`; `firePulse` decrements, fires at 0 (whether or not an enemy is in reach), and resets to `PULSE_INTERVAL`, so pulses fall on ticks 15, 30, 45 and so on. Pulse records one `pulse` event when it hits at least one enemy and no `fire` or `hit` event; defeats still record `defeat`.
- **Checks against the spec**: damage 0.21 < 1; damage per second 0.84 ≥ 0.8; push 8 × 4 = 32 units per second < a Cube's 72; half 60 is "near today's 80, tuned with the lab" (FR-001). At Wide Pulse 5 the half side is 95, at Heavy Pulse 5 the damage 0.31. At half 60 the reach past Brick's body is 40 (the spec's "about 60" was written for half 80 and is corrected in this branch), still far above the bot's gap of 5.
- **Alternatives**: keeping 4 push steps of 2 (no benefit at 8 units); starting with cooldown 0 and firing on tick 0 (the spec says the first pulse comes one interval after the start).

## R6. Satellites on a ring of 60 with tethers

- **Decision**: `SATELLITE_RING = 60`, `SATELLITE_DAMAGE = 1.25`, `SATELLITE_SPEED = 72` (one turn in 70 ticks), `SATELLITE_SPEED_STEP = 7`, `SATELLITE_REHIT = 31` (Orbit's passive floors it to 23), `SATELLITE_COUNT_STEP = 1`. `segmentHitsSquare(ax, ay, bx, by, cx, cy, half)` clips the segment against the square's two slabs with `+ − × /` only. An enemy without a re-hit entry is hit once in a tick when any satellite overlaps it or any tether meets its square. Gap at every count: the satellite square (half 12) on the ring of 60 is closest to Orbit's body (half 15) at the diagonals, `60 × 0.7071 − 27 ≈ 15.4 ≥ 12`.
- **Why these numbers are lumpy**: hits needed to defeat an enemy change only at damage thresholds (Chip 1, Cube 2 and Slab 6 health: 1.2 and 1.25 both need 5 hits on a Slab, and the spike's runs at 1.2 and 1.25 were identical). The re-hit interval interacts with the gap between two satellite passes: at speed 72 and two satellites a pass comes every 35 ticks, and an interval of 23 hits on every pass at every Swift Orbit level up to 5 (speed 107, a pass every 23.5 ticks), while a base of 32 (24 with the passive) misses passes once Extra Satellite shortens them and drops Orbit to 1 to 4 of 20 capped. The spike's 1.5 damage / 42 re-hit candidate sits on a resonance edge (42 → 13 capped, 43 → 0 capped) and was rejected.
- **Alternatives**: a thick tether (more geometry for no visible gain); a separate re-hit memory for tethers (the spec shares it).

## R7. Pulse sound and the hit-sound gap

- **Decision**: `GameEventKind` gains `pulse`; `EVENT_SOUNDS.pulse = 'sound.pulse'`, a short soft synthesized sound (a low sine blip, about 80 ms, quiet), the 11th sound key. `selectSounds` keeps, per key, the audio time of the last start; a key with a minimum gap (`KEY_MIN_GAPS = { 'sound.hit': 0.1 }`) starts only when `now − last ≥ gap − 1e-9`, on top of the voice limit; others are dropped. The rule stays pure in `src/audio/select.ts`, and `Voices` gains `lastStart`. The test feeds `now = tick / 60`.
- **Alternatives**: limiting events in the core (sound is a view concern); a global hit budget per tick (not what the spec states).

## R8. How the area and the tethers are drawn

- **Decision**: `effect.pulse` becomes the always-visible area (color of Brick, alpha 0.12) scaled to `2 × pulseHalf(player)`; a new `effect.pulseFlash` (alpha 0.35) is shown over it for `PULSE_FLASH_TICKS = 6` ticks after each pulse (from `PULSE_INTERVAL − cooldown`), so the flash ends before the next pulse. A new `weapon.tether` (pale yellow, size 2, alpha 0.5) is drawn per satellite from Orbit's centre: scaled along x to the distance and rotated with `Math.atan2` in the view (the lint rule applies only to `src/core/`). Satellites stay on top of tethers.
- **Alternatives**: a Phaser `Graphics` line (scenes must not set colors or sizes, constitution II and CLAUDE.md).

## R9. Brick tuning spike

Settings: bot of R2, 10-minute cap, new Pulse rule (interval 15, push 8). Columns: capped of 20, dead before minute 5, median and mean kills per minute over the first 5 minutes.

| damage / half / Heavy step / Wide step | Seeds 1-20 | Seeds 21-40 | Seeds 41-60 |
|---|---|---|---|
| 0.25 / 80 / 0.05 / 16 (spec's guide) | 20, 0, 160.7 | | |
| 0.20 / 56 / 0.02 / 6 | 0, 7, 139.3 | | |
| 0.20 / 60 / 0.02 / 7 | 11, 3, 157.9 | 11, 3, 158.2 | |
| 0.20 / 64 / 0.02 / 8 | 17, 2, 159.1 | | |
| 0.21 / 56 / 0.02 / 7 | 7, 3, 157.4 | 4, 6, 152.0 | 5, 3, 154.4 |
| **0.21 / 60 / 0.02 / 7 (chosen)** | **12, 3, 158.7 (mean 154.6)** | **16, 0, 157.9** | **16, 0, 157.8** |
| 0.22 / 60 / 0.02 / 7 | 13, 3, 158.5 | 16, 1, 158.3 | 17, 0, 158.8 |
| 0.24 / 60 / 0.02 / 7 | 19, 0, 159.2 | 18, 1, 158.5 | |
| 0.25 / 56 / 0.02 / 7 | 20, 0, 158.9 | 20, 0, 158.8 | |
| today's Pulse | 11, 5, 140.1 | | |

- **Decision**: damage 0.21, half 60, Heavy Pulse +0.02, Wide Pulse +7.
- **Evidence on the official seeds 1-20**: 12 of 20 capped (60%) against Dash's 11 (55%), +5 points; kill ratio 158.7 / 154.1 = 1.03. On 60 seeds Brick caps 44 (73%) against Dash's 34 (57%), +16 points, still inside the 20-point band. 0.20 would be closer still, but its bench value (0.2 × 119 / 30 ≈ 0.79) falls just below the spec's 0.8 floor. 0.22 sits at +20 points over 60 seeds. The half side is the steepest knob (56 → 7 capped, 60 → 12, 64 → 17), so the implementer re-checks it first if the lab differs.

## R10. Orbit tuning spike

Same settings, new Satellites rule (ring 60, tethers). Columns: capped of 20 on seeds 1-20 / 21-40 / 41-60. No Orbit run died before minute 5 in any setting; Orbit's deaths fall between minute 8.6 and 9.9.

| damage / speed / Swift step / re-hit base (with passive) | Capped |
|---|---|
| 1 / 84 / 14 / 32 (24): ring and tethers only | 0 / – / – |
| 1.25 / 84 / 14 / 32 (24) | 5 / – / – |
| 1.25 / 84 / 14 / 31 (23) | 16 / – / – |
| 1.25 / 84 / 14 / 30 (22) | 20 / – / – |
| 1.25 / 72 / 7 / 32 (24) | 4 / 1 / 4 |
| **1.25 / 72 / 7 / 31 (23) (chosen)** | **14 / 15 / 15** |
| 1.20 / 72 / 7 / 31 (23) | 14 / 15 / 15 (identical rows) |
| 1.25 / 66 / 7 / 31 (23) | 17 / 13 / 14 |
| 1.25 / 60 / 7 / 31 (23) | 16 / 16 / 14 |
| 1.5 / 84 / 14 / 42 (31) | 13 / 14 / – |
| 1.5 / 84 / 14 / 43 (32) | 0 / – / – |
| today's Satellites (ring 28, no tether) | 0 / – / – |

- **Decision**: damage 1.25, speed 72 with Swift Orbit +7, re-hit 31 before the passive, Extra Satellite +1, ring 60.
- **Evidence on the official seeds 1-20**: 14 of 20 capped (70%) against Dash's 55%, +15 points; kill median 160.3 against 154.1, ratio 1.04. On 60 seeds Orbit caps 44 (73%) against Dash's 57%, +16 points. Speeds 60 and 66 give 16 and 17 on seeds 1-20 (+25 and +30 points, outside the band), so the speed is not a free knob; if the lab lands outside the band, the re-hit interval and damage thresholds in R6 explain the steps.
- **Risk**: Orbit's cap share sits 15 points above Dash on seeds 1-20 with steps of 3 to 10 runs between neighbouring settings. If the lab built in slice 1 measures Orbit outside the band (for example because the implementation differs from the spike in collision order), the implementer tries, in order, re-hit 31 with damage 1.25 and speed 78, then 84 with Swift Orbit +7, and escalates to the Coordinator with the report if none fits (spec Assumptions).

## R11. CI balance tests

- **Decision**: seeds 2, 3, 5, 7, 9 and 10, each hero to minute 5 (18 000 ticks). In the spike every hero is alive at minute 5 on all six seeds with the chosen numbers (Dash 10 minutes on all six; Brick 10, 10, 10, 10, 10, 10; Orbit 10, 10, 10, 10, 9.3, 9.8 minutes). So the six medians sit near 160 and the check is stable against unrelated core changes. The test computes each hero's median with the lab's own `play.ts` and `report.ts` and asserts 0.8 ≤ hero / Dash ≤ 1.2 for Brick and Orbit. Two test files, Brick's and Orbit's, each computing Dash's value and its own hero's (12 short runs each), so Vitest's file parallelism spreads them; each also asserts that every Dash run on the six seeds reaches minute 5, so a core change that breaks the seed choice fails loudly; measured cost about 13 s per hero locally for six 5-minute runs, so well under 3 minutes on a runner with a 120 s test timeout per file.
- **Bench floors**: Pulse bare single dummy ≥ 0.8 per second (FR-001, SC-002). Bolt and Satellites bare single dummy ≥ 80% of the value measured when the bench lands, rounded down to 0.05 and written as constants in `tests/lab/bench.test.ts`.
- **What it does not catch**: a hero that becomes too strong, or a weaker hero that still survives to minute 5 on these seeds; the full lab's cap share covers both at merge (R3).
- **Alternatives**: seeds where Dash dies early (decided by which seeds die, flips on unrelated changes, review note 1); the full lab in CI (spec Later).
