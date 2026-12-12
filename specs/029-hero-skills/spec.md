# Feature Specification: Hero skills: one active skill for each hero, on a single button with a recharge

**Feature Branch**: `dudusotero/spec-issue-1-spec`

**Created**: 2026-12-11

**Status**: Draft

**Input**: GitHub issue #180, "Hero skills: one active skill for each hero, on a single button with a recharge". The issue body is the source of truth: Dash gets Zip (a jump), Brick gets Bulwark (3 seconds without damage) and Orbit gets Overclock (5 seconds of weapons twice as fast), each used with Space or one touch button and then recharging, while weapons keep firing on their own and a run without a skill press plays as today. It builds on specs 003 (heroes), 008 (balance lab and Pulse), 009 (build slots), 019 and 024 (bosses), 017 (effects), 021 and 022 (co-op), 026 (HUD bars) and 027 (chat button and list).

Numbers checked on main (2cb4ab9): 60 ticks per second; Dash walks 3 units per tick, so 120 units are 40 ticks, two thirds of a second as the issue says, Brick 2 and Orbit 2.5; body half sides are 12, 20 and 15; Anvil's Slam is a circle of radius 64 centred on Anvil with a 66 tick (1.1 s) warning; an attack hit takes 120 health (75 from Brick); a Pulse pushes 8 units and its shortest interval is 7 ticks; Orbit's weapon timers are 75% of everyone else's; a room applies a command 15 steps (0.25 s) after it is made.

## Where the issue and the code differ

The code decides for existing behaviour:

- **No arena edge**: the run's plane is unbounded, so Zip never meets an edge.
- **Satellites do not fire**: Orbit's own weapon turns and hits again after a re-hit interval, so "fires twice as often" means twice the turning speed and half the re-hit interval for it (FR-002).
- **Pulse cannot double for Orbit**: its interval in Orbit's build is 11 ticks and its limit is 7, so Overclock takes it to 7 (about 1.6 times as often). It is the only weapon with a shortest interval.
- **The chat button is already in the game**: spec 027 is built on main, so this spec uses its real place (right-aligned with the pause button, y 112 to 168) and its list (bottom centre).

## Changes to earlier specs

Everything else in specs 001 to 028 stays as written.

- **Keyboard during play** (spec 001): Space, unused during play until now, uses the skill; its role on every other screen stays (FR-003).
- **Touch during play** (spec 016: a touch anywhere steers, except on the pause button and, since spec 027, the chat button and list): a touch that starts on the skill button uses the skill and never steers (FR-003).
- **HUD** (spec 009 FR-006, specs 019, 026 and 027): it gains the skill indicator or, on touch, the skill button; the boss's edge arrow and the chat bubbles at the edge keep clear of them as of the other HUD parts (FR-004).
- **Select cards** (specs 003 and 007): each hero's card gains one line beside the hero, under its name; the weapon and passive lines and the card rectangles of spec 007 FR-003 stay (FR-005).
- **Balance lab** (specs 008, 019 and 024): the standard bot uses its hero's skill (FR-008).
- **Command message** (spec 021, relay protocol): a player's command in `cmds` gains an optional skill field, which the message validation, strict about unknown fields today, accepts (FR-001).
- **Sound keys** (spec 005): its list gains three keys, one for each skill, also in the test mode's `sound` counts (FR-006).
- **Test mode** (the repo guide's debug list): players gain `skill` and the snapshot gains `skillHud` (FR-007).

## Clarifications

### Session 2026-12-11

- Q: Does the recharge count from the use or from the end of the effect? → A: From the use, for every skill, so Bulwark is ready again 17 s after its 3 s end and Overclock 15 s after its 5 s end. One countdown per skill is the simplest to show and to count. (auto-answered by agent)
- Q: Which way does Zip go when Dash has not moved yet, and what does a press do while Dash moves? → A: Along the movement of that tick if there is one, else along the last movement; a Dash that never moved jumps right, the facing every hero starts with. The jump replaces that tick's walk, so the hero moves exactly Zip's distance in that tick. (auto-answered by agent)
- Q: How far and which enemies does Bulwark push back? → A: Every regular enemy touching Brick is pushed 24 units straight away from Brick's centre, three times a Pulse's push, and walks back; bosses take no push, as with Pulse, but their touch does no damage either. (auto-answered by agent)
- Q: What happens to weapon timers already running when Overclock starts and ends? → A: At the start each running timer is cut to at most the new, halved interval, so the speed-up shows at once and no weapon goes under its limit; at the end running timers are left as they are and the next ones are normal. (auto-answered by agent)
- Q: Where does the phone button sit? → A: At the bottom right, a circle 72 px across, 24 px from the right and bottom edges. No HUD part, chat button or boss bar sits there at any supported size; only the open chat list reaches it, and the button hides while that list is open, as the build slots do. (auto-answered by agent)
- Q: When does the HUD show the button and when the desktop indicator? → A: The button once the page has seen a touch (the game already remembers this, and a phone player taps at least once to start), the indicator with "Space" before that; never both. Space works in both cases. (auto-answered by agent)
- Q: What happens to a skill when its hero falls? → A: A running effect ends, the recharge keeps counting, and a press does nothing until the hero is revived. (auto-answered by agent)
- Q: What are the bot's rules? → A: "Crowded" is one number for every hero: at least 5 enemies within the bot's existing 5-unit gap. Zip and Bulwark when its body overlaps a boss warning area or a burning path, or when crowded; Overclock when a boss is within 300 units on both axes or when crowded (FR-008). (auto-answered by agent)
- Q: Must Dash's own cap share stay inside the lab's 25 to 65%? → A: No, it is reported only. The issue asks for Brick and Orbit against Dash and for the Anvil time; Dash is at 55% today, skills make every hero safer, and #172 retunes the waves next with the skills in place. (auto-answered by agent)
- Q: What does the HUD show while Bulwark or Overclock runs, since the recharge counts from the use? → A: The icon fills with the recharge from the use on, with a bright ring around it while the effect runs, so the player sees both when the protection ends and how far the recharge is. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dash jumps out of danger (Priority: P1)

A Dash player caught by a ring of enemies, or standing in a Slam's circle, presses Space: Dash is at once 120 units further in the direction it was moving, past the enemies, with a streak behind it. The HUD shows Zip filling up for 8 seconds.

**Why this priority**: it carries the whole loop of the feature: press, effect, recharge, ready again.

**Independent Test**: as Dash on desktop, move right, press Space twice and read the hero's position and skill from the test-mode snapshot.

**Acceptance Scenarios**:

1. **Given** Dash moving right with Zip ready, **When** the player presses Space, **Then** Dash moves Zip's jump distance (120 units to start with) to the right in one tick, the HUD shows Zip recharging, and Space does nothing until it is ready again (issue scenario 1).
2. **Given** Dash at the centre of Anvil's Slam, **When** it uses Zip in any direction before the land tick, **Then** its body is outside the circle and the Slam takes no health.

---

### User Story 2 - Brick holds the line (Priority: P1)

A Brick player sees a Slam's warning fill up and presses Space: a shell glows around Brick, the Slam lands without taking health, and for 3 seconds the enemies that reach Brick bounce back.

**Why this priority**: it is the issue's answer to the bosses' marked attacks for the slowest hero.

**Independent Test**: as Brick with `?debug=1&boss=anvil`, stand against Anvil, use Bulwark during a Slam's warning and compare health before and after.

**Acceptance Scenarios**:

1. **Given** Brick against Anvil during a Slam's warning, **When** the player uses Bulwark, **Then** Brick's health never drops until the 3 seconds end, the Slam included, and enemies that touch Brick are pushed back (issue scenario 2). Bulwark (180 ticks) outlasts the whole warning (66 ticks), so any moment of the warning works.

---

### User Story 3 - Orbit strikes back (Priority: P1)

An Orbit player with a boss in reach presses Space: Orbit and its weapons glow brighter, the satellites spin twice as fast and every other weapon fires twice as often for 5 seconds.

**Why this priority**: it completes the three roles.

**Independent Test**: as Orbit with `?debug=1&invulnerable=1&build=pulse:1,skimmer:1`, use Overclock and read the weapons' timers from the snapshot.

**Acceptance Scenarios**:

1. **Given** Orbit with several weapons, **When** it uses Overclock, **Then** each weapon's interval is half its normal one (Pulse's 7 ticks, its limit), and normal intervals return when the 5 seconds end (issue scenario 3).

---

### User Story 4 - One thumb on a phone (Priority: P1)

A phone player steers with the left thumb and taps the round button at the bottom right with the other. The button shows the skill filling up.

**Why this priority**: half the players are on phones, where the skill must not disturb steering.

**Independent Test**: at 390×844 and 844×390 with touch, play Brick, tap the button without steering, then steer and tap it with a second finger.

**Acceptance Scenarios**:

1. **Given** Brick standing still on a phone, **When** the player taps the skill button, **Then** Bulwark starts, Brick does not move and no joystick shows; a touch anywhere else steers as before (issue scenario 4).
2. **Given** a thumb steering, **When** another finger taps the button, **Then** the skill is used and the steering goes on.
3. **Given** the pause screen with the skill ready, **When** the player resumes with Space or a tap, also where the button sits, **Then** the run resumes and the skill is still ready (issue scenario 4).

---

### User Story 5 - Skills in a room (Priority: P1)

Two friends each use their own skill, and each sees the other's streak, shell or glow.

**Why this priority**: the skills change the run state, so co-op must stay in step.

**Independent Test**: two browser contexts in a room with `pnpm relay`, each using its skill, then compare state hashes.

**Acceptance Scenarios**:

1. **Given** a two-player room, **When** each player uses their skill, **Then** both screens show both skills with their own recharges and the state hashes match (issue scenario 5).
2. **Given** a hero that is down, **When** its player presses the skill, **Then** nothing happens on either screen.

---

### User Story 6 - Heroes stay even (Priority: P2)

The lab's bot uses the skills as a player would, so the report shows whether the three heroes are still even before #172 retunes the waves.

**Why this priority**: it protects the balance the earlier features reached.

**Independent Test**: run `pnpm balance` and read the band line and the boss table.

**Acceptance Scenarios**:

1. **Given** the full lab with the bot using skills, **When** it prints the report, **Then** Brick and Orbit are inside the band against Dash and every hero's median time to defeat the 3:00 Anvil is between 30 and 60 s (issue scenario 6).

### Edge Cases

- Zip lands on an enemy: the existing collision rules move the enemy out of the hero, as when a hero walks into one today, a boss standing there included; nothing on the way is touched, hurt or collected.
- A level-up, a chest offer or a pause comes while an effect or a recharge runs: both stop with the run and go on after it.
- In a room, a press made less than 0.25 s before an offer appears can reach the run while the offer holds it: it does nothing and the skill stays ready.
- The player holds Space: one press uses the skill once; holding never uses it again when the recharge ends.
- A phone rotates or a window resizes during a run: the button or indicator is laid out again.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Skill rules**: each hero MUST have exactly one skill, used by its own player, with these numbers, kept with the other balance constants and counted in run ticks:

  | Hero | Skill | Effect | Recharge | May be tuned within (FR-008) |
  |---|---|---|---|---|
  | Dash | Zip | jump of 120 units | 480 ticks (8 s) | jump 110 to 130 units; recharge 420 to 600 |
  | Brick | Bulwark | 180 ticks (3 s), push of 24 units | 1200 ticks (20 s) | push 16 to 40 units; recharge 960 to 1500 |
  | Orbit | Overclock | 300 ticks (5 s), intervals halved | 1200 ticks (20 s) | recharge 960 to 1500 |

  A press enters the run as a small optional part of that player's input command for one tick, like a level-up choice, also over the relay. It takes effect in the tick that consumes it, before that tick's movement and damage; effect and recharge both start then, that tick being the first of each, and count down by one per ordinary tick, so a skill can be used again exactly one recharge after the last use. Skills are ready when a run starts. A press does nothing while the skill recharges, while the hero is down, and in a step in which an offer holds the run. When a hero falls its running effect ends; its recharge goes on counting. Pauses, level-ups and chest offers stop both countdowns with the run. Until a player first uses a skill in a run, the run state MUST have the same content, and so the same state hash at every tick, as without this feature.
- **FR-002**: **What each skill does**:
  - **Zip** moves Dash its jump distance in a straight line in one tick, along that tick's movement axes or, without movement, the last non-zero ones (right if it never moved), at full distance however far the joystick is tilted and however many enemies are in the way; it replaces that tick's walk. It only changes Dash's position: existing rules do the rest, so a Zip in the land tick of an attack still leaves its area in time.
  - **Bulwark** makes Brick lose no health for its 180 ticks, from contact, boss attacks and burning paths alike, with none of the hurt events, sounds or flashes of a hit; healing goes on. In each of those ticks every regular enemy touching Brick is pushed the push distance straight away from Brick's centre, without damage and, like a Pulse's push, never through another enemy; a boss is not pushed. It protects only the Brick that used it.
  - **Overclock** halves, for its 300 ticks, the interval of every weapon and fused form in that Orbit's build, after passives and rounded down to whole ticks, with Pulse and Plateshock never under their shortest interval of 7 ticks; Satellites and Lodestar turn twice as fast with half the re-hit interval, and Emberstep and Cinderpath burn twice as often. Damage, counts, areas, flight speeds, Stamper's fall and tile lifetimes do not change. Weapon timers running at the start are cut to at most the new interval; timers running at the end, and re-hit waits already running at the start or the end, are left alone.
- **FR-003**: **Using it**: during play (no offer, friend's offer waiting line, pause screen, friend's pause or rejoining screen, confirmation or results shown on that page) Space, and on touch a touch that starts on the skill button, MUST use the skill at the moment of the press; a press is never lost because no tick ran in that frame, and no press carries over to after an offer or a pause, with one accepted exception: in a room, a press made up to about 0.25 s before a friend's pause, depending on how far apart the two pages run, or just after it, before their message arrives, can be used after the resume (research R7). A touch that starts on the button never steers, whatever it does next; any other touch keeps its role, also while another finger is on the button. Space keeps its role on every other screen (resume, the results' buttons, the select, the room screen, Options), never picks a level-up card, and the press or tap that closes a screen or starts a run never also uses the skill. While the chat list is open, Space still uses the skill.
- **FR-004**: **Seeing it**: the HUD MUST show the local hero's skill as its icon, full and bright when ready and, from a use on, filling up from empty to full in step with the recharge, with a bright ring around it while the effect runs; dimmed while the hero is down. Before the page has seen a touch it is an indicator right of the health and experience bars (icon 36 × 36 px at x 264, y 20) with "Space" under it in 12 px text; from the first touch on it is the skill button, a circle 72 px across, 24 px from the right and bottom edges, without the hint, and the indicator is gone. At 1280×720, 390×844, 844×390 and 640×280 the one shown MUST be inside the screen and overlap none of the bars, the level label, the build slots, the timer, the pause button, the boss name and health bar, and the chat button; where the indicator would meet the boss bar in a narrow landscape window, the boss bar makes room. Both hide whenever the chat button does (spec 027 FR-006: offers, pause screens, results), in single-player too, so they never cover the level-up cards; the button also hides while the chat list is open. Other players' skills are not shown in the HUD.
- **FR-005**: **Select card line**: each hero's card on the character select MUST gain one line beside the hero, under its name: "Zip: jump ahead over enemies", "Bulwark: no damage for 3 s", "Overclock: faster weapons for 5 s". The card rectangles at 390×844 and 1280×720 stay those of spec 007 (its FR-003 and SC-003), and every card still holds all its text, at 12 px or more, at every size spec 007 supports; on screens 568 px wide and 250 to 252 px tall, where a wide device font makes the text about 2 px too tall, a smaller gap or padding inside the card makes room. All texts live with the other player-facing strings.
- **FR-006**: **Effects and sounds**: each use MUST show, on every screen in the room, for whichever hero used it: for Zip a streak from where Dash left to where it landed, fading within 0.5 s; for Bulwark a glowing shell around Brick; for Overclock a brighter glow on Orbit and its weapons; the last two for exactly as long as the effect runs. They stay within the effects engine's caps (256 particles, 64 trails, 12 lights) and with Reduce effects use its reduced particle limits with no flash, shake or pulsing. Their colors, like the icons', come from each hero's own colors and stay out of the red reserved for danger (spec 019 FR-004). The skill icons are simple shapes behind new keys of the asset manifest. Each skill has its own short synthesized sound, played once per use on every screen, under the existing limit of 4 voices per sound.
- **FR-007**: **Test mode**: with `?debug=1`, each entry of `snapshot().run.players` MUST gain `skill` `{ name, ready, effectLeft, rechargeLeft }`: `name` `'zip'`, `'bulwark'` or `'overclock'`, the ticks left after the last step (0 when none; after the step that used the skill, `rechargeLeft` is one less than its recharge), and `ready` true when a press now would work (nothing recharging and the hero living). `snapshot()` MUST gain `skillHud`, null while neither is shown, else `{ kind, rect, fill, hint }`: `kind` `'button'` or `'indicator'`, `rect` in CSS px, `fill` 0 to 1 as drawn and `hint` `'Space'` or null. Uses show in the run's `events`, in `sound.started` and in `effects.started` under their own names. The fields are documented in a debug-api contract of this feature and in the repo guide.
- **FR-008**: **Balance lab and README**: the standard bot MUST use its hero's skill, when ready, by one fixed rule that reads only the run state, draws no random number and leaves its movement rules as they are; "crowded" means at least 5 enemies (tunable 4 to 6, the same for every hero) within the bot's 5-unit gap of its body. Zip: when its body overlaps a boss warning area or a burning path, or when crowded, along the move it makes in that tick (no Zip without a move). Bulwark: when its body overlaps a boss warning area or a burning path, or when crowded. Overclock: when a boss is within 300 units on both axes, or when crowded. Targets on the full lab (seeds 1 to 20, 10 minute cap, random picks): (a) Brick's and Orbit's cap shares within 20 percentage points of Dash's and their median kills per minute between 80% and 120% of Dash's; (b) each hero's median time to defeat the 3:00 Anvil between 30 and 60 s; (c) the report's Spread line and its 6:00 Streak and 9:00 Glyph targets still pass. Dash's own cap share is reported, not held to its 25 to 65%. Tuning MAY change only the ranges of FR-001 and the crowded number, never waves, enemies, bosses, weapons or hero stats; if the targets cannot hold that way, the implementer escalates to the Coordinator with the report. The PR that adds the bot's rules pastes the report's per-hero table, band line, boss table and damage bench from before and after. The feature's last PR updates the README (controls, heroes, Roadmap).

### Key Entities

- **Skill**: one per hero kind: name, effect numbers, recharge; constant.
- **Skill use in the run state**: per player, once that player has used the skill: ticks left of the effect and of the recharge. Absent before the first use.
- **Skill press**: an optional flag in a player's input command, sent in a room like the rest of the command.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unit tests show: for each hero alone and for a two-player run, scripted runs without a skill press give the state hashes recorded on main before this feature; Zip moves Dash exactly its distance in one tick in 8 directions, with half-tilted axes, with enemies in the way and, without movement, along the last one (right at the start), and takes it out of a Slam from the centre in each of the 8; under Bulwark contact, an attack hit and a burn take no health for 180 ticks and do from the 181st, and a lone enemy touching Brick ends the tick the push distance further from its centre, a boss unmoved; under Overclock each of the 9 weapons and 9 fused forms has the intervals of FR-002 and the normal ones after 300 ticks; presses while recharging, down or held by an offer change nothing; the skill part of a command survives the relay's encoding and validation; and the three effects stay within the caps of FR-006, with and without Reduce effects.
- **SC-002**: Web QA at 1280×720 with the keyboard and `?debug=1&seed=7&invulnerable=1`: as Dash, holding D before any enemy is near, Space between two snapshots n ticks apart makes `x` grow by 3 n + the jump - 3 (within 1), the jump being Zip's distance in FR-001; `skill.rechargeLeft` falls from at most one less than Zip's recharge and `skillHud.fill` rises; a second Space during the recharge adds no jump, and one after `ready` returns does (issue scenario 1). As Orbit with `&build=pulse:1,skimmer:1`, Pulse's `interval` reads 11 before, 7 during and 11 after Overclock, and the highest `cooldown` Skimmer restarts from is 67 before, 33 during and 67 after (issue scenario 3).
- **SC-003**: Web QA at 1280×720 as Brick with `?debug=1&seed=1&boss=anvil`, Brick walked up against Anvil: Space during a Slam's warning, then no snapshot until `skill.effectLeft` is 0 shows a lower `health` than the one before, the Slam's `land` tick included, with no `hurt` event for Brick; and, with one snapshot per step, a regular enemy whose body comes within 4 units of Brick's in that time is at least 12 units further away in a later step of it (issue scenario 2). The push happens inside the tick of the touch, so no snapshot shows the touch itself; 12 units is under the smallest push FR-001 allows (16) and over a Pulse's push (8), so the check holds after tuning.
- **SC-004**: Web QA with touch as Brick, at 390×844 and 844×390: a tap on the centre of `skillHud.rect` starts Bulwark with `x` and `y` unchanged and `joystick` null; a touch elsewhere steers while a second finger on the button uses the skill; after pausing with the skill ready, resuming with a tap where the button sits leaves `ready` true, as Space does at 1280×720. Layout unit tests at the four sizes of FR-004, and screenshots at 1280×720, 390×844 and 844×390 of play and of the select, show every overlap rule of FR-004 and FR-005 met and no console error, and spec 007's layout tests (its SC-003 and SC-004) pass with the new card line (issue scenario 4).
- **SC-005**: Web QA with `pnpm relay` and two contexts in a room (host Dash, guest Brick, host URL `?debug=1&seed=7&invulnerable=1`): each uses its skill once; within 1 s of each press both snapshots show that player's `skill` recharging and the effect and sound of that skill started, the other player's `skill` unaffected; in the later `room.hashCheck` the local hash equals the remote one, and `room.desync` stays null. In a new room with `&down=1` on the host, the host first walks away from the guest, since both start at the same point and a host that stands there revives the guest after 3 s; then the guest's press while its `health` is 0 changes nothing in either snapshot (issue scenario 5).
- **SC-006**: `pnpm balance` after the change meets targets (a), (b) and (c) of FR-008, two runs of it print the same report, and the PR shows the before and after tables (issue scenario 6).

## Assumptions

- The ten clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec.
- The numbers of FR-001 are the issue's, as starting values. The issue gives "about" for the jump and the recharges, so those may be tuned; the 3 and 5 seconds and the doubled rate stay fixed, because the acceptance scenarios and the card texts state them.
- The smallest jump allowed, 110 units, still leaves a Slam from its centre in every direction: Dash's body (half side 12) is clear from 76 units along an axis and from 81 on a diagonal.
- The full lab on main at 2cb4ab9, the "before" of SC-006, gives: cap shares Dash 55%, Brick 70%, Orbit 45%; kills 1.06 (Brick) and 1.03 (Orbit) of Dash's; median 3:00 Anvil times 38.2, 43.5 and 34.6 s; every target passes. A trial of FR-001's starting numbers with FR-008's bot rules, made in the review of this spec, also passes every target: cap shares 55%, 65% and 50%, median 3:00 Anvil times 38.9, 42.5 and 35.7 s. The tightest is Orbit's Anvil time (5.7 s above the floor); a longer recharge is the first lever for it. The crowded number starts at 5 and never goes to 3, because at 3 Orbit beat that Anvil in about 27 s in every setting tried, and at 4 the starting numbers fail the Spread line.
- "Health unchanged" in issue scenario 2 is read as "never drops": Brick's slow healing goes on during Bulwark, so a hurt Brick may gain a little.
- Issue scenario 4's "without moving the hero" is about steering; it is checked with Brick, since Zip moves Dash by design.
- A press in a room takes effect 0.25 s later, like every other input there (spec 021); nothing is shown earlier on the presser's screen.
- Overclock adds no unbounded work: every weapon keeps its existing count limits and its projectiles and tiles their lifetimes, so at most about twice today's number are alive at once, for 5 seconds.
- The camera follows the hero exactly as today, so a Zip moves the view by its distance at once; the streak shows where Dash came from.
- Touch players who prefer the right thumb for steering can start the joystick anywhere else on the screen, as today; a mirrored button is left for later.
- The feature is large for one PR; the plan is expected to split it into slices (for example the core with commands and the lab, then the controls, HUD, select and test mode, then effects, sounds and README).

## Later

Not in this feature; neither built nor tested here.

- From the issue: more than one skill per hero, choosing a skill, making skills stronger through level-up cards or passive items, skills that help friends, an option to use the skill automatically, rebinding the key, pixel-art skill icons.
- Retuning the waves with the skills in place (#172), Dash's own cap share included.
- A button on the left or of another size, a skill button for the mouse, vibration on use, easing the camera after a Zip.
- Showing friends' recharges in the HUD, and skill numbers in the results or the lab report.
