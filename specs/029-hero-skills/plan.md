# Implementation Plan: Hero skills

**Branch**: `feat/180-hero-skills-s1` | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/029-hero-skills/spec.md` (GitHub issue #180), building on specs 003, 007, 008, 009, 017, 019, 021, 022, 024, 026 and 027

## Summary

A player's input command gains an optional `skill: true`. In the tick that consumes it the core starts the hero's skill: Zip moves Dash 120 units before the walk, Bulwark keeps Brick from losing health for 180 ticks and pushes what touches it, Overclock halves every weapon interval of Orbit for 300 ticks. The state gains one optional entry per player, written at the first use, so runs without presses keep their hashes. The balance lab's bot uses the skills by a fixed rule and the numbers are checked against the lab's targets. The view adds one press holder for Space and the touch button, the HUD indicator or button, an effect and a sound per skill, and a line on each select card. On the relay the press is one more optional field of a command.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A (nothing saved)

**Testing**: Vitest for the rules, the command on the wire, a co-op scenario, the bot, the press holder, the layouts and the snapshot; `pnpm balance` for the targets; Web QA per [quickstart.md](./quickstart.md), each acceptance scenario once

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game with a small relay

**Performance Goals**: the frame rate of today with every pool full; at most about twice today's projectiles for 5 s

**Constraints**: deterministic core; hashes of runs without presses unchanged; effects within 256 particles, 64 trails and 12 lights; the layout rules of FR-004 and FR-005

**Scale/Scope**: 3 skills, 1 command field, 1 state entry, 2 HUD parts, 3 effects, 3 sounds, 3 icons, 3 card lines

No open question: the spec's ten clarifications and [research.md](./research.md) settle everything.

## Key Decisions

1. **Core** (R1 to R6): a leaf module of constants and predicates and a module of steps. Use before the walk, push right after the collisions, countdown at the end of an ordinary tick. Overclock is two small changes in `stats.ts` that all 18 weapon forms inherit.
2. **State** (R3): `Player.skill` absent until the first use. Determinism is checked against hashes recorded on main before any change (T001).
3. **Press** (R7): one pure press holder for both devices and both modes; exactly one command carries a press; the core alone decides whether it counts.
4. **HUD** (R8): pure layout module; the boss bar moves only where it would meet the indicator.
5. **Effects** (R10): the start is an effect of the engine, the shell and glow are drawn from the state. The drawing pools grow for Overclock.
6. **Co-op** (R11): field `s` in a command. No relay change and no protocol number: rooms already pair equal game versions only.
7. **Lab** (R12, R13): start from the spec's numbers, tune only on a failing target, in a measured lever order, and escalate when the ranges are not enough.

## Determinism and co-op

| Question | Answer |
|---|---|
| How does a press travel? | `skill: true` in the local player's command for one step; in a room `"s":1` inside `cmds`, applied 15 steps later on every page |
| What enters the state and hash? | `players[i].skill` `{ effect, recharge }` from that player's first use on, and the step's `zip`, `bulwark` or `overclock` event |
| Does the protocol version change? | There is none; the relay pairs equal game versions, and the release that ships this has a new one. `relay/` is untouched |
| What happens on a rejoin? | The state text carries the entries, so effects and recharges continue in step; a press not yet sent is lost |
| Runs and states without presses? | Same commands, same states, same hashes; a state without entries decodes as before |

## Spec review notes resolved (PR #202, review 6307792755)

| Note | Resolution |
|---|---|
| FR-005: at 1280×720 with a wide font the line wraps, the card overflows and the select falls back to compact; the merged tests miss it | Verified by building it. Name and skill line are one block centred on the hero, at least 2 px from the card's top, and the passive gap is 1 px: 1280×720 stays regular at y 290, 140 px with both font models (R9). T038 pins it with the wide model. |
| A longer Overclock recharge is a weak lever for Orbit's Anvil time; 1350 gives the most room on the Spread line | Verified with ten full lab runs. 1350 is the first lever for Orbit and the Spread line, not for the Anvil time; values next to passing ones can fail (1260, 1320), so only a full lab run counts (R12). T015 carries the order, T016 the escalation. |

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | One button, one skill per hero, no setting, no dependency, no relay change. |
| II. Original content | PASS | Own names, numbers and texts; icons, effects and sounds made from code behind manifest keys. |
| III. Deterministic core | PASS | Rules in `src/core/` with whole-tick counts and `Math.sqrt` only; presses are commands; state is plain data; no rule reads the screen. |
| IV. Spec-driven factory | PASS | Issue #180, spec merged (PR #202); five slice PRs; nothing is deployed. |
| V. Proof of Done | PASS | Unit, net and lab tests; Web QA at 1280×720, 390×844 and 844×390 for the `ui` slices; the lab's before and after in slice 2. |
| VI. Proportionate rigor | PASS | One test per rule and scenario; the rare timing cases of R6, R7 and R11 are recorded, not built. |
| VII. Desktop and touch | PASS | Space and a 72 px button; texts of 12 px or more; portrait and landscape; pools stay fixed in size. |

Post-design re-check (after data-model, contracts and quickstart): PASS.

## High-risk areas touched

- **Game loop, collision and determinism** (`src/core/`): a changed float in the shared push or a state field written too early would change every hash. Covered by the recorded hashes, written first (T001).
- **Input** (`GameScene`): a press lost in a frame without a tick, spent by the key that closed a screen, or a button touch that steers. Covered by the press holder's tests (T027) and quickstart C5 and C6.
- **Co-op netcode** (`src/net/protocol.ts`, `src/net/session.ts`): a refused command ends the session. Covered by T008 and T009.

## Project Structure

### Documentation (this feature)

```text
specs/029-hero-skills/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── command.md       # the press in a command and on the wire
│   ├── debug-api.md     # players[i].skill, skillHud
│   └── lab-cli.md       # the bot's rules
├── checklists/requirements.md
└── tasks.md             # Phase 2
```

### Source Code (repository root)

```text
src/
├── core/
│   ├── balance.ts       # skill numbers
│   ├── types.ts         # SkillKind, Player.skill, InputCommand.skill, three events
│   ├── skills.ts        # NEW: SKILL_STATS, bulwarkOn, overclockOn
│   ├── skillStep.ts     # NEW: useSkill, pushFromBulwark, countSkills, endSkillEffect
│   ├── run.ts           # the three places of the tick
│   ├── collision.ts     # pushAway, shared with Pulse
│   ├── weapons.ts       # firePulse calls pushAway
│   ├── stats.ts         # halving, slotInterval
│   ├── offers.ts        # startTimer uses slotInterval
│   └── combat.ts, bosses.ts  # Bulwark's guard, the effect's end on a fall
├── net/                 # protocol.ts (field s), session.ts (first produced command), stateCodec.ts (comment)
├── input/skillPress.ts  # NEW
├── ui/
│   ├── skillLayout.ts   # NEW
│   ├── bossHudLayout.ts # room for the indicator, avoid
│   ├── selectLayout.ts  # the card line
│   └── text.ts          # card lines, "Space"
├── assets/manifest.ts   # icons, effect styles, sounds
├── audio/select.ts      # event to sound
├── render/effects/      # skills.ts NEW; engine, service: three kinds
├── scenes/              # SkillView.ts NEW; GameScene, EffectsLayer, BossLayer, TitleScene
└── debug/api.ts         # skill, skillHud
lab/bot.ts               # wantsSkill
tests/                   # core/skills, net/scenarios029, input/skillPress, ui/skillLayout, render/skillEffects NEW; others extended
README.md, CLAUDE.md     # last slice
```

**Structure Decision**: single project; the existing folders hold every change.

## Later (not built, not tested)

The spec's Later list. Also the preview and production mix of R11, the last-tick shockwave of R6 and the friend's-pause moment of R7.

## Complexity Tracking

Nothing to justify.

## Slicing proposal

Five PRs; the first carries this feature's documents. Task ids from [tasks.md](./tasks.md).

| Slice | Tasks | Needs | Parallel | Risk | `ui` |
|---|---|---|---|---|---|
| 1. Rules, command, wire | T001 to T010 (10) | main | no | high: determinism, collision, game loop, netcode | no |
| 2. Lab bot and tuning | T011 to T018 (8) | 1 | with 3 | normal: only numbers inside FR-001's ranges | no |
| 3. Look, sound and HUD layout | T019 to T026 (8) | 1 | with 2 | normal | no: nothing can start a skill yet |
| 4. Controls, HUD, test mode | T027 to T034 (8) | 2 and 3 | with the code of 5 | high: input, the run loop in a room | yes |
| 5. Select line, README, guide | T035 to T042 (8) | 4 | T035 to T038 can be built during 4; merges after it | normal | yes |

**What a player sees on main after each slice**:

1. The same game: nothing sends a press.
2. The same game. The lab's report measures heroes with their skills.
3. The same game. Effects, sounds and layouts wait for a press that nobody can make.
4. The whole skill at once: Space and the button work, the HUD shows the recharge, effects and sounds play, friends see them. The select does not mention it yet, which misleads nobody.
5. The select cards and the README name the skills, and the Roadmap lists the feature as done.

So no button without its effect and no card line without its skill reaches main. Slice 4 waits for slice 2 so that players never meet numbers that are about to change.

**Size**: slices 1 and 4 are the largest. Slice 1 needs no browser. In slice 4 the layout, the effects and the sounds are already merged, the docs are in slice 5, and the worker does only the smoke check of T034; Web QA plays the full list. If slice 1 still runs long, T008 to T010 (command on the wire and co-op scenario) can be their own PR after T007; until then nothing uses them.

**Conflicts**: slices 2 and 3 share no code file, only the checkboxes of tasks.md. Slices 4 and 5 share only `src/ui/text.ts` and `tests/debug/api.test.ts`, in different places.
