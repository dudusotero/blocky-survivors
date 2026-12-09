# Implementation Plan: Balance lab, and Brick and Orbit as strong as Dash

**Branch**: `008-balance-lab-plan` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/008-balance-lab/spec.md` (GitHub issue #42), building on `specs/001-core-loop/` to `specs/007-select-short-landscape/`

## Summary

A headless balance lab (`pnpm balance`) plays the deterministic core with one standard bot for every hero and prints a Markdown report: per-hero table, band line and a damage bench. It lives in `lab/` at the repository root, outside `src/`, so the game bundle never imports it, and it is loaded in Node through Vite's `runnerImport` (no new dependency). The only core addition it needs is `createBench` (`src/core/bench.ts`), which builds an ordinary `RunState` with no spawns, an invulnerable hero, chosen upgrade levels and dummy Cubes; it adds no field to the run state, so ordinary state hashes do not change. With the lab in place, Brick's Pulse becomes a constant square area that pulses every 15 ticks for 0.21 damage and pushes survivors 8 units, and Orbit's satellites circle on a ring of 60 with tethers that hit like the satellites, at 1.25 damage, a turn speed of 72 and a re-hit interval of 31 ticks before the passive. Pulse records one `pulse` event per pulse that hits something, played as a new soft sound, and the enemy-hit sound keeps at least 100 ms between starts. The numbers come from a time-boxed spike ([research.md](./research.md) R9 and R10). The CI version of the lab is three Vitest files: the kill measure on six seeds up to minute 5 and the bench floors.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict), Node.js 22.12 or newer for the lab

**Primary Dependencies**: Phaser 4, Vite 8 (its `runnerImport` loads the lab's TypeScript in Node), Vitest 5; no new dependencies

**Storage**: N/A (no saved data changes)

**Testing**: Vitest unit tests for the new Pulse and Satellites rules, the bench, the sound selection rule, the lab's report maths and the debug API's new fields; CI balance tests in `tests/lab/` (kill band on six seeds, bench floors). Rendering and sound in play are checked by Web QA per [quickstart.md](./quickstart.md).

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS); the lab runs only in Node on a development machine or a CI runner

**Project Type**: static single-page browser game plus a dev-only Node command

**Performance Goals**: full lab (60 runs to a 10-minute cap plus 18 bench runs) within about 15 minutes on one thread and about 3 minutes with worker threads; CI balance tests under about 3 minutes on a GitHub runner (measured about 35 s locally for the 18 short runs); Pulse costs one overlap pass every 15 ticks, the tether test one segment check per satellite and enemy per tick (at most 7 × 100)

**Constraints**: core rules stay in `src/core/` with `+ − × /`, `Math.sqrt` and existing helpers only (constitution III); Dash's play and state hash do not change (FR-004); the lab is never imported by `src/` and is absent from `dist/`; the bot only reads state and produces input commands

**Scale/Scope**: new `lab/` folder (about 6 files), new `src/core/bench.ts`, changes in `src/core/{balance,weapons,upgrades,run,types}.ts`, `src/audio/select.ts`, `src/assets/manifest.ts`, `src/render/visuals.ts`, `src/scenes/GameScene.ts`, `src/ui/text.ts`, `src/debug/api.ts`, `package.json` (one script), `tsconfig.json` and `eslint.config.js` (include `lab/`), CLAUDE.md (lab command, snapshot line)

## Key Decisions

Details and alternatives are in [research.md](./research.md), the data in [data-model.md](./data-model.md), the lab command in [contracts/lab-cli.md](./contracts/lab-cli.md) and the test-mode fields in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Lab location and loader** (R1): `lab/` at the repository root; `lab/cli.mjs` loads `lab/main.ts` with Vite's `runnerImport` and runs seeds in `worker_threads`, each worker loading `lab/worker.ts` the same way. `pnpm balance` = `node lab/cli.mjs`. Nothing in `src/` imports `lab/`, so Vite never bundles it.
2. **Standard bot** (R2): edge gap 5 units (Chebyshev gap between the two squares), reaction delay 2 ticks (the move is recomputed on even ticks and held between), flee along minus the sum of unit directions to near enemies, else walk to the nearest gem, else stand; axes rounded to integers of length 127; offers answered at once with `nextInt(pickRng, offer.length)`, `pickRng = createRng((seed ^ 0x5bd1e995) >>> 0)`. Dash reaches the cap in 11 of 20 runs on seeds 1 to 20 (55%), and only 5 of 20 Dash runs die before minute 5.
3. **Kill measure stays the spec's median** (R3): no spec amendment; the bot is calibrated where few Dash runs die before minute 5, as the Code Reviewer proposed, which keeps Dash against Dash at 0.90 or more on three disjoint seed sets. The report also prints the mean as an informative column.
4. **Bench without new state** (R4): `createBench(hero, levels, dummies)` returns `createRun({ seed: 0, heroes: [hero], invulnerable: true })` with the levels applied, `nextSpawnTick = Number.MAX_SAFE_INTEGER` and N Cubes of health 1e9 on a circle of 100 placed with `turnCosSin`. No new field, so the hash of ordinary runs is unchanged and no rule is added.
5. **Pulse** (R5): `PULSE_INTERVAL = 15` replaces `PULSE_COOLDOWN`; a pulse hero starts with `cooldown = PULSE_INTERVAL`, so the first pulse is on tick 15. `PULSE_PUSH = 8`, `PULSE_PUSH_STEPS = 1`. Tuned: half 60 (+7 per Wide Pulse level), damage 0.21 (+0.02 per Heavy Pulse level).
6. **Satellites and tethers** (R6): `SATELLITE_RING = 60`; an enemy is touched when a satellite overlaps it or the segment from Orbit's centre to a satellite's centre meets its square (slab clipping with `+ − × /`); one hit per tick, shared re-hit memory. Tuned: damage 1.25, speed 72 turn units per tick (+7 per Swift Orbit level), re-hit 31 ticks before the passive (23 with it); Extra Satellite stays +1.
7. **Sound** (R7): new event kind `pulse` and sound key `sound.pulse` (an 11th key); Pulse no longer records `fire` or `hit`. `selectSounds` gains a per-key minimum gap between starts (`sound.hit`: 0.1 s, compared with a 1e-9 tolerance) on top of the voice limit; dropped, never delayed.
8. **Views** (R8): `effect.pulse` becomes the constant area (alpha 0.12), and a new `effect.pulseFlash` is shown for 6 ticks after each pulse; the new `weapon.tether` is a 2 px rect scaled to the satellite's distance and rotated in the view (angles in the view, never in the core).
9. **CI balance tests** (R11): `tests/lab/kills-brick.test.ts` and `tests/lab/kills-orbit.test.ts`, each computing Dash's and its own hero's value so Vitest runs them in parallel, on seeds 2, 3, 5, 7, 9 and 10 up to minute 5, check Brick's and Orbit's kill measure against Dash's (80% to 120%); `tests/lab/bench.test.ts` checks the floors: Pulse bare single dummy ≥ 0.8 per second (spec), Bolt and Satellites bare single dummy ≥ 80% of their value when the bench lands, written as constants.

### Spec review notes (PR #53)

The Code Reviewer's four non-blocking notes on [PR #53](https://github.com/dudusotero/blocky-survivors/pull/53#pullrequestreview-6254710963), each checked against the code or the spike data:

1. **The median kill measure is bimodal**: confirmed in the spike (Dash runs that survive to minute 5 score about 150 to 165 kills per minute; those that die about 30 to 125). The spec's median stays (an amendment needs an owner decision or a requirement shown wrong in play, constitution VI). The plan calibrates the bot at gap 5 and delay 2, where only 5 of 20 Dash runs die before minute 5 (R2, R3). Dash's median there is 154.1, 157.2 and 142.0 on seeds 1-20, 21-40 and 41-60, so Dash against Dash stays at 0.90 or more. The report adds the mean as an informative column.
2. **The kill measure saturates and does not flag today's Orbit**: confirmed (today's Orbit scores 157.0 against Dash's 154.1 while capping 0 of 20). The cap share in the full lab is what catches it, and it must pass at merge (FR-008). The CI test is a guard against large regressions only (R11). FR-004 and the first clarification overstated the kill measure ("tells a weak hero from a strong one"); their wording is fixed in this branch to say it catches a much weaker hero early and that the cap share catches the rest. Brick already meeting both bands before tuning is confirmed too (11 of 20 capped, kill ratio 0.91), but the spec changes Brick's weapon anyway at the owner's request.
3. **Wording: the review citation** (spec Assumptions, the standard bot): fixed in this branch to cite the round-2 measurement (gaps of about 0 to 15 units and reaction delays of 1 to 8 ticks).
4. **Wording: the minute-10 claim** (spec Clarifications, seeds and cap): fixed in this branch. The last wave entry applies from minute 9 (`src/core/waves.ts`, `waveAt`), and no run alive at minute 10 died later in the review's measurements.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen or setting; one dev-only command; no new dependency (Vite's `runnerImport` and Node's `worker_threads` already exist); the lab never ships. |
| II. Original content | PASS | All numbers, the pulse sound and the visuals are original; no assets added. |
| III. Deterministic core | PASS | Pulse, tether and bench stay in `src/core/` with `+ − × /` and `Math.sqrt`; state stays plain data with no new field; the bot and lab only create, read and step runs; the sound gap rule stays in the audio adapter. |
| IV. Spec-driven factory | PASS | Issue #42; spec merged (#53); plan, tasks and slices follow; no deploy changes. |
| V. Proof of Done | PASS | Unit tests for every changed rule; CI balance tests; the two `ui` slices carry Web QA per quickstart.md at desktop and phone sizes. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario plus core rule tests; the tuning spike was time-boxed (R9, R10); no statistical QA. |
| VII. Desktop and touch | PASS | No input change; Web QA checks the area and the tethers at 1280×720 and 390×844 and the frame rate with the maximum number of enemies; work per tick stays bounded (≤ 7 × 100 segment checks). |

Post-design re-check (after data-model and contracts): PASS, nothing to add to Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/008-balance-lab/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0 (includes the tuning spike results)
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (lab run and Web QA guide)
├── contracts/
│   ├── lab-cli.md       # pnpm balance options and report format
│   └── debug-api.md     # snapshot() weapon summary and sound gaps
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
lab/                         # NEW, dev only, never imported by src/
├── cli.mjs                  # entry of `pnpm balance`: runnerImport + worker threads
├── worker.ts                # plays one (hero, seed) job and returns its row
├── bot.ts                   # standard bot: state -> input command
├── play.ts                  # runOne(hero, seed, options) -> RunRow (kills and damage at minute 5)
├── bench.ts                 # bench rows from core createBench
├── report.ts                # pure: median, band, Markdown
└── main.ts                  # options parsing, job list, report assembly

src/core/
├── bench.ts                 # NEW: createBench (no new state field)
├── balance.ts               # Pulse and Satellites constants and steps
├── weapons.ts               # constant Pulse, tethers (segmentHitsSquare)
├── upgrades.ts              # pulseHalf, pulseDamage, satelliteSpeed, rehitInterval steps
├── run.ts                   # pulse hero starts with cooldown = PULSE_INTERVAL
└── types.ts                 # GameEventKind gains 'pulse'
src/audio/select.ts          # per-key minimum gap; pulse -> sound.pulse
src/assets/manifest.ts       # effect.pulse (area), effect.pulseFlash, weapon.tether, sound.pulse
src/render/visuals.ts        # drawPulse (area + flash), drawTether
src/scenes/GameScene.ts      # draws tethers
src/ui/text.ts               # Brick's weapon line, Heavy Pulse description
src/debug/api.ts             # weapon summary per player, sound.minGap

tests/
├── core/pulse.test.ts, satellites.test.ts, bench.test.ts, determinism.test.ts
├── audio/select.test.ts
├── render/pulse.test.ts
├── debug/api.test.ts
└── lab/report.test.ts, play.test.ts, bench.test.ts, kills.ts, kills-brick.test.ts, kills-orbit.test.ts
```

**Structure Decision**: single project as in earlier features, plus a root `lab/` folder for the dev tool. It sits outside `src/` so the bundle cannot reach it and outside `tests/` because it is a command, not a test; `tsconfig.json` and the ESLint Node globals block include it. Tests import from `lab/` and `src/core/`.

## Slices

Three slices, in dependency order; each PR ships tasks of one phase of [tasks.md](./tasks.md).

| Slice | Content | Visible to the player | Web QA |
|---|---|---|---|
| 1. Balance lab | `lab/`, `createBench`, report maths, determinism, "before" report; the plan docs and spec wording fixes | No (tooling and a core helper) | No |
| 2. Brick's constant Pulse | Pulse rule and numbers, pulse event and sound, hit-sound gap, area visuals, text, Pulse snapshot fields, Brick CI test, Pulse bench floor | Yes (`ui`) | Yes |
| 3. Orbit's far satellites | ring, tethers, numbers, tether visual, Satellites snapshot fields, Orbit CI test, full lab "after" report and band | Yes (`ui`) | Yes |

## Verification

- Unit: Pulse rhythm, damage below 1, a Cube reaching Brick's body despite the push (SC-002); satellite gap at every count and angle, Cube, Chip and Slab pressed against Orbit hit within one turn (SC-003); sound selection limits (SC-005); bench and report maths, the same report twice, determinism of Brick and Orbit runs (SC-006).
- CI balance: kill band on seeds 2, 3, 5, 7, 9 and 10 to minute 5; bench floors.
- Lab: full report before (slice 1) and after (slices 2 and 3); the band line must pass at slice 3's merge, and each slice PR pastes the before and after per-hero table and bench.
- Web QA (slices 2 and 3, [quickstart.md](./quickstart.md)): screenshots at 1280×720 and 390×844 as Brick and as Orbit in a crowd; snapshot weapon summaries; sound counts; frame rate with the maximum number of enemies; Brick and Orbit hash in Chromium and WebKit after 10800 ticks.

## Complexity Tracking

| Item | Why needed | Simpler alternative rejected because |
|---|---|---|
| `lab/` folder outside `src/` and `tests/` | FR-006 needs a dev-only command that never ships | Inside `src/` risks being bundled and breaks the lint rule that `src/` is browser code; inside `tests/` it would be collected as tests |
| Worker threads in the lab | FR-006's 15-minute budget with 60 capped runs | One thread takes about 6 to 8 minutes today and grows with heroes; kept optional (`--threads 1` gives the same report) |
