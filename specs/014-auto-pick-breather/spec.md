# Feature Specification: Auto-pick Breather

**Feature Branch**: `014-auto-pick-breather`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #72, "Auto-pick Breather: a checkbox to skip level-ups that only offer Breather". The issue body is the source of truth. It builds on the level-up offer of `specs/002-xp-levels/` (issue #2) and the build slots and Breather card of `specs/009-build-slots/` (issue #43), with the level-up sound of `specs/005-sound/` (issue #14) and the short landscape sizes of `specs/007-select-short-landscape/` (issue #32). Owner request (2026-12-09): once a build is full and every item is at its top level, every level-up offers Breather alone and still stops the run; a checkbox on that screen lets the player take Breather automatically for the rest of the run.

## Changes to earlier specs

This feature changes these behaviours of the merged specs; everything else in specs 001 to 013 stays as written.

- **The run waits for every offer** (spec 002, FR-004 and User Story 2; spec 009, FR-002 "the run waits until a choice is made"): for a player whose auto-pick setting is on, an offer that would hold Breather alone is applied at once and never holds the run (FR-003). Every other offer, and every offer of a player with the setting off, holds the run as before.
- **Offer screen** (spec 002, FR-005; spec 009, FR-002): an offer that holds Breather alone also shows the auto-pick checkbox, toggled with the B key, a click or a tap (FR-001). No earlier spec uses B. Offers with any item card look and work as today.
- **Input command** (spec 002, Key Entities Input command; spec 010, FR-005): the command that takes Breather can also carry an auto-pick request (FR-002).
- **Player and run state** (spec 002, FR-008 and Key Entities Player; spec 009, FR-007): each player also holds the auto-pick setting, part of the run state and of the state hash, so hash values of a given seed and input differ from their values before this feature (this matters only to tests that pin hash values, never between browsers).
- **Game events** (spec 005, FR-002 and the assumption "the upgrade-chosen sound plays when the choice enters the core"): an auto-picked Breather records the `upgrade` event in the tick that gained the level, next to that tick's `levelUp`, so the upgrade-chosen sound also plays for it; before, `upgrade` came only from a decision step.
- **Test mode** (spec 002, FR-008 and its assumption on `step(ticks)`; spec 009, FR-007; the debug API contracts of specs 002 and 009; the repo guide's "`step` stops at a level-up"): `step(ticks)` stops only at a level-up whose offer holds the run, so it runs on through auto-picked ones; `snapshot()` gains each player's `autoBreather` and the offer screen's layout `offerScreen` (FR-007).
- **Spec 007, Later**: the item "The level-up offer cards … on screens under 390 px tall" is delivered for the Breather-alone offer, which with its checkbox must fit at 640×280 (FR-008); offers of 2 or 3 cards on screens under 390 px tall stay under Later.

## Clarifications

### Session 2026-12-09

- Q: When does the auto-pick setting turn on: as soon as the box is ticked, or when Breather is taken with the box ticked? → A: When Breather is taken with the box ticked; the request travels in the same input command as the choice, so ticking alone sends nothing to the core and unticking before taking leaves everything as today (FR-002). (auto-answered by agent)
- Q: Which key toggles the checkbox on desktop? → A: B (for Breather), which no screen uses today and which is never held for movement, so a held key cannot toggle it by accident; the label shows it (FR-001). (auto-answered by agent)
- Q: Does an auto-picked Breather also record the `upgrade` event, so the upgrade-chosen sound plays next to the level-up sound? → A: Yes; the core records the same events as taking Breather by hand, only in the tick that gained the level, and spec 005's per-key limit keeps them from piling up (FR-003, FR-004). (auto-answered by agent)
- Q: Where does the checkbox sit, and is it part of the arrow-key highlight? → A: Under the Breather card, between the card and the hint, outside the arrow highlight; only B, a click or a tap toggles it, so the card keys and taps work exactly as today (FR-001, FR-008). (auto-answered by agent)
- Q: Should the HUD show that auto-pick is on during the run? → A: No; the HUD level rising and the level-up sound are the signals the issue asks for, and an indicator stays under Later to keep the HUD as it is (FR-004). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tick the box once and keep playing (Priority: P1)

Late in a long run the hero's build is full and every item is at its top level, so each level-up offers Breather alone. On that screen the player sees, under the Breather card, an unticked box "Auto-pick Breather from now on" with its key B next to it. The player ticks it (B, click or tap) and takes Breather as usual. From then on every level-up of the run heals the hero at once and the run keeps going: the level in the HUD goes up and the level-up sound plays, but no screen stops the action.

**Why this priority**: it is the whole request; late runs stop every few seconds for a screen with nothing to decide.

**Independent Test**: in test mode with `?build=` holding every slot at its top level, reach the first level-up by walking (a hero standing still collects no gems with this build), tick the box, take Breather, then play on and watch the next level-ups pass without a screen.

**Acceptance Scenarios**:

1. **Given** a level-up offer holding Breather alone, **When** it appears, **Then** the screen shows the Breather card and the unticked checkbox with the label "Auto-pick Breather from now on" and the key B next to it, at 1280×720 with the keyboard and at 390×844 by touch.
2. **Given** that screen, **When** the player ticks the box (B, click or tap) and then takes Breather (1, Enter, click or tap on the card), **Then** the hero heals as Breather says, the run resumes, and that player's `autoBreather` in the snapshot is true.
3. **Given** a player whose setting is on, **When** the hero gains the next level, **Then** the run does not stop (the snapshot `offer` stays null and `step(ticks)` runs on), the hero heals as Breather says, the HUD level goes up by one and the level-up sound starts.

---

### User Story 2 - Leaving the box unticked changes nothing (Priority: P1)

A player who does not want the setting takes Breather without ticking the box; the next Breather-alone level-up shows the screen again, with the box unticked, exactly as today.

**Why this priority**: the setting must be an explicit choice; the default keeps today's behaviour.

**Independent Test**: take Breather without ticking and check that the next level-up stops on the screen again.

**Acceptance Scenarios**:

1. **Given** a Breather-alone offer, **When** the player takes Breather without ticking the box (or ticks it and unticks it before taking), **Then** `autoBreather` stays false and the next Breather-alone level-up shows the screen with the box unticked.

---

### User Story 3 - Same run as taking Breather by hand (Priority: P1)

Auto-picking only saves the player a press: health, level, build, enemies, gems and every later random draw are exactly what taking Breather by hand at each of those level-ups would give, so a run stays reproducible from its seed and inputs and online co-op can run it on every browser.

**Why this priority**: the deterministic core (constitution III) and co-op depend on it; a setting that changed the run would make it a gameplay option rather than a shortcut.

**Independent Test**: a unit test plays the same seed twice, once with the setting on and once taking each Breather by hand, and compares the states.

**Acceptance Scenarios**:

1. **Given** the same seed, heroes and movement commands, **When** one run sets auto-pick at its first Breather-alone offer and the other takes Breather by hand at every Breather-alone offer, **Then** at every tick count, once the run taking Breather by hand has taken it, both runs have the same state apart from the setting itself and the events of the last step, the random generator included (unit test).

---

### Edge Cases

- Several levels are gained in one tick with the setting on: each owed Breather-alone offer is applied in that same tick, so the HUD level rises by that many and the hero heals once per level; the level-up sound follows spec 005's limit.
- Several levels are owed when the player ticks the box and takes the first Breather: the remaining Breather-alone offers are applied in that same decision step and the run resumes.
- Breather is auto-picked at full health: it heals nothing, as when taken by hand (spec 009); the level still goes up.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Checkbox**: when the local player's offer holds Breather alone (no item card is eligible, spec 009 FR-002), the level-up screen MUST also show a checkbox, unticked when the offer appears, with the label "Auto-pick Breather from now on" and the key "B" next to it. B, a click or a tap on the checkbox MUST toggle it, after the same short input delay as the cards. Toggling never takes Breather and never resumes the run; the arrow highlight, the keys 1 to 3, Enter and taps on the card work as today. The checkbox MUST NOT appear on an offer that holds any item card. All new player-facing strings go through the central text module.
- **FR-002**: **The setting enters as an input command**: when the player takes Breather from a Breather-alone offer while the checkbox is ticked, the input command carrying that choice MUST also carry an auto-pick request; in that decision step the core applies Breather and turns the player's auto-pick setting on. The core MUST ignore the request with any other choice or offer, and nothing turns the setting off during the run.
- **FR-003**: **Auto-pick**: whenever the core would give a player whose setting is on an offer holding Breather alone, it MUST instead apply Breather at once (heal `BREATHER_HEAL` of maximum health, 5%, never above it, as by hand) and record the `upgrade` event as a choice does; every owed offer is handled the same way, at the end of a tick or after a choice, so the player never has a pending Breather-alone offer while the setting is on and the run never holds for one. An offer holding any item card MUST be pending and hold the run as today.
- **FR-004**: **The level-up stays noticeable**: an auto-picked level-up MUST raise the level and record the `levelUp` event in its tick as today, so the HUD level label goes up and the level-up sound plays (spec 005), and the health bar shows the heal; no level-up screen appears.
- **FR-005**: **Same run as by hand**: apart from each player's setting and the events of the step that applied it, auto-picking MUST leave the run state exactly as taking Breather by hand at the same level-up would: health, level, experience, build, enemies, gems, kills, entity ids, tick and the random generator's position (a Breather-alone offer draws nothing from it, spec 009 FR-002). A unit test MUST compare the two.
- **FR-006**: **Per run, per player, not saved**: each player's setting MUST start off in every new run, the first one, after Restart and after Change hero; it is never written to browser storage, and the game saves nothing new.
- **FR-007**: **Multiplayer-ready state and test mode**: the setting MUST be plain serializable data in each player's run state and in the state hash, so the same seed, heroes and input commands, auto-pick requests included, give the same state hash on every supported browser; in co-op each player's setting is their own and only their own offers are auto-picked. In test mode, `snapshot()` MUST return each player's `autoBreather` (true or false), and, while scene `game` is on top and the local player's offer is on screen, `offerScreen`: the screen size, each card's rectangle and the checkbox (its touch rectangle and whether it is ticked, or null when the offer has an item card), in CSS px; otherwise `offerScreen` is null. `step(ticks)` MUST stop only at a level-up whose offer holds the run.
- **FR-008**: **Layout**: the Breather-alone offer screen with its checkbox MUST fit at 1280×720, 390×844 portrait, 844×390 and 640×280 landscape: the title, the Breather card, the checkbox with its label and key, and the hint all inside the screen without overlapping, the checkbox's touch target at least 44×44 px and its text at least 12 px tall (spec 007's floors). The layout comes from a pure helper in `src/ui/` unit-tested at those four sizes.

### Key Entities

- **Auto-pick setting**: per player and per run, off at the start; turned on only by an auto-pick request with a Breather choice; part of the run state and the state hash.
- **Auto-pick request**: an optional part of a player's input command, sent only with the choice that takes Breather from a Breather-alone offer while the checkbox is ticked; a small plain value that can travel over the network unchanged, like the upgrade choice and the give-up request.
- **Checkbox**: view state of the Breather-alone offer screen (ticked or not) until the choice is sent; never in the run state.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At 1280×720 with the keyboard, with `?debug=1&seed=1&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8,hardEdge:5,tightSpring:5,wideGrid:5,spareParts:2,quickStep:5,sturdyFrame:5` and Dash (any hero works; Dash is the quickest), after `resume()` and walking with the arrow keys (changing direction every 2 s or so; a hero standing still, as under `step(ticks)`, collects no gems with this build), the run reaches within about a minute a level-up whose snapshot `offer` is Breather alone with `offerScreen.checkbox` present and unticked; after the offer's input delay, B ticks it (`ticked` true on screen and in the snapshot), 1 takes Breather, and `autoBreather` becomes true with health raised by Breather's heal (or unchanged at full health).
- **SC-002**: After SC-001, walking on in real time until the level rises again (about 30 s): `offer` and `offerScreen` stay null in every snapshot taken meanwhile, the level and the HUD level label are one higher, `autoBreather` is still true and `sound.started['sound.levelUp']` has risen.
- **SC-003**: At 390×844 by touch the same route works with the joystick and taps: walking with the joystick reaches the offer, a tap on the checkbox rectangle ticks it, a tap on the Breather card takes it, and `autoBreather` becomes true; taking Breather without ticking (User Story 2) leaves `autoBreather` false and the next Breather-alone level-up shows the screen again.
- **SC-004**: Unit tests show that a run with the setting on and the same run taking Breather by hand have, at every tick count once the by-hand run has taken its Breather, the same state apart from the setting and the events of the last step, the random generator included; that the auto-pick request is ignored with an offer holding an item card; that an offer with an item card stays pending for a player whose setting is on; and that the same seed, heroes and input commands, auto-pick requests included, give the same state hash.
- **SC-005**: The layout helper's unit tests place the title, card, checkbox and hint inside the screen without overlap, with a checkbox target of at least 44×44 px and text of at least 12 px, at 1280×720, 390×844, 844×390 and 640×280; Web QA's screenshots and `offerScreen` at 1280×720, 390×844 and 640×280 agree, with no console error.
- **SC-006**: After a run with the setting on, Restart and Change hero each start a run whose snapshot shows `autoBreather` false for every player, and the browser storage holds nothing from the game but the best times and the sound settings.

## Assumptions

- The checkbox key is B (for Breather): it is free on the offer screen and elsewhere (offer: 1 to 3, numpad 1 to 3, arrows, Enter; global: M; pause: P, Escape, Enter, Space, O, Q; movement: WASD and arrows), and it is never held for movement, so it cannot toggle the box by accident.
- The setting turns on only when Breather is taken with the box ticked, as the issue says ("ticked it and taken Breather"); ticking alone sends nothing to the core, so unticking before taking leaves everything as today, and the box is checked only by the player, never preset.
- Once a build offers Breather alone it does so at every later level-up of the run, since items never leave a build and slots never reopen; in practice the setting covers the rest of the run, and the screen for offers with item cards (FR-003) matters for co-op and for unit tests.
- The checkbox sits under the Breather card, between the card and the hint, and is not part of the arrow highlight; the hint keeps its current text and the checkbox label names the key, so no other string changes.
- An auto-picked Breather records `upgrade` in the same tick as `levelUp`, so the player hears both the level-up and the upgrade-chosen sounds, as when taking Breather by hand; spec 005's per-key limit keeps several at once from piling up.
- Equivalence is compared after each ordinary tick: by hand the heal happens in a decision step between two ticks, auto-pick at the end of the tick that gained the level, and no simulation runs in between, so the states match from the next tick on; only the events of the level-up step differ (`levelUp` and `upgrade` in one step instead of two).
- A fallen hero (health 0, possible only in co-op) is not healed by an auto-picked Breather, as by hand.
- `?build=` with six weapons at level 8 and six passives at their top level fills every slot for any hero (the hero's own weapon is raised to 8 when listed), so the first level-up of such a run offers Breather alone; the SC-001 URL is one such build.
- Nothing new is saved: the setting lives in the run state only, and the game's stored data stays the best times and the sound settings.

## Later

Not in this feature; neither built nor tested here.

- From the issue: a full automatic level-up mode that chooses item cards for the player, and turning the setting off during a run.
- Remembering the setting between runs or across page loads.
- A HUD indicator that auto-pick is on, or a different sound or flash for an auto-picked level-up.
- Offer screens of 2 or 3 cards on screens under 390 px tall (spec 007, Later).
