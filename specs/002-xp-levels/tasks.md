---
description: "Task list for experience gems, levels and upgrades"
---

# Tasks: Experience gems, levels and a choice of three upgrades

**Input**: Design documents from `specs/002-xp-levels/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the core game logic and pure helpers (constitution III and VI), one per rule and per unit-testable acceptance scenario; scenarios that need a browser are verified once by Web QA following [quickstart.md](./quickstart.md). No tests for hypothetical timing or ordering.

**Organization**: phases group the work by layer and user story so they map onto slice PRs (see "Slices" at the end): **Phases 1–2 = setup and core logic** (no player-visible change), **Phases 3–4 = rendering and desktop UI**, **Phases 5–7 = touch, hidden page, game over and polish**.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1–US4)

---

## Phase 1: Setup (shared definitions) — slice 1

**Purpose**: constants, types, visual key and strings every later task uses.

- [x] T001 [P] Add `GEM_XP`, `GEM_CAP` (200), `GEM_HALF` (5), `GEM_COLLECT`, `GEM_SPEED` (6), `PICKUP_RADIUS` (64), `UPGRADE_MAX_LEVEL` (5), `OFFER_SIZE` (3), the per-level upgrade steps of research.md R3 and the spread turn table of research.md R4 (cos/sin of 10°, 20°, 30° as numeric literals) in src/core/balance.ts
- [x] T002 [P] Extend the plain types in src/core/types.ts per data-model.md: `UpgradeKind`, `UpgradeLevels`, `Gem` (`Gem.id`, `Gem.x`, `Gem.y`, `Gem.px`, `Gem.py`, `Gem.target`), `Player.level`, `Player.xp`, `Player.upgrades`, `Player.offersOwed`, `Player.offer`, `RunState.gems` and the optional `InputCommand.choice`; `EMPTY_COMMAND` unchanged
- [x] T003 [P] Add the visual key `pickup.xp` (10 px, `0x8cf05a`) and `UI_COLORS` entries `xpBarFill`, `xpBarBack`, `card`, `cardHighlight` in src/assets/manifest.ts (contracts/core-api.md)
- [x] T004 [P] Add `levelShort(n)`, `levelUp`, `offerHint`, `upgradeLevel(n)`, `levelReached` and `UPGRADE_TEXT` (name and description of the six kinds, research.md R3) in src/ui/text.ts, with a unit test that every `UpgradeKind` has a non-empty name and description in tests/ui/text.test.ts

---

## Phase 2: Foundational (deterministic core and test-mode view) — slice 1

**Purpose**: every rule of the feature in `src/core/` plus the snapshot fields; no player-visible change yet. Covers US3 (reproducible offers) entirely.

- [x] T005 Implement `UPGRADE_KINDS` (fixed order), `xpToNext(level)` and the derived stats `boltDamage`, `boltCooldown`, `boltsPerShot`, `heroSpeed`, `maxHealth`, `pickupRadius` from `Player.upgrades` (data-model.md) in src/core/upgrades.ts
- [x] T006 Extend `createRun` with `Player.level` 1, `Player.xp` 0, `Player.upgrades` all 0 in `UPGRADE_KINDS` key order, `Player.offersOwed` 0, `Player.offer` null and `RunState.gems` empty (data-model.md); move players at `heroSpeed(player)`; copy `Gem.px`/`Gem.py`; and rewrite `stepRun` to the tick order of data-model.md (decision step 0 first, gem step 8, offers step 10 after the game-over check), calling the functions of T007 and T008 (stubs until they land), in src/core/run.ts
- [x] T007 [P] Implement `dropGem(state, x, y)` (new `Gem.id` from `RunState.nextId`, `Gem.x`/`Gem.y` and `Gem.px`/`Gem.py` at the dead Cube's position, `Gem.target` -1 (data-model.md), `RunState.gems` capped at `GEM_CAP` by removing the oldest) and `updateGems(state)` (skip entirely when `RunState.invulnerable`, data-model.md; pull by the nearest living player whose `pickupRadius` contains the gem, sticky `Gem.target`, reset to -1 if that player is not living, fly at `GEM_SPEED`, collect within `GEM_SPEED + GEM_COLLECT`, add `GEM_XP` to `Player.xp` and raise `Player.level` / `Player.offersOwed` for every requirement crossed, data-model.md step 8) in src/core/gems.ts
- [x] T008 [P] Implement `drawOffers(state)` (players in id order with `Player.offer` null and `Player.offersOwed` > 0; pool of kinds below `UPGRADE_MAX_LEVEL` in `UPGRADE_KINDS` order; `min(3, n)` draws with `nextInt` without replacement; empty pool sets `Player.offersOwed` to 0) and `applyChoices(state, commands)` (valid `InputCommand.choice` only; raise the chosen kind in `Player.upgrades`, Sturdy Frame heals 100; clear `Player.offer`; draw the next owed offer at once) per data-model.md in src/core/offers.ts
- [x] T009 [P] In src/core/combat.ts: a Cube killed by a Bolt calls `dropGem` at its position; Bolt hits use `boltDamage(owner)`; firing resets `Player.cooldown` to `boltCooldown(player)` and fires `boltsPerShot(player)` Bolts aimed at the nearest distinct Cubes in the target square, then spread around the nearest with the turn table (research.md R4), ids in firing order
- [x] T010 [P] Unit tests for upgrades: each derived stat at levels 0 and 5, `xpToNext` strictly growing, and the pin `GEM_SPEED > heroSpeed` with Quick Step at max level (review note e), in tests/core/upgrades.test.ts
- [x] T011 [P] Unit tests for gems (US1 scenarios 1 and 2 at core level): a kill drops a gem at the Cube's position; the 201st gem removes the oldest; a gem outside the radius stays, inside it flies and is collected and adds 1 xp; a gem keeps flying to a hero running away at top speed and reaches it; xp crossing the requirement raises the level with leftover carried; one collection crossing two requirements owes two offers; `invulnerable` collects nothing, in tests/core/gems.test.ts
- [x] T012 [P] Unit tests for offers and decision steps (US2 at core level): an offer holds three different kinds none at max level; only the remaining kinds when fewer than three; no offer and no pause when none remain; while an offer is pending `stepRun` with no or an invalid choice leaves `tick`, positions and the hash unchanged; a valid choice raises that upgrade and the next `stepRun` advances; two owed offers come one after the other; Sturdy Frame heals 100, in tests/core/offers.test.ts
- [x] T013 [P] Unit tests for combat with upgrades: damage level kills a Cube in one hit; cooldown level shortens the interval; with two Bolts per shot and two Cubes in range each Cube gets a Bolt, with one Cube the second Bolt is turned by the first table entry, in tests/core/combat.test.ts
- [x] T014 [P] Unit tests for US3 scenario 1 / SC-004 and SC-002: same seed and same commands including choices (a script that picks index 0 whenever an offer is pending) run twice give equal offers at every level-up and equal `hashState` after every call, a different choice sequence gives a different hash (tests/core/determinism.test.ts); a "walk to the nearest gem" input script with seed 12345 reaches level 2 before tick 3600 (tests/core/balance.test.ts)
- [x] T015 [P] Extend `snapshot().run` with `gems` and each player with `level`, `xp`, `xpToNext`, `upgrades` and `offer` (`[{ kind, level }]` or null) per contracts/debug-api.md in src/debug/api.ts, with a unit test in tests/debug/api.test.ts
- [x] T016 Keep `main` playable until the offer screen lands: while the local player's `Player.offer` (data-model.md) is non-null, `GameScene` sends one decision step with `{ ...EMPTY_COMMAND, choice: 0 }` per frame (a temporary stand-in marked `TODO(T021)`, removed by T021), in src/scenes/GameScene.ts

**Checkpoint**: `pnpm test` covers every rule; `pnpm lint` passes the core determinism rules; the game plays as before except that Cubes leave gems that are not drawn yet and each level-up silently takes the first offered upgrade (T016), so `main` stays playable between slices; no release is cut before slice 3.

---

## Phase 3: User Story 1 - Collect experience and level up (Priority: P1) — slice 2

**Goal**: gems are drawn and fly to Dash; the HUD shows the experience bar and the level.

**Independent Test**: quickstart.md rows Smoke, US1-1 / SC-001, US1-2, SC-002.

- [x] T017 [US1] Draw gems from a `VisualPool` of `GEM_CAP` objects with visual key `pickup.xp`, interpolated, on the world camera, cleared on Restart, in src/scenes/GameScene.ts
- [x] T018 [US1] Add the experience bar under the health bar (fill `xp / xpToNext(level)`) and a `Lv n` label from `TEXT.levelShort`, laid out for phone and desktop in `layout()`, and scale the health bar by `maxHealth(player)` instead of `HERO_MAX_HEALTH`, in src/scenes/GameScene.ts

---

## Phase 4: User Story 2 - Choose one of three upgrades, desktop (Priority: P1) — slice 2

**Goal**: the offer screen appears at each level-up and the keyboard chooses.

**Independent Test**: quickstart.md rows US2-1 / SC-003, US2-1b.

- [x] T019 [P] [US2] Implement `offerCards(width, height, count)` and `cardAt(cards, x, y)` (contracts/core-api.md: stacked when taller than wide, side by side otherwise, at least 56 px tall, inside a 16 px margin) in src/ui/offerLayout.ts, with unit tests for 1280×720, 390×844 and 844×390 and the hit test in tests/ui/offerLayout.test.ts
- [x] T020 [P] [US2] Implement `OfferPanel` (dim background, `TEXT.levelUp` title, one card per offered kind with name, `TEXT.upgradeLevel(level + 1)` and description, highlight, `TEXT.offerHint`), positioned from `offerCards`, colors from the manifest, all objects returned for the UI camera, in src/scenes/OfferPanel.ts
- [x] T021 [US2] Wire the offer into `GameScene`, removing the temporary auto-choice of T016: while the local player's `offer` is non-null, the scene does not accumulate time; record `offerShownAt` when an offer appears (re-armed per new offer), highlight card 0, reset the joystick; after 500 ms, 1/2/3 (top row and numpad) choose, arrows move the highlight, Enter chooses it; a choice runs one `stepRun` with `{ ...EMPTY_COMMAND, choice }` for the local player; P/Escape do nothing while an offer is shown; the offer screen is drawn instead of the paused screen; in test mode while paused the first key resumes (research.md R6), in src/scenes/GameScene.ts
- [x] T022 [US2] Size the Bolt pool for the maximum upgrades (`ceil(BOLT_RANGE / BOLT_SPEED / boltCooldown at max) + 1` shots × `boltsPerShot` at max, per player; plan.md decision 10) in src/scenes/GameScene.ts

**Checkpoint**: a full desktop run with gems, levels and keyboard choices; Web QA can play slice 2.

---

## Phase 5: User Story 2 - Choose by touch, portrait and landscape (Priority: P1) — slice 3

**Goal**: a tap on a card chooses on a phone; nothing chooses by accident.

**Independent Test**: quickstart.md rows US2-2 / SC-003, Note a.

- [x] T023 [US2] Tap and click on cards: on pointer down after the input delay over card `i` (`cardAt`) remember the pointer id and `i`; on pointer up of the same pointer over the same card choose `i`; anything else is dropped; while an offer is shown the joystick takes no new touch and the touch pause button is hidden (review note a), in src/scenes/GameScene.ts
- [x] T024 [US2] Relayout the offer panel on resize and orientation change while an offer is open (cards stacked in portrait, side by side in landscape), keeping the highlight and dropping a tap in progress, in src/scenes/GameScene.ts and src/scenes/OfferPanel.ts

---

## Phase 6: Hidden page and User Story 4 - Level at game over (Priority: P2) — slice 3

**Goal**: an open offer survives a hidden page; the game-over screen shows the level reached.

**Independent Test**: quickstart.md rows Note b, US4-1 / SC-005.

- [x] T025 [US2] On the game's HIDDEN event while an offer is shown, do not pause the scene; clear `offerShownAt` so the 500 ms input delay re-arms when the page is shown again; the offer screen (not the paused screen) is what the player sees on return (review note b), in src/scenes/GameScene.ts
- [x] T026 [US4] Show `TEXT.levelReached` and the local player's level on the game-over screen next to the time survived, relaid out for phone and desktop, in src/scenes/GameScene.ts

---

## Phase 7: Polish & cross-cutting — slice 3

- [x] T027 [P] Update CLAUDE.md "Debug and test mode" (snapshot also returns levels, experience, upgrades and the pending offer; `invulnerable=1` also disables gem pickup) and README.md "how to play" (gems, levels, choosing upgrades by key or tap)
- [x] T028 Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the quickstart.md Smoke row with `pnpm preview`, and one local try of the SC-006 procedure; tune balance constants in src/core/balance.ts only if T014 or play shows a success criterion missed

---

## Dependencies & Execution Order

- Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5 → Phase 6 → Phase 7.
- Phase 2: T016 after T006 and T008; T005 first (T007–T009 import it), then T006; T007, T008, T009 in parallel after T005 (T006 calls them through stubs); tests T010–T014 in parallel once their code exists; T015 needs only the types (T002) and T005.
- Phase 3: T017 and T018 touch the same file, run them in order.
- Phase 4: T019 and T020 in parallel; T021 needs both; T022 is independent of T019–T021 but in the same file as T021.
- Phases 5–6: all in `GameScene.ts`, sequential; T024 also touches `OfferPanel.ts`.
- Phase 7: T027 any time after T015; T028 last.

## Parallel Examples

- Phase 1: T001, T002, T003, T004 together.
- Phase 2: T007, T008, T009 together after T005; then T010–T015 together.
- Phase 4: T019 with T020.

## Implementation Strategy

Core first (slice 1, fully unit-tested), then the desktop experience (slice 2: gems, HUD, keyboard offer), then touch, page lifecycle, game-over level and docs (slice 3). Slices merge to `main` in order; no release is cut between slice 1 and slice 3.

## Slices

Each slice is one PR, in this order. Slice 1 also carries these design docs.

| Slice | Tasks | Count | Risk | Player-visible (`ui`) | Content |
|---|---|---|---|---|---|
| 1. Core: gems, levels, upgrades, offers | T001–T016 | 16 | high (determinism of `src/core`, game loop: decision steps, combat changes) | no: nothing new is drawn (the temporary auto-choice of T016 only makes Bolt stronger after level-ups); verified by unit tests and CI; the snapshot fields are test-mode only | all rules, snapshot fields, core unit tests |
| 2. Gems, HUD and the offer on desktop | T017–T022 | 6 | high (game loop and keyboard input: offer pause, choice command, input delay) | yes (`ui`): Web QA rows Smoke, US1-1, US1-2, SC-002, US2-1, US2-1b at 1280×720 | first playable level-ups |
| 3. Touch, hidden page, game-over level, docs | T023–T028 | 6 | high (touch input, page lifecycle) | yes (`ui`): Web QA rows US2-2, Note a, Note b, US4-1, SC-006 and the Smoke row at both sizes | completes the feature on phones |
