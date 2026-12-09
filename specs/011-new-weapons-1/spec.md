# Feature Specification: Three new weapons for the build (part 1)

**Feature Branch**: `011-new-weapons-1`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #44, "Three new weapons for the build (part 1)". The issue body is the source of truth. It builds on `specs/008-balance-lab/` (#42: the lab, the damage bench and its bands) and `specs/009-build-slots/` (#43: build slots, cards, passives, weapon levels 1 to 8). Three new weapons that any hero can take at a level-up, each with 8 levels, an original design and look, balanced with the lab: a spark that leaps from enemy to enemy (working name Spark Chain), blocks that drop on enemies in view (Blockfall) and a flat tile that flies out where the hero moves and comes back (Rebound Tile). This spec names them **Hopwire**, **Stamper** and **Skimmer**.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 010 stays as written.

- **Weapons of a build** (spec 009, FR-001, FR-003, Key Entities Item "a weapon (Bolt, Pulse, Satellites; levels 1 to 8)", and the assumption "Only three weapons exist, so at most three weapon slots fill until new weapons arrive"): there are six weapons, so all six weapon slots can fill in play. The edge case "All three weapons are owned while weapon slots are still free" no longer happens: the weapon slots are full exactly when every weapon is owned. The three new weapons belong to no hero; every hero still starts with its own weapon.
- **NEW weapon card text** (spec 009, FR-002 and its clarification "From the weapon line the character select already shows"): a NEW card of a hero's weapon keeps that hero's weapon line; a NEW card of a new weapon shows the new weapon's own one-line description from the central text module (FR-002 here).
- **Passives** (spec 009, FR-004 and "Passive items"): Hard Edge, Tight Spring, Wide Grid and Spare Parts also apply to the new weapons as FR-004 here says; Orbit's shorter weapon timers (spec 009, FR-005) shorten the new weapons' timers too.
- **Balance targets and bench** (spec 009, FR-008 and SC-004): the bench reports six weapons at levels 1 to 8; the new weapons are measured held by Dash alone (FR-006); target (a) uses the median of the six weapons; target (b) adds the new weapons, all three with the crowd role. Tuning for this feature may change only the numbers of this spec's three level tables, except that slice 4 may also tune enemy and wave numbers to restore spec 008's band (owner decision in FR-006).
- **Sound** (spec 005, FR-001 and FR-003; spec 008, FR-005): the fire sound keeps at least 100 ms between two starts, like the enemy-hit sound (FR-007 here); the new weapons record `fire` and `hit` and no new event kind or sound key.
- **State and test mode** (spec 009, FR-007 and `specs/009-build-slots/contracts/debug-api.md`): each player gains a facing direction in the run state; the snapshot's `weapons` summary gains one shape per new weapon (FR-008). Each player's `facing` and the new weapons' state are in the state hash, so every run's state hash differs from before this feature from tick 0; offers also show different cards from the second card on, and the lab's rows change for every hero.

## Clarifications

### Session 2026-12-09

- Q: How is "an enemy near the hero" and "enemies in view" decided, given that the screen size must not change a rule? → A: Both use the target square that Bolt already uses (half side 300 around the hero, the area every screen shape is guaranteed to show): Hopwire's first hit is the nearest enemy whose centre is inside it, Stamper picks among the enemies whose centre is inside it. Without such an enemy, both wait at 0 like Bolt. (auto-answered by agent)
- Q: Where does Skimmer fly when the hero stands still? → A: Toward the hero's facing: the direction of its last input command with a non-zero movement, kept in the run state; a hero that has not moved yet faces right. Extra tiles are spread evenly around the full circle from that direction (2 tiles: ahead and behind; 4: a cross). (auto-answered by agent)
- Q: Does a Stamper block hit where the enemy was or follow it? → A: It marks the chosen enemy's centre when it is dropped, falls for 24 ticks (0.4 s) with its shadow shown on that spot, and hits everything in its impact square there when it lands; an enemy that walked away is missed. This makes the drop readable and gives the player something to watch. (auto-answered by agent)
- Q: What role does each new weapon have in the balance tables? → A: All three are crowd weapons, each with its own shape: Hopwire a chain through a group, Stamper areas on random enemies, Skimmer a line that goes and comes back. Bolt stays the single-target weapon; target (b) of spec 009 applies to them as to Pulse and Satellites (3 to 15 damage per second against one dummy at level 8). (auto-answered by agent)
- Q: How do the new weapons keep from flooding the sound? → A: They reuse `fire` (one per strike, drop or throw) and `hit` (one per enemy hit and not defeated); the hit sound already keeps 100 ms between starts (spec 008) and the fire sound gets the same 100 ms gap, so at most 10 of each start in any 60 consecutive ticks, whatever the number of weapons. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Take and level a new weapon (Priority: P1)

At a level-up, a NEW Hopwire, Stamper or Skimmer card can appear for any hero, with its icon, its name and a one-line description. The player takes it; it lands in the next free weapon slot and starts working at once next to the hero's own weapon. Later offers bring its level cards up to level 8, each showing what it adds.

**Why this priority**: it is the issue: more weapons for the build, for every hero.

**Independent Test**: unit tests give each new weapon to each hero through an offer and take it level by level to 8, checking each level's numbers against the tables; Web QA takes one from a real offer.

**Acceptance Scenarios**:

1. **Given** a run as any hero with a free weapon slot, **When** an offer is drawn, **Then** NEW cards of the new weapons are eligible like any NEW weapon card; **When** the player takes one, **Then** the snapshot `build` lists it at level 1 and it acts from the next tick (unit test; Web QA reads the card and the snapshot).
2. **Given** a new weapon at level n below 8, **When** the player takes its level card, **Then** its stats are those of level n + 1 in its table (unit test for every level of every new weapon).

---

### User Story 2 - Hopwire leaps through a group (Priority: P1)

A thin spark jumps from the hero to the nearest enemy and on from enemy to enemy through a group, drawn for a moment as bright links, each enemy it reaches losing health.

**Why this priority**: one of the three weapons of the issue.

**Independent Test**: a unit test puts a line of enemies near the hero and checks which ones each strike hits, in which order, and for how much.

**Acceptance Scenarios**:

1. **Given** Hopwire at level 1 and 5 enemies close together, the nearest inside the target square, **When** it strikes, **Then** the nearest enemy and then the next nearest not-yet-hit enemy within jump range of the last one are hit, 3 enemies in all, each for level 1's damage (unit test).

---

### User Story 3 - Stamper drops blocks on enemies in view (Priority: P1)

Shadows appear under a few enemies around the hero; a moment later, blocks land on those spots and hurt everything in a small square where each one lands.

**Why this priority**: one of the three weapons of the issue.

**Independent Test**: a unit test with a fixed seed checks which enemies are chosen, where the blocks land, after how many ticks, and which enemies take damage.

**Acceptance Scenarios**:

1. **Given** Stamper at level 2 and 10 enemies inside the target square, **When** it drops, **Then** 2 different enemies are chosen with the run's generator, a block falls at each one's centre for 24 ticks, and on landing every enemy overlapping its impact square takes level 2's damage once (unit test; the same seed gives the same choices).

---

### User Story 4 - Skimmer flies out and comes back (Priority: P1)

A flat tile shoots out in the direction the hero is moving, turns at the end of its reach and flies back to the hero, hurting enemies on the way out and again on the way back. Higher levels throw more tiles, spread around the hero.

**Why this priority**: one of the three weapons of the issue, and the only one the player aims by moving.

**Independent Test**: a unit test moves the hero right, then stands still, and follows one throw tick by tick.

**Acceptance Scenarios**:

1. **Given** Skimmer at level 1 and a hero that last moved right with one enemy ahead of it, **When** it throws, **Then** the tile flies right, hits the enemy once on the way out, turns at its reach, flies back to the hero, hits the enemy once more if it passes it, and disappears on reaching the hero (unit test).

---

### User Story 5 - Balanced with the lab (Priority: P1)

The lab's damage bench and hero runs include the new weapons; at level 8 each fits spec 009's bands with the crowd role, every level is a real gain, and the heroes stay about equally strong.

**Why this priority**: the issue asks for it; a dominant or useless new weapon would spoil the build.

**Independent Test**: run `pnpm balance` and the CI balance tests and compare the bench rows and the band lines with FR-006.

**Acceptance Scenarios**:

1. **Given** the lab's report, **When** it is compared with FR-006, **Then** every target holds and the bench targets are pinned by unit tests in CI.

---

### User Story 6 - Readable and smooth on a phone (Priority: P2)

With all six weapons at level 8 and a full crowd, the player can still tell the weapons apart and the game stays smooth on a mid-range phone.

**Why this priority**: the game is played on phones (constitution VII); weapons that cannot be seen or that stutter are no gain.

**Independent Test**: Web QA screenshots and a frame-rate measure with the full build at the enemy cap.

**Acceptance Scenarios**:

1. **Given** a run with `?build=` giving all six weapons at level 8 at the enemy cap, **When** Web QA looks at 1280×720 and 390×844, **Then** Hopwire's links, Stamper's shadows and blocks and Skimmer's tiles are visible and distinct from enemies, gems and the other weapons, and the frame rate stays steady (SC-005).

---

### Edge Cases

- No enemy in the target square: Hopwire and Stamper wait at 0 and act as soon as one enters; Skimmer throws anyway, toward the facing.
- Fewer enemies in the target square than Stamper's blocks: one block per enemy, the others are not dropped.
- Hopwire runs out of enemies within jump range: the strike ends early with fewer hits.
- An enemy is defeated by another weapon while a block falls on its spot or a tile is in flight: the block still lands on the spot and the tile flies on; nothing else changes.
- Two weapons defeat the same enemy in one tick: it is defeated once and drops one gem (spec 009).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **New weapons in the build**: Hopwire, Stamper and Skimmer MUST be weapons of the build of spec 009 with levels 1 to 8, open to every hero: NEW cards while a weapon slot is free, level cards up to 8, one weapon slot each, acting every tick in slot order with their own timers and state, like the other weapons. A new weapon taken during a run starts with its timer at its level's ticks between actions (its first strike, drop or throw comes one interval after it is taken). Each level MUST follow its table in "Weapon level tables"; the numbers are starting values tuned with the lab within FR-006, and tuning may change any number of a level but not which kind of stat it raises.
- **FR-002**: **Names, looks and text**: each new weapon MUST have its own visual keys in the asset manifest, drawn as flat original shapes (constitution II): an icon for cards and HUD slots (24 px, as spec 009), Hopwire's links (thin lines from the hero to the first enemy and between hit enemies, shown for 12 ticks after each strike), Stamper's shadow (a faint square of the impact size on the landing spot while the block falls), its block (a solid square that shrinks to the impact size as it falls) and a brief impact flash, and Skimmer's tile (a flat square of 20 px). Each new shape MUST be at least 3 px thick or wide on screen at zoom 1 and use a color different from the heroes, enemies, gems and the other weapons. The names and one-line descriptions (Hopwire: "A spark leaps from enemy to enemy"; Stamper: "Blocks drop on enemies around you"; Skimmer: "A tile flies where you move and comes back") and every card addition text MUST come from the central text module.
- **FR-003**: **Rules of each weapon**: **Hopwire**: when its timer reaches 0 and an enemy's centre is inside the hero's target square, it strikes: the first hit is the nearest such enemy (Bolt's rule, ties to the lowest id); each next hit is the nearest enemy not yet hit by this strike whose centre lies within the jump range of the last hit enemy's centre (ties to the lowest id; the chain jumps on from where an enemy it defeated stood), up to the hits per strike; every enemy hit takes the damage once; then the timer resets. Without a target it waits at 0. **Stamper**: when its timer reaches 0 and an enemy's centre is inside the target square, it draws up to its blocks per drop different enemies among those, with equal weight, from the run's seeded generator, and marks each chosen enemy's centre; each block lands 24 ticks later on its mark and hits once every enemy overlapping its impact square; then the timer resets. Without a target it waits at 0. **Skimmer**: when its timer reaches 0 it throws its tiles from the hero's centre, the first along the player's facing and the others turned by equal shares of a full turn; each tile flies straight at its speed up to its reach of 180 units, then flies back toward its holder's current centre at the same speed and disappears on reaching it (or after 3 seconds, or when its holder falls); each tile hits an enemy it overlaps at most once on the way out and at most once on the way back. A defeated enemy is removed, counted and drops a gem, as for every weapon.
- **FR-004**: **Passives**: Hard Edge MUST multiply each new weapon's damage per hit; Tight Spring and Orbit's passive MUST shorten its ticks between actions (Stamper's fall time of 24 ticks is not shortened), floored once as spec 009 says; Wide Grid MUST grow Hopwire's jump range, Stamper's impact half side and Skimmer's tile hit size; each Spare Parts level MUST add one hit per strike to Hopwire, one block per drop to Stamper and one tile per throw to Skimmer. Upper limits: 14 hits per strike, 8 blocks per drop, 8 tiles per throw. Every passive applies from the tick after it is chosen, as in spec 009.
- **FR-005**: **Multiplayer-ready core**: targeting, the Stamper draw and every hit MUST be decided in the core from the run state and the run's seeded generator, with deterministic math only (`+ − × /`, `Math.sqrt` and the core's turn helpers; no `Math.random`, trigonometric or exponential functions); each player's facing (the integer movement axes of its last command with a non-zero move, right at the start), each new weapon's timer, Hopwire's last strike (its tick and points), Stamper's falling blocks (mark and ticks left) and Skimmer's tiles in flight (position, direction, out or back, and the enemies hit on the current way) MUST be plain serializable data in the run state and the state hash. The same seed, heroes and input commands MUST give the same state hash on every supported browser. The work per tick stays bounded by the enemy cap and the upper limits of FR-004 and FR-003 (a tile lives at most 3 seconds).
- **FR-006**: **Balance**: the lab's damage bench MUST report each new weapon at every level from 1 to 8 against 1, 5 and 30 dummies, held by Dash with no other weapon and no passive item (Dash's passive changes no weapon number; the bench leaves out Dash's Bolt for these rows), next to the existing rows; the full lab's bot MUST be offered and take the new cards under its random policy, and the `--pick` policy accepts the new item names. These targets MUST hold: (a) at level 8 against 30 dummies, each of the six weapons lies between 75% and 125% of the median of the six; (b) at level 8 against 1 dummy, each new weapon (crowd role) lies between 3 and 15 damage per second, and Bolt, Pulse and Satellites keep spec 009's (b); (c) every level of each new weapon deals at least as much as the level before against every dummy group and more against at least one; (d) in the full lab (seeds 1 to 20, 10-minute cap, standard bot, random picks), spec 009's spread of the heroes' median times survived and spec 008's band still hold. Unit tests in CI MUST pin (a), (b) and (c) for all six weapons; (d) is read from the full lab, and the implementing PR pastes the before and after per-hero table and damage bench. Tuning MAY change only the numbers of this spec's three level tables; if the targets cannot be met that way, the implementer escalates to the Coordinator with the lab report. **Owner decision (2026-12-09, PR #73)**: adding Hopwire to the offer pool moves spec 008's band out (Dash 80% capped, Brick and Orbit 95%, on seeds 1 to 20) whatever Hopwire's numbers are, because the extra card changes the bot's picks, not because of Hopwire's strength. Target (d) is therefore deferred to slice 4: slices 1 to 3 merge with the band read and pasted but not required to pass, and slice 4 restores spec 008's band and spec 009's spread and MAY, for that purpose only, also tune enemy and wave numbers, besides the three new tables.
- **FR-007**: **Sound**: each new weapon MUST record one `fire` event per strike, drop (when the blocks are released) or throw, and one `hit` event per enemy it damages without defeating (defeats record `defeat`, as today); no new event kind or sound key. The fire sound MUST keep at least 100 ms between two starts, as the enemy-hit sound already does (spec 008, FR-005), so each starts at most 10 times in any 60 consecutive ticks however many weapons act; occurrences beyond it are dropped, never delayed, and the rule stays pure and unit-tested.
- **FR-008**: **Test mode**: `window.__blocky.snapshot()` MUST list the new weapons in each player's `build.weapons` (`hopwire`, `stamper`, `skimmer`, with their levels) and give in `weapons` one summary per new weapon: Hopwire `{ kind: 'hopwire', cooldown, hits, jump, damage, lastStrike }` (`lastStrike` null or `{ tick, points }`, the hero's centre then each hit enemy's centre); Stamper `{ kind: 'stamper', cooldown, blocks, half, damage, falling }` (`falling` a list of `{ x, y, landsIn }`); Skimmer `{ kind: 'skimmer', cooldown, tiles, speed, damage, facing, active }` (`facing` `{ x, y }` as the integer axes, `active` a list of `{ x, y, back }`). Each player also exposes `facing`. `sound.minGap` MUST list `sound.fire` at 0.1 next to `sound.hit`. `?build=` accepts the new items like the others.

### Weapon level tables

Starting values (FR-001); "ticks" are before hero passives and passive items. All three have the crowd role: weak against one enemy, strong against a group. Their level 8 is a big step, like the tuned tables of spec 009, so levels 2 to 7 stay modest and the lab tunes level 8 to target (a). The last columns are the expected bench damage per second, a guide for tuning, not a target.

**Hopwire** (crowd role: a chain through a group)

| Level | Adds | Hits per strike | Damage per hit | Ticks between strikes | Jump range | ≈ 1 dummy | ≈ 30 dummies |
|---|---|---|---|---|---|---|---|
| 1 | start | 3 | 2.0 | 60 | 80 | 2.0 | 6.0 |
| 2 | +1 hit | 4 | 2.0 | 60 | 80 | 2.0 | 8.0 |
| 3 | +0.5 damage | 4 | 2.5 | 60 | 80 | 2.5 | 10.0 |
| 4 | +1 hit, −6 ticks | 5 | 2.5 | 54 | 80 | 2.8 | 13.9 |
| 5 | +0.5 damage, +16 jump range | 5 | 3.0 | 54 | 96 | 3.3 | 16.7 |
| 6 | +1 hit, −6 ticks | 6 | 3.0 | 48 | 96 | 3.8 | 22.5 |
| 7 | +1 hit, +0.5 damage | 7 | 3.5 | 48 | 96 | 4.4 | 30.6 |
| 8 | +5 hits, +2.5 damage, −18 ticks | 12 | 6.0 | 30 | 96 | 12.0 | 144 |

**Stamper** (crowd role: areas on random enemies in view; fall time 24 ticks at every level)

| Level | Adds | Blocks per drop | Impact half side | Damage per block | Ticks between drops | ≈ 1 dummy |
|---|---|---|---|---|---|---|
| 1 | start | 1 | 30 | 2.0 | 75 | 1.6 |
| 2 | +1 block | 2 | 30 | 2.0 | 75 | 1.6 |
| 3 | +0.5 damage | 2 | 30 | 2.5 | 75 | 2.0 |
| 4 | +3 half side, −6 ticks | 2 | 33 | 2.5 | 69 | 2.2 |
| 5 | +1 block | 3 | 33 | 2.5 | 69 | 2.2 |
| 6 | +0.5 damage, +3 half side | 3 | 36 | 3.0 | 69 | 2.6 |
| 7 | +1 block, −6 ticks | 4 | 36 | 3.0 | 63 | 2.9 |
| 8 | +1 block, +1 damage, −18 ticks | 5 | 36 | 4.0 | 45 | 5.3 |

**Skimmer** (crowd role: a line out and back; reach 180, tile hit half side 10 before Wide Grid)

| Level | Adds | Tiles per throw | Damage per hit | Ticks between throws | Speed (units per tick) | ≈ 1 dummy (one tile, two hits) |
|---|---|---|---|---|---|---|
| 1 | start | 1 | 2.0 | 90 | 7 | 2.7 |
| 2 | +1 tile | 2 | 2.0 | 90 | 7 | 2.7 |
| 3 | +1 damage | 2 | 3.0 | 90 | 7 | 4.0 |
| 4 | +1 speed, −10 ticks | 2 | 3.0 | 80 | 8 | 4.5 |
| 5 | +1 tile | 3 | 3.0 | 80 | 8 | 4.5 |
| 6 | +1 damage, +1 speed | 3 | 4.0 | 80 | 9 | 6.0 |
| 7 | −10 ticks | 3 | 4.0 | 70 | 9 | 6.9 |
| 8 | +1 tile, +2 damage, −10 ticks | 4 | 6.0 | 60 | 9 | 12.0 |

### Key Entities

- **Hopwire strike**: one chain from the hero through up to its hits per strike; its tick and points are kept until the next strike, for drawing and the snapshot.
- **Falling block**: one Stamper block: its mark (landing centre), ticks left before landing and its owner's slot.
- **Tile**: one Skimmer tile in flight: position, direction, out or back, and the enemies it hit on the current way.
- **Facing** (new on the player): the integer movement axes of the player's last command with a non-zero move; right at the start.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests show, for each new weapon and each hero, that its NEW card is eligible while a weapon slot is free, that taking it puts it at level 1 in the next free weapon slot, and that every level from 1 to 8 has the numbers of its table and the card text of its additions; with all six weapons owned no NEW weapon card is drawn.
- **SC-002**: Unit tests follow each weapon's rule tick by tick (User Stories 2 to 4): Hopwire's hit order, count, jump range and damage; Stamper's choices from the seed, its 24-tick fall, its impact square and that it waits without a target; Skimmer's facing, spread, turn at 180, return to a moving holder, one hit per enemy per way and its 3-second limit; and each passive of FR-004 changing the stat it names.
- **SC-003**: The lab's bench and full report meet every target of FR-006: CI unit tests pin (a), (b) and (c) for all six weapons, and the implementing PR's before and after tables show (d) inside.
- **SC-004**: Web QA, at 1280×720 with the keyboard and 390×844 with touch, in `?debug=1&seed=<n>&invulnerable=1&build=hopwire:8,stamper:8,skimmer:8` as Dash with a run stepped to tick 7200 and then in steps of 60 ticks (at most 600 more), takes screenshots in which Hopwire's links, Stamper's shadows or blocks and Skimmer's tiles are each visible and told apart from enemies, gems and Bolts, and over those steps sees the snapshot's summaries show a `lastStrike` from the last 60 ticks, at least one `falling` block and at least one `active` tile; in an ordinary run, a NEW card of a new weapon shows its icon, name and description, and taking it adds it to `build.weapons`; no console error.
- **SC-005**: Frame rate, measured as specs 001 to 009 do (Chromium 390×844 touch, 4× CPU throttling; `/?debug=1&seed=12345&invulnerable=1&build=bolt:8,pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8,spareParts:2`, pick Dash so all six weapons are held at level 8, step until the snapshot shows 100 enemies (about 30,000 ticks), `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals): median interval at most 18 ms and none above 50 ms.
- **SC-006**: Sound and determinism: a unit test feeding the sound selection fire and hit events every tick for several seconds starts at most 10 of each in any 60 consecutive ticks; in a live run with all six weapons the snapshot's `started` count of `sound.fire` rises by at most 10 per second and `sound.minGap` lists `sound.fire` at 0.1; the same seed, heroes and input commands give the same state hash (unit test), and `/?debug=1&seed=7&invulnerable=1&build=hopwire:1,stamper:1,skimmer:1` as Dash stepped 10800 ticks gives the same state hash in Chromium and in WebKit.

## Assumptions

- Genre conventions only: a chain that jumps between enemies, objects that fall on random enemies and a thrown object that returns are common in survivor-like games; the names Hopwire, Stamper and Skimmer, their looks, their rules (the 24-tick shadow, tiles spread evenly around the facing, the jump range) and every number here are original (constitution II), and no other game's names, art or tables are used.
- All three new weapons have the crowd role, so Bolt stays the build's single-target weapon; a single-target weapon may come with part 2 (#45). Each new weapon is weak against one enemy (3 to 15 damage per second at level 8) and strong against a crowd, each with its own shape.
- The target square (half side 300) stands for "near the hero" and "in view", as it does for Bolt, so no rule depends on screen size; Stamper's random draw uses the run's generator, so it changes the later spawns of the same seed (a new weapon changes the run, which is expected).
- Facing is the input command's integer axes, so it is exact in every browser; it is turned into a unit direction with `Math.sqrt` (correctly rounded everywhere) and the tiles are spread with the core's turn helpers (`TURN` divides evenly by 2 to 8).
- Skimmer is faster than any hero (7 or more against Dash's top 4.25 with every Quick Step), so a tile always catches up with its holder; the 3-second limit only bounds the work per tick.
- The bench measures the new weapons held by Dash alone because they belong to no hero and Dash's passive changes no weapon number; facing right at the start puts Skimmer's first tile on the single dummy, which the bench places to the hero's right.
- The bench's starting estimates in the tables assume a crowd of 30 dummies packed around the hero; the lab measures the real values and tuning brings level 8 against 30 dummies near today's median of 144, which keeps Pulse (118.8) and Satellites (157.2) inside target (a) without changing them.
- The passive measures of the bench (spec 009, "Passive items") stay as they are; the new weapons' passive effects are checked by unit tests (SC-002).
- The fire sound's 100 ms gap barely affects Bolt alone (its fastest interval, 6 ticks with Tight Spring 5 and Orbit's passive, is 100 ms); it matters once several weapons fire.
- `?build=` and the lab's `--pick` take items by name, so the new names work there without a new option.
- Single-player only; in co-op each player's new weapons act on their own, from their own facing.

## Later

Not in this feature; neither built nor tested here.

- From the issue: three more weapons (part 2, #45) and fusions or evolutions (#46).
- A single-target new weapon, weapon-specific sounds, or a hit sound per weapon.
- Bench passive measures on the new weapons, or a bench holder other than Dash.
- Aiming Skimmer at enemies instead of the facing, Stamper blocks that follow their enemy, or Hopwire chains that split.
- Original art for the new weapons and their icons.
