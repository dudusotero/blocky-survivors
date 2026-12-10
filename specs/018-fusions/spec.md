# Feature Specification: Weapon fusions

**Feature Branch**: `dudusotero/spec-issue-spec-2`

**Created**: 2026-12-10

**Status**: Draft

**Input**: GitHub issue #46, "Fusions: each weapon evolves with its partner passive". The issue body is the source of truth. It builds on `specs/009-build-slots/` (#43: build slots, cards, passives, weapon levels 1 to 8, the balance targets), `specs/011-new-weapons-1/` (#44) and `specs/012-new-weapons-2/` (#45), which bring the build to 9 weapons and 10 passives, with the lab of `specs/008-balance-lab/`, the item icons of `specs/013-pixel-art/` and the auto-pick of `specs/014-auto-pick-breather/`. The build gets a late-run goal, as in the genre's classics: every weapon has a partner passive, and a weapon at level 8 with its partner in the build can fuse into a stronger, different-looking weapon. The boss chest that always holds a ready fusion is part of #82, which comes after this feature; the offer rule stays open to it.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 017 stays as written.

- **Items and the build** (spec 009, FR-001 "each item can be in a build at most once and never leaves it during the run", Key Entities Item): there are 9 fused forms besides the 9 weapons and 10 passives. A fused form enters a build only through its fusion card and takes its weapon's slot, so that weapon leaves the build (FR-004). A fused form has one level and no level cards.
- **The offer** (spec 009, FR-002 and Key Entities Card; spec 011 and spec 012, the NEW weapon cards): a fourth card kind, **fusion**, is eligible when a weapon is at level 8 and its partner passive is in the build; for the first-card rule it counts with the level cards; no NEW card is drawn for a weapon whose fused form is in the build (FR-002). The offer rule also takes a request to give a ready fusion card the first place, which level-ups never use (FR-003). Runs in which no fusion card ever becomes eligible draw exactly the same offers as before.
- **Auto-pick Breather** (spec 014, FR-003 and the assumption "Once a build offers Breather alone it does so at every later level-up of the run"): an offer holding a fusion card is an offer with an item card, so it holds the run as spec 014 says; the assumption still holds, because a build that offers Breather alone has no ready fusion and never changes again.
- **Pause screen and HUD** (spec 009, FR-006; spec 010, FR-006 and the `pause` contract; spec 013, FR-005): each weapon row of the pause build list also names the weapon's partner passive, and a fused form's slot shows its icon in the fused frame (FR-005, FR-006); spec 010's fit rules apply to the longer rows.
- **Balance** (spec 009, FR-008; spec 011, FR-006; spec 012, "Balance targets and bench"): the bench also reports the 9 fused forms, with two more targets (FR-007); the targets of the 9 weapons and spec 008's band stay.
- **Test mode** (spec 009, FR-007 and `specs/009-build-slots/contracts/debug-api.md`; spec 010's `pause` contract; spec 013's `drawn()` contract; the repo guide's `?build=`): `offer` cards may have `card: 'fusion'`, `build` and `weapons` may list fused forms, `pause` gains its rows, `drawn()` gains `weaponKeys` and marks fused icons, and `?build=` accepts fused forms (FR-008).

## Clarifications

### Session 2026-12-10

- Q: Must the partner passive be at its top level for the fusion card to appear, or is any level enough? → A: Any level; the issue says the partner must be "in the build", and requiring its top level would push fusions past most runs' length (FR-002). (auto-answered by agent)
- Q: How does a ready fusion card compete with the other cards for the three places of a level-up offer? → A: It counts as a level card for spec 009's first-card rule and otherwise has equal weight, so it comes up often late in a run without a guaranteed place; the guaranteed place is the fusion place request, kept for #82's chest (FR-002, FR-003). (auto-answered by agent)
- Q: Does a fused form keep growing with levels, and how does it show in the snapshot and on screen? → A: No; it has a single level, `level: 1` in the snapshot and "MAX" on screen, so it never gets level cards and a fully fused build can still reach spec 014's Breather-alone offer (FR-001, FR-008). (auto-answered by agent)
- Q: Do the fused forms need new pixel art icons before this feature can ship? → A: No; each fused icon is its base weapon's 32 px art inside a gold fused frame drawn in code under its own icon key, so the feature does not wait on PixelLab art; own icons are under Later (FR-005). (auto-answered by agent)
- Q: Is the 40% to 80% margin measured with the partner passive in the build? → A: No; the bench holds the fused form and its level 8 weapon the same way, without passive items, so the margin is the fusion's own gain; "in its role" is 1 dummy for Bolt's and Tagalong's fused forms and 30 dummies for the crowd weapons' (FR-007). (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Fuse a level 8 weapon with its partner (Priority: P1)

Late in a run the player's Bolt reaches level 8 and Tight Spring is already in the build. At the next level-up a gold-framed FUSION card shows Rivetstorm, "Bolt + Tight Spring", and what it does. The player takes it: Bolt's slot now holds Rivetstorm, Tight Spring stays, and from the next moment the hero fires thicker volleys of long white-hot rivets that pierce through the crowd.

**Why this priority**: it is the issue: a late-run goal that changes how the build plays.

**Independent Test**: unit tests drive the offer and the choice with a level 8 weapon with and without its partner; Web QA takes a fusion card at desktop and phone sizes and checks the slot and the look.

**Acceptance Scenarios**:

1. **Given** a build with a weapon at level 8 and its partner passive at any level, **When** an offer is drawn, **Then** that weapon's fusion card is eligible; **Given** the same weapon without its partner, or below level 8 with it, **Then** its fusion card is never drawn (unit tests).
2. **Given** a pending offer holding a fusion card, **When** the player takes it, **Then** the weapon's slot holds the fused form, the partner passive keeps its slot and level, and the fused form acts from the next tick with its new behaviour (unit test); Web QA sees the fused form's look and slot icon at 1280×720 and 390×844.

---

### User Story 2 - Plan a fusion from the pause screen (Priority: P2)

The player pauses mid-run to plan the build: every weapon row of the build list names its partner passive, highlighted when that passive is already in the build, so the player knows which passive to take next.

**Why this priority**: the issue asks for it, and fusions are only a goal if the player can see the pairs; play works without it.

**Independent Test**: pause with a few weapons and passives and read the list on screen and in the `pause` snapshot at the four pause sizes.

**Acceptance Scenarios**:

1. **Given** a build with Bolt, Pulse and Tight Spring, **When** the player pauses, **Then** Bolt's row names Tight Spring highlighted, Pulse's row names Thick Plating not highlighted, and every row fits as spec 010 requires at 1280×720, 390×844, 844×390 and 640×280.

---

### User Story 3 - Fused forms are worth it but none dominates (Priority: P1)

The balance lab measures each fused form against its level 8 weapon and against the other fused forms; unit tests pin both, so every fusion is a clear step up and no fusion is the only one worth chasing.

**Why this priority**: the owner asked for the tables; a fusion that is weaker, or far stronger than the others, would be a trap.

**Independent Test**: run `pnpm balance` and the CI lab tests and compare with FR-007.

**Acceptance Scenarios**:

1. **Given** the lab's bench, **When** it measures the fused forms, **Then** each lies 40% to 80% above its level 8 weapon in its role and all nine lie within the band of FR-007 (unit tests in CI).

---

### Edge Cases

- Two or more weapons are ready at once: each has its own fusion card, all eligible in the same offer.
- The partner passive is taken after its weapon reached level 8: the fusion card is eligible from the next offer on.
- A fused weapon's base weapon is never offered again as NEW, even with free weapon slots.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Partners and fused forms**: each of the 9 weapons MUST have the partner passive and the fused form of "Fusion table", with the fused form's original name, look and behaviour beyond level 8. A fused form is a weapon with a single level (shown as "MAX"): it keeps its base weapon's role, starts from its base weapon's level 8 stats and adds its new behaviour; Hard Edge, Tight Spring, Wide Grid, Spare Parts and the hero passives apply to it as to its base weapon; and it never gets level cards. Fast Learner is the one passive with no weapon partner. The numbers of each new behaviour are set by the plan and tuned with the lab within FR-007, starting from the values in "Fusion table"; every new behaviour keeps a fixed upper limit on what it adds (pierced enemies, forks, shards, tiles, drones), so work per frame stays bounded (constitution VII).
- **FR-002**: **Fusion card in the offer**: when a player's build holds a weapon at level 8 and that weapon's partner passive at any level, a **fusion** card for that weapon MUST be eligible at every offer until it is taken. For the rule "the first card is drawn from the level cards only" of spec 009 FR-002, fusion cards count as level cards; otherwise every eligible card keeps equal weight, and with fewer than 3 eligible cards the offer shows them all plus Breather, as today. No NEW card is drawn for a weapon whose fused form is in the build. A fusion card MUST be marked as special: a gold frame, the label "FUSION" in place of NEW or "Level n", the fused form's icon and name, the line "<weapon> + <passive>" and the fused form's one-line description; it is chosen like any card (keys 1 to 3, arrows and Enter, tap) and holds the run like any item card, also for a player whose auto-pick setting is on. The offer screen MUST still fit at 1280×720, 390×844 and 844×390 as spec 009 requires. All new player-facing strings go through the central text module.
- **FR-003**: **Offer rule open to later offers**: the core's offer rule MUST accept a request for a fusion place: when it is set and the player has at least one eligible fusion card, the first card is drawn from the fusion cards only (equal weight) and the others as FR-002 says; when none is eligible, the offer is drawn exactly as without the request. Level-ups never set it; a later offer such as #82's boss chest sets it to put each hero's ready fusion card among its three. A unit test covers both cases.
- **FR-004**: **Taking the card**: taking a fusion card MUST put the fused form in the slot its weapon held, starting as a weapon just taken does (spec 009 FR-001), from the tick after the choice; the weapon leaves the build, every other slot and level stays as it was, and the partner passive keeps its slot and level. The choice records the `upgrade` event, so the upgrade-chosen sound plays as for any card.
- **FR-005**: **Look**: each fused form MUST look different from its base weapon in the field, as "Fusion table" says: its own visual keys in the asset manifest, flat shapes in colors different from its base weapon's, with the light and glow of spec 017 for its base weapon where that feature is built. Its icon on cards and in the HUD slot MUST be its base weapon's 32 px icon art inside a gold fused frame, under its own icon key (`icon.<fused form>`), so it reads as fused at a glance with no new art. The HUD and offer layouts keep the sizes and fit rules of specs 009 and 013.
- **FR-006**: **Pause screen and README**: each weapon row of the pause build list MUST also name its partner passive (for example "Bolt Lv 6 · Tight Spring"), the passive's name highlighted when it is in the build; a fused form's row shows its name and "MAX". The pause screen MUST still fit by spec 010 FR-006 at 1280×720, 390×844, 844×390 and 640×280, with any build from the hero's weapon alone to 6 weapons and 6 passives (spec 009's "+n more" row may be used). The last slice's PR MUST bring `README.md` up to date (fusions in how to play, the partner pairs, the Roadmap moving this feature to Done).
- **FR-007**: **Balance**: the lab's damage bench MUST report each fused form, held as its base weapon is (spec 009 FR-008, spec 011's Dash without Bolt for weapons no hero starts with) with no passive items, against the dummy groups of 1, 5 and 30, and these targets MUST hold: (a) **margin**: each fused form deals between 1.4 and 1.8 times its base weapon's level 8 damage per second in its role, against 1 dummy for the single-target role (Rivetstorm, Entourage) and against 30 dummies for the crowd role (the other seven); (b) **band**: each fused form's damage per second against 30 dummies lies between 75% and 125% of the median of the nine fused forms. Unit tests in CI MUST pin (a) and (b); the targets of spec 009 FR-008 (a) to (d) for the 9 weapons (the spread target (d) included) and spec 008's band still hold, and the full lab's random pick policy draws among all cards, fusion cards included. The implementing PR pastes the bench rows of the fused forms and the full lab's per-hero table, before and after. Tuning MAY change any of a fused form's own numbers (its damage per hit, its cadence and its new behaviour's numbers) and never the base weapons' or the passives' numbers; the plan should expect the full lab's band to move, since `main` already sits near its edges and many lab runs reach a level 8 weapon. If the targets cannot all be met that way, the implementer escalates to the Coordinator with the lab report.
- **FR-008**: **Multiplayer-ready state and test mode**: fusion cards come only from the run's seeded generator and the offer rule, and are taken only through the choice in a player's input command, like every card; fused forms and their weapon state are plain serializable data in the build and in the state hash, so the same seed, heroes and input commands give the same offers and state hash on every supported browser. In test mode: `offer` cards of a fusion are `{ item: '<fused form>', card: 'fusion', level: 1 }`; `build.weapons` lists a fused form as `{ item: '<fused form>', level: 1 }` in its weapon's slot; `weapons` gives each fused form its base weapon's summary fields with `item` the fused form, plus the fields of its new behaviour (named in the plan's contract); `pause` gains `rows`, one per build list row in order, `{ item, partner, partnerHeld }` (`partner` the passive id for a weapon or fused form, null for a passive); `drawn().icons` entries gain `fused` (true for a fused form's icon) and `drawn()` gains `weaponKeys`, the visual keys of the weapon shapes drawn in the current frame, each with its count; `?build=` accepts the fused forms at level 1, replacing their base weapon when it is held.

### Fusion table

Every name, look and behaviour is original to Blocky Survivors (constitution II). Each weapon has a different partner, so a build can hold all six of its weapons' partners in its six passive slots.

| Weapon | Partner passive | Fused form | Look | Behaviour beyond level 8 |
|---|---|---|---|---|
| Bolt | Tight Spring | **Rivetstorm** | long white-hot orange rivets instead of darts | every shot fires three more rivets (9 instead of Bolt's 6 at level 8), and every rivet pierces, hitting up to 3 enemies on its line before it stops |
| Pulse | Thick Plating | **Plateshock** | a steel-blue area with a thick double plated edge, every third pulse flashing brighter | every third pulse is a heavy pulse dealing three times the damage |
| Satellites | Gem Pull | **Lodestar** | magenta magnet blocks on two rings | a second ring of satellites farther out turns the other way |
| Hopwire | Self Repair | **Forkwire** | violet arcs that fork | the spark forks: each enemy hit passes it on to the two nearest enemies not yet hit, up to a hit limit per strike |
| Stamper | Sturdy Frame | **Quakeblock** | dark stone blocks with a wide cracked impact square | each landing also hits a wider square around the impact for half damage |
| Skimmer | Wide Grid | **Scatterskim** | teal tiles that split into three shards | at the end of its flight each tile splits into three shards that fly back in a fan |
| Swath | Hard Edge | **Crosscut** | a crimson cross of bars | each swipe cuts four bars at once (ahead, behind and both sides); each Spare Parts level adds one more bar, all bars evenly spaced around the hero, up to 6 bars |
| Emberstep | Quick Step | **Cinderpath** | blue-white flame tiles | tiles burn more often (every 13 ticks instead of 20) and live longer, and an enemy defeated on a burning tile leaves a new burning tile where it fell |
| Tagalong | Spare Parts | **Entourage** | gold drones with a splash ring at each hit | one more drone (3 instead of 2 at level 8), and each shot also hits enemies right around its target for half damage |

### Key Entities

- **Partner passive**: the one passive item that lets a weapon at level 8 fuse; fixed per weapon.
- **Fused form**: an item that replaces a weapon in its slot; one level; starts from its base weapon's stats at level 8 and adds a new behaviour; its own visual keys and icon key.
- **Fusion card**: a card kind of the offer, eligible while a weapon is at level 8 with its partner in the build; counted with the level cards for the first card.
- **Fusion place request**: an option of the offer rule that puts a ready fusion card first; unused by level-ups, meant for later offers such as #82's chest.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests show, for each of the 9 weapons, that its fusion card is eligible with the weapon at level 8 and its partner in the build, and never with the weapon below level 8 or without its partner; that a fusion card is drawn first when it is the only level-or-fusion card; that no NEW card is drawn for a weapon whose fused form is held; and that the same seed, heroes and input commands, fusion choices included, give the same offers and state hash.
- **SC-002**: Unit tests show, for each of the 9 weapons, that taking its fusion card puts the fused form in the same weapon slot with the partner passive's slot and level unchanged and every other slot unchanged, and that within a few seconds, in a unit-test run with enemies placed for it, the fused form shows its new behaviour of "Fusion table" (for example a Rivetstorm rivet hitting 3 enemies placed on one line, or a Cinderpath tile laid where an enemy was defeated); a unit test shows the fusion place request of FR-003 putting a ready fusion card first, and changing nothing when none is ready.
- **SC-003**: Web QA at 1280×720 with the keyboard, as Dash with `?debug=1&seed=1&build=bolt:8,tightSpring:5` (no level card is left, so the fusion card is drawn first), walks until the first level-up: the snapshot `offer` has card 1 `{ item: 'rivetstorm', card: 'fusion', level: 1 }` and the screenshot shows it gold-framed with "FUSION" and "Bolt + Tight Spring"; pressing 1 makes `build.weapons[0]` `{ item: 'rivetstorm', level: 1 }` with Tight Spring still at level 5, `drawn().icons` lists the slot icon `icon.rivetstorm` with `fused` true, and after a few seconds of play `drawn().weaponKeys` holds Rivetstorm's keys and none of Bolt's, matching a screenshot of the rivets; no console error.
- **SC-004**: Web QA at 390×844 by touch repeats SC-003 as Orbit with `build=satellites:8,gemPull:5` (tapping the fusion card, then reading Lodestar in slot 1), and with `?build=` runs holding the other fused forms (as Dash, `plateshock:1,forkwire:1,quakeblock:1,scatterskim:1,crosscut:1` and `rivetstorm:1,cinderpath:1,entourage:1`) stepped until a crowd is near, takes screenshots in which each fused form's look of "Fusion table" can be seen and `drawn().weaponKeys` lists its keys; spec 012's frame rate measure (SC-005) with the first of those builds (six weapons, five of them fused) still meets its targets.
- **SC-005**: With Bolt, Pulse and Tight Spring in the build, the pause screen at 1280×720, 390×844, 844×390 and 640×280 shows Bolt's partner Tight Spring highlighted and Pulse's Thick Plating not, `pause.rows` agrees (`partnerHeld` true and false), and the `pause` layout fits by spec 010's SC-004.
- **SC-006**: Unit tests in CI pin FR-007 (a) and (b) for the nine fused forms, and the existing tests of spec 009 FR-008 and spec 008's band still pass; the implementing PR pastes the fused forms' bench rows and the full lab's per-hero table before and after.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec; they are repeated below with the other defaults.
- Partners are thematic and distinct: 9 of the 10 passives are partners, so with 6 weapon and 6 passive slots any build can hold every partner its weapons need, and Fast Learner (experience, no weapon effect) stays a pure growth choice with no partner.
- The partner passive counts at any level, as the issue says "in the build"; it need not be at its top level.
- Fusion cards count as level cards for spec 009's first-card rule, so a ready fusion comes up often late in a run without a guaranteed place; the guaranteed place is the fusion place request, kept for #82's chest.
- A fused form has a single level (`level: 1` in the snapshot, "MAX" on screen), so it never gets level cards and a build of fused forms can still reach the Breather-alone offer of spec 014.
- A fused form starts like a weapon just taken (its timer, satellites from angle 0), the same rule spec 009 uses for every new weapon; the short reset is not noticeable in play.
- The bench measures each fused form against its level 8 weapon without passive items, so the margin is the fusion's own gain and not the partner passive's; "in its role" uses spec 009's roles: 1 dummy for single-target weapons (Bolt, Tagalong), 30 dummies for the crowd weapons.
- Icons reuse the base weapon's art in a gold fused frame drawn in code, so the feature needs no new PixelLab art; fused forms' own icon art is under Later.
- Fused looks are flat shapes and colors behind visual keys, plus spec 017's light and glow for the base weapon when that feature is built; the plan picks the exact colors and sizes.
- The fusion choice plays the existing upgrade-chosen sound; a fusion sound is under Later.
- Single-player view; in co-op each player's fusions are their own, as builds and offers are already per player.

## Later

Not in this feature; neither built nor tested here.

- From the issue: reroll, skip and lock-out of cards; chests from elite enemies; fusing two weapons together; the #82 boss chest itself (it uses FR-003's request).
- Own pixel art icons for the fused forms, and a fusion sound or effect when a fusion is taken.
- A fusion compendium or a list of partner pairs outside the pause screen.
- Fused forms of passives, or fusions that need the partner at its top level.
