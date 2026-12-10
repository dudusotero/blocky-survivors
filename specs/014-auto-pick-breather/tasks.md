---
description: "Task list for auto-pick Breather"
---

# Tasks: Auto-pick Breather

**Input**: Design documents from `specs/014-auto-pick-breather/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core rule (SC-004: equivalence, hash, one guard test for the two unreachable cases, research.md R4) and the layout helper at four sizes (SC-005), one core test per acceptance scenario where it can run without Phaser, and the snapshot shape. Drawing and input are checked once by Web QA per [quickstart.md](./quickstart.md), reaching offers by walking in real time (research.md R8). No tests for cases under Later or for hypothetical timing.

**Organization**: one slice, one PR (14 tasks, label `ui`); the plan docs ride with it. Tasks marked **⚠ high-risk** touch the deterministic core, the input handling or the game loop.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 tick once and keep playing, US2 unticked changes nothing, US3 same run as by hand)

---

## Phase 1: Foundational — state and command (blocking)

**Goal**: the run state and the input command can carry the setting and the request.

- [ ] T001 ⚠ high-risk (determinism) Add `Player.autoBreather: boolean` after `offer` and `InputCommand.autoBreather?: true` in src/core/types.ts, with doc comments (data-model.md `Player.autoBreather`, `InputCommand.autoBreather`); add the field to every hand-built player object in tests (for example tests/debug/api.test.ts) so `pnpm typecheck` passes
- [ ] T002 ⚠ high-risk (determinism) Set `autoBreather: false` for every player in `createRun` in src/core/run.ts and assert it in tests/core/run.test.ts (FR-006, research.md R9); update the `stepRun` doc comment's decision-step line for the request; re-pin `PINNED` in tests/core/bench.test.ts (the new key on every player changes `start` and `after600` of every hero, as `facing` did in spec 011) and extend its comment with this reason (research.md R10)

**Checkpoint**: `pnpm typecheck` and `pnpm test` pass; the only pinned hash values that change are bench.test.ts's `PINNED`, and nothing else in tests/core changes.

---

## Phase 2: Core rule (US1, US2, US3)

**Goal**: the core turns the setting on from the request and settles every owed Breather-alone offer of an auto player at once, as by hand.

**Independent Test**: tests/core/autoBreather.test.ts.

- [ ] T003 ⚠ high-risk (determinism, game loop) In src/core/offers.ts add `isBreatherAlone(offer)`, `autoPick(state, player)` (the only place that records the auto-pick's `upgrade`, with a comment pointing to research.md R2) and `settleOffers(state, player)`; make `drawOffers` and `applyChoices` use `settleOffers`; in `applyChoices` set `player.autoBreather = true` when the command has `autoBreather: true` and the chosen card is Breather of a Breather-alone offer, before applying the card and settling (data-model.md Offers and step order, research.md R1, R3)
- [ ] T004 [P] [US1] In tests/core/autoBreather.test.ts (new; build every slot at its top level with `startItems`, reach levels by giving experience or with `walkToGems` from tests/core/scripts.ts): US1 AS2 — choosing Breather with `autoBreather: true` sets the setting, heals by `BREATHER_HEAL` and, with two offers owed, settles the second in the same decision step; US1 AS3 — the next level-up of an auto player leaves `offer` null after the tick, raises the level, heals, and that tick's events hold `levelUp` and `upgrade`
- [ ] T005 [P] [US2] In tests/core/autoBreather.test.ts: US2 AS1 — choosing Breather without the request leaves `autoBreather` false and the next Breather-alone offer pending
- [ ] T006 [P] [US3] In tests/core/autoBreather.test.ts: US3 AS1 / FR-005 — same seed, hero and walking script (`walkToGems`), one run sending the request at its first Breather-alone offer and one taking Breather by hand each time; after each ordinary tick of both runs, and at a level-up tick only after the by-hand run's decision step, once the by-hand run has taken its first Breather, the states are equal apart from `autoBreather` and `events`, the generator included; and the same seed and commands (requests included) give the same `hashState` twice (SC-004)
- [ ] T007 [P] In tests/core/autoBreather.test.ts: one guard test (research.md R4) — an auto player whose build still has an eligible item card gets a pending offer, and a request sent with an item-card choice leaves a player's setting off

**Checkpoint**: core done; `pnpm test` passes.

---

## Phase 3: Offer screen (US1, US2)

**Goal**: the Breather-alone offer shows the checkbox, B / click / tap toggle it with the cards' rules, and taking Breather sends the request.

**Independent Test**: tests/ui/offerLayout.test.ts; quickstart.md Q1 to Q3.

- [ ] T008 [P] [US1] Add `autoBreatherLabel: 'Auto-pick Breather from now on'` and `autoBreatherKey: 'B'` to `TEXT` in src/ui/text.ts (FR-001)
- [ ] T009 [P] [US1] Add `breatherScreen(width, height)` and its constants to src/ui/offerLayout.ts (data-model.md Breather screen layout `BreatherScreen.titleBottom`, `BreatherScreen.card`, `BreatherScreen.checkbox`, `BreatherScreen.box`, `BreatherScreen.label`, `BreatherScreen.hintTop`; research.md R5), and a test in tests/ui/offerLayout.test.ts at 1280×720, 390×844, 844×390 and 640×280: all parts inside the screen within the margin, no overlap in the order title, card, checkbox, hint (hint reserved two lines at widths under 640), checkbox ≥ 44×44, `offerCardParts(card).description.height ≥ 18`, label font ≥ 12 (FR-008, SC-005)
- [ ] T010 [US1] In src/scenes/OfferPanel.ts draw the checkbox (box rectangle with a tick mark, label with the key) from `breatherScreen` when the offer is Breather alone, place the title, card and hint from it, keep `offerCards` for every other offer; expose `checkbox: CardRect | null` and `setTicked(ticked)` (research.md R5)
- [ ] T011 ⚠ high-risk (input) In src/scenes/GameScene.ts add `autoTicked` and `checkboxPress` (data-model.md Offer screen view state `autoTicked`, `checkboxPress`): reset both in `syncOffer` and `startRun`; B in `onOfferKey` toggles once `offerReady()` and only for a Breather-alone offer; on pointer down a press inside `offerPanel.checkbox` of a ready offer is recorded (not a card press); on pointer up the same pointer, not cancelled, lifted inside it with the offer still shown and ready toggles it; `choose()` adds `autoBreather: true` to the command when ticked and the offer is Breather alone (research.md R6, FR-001, FR-002)
- [ ] T012 [US1] Test mode: `players[i].autoBreather` and top-level `offerScreen` in src/debug/api.ts per contracts/debug-api.md, from a new `GameSession.offerScreen()` in src/scenes/GameScene.ts (null unless scene `game` is on top and the local offer is shown); update the `step()` doc comment; extend tests/debug/api.test.ts for the two fields (FR-007, research.md R7)

**Checkpoint**: the feature is playable; `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.

---

## Phase 4: Polish

- [ ] T013 [P] Update CLAUDE.md's debug line (`autoBreather`, `offerScreen`, `step` stops only at a level-up whose offer holds the run, contract `specs/014-auto-pick-breather/contracts/debug-api.md`) and README.md (how-to-play paragraph: the checkbox and B; debug paragraph: `step` wording)
- [ ] T014 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, then quickstart.md Q1 to Q4 against `pnpm preview` once as a smoke check before handing the PR to Web QA

---

## Dependencies

- T001 → T002 → T003 → T004 to T007 (tests in one new file; write them together after T003, or test-first against T003's signatures).
- T008 and T009 depend on nothing in the core and can run alongside Phase 2.
- T010 needs T008 and T009; T011 needs T003 and T010; T012 needs T001 and T010.
- T013 and T014 last.

## Parallel examples

- After T003: T004 to T007 (one file, one author) alongside T008 and T009.
- After T010: T011 and T012 touch GameScene.ts both; do them one after the other.

## Slices

One slice, one PR, all 14 tasks (T001–T014), label `ui`. There is no clean core-vs-UI split of at least about 6 tasks each: the core part is 7 tasks (T001–T007) but has nothing a player can see, and the UI part (T008–T012) is 5 tasks and cannot ship without the core. Total size stays under 15 tasks.

## High-risk tasks

| Task | Area | Why |
|---|---|---|
| T001 | determinism of `src/core` | New state field changes `JSON.stringify(state)` and the hash; new command field travels over the network. |
| T002 | determinism of `src/core` | Default must be set for every player in every run (Restart, Change hero). |
| T003 | determinism, game loop | Changes when offers are drawn and applied at the end of a tick and in the decision step; must stay equal to the by-hand run (T006 proves it). |
| T011 | input | Keyboard B and pointer press-and-lift on the offer screen next to the existing card, joystick and pause handling; must not change item offers or let a held thumb toggle. |

## Implementation strategy

MVP is the whole feature (all three stories are P1 and share the core rule): build Phase 1 and 2 first and get the core tests green, then the screen, then docs and the smoke check. Commit after each phase.
