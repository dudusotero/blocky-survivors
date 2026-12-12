---

description: "Task list for hero skills"
---

# Tasks: Hero skills

**Input**: Design documents from `specs/029-hero-skills/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: the spec asks for them (SC-001) and constitution VI sets the bar: unit tests for the rules and one check per acceptance scenario (Web QA per quickstart.md); no tests for the timing cases accepted in research R6, R7 and R11.

**Organization**: the three skills share one state entry, one command field, one button and one HUD part, so phases follow the slices of plan.md "Slicing proposal", and each task names the stories it serves. Slice 1 = Phase 2 (T001–T010), slice 2 = Phase 3 (T011–T018), slice 3 = Phase 4 (T019–T026), slice 4 = Phase 5 (T027–T034), slice 5 = Phase 6 (T035–T042).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user stories of spec.md (US1 to US6); none when a task serves all of them

---

## Phase 1: Setup

No setup: no new dependency, folder or configuration. The first slice PR also carries this feature's documents (`specs/029-hero-skills/`).

---

## Phase 2: Foundational — rules, command and wire (slice 1, risk high, not `ui`)

**Purpose**: the core knows the three skills and a command can carry a press, also over the relay. Nothing sends one yet, so the game plays as before.

- [x] T001 **Before any change in `src/`**: create `tests/core/skills.test.ts` with the state hashes, recorded on main, of scripted runs without a press: each hero alone and one two-player run (Brick and Orbit), with `tests/core/scripts.ts`, long enough to hold damage, level-ups and a Pulse push, with a boss set due early as `tests/core/bossFixtures.ts` does; the test compares them every 60 ticks and at the end (FR-001, SC-001, research R3). It passes on main as it stands and after every later task
- [x] T002 Add the types and numbers: `SkillKind`, `Player.skill` (data-model.md `SkillUse.effect`, `SkillUse.recharge`), `InputCommand.skill` and the events `zip`, `bulwark`, `overclock` to `src/core/types.ts`; `ZIP_DISTANCE`, `BULWARK_PUSH` and the tick counts to `src/core/balance.ts`; `SKILL_STATS` (data-model.md `Skill.name`, `Skill.effectTicks`, `Skill.rechargeTicks`), `bulwarkOn` and `overclockOn` to the new leaf `src/core/skills.ts`; the three events as `null` in `EVENT_SOUNDS` of `src/audio/select.ts`, which must name every event (research R1) (depends on T001)
- [x] T003 Create `src/core/skillStep.ts` with `useSkill`, `countSkills` and `endSkillEffect` and call them: the use in `movePlayers` of `src/core/run.ts` before the walk, the countdown after `updateReviving`, `endSkillEffect` beside every `dropFallenTiles` of a falling hero in `src/core/run.ts`, `src/core/combat.ts` and `src/core/bosses.ts` (research R2, R3, R5); test in `tests/core/skills.test.ts`: no entry before the first use, one event per use, ready again exactly one recharge later, a press while recharging, while down, in an offer's step or with a give-up changes nothing, a fall ends the effect and not the recharge (US5 AS2) (depends on T002)
- [x] T004 [US1] Zip in `src/core/skillStep.ts` and `movePlayers` (research R4; FR-002): exactly `ZIP_DISTANCE` along the tick's axes or `facing`, in place of the walk, `facing` updated, `crowd` 1; test in `tests/core/skills.test.ts`: 8 directions, half-tilted axes, enemies in the way, standing still along the last move and to the right at the start, and out of a Slam from its centre in each of the 8 directions with the use in the land tick (US1 AS1, AS2) (depends on T003)
- [x] T005 [US2] Move the enemy push of `firePulse` (`src/core/weapons.ts`) to `pushAway(state, pushes, distance)` in `src/core/collision.ts`, in equal steps of at most 8 units with the same arithmetic for Pulse's 8 (research R5); `tests/core/pulse.test.ts` and the hashes of T001 pass unchanged (depends on T001)
- [x] T006 [US2] Bulwark: `pushFromBulwark` right after `resolveCollisions`, and the guard `bulwarkOn` where `stepBosses`, `stepBurns` and `applyContactDamage` take health (research R2, R5; FR-002); test in `tests/core/skills.test.ts`: contact, an attack hit and a burn take nothing and record no hurt event for 180 ticks and do from the 181st, a lone touching enemy ends the tick `BULWARK_PUSH` further from Brick's centre, a boss is not pushed, another player still takes damage (US2 AS1) (depends on T003, T005)
- [x] T007 [US3] Overclock: the halving in `weaponTicks` and doubling in `satelliteSpeed`, `Holder.skill`, `slotInterval` moved from `startTimer` of `src/core/offers.ts` to `src/core/stats.ts`, and the cut of running timers at the use (research R6; FR-002); test in `tests/core/skills.test.ts`, table-driven: each of the 9 weapons and 9 fused forms before, during and after the 300 ticks, with Pulse and Plateshock at 7, the satellites' speed and re-hit, timers cut at the start and left alone at the end (US3 AS1) (depends on T003)
- [x] T008 [P] [US5] Put `s: 1` on the wire in `commandToWire` and `parseCommand` of `src/net/protocol.ts` (contracts/command.md) and correct the comment about optional fields in `src/net/stateCodec.ts`; test in `tests/net/protocol.test.ts`: a press round-trips, `s` as 0, `true` or `"1"` is refused, a command without a press encodes as before; in `tests/net/stateCodec.test.ts`: a state with and one without `skill` entries keep their hash through the text (depends on T002)
- [x] T009 [US5] Let `produce` of `src/net/session.ts` take the skill flag as an optional argument (so `GameScene` compiles unchanged until T032) and put it in the first command it makes only (research R7); test in `tests/net/session.test.ts`: one command of a batch carries it, a call that makes no command sends none; add `tests/net/scenarios029.test.ts` with `tests/net/harness.ts`: Dash and Brick each use their skill, both pages hold both entries and equal hashes at every 60th tick, and a page that drops and rejoins during an effect has the same entries and hash (US5 AS1) (depends on T004, T006, T008)
- [x] T010 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; run `pnpm balance` and confirm the report equals main's (the bot presses nothing yet); confirm `git diff --stat origin/main -- relay src/scenes` is empty

**Checkpoint**: skills work in the core and in lockstep; every run without a press is unchanged.

---

## Phase 3: User Story 6 — Heroes stay even (P2) (slice 2, risk normal, not `ui`)

**Goal**: the lab's bot uses the skills and the report meets FR-008's targets. Every rule that moves the balance is in before any number is tuned.

**Independent Test**: quickstart.md part B.

- [x] T011 [US6] Save the full `pnpm balance` report of the branch before any change, as the "before" of the PR (per-hero table, band line, boss table and damage bench)
- [x] T012 [US6] Add `BOT_CROWD` (5) and `wantsSkill(state)` to `lab/bot.ts` by contracts/lab-cli.md and research R13: run state only, no random number; reuse the steering's overlap helpers (depends on T011)
- [x] T013 [US6] Add `skill: true` to the bot's command after its move for the tick is known, also on a held move and never with an offer's answer, in `lab/bot.ts` (and where `lab/` builds its commands) (depends on T012)
- [x] T014 [US6] Test the rule in `tests/lab/play.test.ts`: each hero presses in its cases and not when recharging, Dash not without a move, Orbit at 300 units from a boss and not at 301, crowded at 5 and not at 4; the same seed gives the same run twice (depends on T013)
- [x] T015 [US6] Run the full lab (`pnpm balance`, seeds 1 to 20) with FR-001's starting numbers and check `Band` for Brick and Orbit, `Spread` and `Boss targets`. All pass: keep the numbers. One fails: tune in the order of research R12, one number at a time, inside FR-001's ranges and crowded 4 to 6, and judge each value by the full lab only. Never touch waves, enemies, bosses, weapons or hero stats (depends on T013)
- [x] T016 [US6] **STOP if T015 cannot meet the targets inside those ranges**: change nothing outside them, push the branch, escalate to `bot:Coordinator` with the report and the values tried, and end the turn (FR-008). When T015 passes, tick this task with the note "not needed" (depends on T015) — not needed: T015 passes with the starting numbers
- [x] T017 [US6] Run `tests/lab` and confirm the CI bands pass on their seeds with the final numbers; if T015 changed a number, update it in data-model.md (the spec keeps its starting values) (depends on T015)
- [x] T018 [US6] Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; run `pnpm balance` twice and confirm equal reports; paste the before and after per-hero table, band line, boss table and damage bench in the PR (SC-006) (depends on T014, T016, T017)

**Checkpoint**: the numbers are final; players still see the same game.

---

## Phase 4: Look, sound and HUD layout (slice 3, risk normal, not `ui`: nothing can start a skill yet)

**Goal**: everything a use shows and plays, and where the HUD part sits, ready before the button exists.

**Independent Test**: unit tests; a look at the three effects with a local key binding that is never committed.

- [x] T019 [P] Add `skill.zip`, `skill.bulwark`, `skill.overclock` (shapes), the effect styles and `sound.zip`, `sound.bulwark`, `sound.overclock` to `src/assets/manifest.ts` (research R10; FR-006); extend `tests/assets/manifest.test.ts`: the colours stay out of `DANGER_RED`'s hue by the rule the file applies today, sounds under 0.5 s
- [x] T020 Map the three events to their sounds in `EVENT_SOUNDS` of `src/audio/select.ts`; update the key count to 21 in `tests/audio/select.test.ts` and `tests/debug/api.test.ts` and test one sound per use, for any player (depends on T019)
- [x] T021 [US1] Create `src/render/effects/skills.ts` with the detector of the three events: Zip's streak of 24 ticks from the previous position to the new one, the two start bursts of 12 ticks, all through the engine's `grant`; register the kinds `zip`, `bulwark`, `overclock` in the engine and the `started` counts (research R10) (depends on T019)
- [x] T022 Test in `tests/render/skillEffects.test.ts`: the streak's ends, the counts per use, gone after its ticks, and with four players using skills in one tick the caps of 256 particles, 64 trails and 12 lights hold (64 particles under Reduce effects), with no `flash` or `shake` (SC-001) (depends on T021)
- [x] T023 [US2] [US3] Draw in `src/scenes/EffectsLayer.ts`, from the state while `effect` is above 0 and for every player, Bulwark's shell around Brick and Overclock's stronger light and weapon halos, constant in brightness under Reduce effects and without a new light (research R10) (depends on T021)
- [x] T024 [US3] Size the pools of Bolts, rivets, Stamper blocks and Skimmer tiles in `src/scenes/GameScene.ts` for a running Overclock (research R10), so no projectile that hits is left undrawn
- [x] T025 [P] [US4] Create `src/ui/skillLayout.ts` with `skillButton`, `skillIndicator`, `skillFill` and the circle hit (data-model.md `SkillHud.kind`, `SkillHud.rect`, `SkillHud.fill`, `SkillHud.hint`), and let `bossHudLayout` in `src/ui/bossHudLayout.ts` take the part on screen (research R8), unused by the scenes until T029; test in `tests/ui/skillLayout.test.ts` and `tests/ui/bossHudLayout.test.ts` at 1280×720, 390×844, 844×390 and 640×280: inside the screen, no overlap with any part FR-004 names, the bar from x 316 at 640×280 and unchanged elsewhere
- [x] T026 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; look once at each effect at 1280×720 with a local key binding, with and without Reduce effects, then remove the binding and confirm `git diff` has none; confirm `git diff --stat origin/main -- src/core lab` is empty

**Checkpoint**: main still plays the same; a use would now be seen and heard.

---

## Phase 5: User Stories 1 to 5 — Controls, HUD and test mode (slice 4, risk high: input and the run loop in a room, `ui`) 🎯 MVP

**Goal**: the whole skill in the player's hands: Space and the button use it, the HUD shows it, friends see it.

**Independent Test**: quickstart.md parts C and D.

- [x] T027 [P] Create `SkillPress` in `src/input/skillPress.ts` (data-model.md `SkillPress.pending`; research R7) and test it in `tests/input/skillPress.test.ts`: a press waits through a frame without a tick, is handed out once, two presses before a tick are one, and `clear()` drops it
- [x] T028 [US4] Create `src/scenes/SkillView.ts`: icon, fill, bright ring, dimmed while down, "Space" at 12 px on the indicator, the round button once the page has seen a touch, laid out again on resize (FR-004)
- [x] T029 [US4] Wire the view into `src/scenes/GameScene.ts`: `playControlsShown()` out of `chatShown()`, shown and hidden with it, the button also hidden while the chat list is open; give the part on screen to `bossHudLayout` and to the `avoid` lists of the boss arrow (`src/scenes/BossLayer.ts`) and the chat bubbles (research R8) (depends on T028)
- [x] T030 [US1] Keyboard and the single-player loop in `src/scenes/GameScene.ts`: Space presses while `playControlsShown()` is true, also while the chat list is open (on touch only the round button hides then), the first tick of the frame carries the press, `clear()` when the play controls hide and at a run's start, and `create()` sets `ignoreKeysBefore` to `performance.now()` (research R7; FR-003) (depends on T027, T029)
- [x] T031 [US4] Touch in `src/scenes/GameScene.ts`: a touch that starts on the button presses and never steers, whatever it does next; other touches and a steering finger keep their role; whether the button was shown is read before the touch is recorded (FR-003) (depends on T030)
- [x] T032 [US5] The room's loop in `src/scenes/GameScene.ts`: pass the press to `produce`, clear it once `producedUpTo` grew, keep it in a stalled run and clear it on a friend's pause or a rejoining screen (research R7) (depends on T030)
- [x] T033 Add `players[i].skill` and `skillHud` to `src/debug/api.ts` and its source in `GameScene` (contracts/debug-api.md; FR-007); test in `tests/debug/api.test.ts`: before a use, during, recharging and down (depends on T029)
- [x] T034 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; smoke check only: quickstart.md C1, C5 at 390×844, C6 and D1, no console error. Web QA plays all of parts C and D (SC-002 to SC-005) on the PR (depends on T031, T032, T033)

**Checkpoint**: the skill is complete in play on desktop, on phones and in rooms.

---

## Phase 6: Select card line and documents (slice 5, risk normal, `ui`)

**Goal**: a player learns of the skill before the run and in the README. T035 to T038 can be built while slice 4 is in review; the slice merges after it.

**Independent Test**: quickstart.md part E.

- [ ] T035 [P] Add `HERO_TEXT[hero].skill` (data-model.md "Card line"; FR-005) to `src/ui/text.ts` and the three exact texts to `tests/ui/text.test.ts`
- [ ] T036 Lay out the line in `src/ui/selectLayout.ts` (`SelectCardLayout.skill`) with the spacing chosen in research R9 (depends on T035)
- [ ] T037 Draw the line in `src/scenes/TitleScene.ts`, its rectangle included in the card's `content` of the snapshot (depends on T036)
- [ ] T038 Extend `tests/ui/selectLayout.test.ts`: the skill line joins every "text inside the card" check, spec 007's cases pass unchanged, and 1280×720 keeps its card rectangles with the wide font model too (review note 1, research R9) (depends on T036)
- [ ] T039 [P] Update `README.md`: how to play and controls (Space, the round button at the bottom right, one skill per hero with its recharge), the heroes' skills with the final numbers of `src/core/balance.ts`, and in the Roadmap move hero skills from Next to Done (FR-008)
- [ ] T040 [P] Update `CLAUDE.md`: `skill` and `skillHud` and this feature's contract in the test mode's list, 21 sound keys, the new `effects.started` kinds, the bot's contract in the `pnpm balance` row, and the new modules in Architecture (FR-007)
- [ ] T041 Check the documents against the code: every number, key, field name and path they name for this feature (depends on T039, T040)
- [ ] T042 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`; screenshots of the select per quickstart.md E1 and no console error (depends on T037, T038, T041)

**Checkpoint**: feature complete.

---

## Dependencies & Execution Order

- Slice 1 (T001 to T010) blocks everything. T001 comes before any change in `src/`.
- Slice 2 (T011 to T018) and slice 3 (T019 to T026) need slice 1 and share no code file (only the checkboxes of this list): they can run in parallel.
- Slice 4 (T027 to T034) needs slices 2 and 3 merged.
- Slice 5 (T035 to T042) merges after slice 4; T035 to T038 need only main.

### Parallel examples

- In slice 1, after T002: T008 beside T003.
- In slice 3: T019 and T025.
- In slice 5: T035, T039 and T040.
- Two workers: slice 2 and slice 3; then slice 4 and the select part of slice 5.

## Implementation Strategy

Slices 1, 2 and 3 change nothing a player can see. The skill reaches players whole with slice 4, the MVP, with its effects, sounds and tuned numbers already in place. Slice 5 tells them about it. Each slice is one PR that leaves main playable; Web QA plays slices 4 and 5.
