# Feature Specification: Light and glow for the powers

**Feature Branch**: `017-power-glow`

**Created**: 2026-12-10

**Status**: Draft

**Input**: GitHub issue #77, "Light and glow for the powers: the build lights up the arena". The issue body is the source of truth. The powers still draw as flat shapes that blink on and off; the owner asked (2026-12-09) for light and glow on them with creative freedom, and a prototype shown to the owner set the direction: **the build lights up the arena**. The field gets a little darker, each hero carries a soft light of its color, and every power gives off light while it acts, so the bigger the build, the brighter the fight around the hero. Effects stay blocky to match the pixel art of `specs/013-pixel-art/` (#76): square sparks, square rings and block fragments with additive glow, never soft round blobs except where light fades out. It builds on the weapons of `specs/009-build-slots/`, `specs/011-new-weapons-1/` and `specs/012-new-weapons-2/`, Pulse as `specs/008-balance-lab/` left it, the gem sizes of `specs/015-merging-gems/` (#89), the Options screen and saved sound settings of `specs/005-sound/`, and the frame rate check of spec 012 (SC-005).

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 016 stays as written. No rule, number or state of the core changes.

- **Enemy hit flash** (spec 013, FR-004 "An enemy whose health dropped MUST be drawn filled white (Phaser 4's fill tint mode …) for 6 ticks", and the `hit` tint color): the enemy is instead brightened with added white light, strongest in its first ticks, so its outline and colors stay readable under the glow (FR-003). It still lasts 6 ticks after the last health drop and `drawn()` still reports tint `hit` for those ticks, so spec 013's SC-003 holds unchanged. The hero's red `hurt` tint and the health bar flash stay as spec 013 says.
- **Pulse's look** (spec 008, FR-001 "The area MUST be drawn around Brick at all times, faint enough not to hide the enemies inside it, and flash briefly on every pulse"): the flash square is replaced by a square shockwave from the hero to the area's edge, the floor grid lighting up inside the area and a warm light flash; between pulses the area's edge glows faintly (FR-002). The shockwave marks every pulse, so the rhythm stays visible with Reduce effects on, when the light flash is off.
- **Weapon looks** (spec 011, FR-002: Hopwire's straight links shown for 12 ticks, Stamper's shadow, block and impact flash; spec 012, FR-002: Swath's bar shown for 10 ticks, Emberstep's tile brighter on each burn, Tagalong's drone and its tracer line shown for 8 ticks): each weapon keeps its visual keys, sizes, colors and how long each shape shows, and gains the effects of FR-002; Hopwire's straight links become jagged arcs and Tagalong's tracer line a glowing tracer; Stamper's shadow grows to the impact size as the block falls. Spec 011 and 012's "at least 3 px thick or wide" and "a color different from …" rules still apply to the shapes.
- **Gem look** (spec 015, FR-006): the small, medium and large gems keep their keys and sizes and gain a soft glow that pulses, stronger for the larger sizes, and a short streak while they fly to a hero (FR-003); the merge slide and pulse stay.
- **Saved data and Options** (spec 005, FR-005, FR-007 "They are the only addition to what the game saves", SC-005 "the browser storage holds nothing from the game but the best times and the sound settings"; the repo guide's "nothing else is saved"): the Options screen gains a Reduce effects switch, saved in an entry of its own next to the sound settings (FR-005). Spec 005's Later item "screen-shake or reduced-motion options" is delivered as this switch.
- **Test mode** (the debug API contracts of specs 001 to 015): `snapshot()` gains a top-level `effects` field (FR-007); its other fields, `drawn()` and the run state hash keep their shape and values.
- **Later of spec 013**: "light, glow and particle effects for the powers (#77)" is delivered here.

## Clarifications

### Session 2026-12-10

- Q: How does Web QA check what a screenshot cannot show (Reduce effects on or off, live particle, trail and light counts against their limits, whether a shake or flash happened)? → A: `snapshot()` gains a top-level `effects` field with the setting, the live, peak and limit counts, and per effect kind how many have started since the page loaded (FR-007); it sits next to `sound`, which already reports the sound settings and the sounds started the same way. (auto-answered by agent)
- Q: Do effects run on screen time or on run ticks, and what do they show while the run is paused or held by an offer? → A: On run ticks, like spec 013's hit flash: every effect ages only while the run advances and holds its look while it does not (pause, offer, give-up confirmation, test-mode pause), so Web QA can step a run and screenshot the effects of its last ticks; a level-up beam waits under the offer and plays when the run continues. (auto-answered by agent)
- Q: Which "flashes" does Reduce effects turn off, and what does "particles to a minimum" mean? → A: Every light flash (the Bolt muzzle flash, Pulse's warm flash, Stamper's impact flash, Emberstep's flare and the level-up beam's flash) and every camera shake; the steady lights (heroes, Satellites, Emberstep's warm light) and the enemy hit flash of #76, which is hit feedback rather than a light flash, stay. Particles are cut to at most 2 per burst, with a particle limit at most a quarter of the normal one. (auto-answered by agent)
- Q: Where is the Reduce effects setting saved, and how does it fall back? → A: In its own local storage entry `blocky-survivors.effects` (`{"reduce":false}`), never inside the sound entry, so a damaged entry affects only itself; it falls back to an in-memory copy exactly as the sound settings do (spec 005 FR-007). (auto-answered by agent)
- Q: What happens when a particle, trail or light limit is reached? → A: The new effect still shows its shape (sweep, arc, ring, beam, fragments' first frame) and starts without the particles, then the trail, then the light it would add beyond the limit; effects already on screen are never cut short, and the heroes' lights are always kept. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The build lights up the arena (Priority: P1)

The player starts a run and the field is a little darker than before; the hero walks in a soft pool of its own light (Dash cyan, Brick red-orange, Orbit gold) that lights the floor grid and the nearest enemies. Each weapon gives off light while it acts: Bolts streak and spark, Pulse sends square shockwaves, Satellites trail gold, Hopwire crackles, Stamper's blocks slam down, Skimmer spins, Swath sweeps, Emberstep's trail smoulders and Tagalong's drones zap. The more weapons the hero holds, the brighter the fight around it, and enemies, gems and the hero stay easy to read.

**Why this priority**: it is the issue: the powers stop being flat blinking shapes.

**Independent Test**: in test mode with an invulnerable hero and a full build, step until a crowd surrounds the hero and take screenshots of each weapon's effect at 1280×720 and 390×844.

**Acceptance Scenarios**:

1. **Given** a run as Dash with `?debug=1&invulnerable=1&build=` holding the weapons under test at level 8, stepped until a crowd surrounds the hero, **When** Web QA takes screenshots, **Then** each weapon shows its effect of FR-002, the hero stands in its own light, and every enemy and gem in view can still be told apart.
2. **Given** a run as each of the three heroes, **When** the field is shown, **Then** the floor around the hero is lit in the hero's color and the HUD reads exactly as before, without light or glow.

---

### User Story 2 - Kills, gems and level-ups feel good (Priority: P1)

An enemy defeated by any weapon shatters into a few square fragments of its own colors that fly out, spin and fade. Gems glow and pulse softly, the bigger ones more, and leave a short streak when they fly to the hero. A level-up sends a vertical beam of light and a square ring through the hero. A hit enemy still flashes, without turning into a white blob.

**Why this priority**: these are the moments every run repeats hundreds of times; the issue names them as shared moments.

**Independent Test**: in test mode without invulnerability, step a run tick by tick around a defeat, a gem pickup and a level-up; read `effects.started` and take screenshots.

**Acceptance Scenarios**:

1. **Given** a step in which an enemy is defeated, **When** the field is drawn, **Then** fragments of that enemy's colors fly out from where it stood and `effects.started.shatter` has risen.
2. **Given** a gem that starts flying to the hero, **When** the next ticks are drawn, **Then** it leaves a short streak and `effects.started.gemStreak` has risen.
3. **Given** a level-up whose offer was just answered, **When** the run continues a few ticks, **Then** a beam and a square ring pass through the hero and `effects.started.levelUpBeam` has risen.

---

### User Story 3 - Reduce effects (Priority: P2)

A player who finds the shaking and flashing too much opens Options, turns on Reduce effects, and plays on with no camera shake, no light flashes and only a few particles; the setting is still on the next time the game opens.

**Why this priority**: the issue asks for it, and some players need calmer visuals, but the default play works without it.

**Independent Test**: toggle the switch by keyboard and by touch, read `effects.reduce`, play a Stamper and Pulse build and compare `effects.started.shake` and `effects.started.flash`, reload and read the setting again.

**Acceptance Scenarios**:

1. **Given** the Options screen, **When** the player turns on Reduce effects, **Then** `effects.reduce` is true; **When** the page is reloaded, **Then** it is still on.
2. **Given** Reduce effects on and a run with Stamper and Pulse in a crowd, **When** blocks land and pulses fire, **Then** no camera shake and no light flash start, and particles stay within the reduced limit.

---

### User Story 4 - Still smooth on a phone (Priority: P2)

With six weapons at level 8, 100 enemies and every effect on, the game stays as smooth on a mid-range phone as before.

**Why this priority**: constitution VII; effects that stutter would undo the gain.

**Independent Test**: spec 012's SC-005 frame rate check with Reduce effects off, reading `effects.peak` at the end.

**Acceptance Scenarios**:

1. **Given** spec 012's SC-005 setup, **When** it is measured with every effect on, **Then** it meets spec 012's targets and no live count ever passed its limit.

---

### Edge Cases

- Pulse or Swath defeats a whole crowd in one tick: every defeated enemy shatters, and once the particle limit is reached the later shatters start with fewer or no fragments, never stalling the frame (FR-006).
- A level-up holds the run on its offer: the beam waits under the offer and plays when the run continues; an auto-picked Breather level-up (spec 014) plays it at once.
- The player turns Reduce effects on from Options opened over the pause screen: it applies from the next frame, before the run resumes.
- A flash or shake starts while the player drags the touch joystick: only the field shakes; the joystick, the HUD and the menus never move or light up.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Mood**: during a run the field's ambient light MUST be a little darker than today and each hero MUST carry a soft light in its color (Dash cyan, Brick red-orange, Orbit gold) that lights the floor grid and the enemies near it. Enemies, gems and the hero MUST stay easy to tell apart at 1280×720 and 390×844: no effect hides an enemy or a gem for more than a moment. The HUD, the joystick and every menu and overlay (offer, pause, give-up, Options, results, character select) MUST get no lighting, glow or shake.
- **FR-002**: **Weapon effects**: each weapon MUST show the effect of this table while it acts, on top of the shape its spec gives it:

| Weapon | Effect |
|---|---|
| Bolt | a glowing white-cyan dart with a short fading trail, a small muzzle flash on the hero when it fires and a burst of a few square sparks where it hits |
| Pulse | on each pulse a square shockwave runs from the hero to the area's edge with a glow, the floor grid inside the area lights up for a moment and a warm light flashes; between pulses the area's edge glows faintly; this replaces today's flash square |
| Satellites | glowing gold blocks with short afterimage trails, each carrying a small light; the tethers shimmer |
| Hopwire | jagged electric arcs from the hero through each enemy hit, re-jittered every frame and flickering while they show, with sparks at each hit; they replace the straight links |
| Stamper | the falling block's shadow grows as it falls; on landing, an impact flash, a ring of square dust and a very small camera shake |
| Skimmer | the tile spins with a short motion trail and a soft glow |
| Swath | a bright sweep that fades from its leading edge, with sparks on the enemies it hits |
| Emberstep | the burning tiles flicker with rising ember particles and a warm light, flaring on each burn |
| Tagalong | the drones blink with small lights; each shot is a thin glowing tracer with a spark on the target |

- **FR-003**: **Shared moments**: an enemy defeated by any weapon MUST shatter into a few square fragments of its own colors that fly out, spin and fade; every gem MUST glow and pulse softly, the medium and large gems of spec 015 more than the small one, and leave a short streak while it flies to a hero; a level-up MUST send a vertical beam of light and a square ring through the hero. The enemy hit flash of spec 013 stays 6 ticks long and is retuned as "Changes to earlier specs" says, so a hit enemy keeps its outline under the glow, the big Slab included.
- **FR-004**: **Style and timing**: effects MUST stay blocky: square sparks, square rings, block fragments and straight-edged sweeps and trails, glowing by adding light (brightening what is under them, never covering it with an opaque fill), with soft round shapes only where a light fades out. Floor effects (lit grid, Emberstep's tiles, Stamper's shadow and dust) are drawn under the characters as spec 013 orders. No flash covers the whole screen. Effects MUST age in run ticks and hold their look while the run does not advance (pause, offer, give-up confirmation, test-mode pause), as spec 013's tints do (jitter and flicker change only while the run advances). Each effect is started by what the view reads from the run state and the step's game events, comparing with the previous tick where needed (an enemy that is gone, a gem that starts flying, a level that went up); randomness in effects (spark directions, arc jitter) is view-only.
- **FR-005**: **Reduce effects**: the Options screen MUST gain a Reduce effects switch, off by default, operable with the keyboard (Up/Down reach it, Enter or Space toggles it) and by touch (one button of at least 44 × 44 px), showing whether it is on, with its text from the central text module. The Options screen MUST still fit with nothing overlapping at 1280×720, 390×844, 844×390 and 640×280. While it is on, no camera shake and no light flash start (the muzzle flash, Pulse's warm flash and grid light-up, the light of Stamper's impact (its impact square, spec 011's shape, still shows; only its light and the shake go), Emberstep's flare and the level-up beam's flash), each particle burst emits at most 2 particles and the particle limit is at most a quarter of its normal value; the steady lights, shapes, trails, shockwaves, arcs, beams and the hit flash stay. A change applies from the next frame, also in a paused run. The setting MUST be saved in the browser in its own entry `blocky-survivors.effects` (`{"reduce":false}`), separate from the best times and the sound settings, restored on the next visit, and fall back exactly as the sound settings do (spec 005 FR-007): blocked storage or an unreadable value keeps the game working without an error, using off for anything unreadable, with an in-memory copy until reload.
- **FR-006**: **Limits and performance**: live particles, trails and lights MUST each have a fixed upper limit. When a new effect would pass a limit, it MUST still show its shape and start without what passes the limit, dropping its particles first, then its trail, then its light; effects already on screen are never cut short, and the heroes' lights are always kept. The work per frame stays bounded by these limits, the enemy cap and the gem cap. Spec 012's frame rate check (SC-005) MUST still meet its targets with every effect on. The plan records the limits and how they were measured on the throttled phone check.
- **FR-007**: **Core untouched, test-mode view**: effects only read the run state and the step's game events; no file in `src/core/` changes, and the state hash of a run with a given seed and input commands MUST be identical with Reduce effects off, with it on, and in the build before this feature. With `?debug=1`, `window.__blocky.snapshot()` MUST gain a top-level `effects` field, present before any run: `reduce` (the setting); `live`, `peak` and `caps`, each `{ particles, trails, lights }` (the counts on screen now, the highest live counts since the page loaded or Reduce effects last changed, and the limits in force, the reduced particle limit while `reduce` is on); and `started`, for each effect kind `boltSparks`, `pulseWave`, `hopwireArc`, `stamperImpact`, `swathSweep`, `tagalongTracer`, `shatter`, `gemStreak`, `levelUpBeam`, `flash` (any light flash of FR-005) and `shake`, how many have started since the page loaded, counting those started by `step(ticks)` even when they end before they are drawn.
- **FR-008**: **README**: the PR of the feature's last slice MUST bring `README.md` up to date: the description of how the game looks names the lighting and the effects, the Options description names Reduce effects, and the Roadmap moves this feature from Next to Done.

### Key Entities

- **Effect**: something the view draws for a while after the run state or a game event starts it: its kind, where it is, its age in run ticks and its particles, trail and light, each counted against a limit; view memory only, never run state.
- **Light**: a soft pool of color on the floor and the characters near it: one steady light per hero, small steady lights for Satellites, Tagalong's drones and Emberstep's tiles, and short flashes; at most the light limit live at once.
- **Effects setting**: whether Reduce effects is on; kept in the browser in its own entry, outside the run state, like the sound settings.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Weapon effects: at 1280×720 with the keyboard and 390×844 with touch, as Dash in `?debug=1&seed=<n>&invulnerable=1` with `build=pulse:8,satellites:8,hopwire:8,stamper:8,skimmer:8` and again with `build=swath:8,emberstep:8,tagalong:8` (Dash adds Bolt), stepped until a crowd surrounds the hero (for example 7200 ticks), resumed while the hero walks for about 2 seconds and paused, Web QA's screenshots show each weapon's effect of FR-002 in the crowd, and `effects.started` shows, for the weapons of that build, `boltSparks`, `pulseWave`, `hopwireArc`, `stamperImpact`, `swathSweep` and `tagalongTracer` above 0; in every screenshot each enemy and gem in view can be told apart; no console error.
- **SC-002**: Shared moments: in `?debug=1&seed=<n>` as Dash (not invulnerable), stepping a tick at a time, Web QA takes a screenshot of an enemy shattering right after the step whose `kills` rose, of a gem streaking to the hero right after one turns `flying` in `gemList`, and of the level-up beam a few ticks after answering an offer, and reads `effects.started.shatter`, `gemStreak` and `levelUpBeam` rising at those steps; as Brick in `?debug=1&seed=<n>&invulnerable=1&build=pulse:8` stepped to tick 10800 (Slabs come from 2:00) and then a tick at a time, a screenshot taken right after a pulse hits a Slab shows the Slab's outline and colors under the glow, and `drawn()` reports tint `hit` for that Slab for 6 ticks after its last health drop, as spec 013's SC-003 requires.
- **SC-003**: Mood: screenshots at 1280×720 and 390×844 as each of the three heroes show the floor around the hero lit in its color (Dash cyan, Brick red-orange, Orbit gold) on a field darker than before the feature, and the HUD, the level-up offer and the pause screen with the same colors as before the feature, without light or glow.
- **SC-004**: Reduce effects: by keyboard at 1280×720 with Options opened from the pause screen and by touch at 390×844 with Options opened from the character select, turning the switch on makes `effects.reduce` true and turning it off false, and screenshots of Options at 1280×720, 390×844, 844×390 and 640×280 show every element inside the screen with nothing overlapping; with it turned on before the run starts, a run as Brick with `?debug=1&invulnerable=1&build=stamper:8` in a crowd for about 10 seconds leaves `effects.started.shake` and `effects.started.flash` unchanged while `stamperImpact` and `pulseWave` rise, `effects.peak.particles` stays at or under `effects.caps.particles`, and a screenshot shows the field; after a reload the switch is still on; with storage blocked or a damaged value in `blocky-survivors.effects` the game loads with the switch off and no console error.
- **SC-005**: Frame rate: spec 012's SC-005 measure (Chromium 390×844 touch, 4× CPU throttling; `/?debug=1&seed=12345&invulnerable=1&build=swath:8,emberstep:8,tagalong:8,stamper:8,skimmer:8,spareParts:2`, pick Dash so six weapons are held, `step(600)` until the snapshot shows 100 enemies, `resume()`, drag the joystick in a circle for 10 s recording `requestAnimationFrame` intervals), with Reduce effects off, gives a median interval of at most 18 ms and none above 50 ms, and afterwards each of `effects.peak` is at or under its `effects.caps` value.
- **SC-006**: Core untouched: the feature's PRs change no file under `src/core/`, and the existing state hash and determinism tests pass unchanged; `/?debug=1&seed=7&invulnerable=1&build=swath:1,emberstep:1,tagalong:1` as Dash stepped 10800 ticks gives the same `hash` with Reduce effects off, with it on, and in the production build of `main` before the feature's first slice; unit tests pin the effects setting's parsing and fallback and the limit rule of FR-006 as pure functions; the last slice's PR changes `README.md` as FR-008 lists.

## Assumptions

- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec: a `snapshot().effects` reader for Web QA; effects aging in run ticks and holding while the run does not advance; the list of light flashes Reduce effects turns off, with the hit flash and steady lights kept and particles cut to 2 per burst under a quarter of the limit; the setting's own storage entry and fallback; and the drop order at a limit.
- The effects and every look are original (constitution II); square sparks, glow and screen shake are genre conventions, not copied from any game. No art, sound or dependency is added unless the plan justifies one.
- The prototype notes in the issue (lighting, bloom, particles, additive tints, `smoothPixelArt`) are hints for the plan; the plan chooses the techniques, the colors, the exact darkness of the field, each effect's size and duration and the three limits, and records how the limits were measured.
- "Easy to read" is judged on Web QA's screenshots at the two sizes it checks; "a moment" for an effect over an enemy or gem is the length of a flash or spark burst, well under half a second, and glow only brightens what it covers.
- An enemy that disappears from the run state was defeated (recycled enemies keep their id and only move), so the view can start its shatter by comparing with the previous tick, with no new core event.
- Pulse fires up to every 7 ticks (spec 012); its warm flash is a soft light around the area, never a full-screen flash, and Reduce effects turns it off for players sensitive to flashing.
- With `?invulnerable=1` heroes collect no gems, so gem streaks and level-ups are checked in a run without it (SC-002).
- The camera shake moves only the field's view and never changes where a tap lands on the joystick or a menu; it is very small (a few pixels) and short.
- Single-player view: in co-op every browser draws every hero's light and effects; Reduce effects is a setting of each browser.

## Later

Not in this feature; neither built nor tested here.

- From the issue's "Out of scope": new sounds; sprite art for weapons, projectiles, gems and icons; changing any weapon's rules or numbers.
- Full-screen bloom or vignette passes if the plan's measurement shows they cost too much on the throttled phone check.
- Normal maps or per-pixel lighting of the character art.
- Separate switches for shake, flashes and particles, or a light-intensity slider.
- Effects for the enemies themselves (spawn, attack) and for the hero being hurt beyond spec 013's tint and health bar flash.
- Hero lights or effects that differ per co-op player.
