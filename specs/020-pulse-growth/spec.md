# Feature Specification: Pulse growth moment

**Feature Branch**: `spec/020-pulse-growth`

**Created**: 2026-12-10

**Status**: Draft

**Input**: GitHub issue #128, "Pulse's area visibly grows when it gets bigger". The issue body is the source of truth. Wide Grid already grows Pulse's area: each Wide Grid level makes Pulse's square 8% wider (+40% at level 5), and Pulse's own levels 3, 5 and 7 add 2 to its half side (60 at levels 1 and 2, then 62, 64 and 66). But the area jumps to its new size between two frames and the change is small (at Wide Grid level 1 the square grows from 78 to 84 px on a 390×844 phone, 3 px per side), so nobody sees the card they just picked pay off. The owner chose (2026-12-10) a visible growth moment that is view only and leaves every number and the balance as they are. It builds on Pulse and Wide Grid as `specs/008-balance-lab/` and `specs/009-build-slots/` define them, the effects engine, Reduce effects and `snapshot().effects` of `specs/017-power-glow/` (#77), and Plateshock, Pulse's fused form, of `specs/018-fusions/` (#46).

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 019 stays as written. No rule, number or state of the core changes.

- **Pulse's effects** (spec 017, FR-002, the Pulse row, and FR-004 "Each effect is started by what the view reads from the run state and the step's game events, comparing with the previous tick where needed"): Pulse gains the growth moment (FR-001); it is started by comparing each player's Pulse size before and after every step the view processes, including the step that applies an offer choice, which does not advance the run tick and which spec 017's weapon effect detector (research R6, `detectWeaponEffects`) skips today as "a decision step" that "starts nothing" (FR-003).
- **Reduce effects** (spec 017, FR-005, the list of what stays and what goes): under Reduce effects the growth moment keeps its brighter edge and drops its expanding copy (FR-004).
- **Test mode** (spec 017, FR-007 and `contracts/debug-api.md`; the repo guide's list of `effects.started` kinds): `effects.started` gains the key `pulseGrowth` (FR-005); every other field, `drawn()` and the run state hash keep their shape and values.

## Clarifications

### Session 2026-12-10

- Q: How long do the two parts of the moment last in run ticks? → A: The expanding copy 18 ticks (0.3 s at 60 ticks per second), then the brighter edge 30 ticks (0.5 s), fading back to spec 017's faint edge glow; 48 ticks in all (FR-001). (auto-answered by agent)
- Q: Does the moment play when Pulse is taken NEW on a level-up, or when Pulse at level 8 fuses into Plateshock? → A: No. A Pulse taken NEW has no earlier size, as the issue says for `?build=` items, and Plateshock's half side (66) equals Pulse level 8's, so the fusion card does not grow the area (FR-002). (auto-answered by agent)
- Q: What happens when one player's Pulse grows twice on the same tick (two level-ups owed after one big gem, for example Wide Grid and then Pulse level 5)? → A: Each growth counts once in `pulseGrowth`; the later one replaces the player's live moment, its copy expanding from the size the replaced copy shows at that tick to the newest size, so the player sees one moment over the whole growth (FR-002, FR-003). (auto-answered by agent)
- Q: Under Reduce effects, when does the brighter edge start and does the moment count as a light flash? → A: It starts on the tick of the growth and lasts its 30 ticks; the moment is a shape with no particles, trail or light, so it is not one of spec 017's light flashes, does not count in `flash` and stays under Reduce effects as the issue asks (FR-003, FR-004). (auto-answered by agent)
- Q: Which size does the view compare? → A: The half side of the player's Pulse or Plateshock, as the `weapons` summary of the debug snapshot reports it (`half`), which the view computes from the build in the run state with the core's own size rule; no new field or event enters the run state (FR-003). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The Wide Grid pick pays off (Priority: P1)

Playing Brick, the player takes Wide Grid on a level-up card. As the run continues, a bright copy of Pulse's edge sweeps outward from the old size to the new one in about a third of a second, and the edge then glows brighter for about half a second before settling back to its faint glow. The player sees exactly how much bigger the area got.

**Why this priority**: it is the issue: today the pick changes the area by 3 px per side on a phone and nobody notices.

**Independent Test**: in test mode, step a Brick run to an offer with a Wide Grid card, choose it and step a tick at a time, taking screenshots and reading `effects.started.pulseGrowth` and the Pulse `half` in the snapshot.

**Acceptance Scenarios**:

1. **Given** a Brick run held on an offer that holds a Wide Grid card, **When** the player chooses it with the keyboard (1280×720) or by touch (390×844), **Then** Pulse's `half` rises at once, `effects.started.pulseGrowth` rises by exactly 1, and the next ticks show the bright copy expanding from the old edge to the new one, then the brighter edge fading to the normal glow.
2. **Given** a later offer, **When** the player chooses a card that adds no area (a Pulse card to level 2, 4, 6 or 8, any card other than Wide Grid and Pulse, or Breather), **Then** `pulseGrowth` stays the same and no moment plays.

---

### User Story 2 - Every growth, and only growth (Priority: P2)

Pulse's own levels 3, 5 and 7, a Wide Grid level on Plateshock and, in co-op, every other player's Pulse that grows show the same moment; a run that starts with items given by `?build=` shows none.

**Why this priority**: the moment must mean "your area just grew" every time and never otherwise, but the Wide Grid pick of Story 1 is the case the owner asked about.

**Independent Test**: unit tests of the pure start rule (grew, stayed, two players); Web QA with a Plateshock run started by `?build=`.

**Acceptance Scenarios**:

1. **Given** a Brick run started with `?build=plateshock:1,wideGrid:1`, **When** the run starts, **Then** `pulseGrowth` does not rise; **When** the player later chooses a Wide Grid level card, **Then** it rises by 1 and the copy shows Plateshock's plated edge.
2. **Given** two players whose Pulse sizes change on one step, **When** the rule compares them, **Then** a moment starts for each player whose size grew, with that player's old and new size, and none for a player whose size stayed (unit test).

### Edge Cases

- Two level-ups owed at once both grow the area on the same tick: each growth counts once and the player sees one moment from the size before the first to the newest size (Clarifications).
- The hero walks while the moment plays: the copy and the brighter edge stay centred on the hero, as the area does.
- The player pauses during the moment: it holds its look and continues when the run advances, as every spec 017 effect does.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **The moment**: when a player's Pulse area grows, a bright copy of its edge MUST expand from the old size to the new one over 18 run ticks (0.3 s), and the area's edge then glows brighter for 30 ticks (0.5 s), fading back to spec 017's faint edge glow. The area itself (fill, edge and damage) takes the new size on the growth's step, as today; the moment is drawn on top of it, in the color of the area's edge, centred on the hero, blocky and additive as spec 017 FR-004 requires. For Plateshock the copy follows its plated double edge (spec 018's Fusion table).
- **FR-002**: **When it plays**: the moment MUST start exactly when the half side of a player's Pulse or Plateshock is larger than on the previous step the view processed: Wide Grid chosen NEW or levelled while Pulse or Plateshock is held, Pulse's level-ups to 3, 5 and 7, and Wide Grid levels on Plateshock. It MUST NOT start when that size stays the same (Pulse levels 2, 4, 6 and 8, the Plateshock fusion card, every other card, Breather, an auto-picked Breather), when Pulse is taken NEW (no earlier size), or on the first step of a run, so items given at the start by `?build=` (and runs after Restart or Change hero) show none. Each growth starts one moment and counts once; a later growth of the same player's area while its moment plays replaces that moment, expanding from the size the replaced copy shows at that tick. In co-op every browser starts the moment of every player whose Pulse grew, on the same tick.
- **FR-003**: **Inside the effects engine**: the moment MUST be one more effect of the effects engine in `src/render/effects/`, started by a pure, unit-tested rule that takes each player's Pulse half side before and after a step (as the `weapons` summary reports `half`) and returns which players grew, with their old and new sizes. The view MUST apply the rule after every step it processes, including the step that applies an offer choice, which does not advance the run tick and which the weapon effect detector (`src/render/effects/weapons.ts`) skips today; a Restart or Change hero resets the remembered sizes to the new run's first state. The moment ages on run ticks and holds its look while the run does not advance (pause, offer, give-up confirmation, test-mode pause). It is a shape only, with no particles, trail or light, so it stays within spec 017's limits (FR-006) and `effects.peak` stays at or under `effects.caps`.
- **FR-004**: **Reduce effects**: while Reduce effects is on, only the brighter edge MUST play, from the growth's tick for its 30 ticks, without the expanding copy; the moment still counts in `pulseGrowth` and never in `flash`.
- **FR-005**: **Core untouched, test-mode counter**: no file in `src/core/` changes, no game event is added, and the state hash of a run with a given seed and input commands MUST be identical with this feature, with Reduce effects on or off, and in the build before it. With `?debug=1`, `snapshot().effects.started` MUST gain `pulseGrowth`: how many growth moments have started since the page loaded, one per growth of FR-002, counting those started inside `step(ticks)` and under Reduce effects.
- **FR-006**: **README**: the PR of the feature's last slice MUST bring `README.md` up to date: the description of the effects names Pulse's growth moment, and the Roadmap moves #128 from Next to Done.

### Key Entities

- **Growth moment**: a view-only effect of one player: the player, the old and new half side of its Pulse or Plateshock, whether it is Plateshock, and the run tick it started; it never enters the run state.
- **Remembered Pulse size**: per player, the half side of Pulse or Plateshock (or none) on the last step the view processed; view memory of the effects engine, reset with each run.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests of the pure start rule show: a size that grew starts one moment with the old and new half side (Pulse level 1 with Wide Grid NEW: 60 to 64.8; Pulse level 2 to 3: 60 to 62); a size that stayed starts none (Pulse level 1 to 2, Pulse level 8 to Plateshock, a Hard Edge pick, Breather); a player with no earlier size (Pulse taken NEW, a run's first state) starts none; with two players, only the one whose size grew starts a moment, both start when both grew, each with its own sizes; and the rule runs on an offer-choice step that keeps the run tick.
- **SC-002**: At 1280×720 with the keyboard and at 390×844 with touch, as Brick in `?debug=1&seed=<n>` (Web QA picks a seed whose offer reaches a Wide Grid card), stepped to an offer holding a Wide Grid card: a screenshot before the choice; choosing Wide Grid (keys 1 to 3 or Enter; a tap) makes the Pulse entry's `half` in `run.players[0].weapons` rise and `effects.started.pulseGrowth` rise by exactly 1; with the run paused right after the choice and ticks counted from the choice's tick `c` (quickstart.md), screenshots at `c + 9` (the bright copy at the area's edge), `c + 30` (the brighter edge) and `c + 60` (the normal faint glow) show the moment; at a later offer, choosing a card that adds no area leaves `pulseGrowth` unchanged; no console error.
- **SC-003**: With Reduce effects turned on in Options before the run, repeating SC-002's Wide Grid choice at 1280×720 makes `pulseGrowth` rise by 1 and leaves `effects.started.flash` unchanged by the choice step, and a screenshot at `c + 9`, counted from the choice's tick as in SC-002, shows the brighter edge without the expanding copy.
- **SC-004**: As Brick in `?debug=1&seed=<n>&build=plateshock:1,wideGrid:1` at 390×844 with touch, `pulseGrowth` does not rise when the run starts; stepped to an offer holding the Wide Grid level card and tapping it, `pulseGrowth` rises by 1 and a screenshot at `c + 9`, counted from the choice's tick as in SC-002, shows the copy with Plateshock's plated edge.
- **SC-005**: The feature's PRs change no file under `src/core/`, and the existing state hash and determinism tests pass unchanged; after SC-002's run, each of `effects.peak` is at or under its `effects.caps` value; the last slice's PR changes `README.md` as FR-006 lists.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec: 18 and 30 ticks for the two parts; no moment for Pulse taken NEW or for the Plateshock fusion card; one moment over two growths on the same tick, each counted; the brighter edge at once under Reduce effects, with no light so it is not a flash; and the size compared is the summary's `half`, computed by the view from the build.
- Numbers checked against `main` (58153f2): 60 ticks per second; Pulse's half side 60, 60, 62, 62, 64, 64, 66, 66 at levels 1 to 8 and Plateshock's 66 (`src/core/items.ts`); Wide Grid +8% per level, 5 levels (`wideGrid: { top: 5, step: 0.08 }`), applied as Pulse's half side times the area factor (`pulseHalf` in `src/core/stats.ts`); Wide Grid stays in the build when Skimmer fuses into Scatterskim (spec 018 FR-004), so Pulse's area never shrinks in a run; spec 017's limits are 256 particles (64 under Reduce effects), 64 trails and 12 lights (`src/render/effects/budget.ts`); `detectWeaponEffects` returns early on a step whose tick it has already seen, which is the offer-choice step.
- The moment's colors, line widths and easing are chosen by the plan inside spec 017's style; the moment is original (constitution II).
- The moment plays for every player, the local one and the others, as spec 017's effects do; Reduce effects is a setting of each browser.
- No sound is added; the upgrade-chosen sound of the choice already plays.

## Later

Not in this feature; neither built nor tested here.

- From the issue's "Out of scope": changing Wide Grid's or Pulse's numbers; growth moments for other weapons (Satellites' and Lodestar's blocks already show their wider ring as they orbit, and the other weapons' areas are single strikes).
- A moment for Pulse's area appearing when Pulse is taken NEW.
- A sound or a number (such as "+8%") shown with the growth.
