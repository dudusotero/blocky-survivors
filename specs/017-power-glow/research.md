# Research: Light and glow for the powers

All decisions verified against `main` at 80d19b6. No NEEDS CLARIFICATION remained in the Technical Context. The issue #77 prototype notes (Phaser 4.2 lights, additive blend, particles, Graphics redrawn per frame, bloom, `smoothPixelArt`) and the Code Reviewer's spec review of PR #112 (review 6273773441) were inputs; each hint is settled below.

## R1. Lighting technique: Phaser 4 point lights on the floor and the characters

- **Decision**: use Phaser 4's built-in lights (`this.lights.enable().setAmbientColor(...)`, `setLighting(true)`, `this.lights.addLight(x, y, radius, color, intensity)`) with the default flat normal. Lit objects: the floor grid (`TileSprite`) and every character image (heroes and enemies); their shadows, gems, weapons, effects and the whole interface stay unlit. A fixed pool of `LIGHT_CAP` Phaser lights is created once in `create()` and moved, recoloured and switched on or off every frame (`light.setVisible`, or intensity 0), never added or removed per frame. `render.maxLights` in the game config (`src/main.ts`) is set to `LIGHT_CAP` (it is compiled into the shader). Each light uses `z = radius × 0.5` for a broad pool (prototype note).
- **Ambient and floor**: the ambient colour drops to about 0.65 of white with a slight blue cast (start value `0xa0a6bc`, tuned on Web QA screenshots); the grid texture's colours are drawn brighter than today so that ambient × floor reads "a little darker than before" while the pools of light show (prototype note: "the floor must be drawn brighter than the unlit look you want"). Both values live in `src/assets/manifest.ts` (`LIGHTING`), not in the scene.
- **Hero lights**: one steady light per player at the hero's centre, colour per hero (Dash cyan `0x4fe3ff`, Brick red-orange `0xff6a3a`, Orbit gold `0xffc83a`), intensity about 0.6 (steady lights near 0.6 so overlaps do not blow sprites to white), radius about 220 world units.
- **Rationale**: the prototype shown to the owner used exactly this and looked right; lights brighten what is under them (FR-004 "adding light"), reach the floor and the enemies near the hero (FR-001), and need no new dependency or art. A fixed light pool keeps per-frame work bounded (FR-006).
- **Alternatives considered**: additive "fake light" sprites (a soft round texture blended `ADD` over a darkened floor). Cheaper per pixel, but a sprite under the characters cannot light the enemies and one over them washes the HUD-free field evenly. Kept as the **measured fallback** (R10): if the throttled check of T013 misses spec 012's SC-005 targets with per-pixel lights, slice 1 switches the light pool to fake-light sprites behind the same `LightPool` interface and records the numbers in this file.
- **Measured outcome (T013, slice 1)**: per-pixel lighting of the floor missed the targets even with only the hero's light (median 33.3 ms, max 50.1 ms, R10), while lighting only the characters met them. Slice 1 therefore uses a **hybrid** behind the same `LightPool` interface (`src/scenes/EffectsLayer.ts`): each of the `LIGHT_CAP` lights is a Phaser point light that lights only the heroes and enemies (small areas, so enemies near the hero are still lit, FR-001) plus an additive soft glow (`effect.glowSoft`, tinted to the light's colour, sized to its reach) laid on the floor over the grid. The floor grid is no longer lit: it is drawn directly a little darker than before (`LIGHTING.floorFill` `0x111218`, `floorLine` `0x1e2130`), and the ambient on the characters is `0xbcc0d0` (about 0.75 of white), so enemies away from the hero stay easy to read. Hero lights: radius 240, intensity 0.8, floor glow opacity 0.35 per unit of intensity (tuned on T015's screenshots).

## R2. No bloom, no vignette; glow from additive shapes

- **Decision**: no full-screen bloom or vignette pass. Glow is drawn as additive (`BlendModes.ADD`) blocky shapes: a solid core plus one or two larger square halos at falling alpha, and a soft round falloff only where a light fades (a 64 px radial texture generated once, `effect.glowSoft`).
- **Rationale**: the spec's Later list keeps bloom and vignette out "if the plan's measurement shows they cost too much"; the reviewer notes that the last SC-005 measurement (PR #110 QA) sat vsync-capped at 16.7 ms median with unknown headroom on software WebGL at 4× throttling, and per-pixel lights already spend that headroom. Additive halos give the glow the issue asks for at the cost of a few extra rectangles. Under bloom the prototype also turned the Slab into a white cloud (R8).
- **Alternatives considered**: `Phaser.Actions.AddEffectBloom` with low blur quality (one more full-screen pass on every frame; revisit later if the owner wants more glow, spec Later).

## R3. Particles: an own tick-aged pool, not Phaser's ParticleEmitter

- **Decision**: particles are plain records in a fixed-size pool in `src/render/effects/particles.ts` (`start tick`, origin, velocity, spin, size, colour, lifetime in ticks). A particle's position, rotation, size and alpha are pure functions of its age in run ticks plus the frame's interpolation fraction, so they hold while the run holds and advance exactly with `step(ticks)`. They are drawn as additive filled squares (rotated quads) into one `Graphics` object per layer, redrawn every frame. Random spark directions and jitter come from a small view-only PRNG (`src/render/effects/random.ts`, xorshift seeded from `Math.random()` once per page; tests inject a fixed seed). It never touches `src/core/`.
- **Rationale**: FR-004 requires effects to age in run ticks and hold their look while paused, offered or stepped; Phaser's emitters run on scene time, keep running while the run holds, and `step(ticks)` would not age them. An own pool also gives the exact live count `snapshot().effects.live.particles` reports and the cap rule of R5. The prototype's "five additive Graphics redrawn every frame was cheap" note supports drawing particles the same way (at most `PARTICLE_CAP` squares).
- **Alternatives considered**: Phaser `ParticleEmitter` paused/resumed with the run and `emitter.fastForward` in `step` (fragile with variable frame ticks, and counts come from the engine); one Image per particle from a pool (more display objects, same result).

## R4. One effects engine processed per run tick, also inside `step(ticks)`

- **Decision**: a scene-independent `EffectsEngine` (`src/render/effects/engine.ts`) keeps the view memory (previous enemy ids with their last positions and kinds, previous Bolt ids and positions, gem targets, player levels, last strike, swipe, volley and landing ticks, Pulse timers, Emberstep timers) and the live effects. `GameScene` calls `engine.tick(state, events)` right after every `stepRun` that advanced the run: in `update`'s tick loop next to `playEvents`, in `step(ticks)`'s loop, after `choose()` and after `giveUp()`. `tick()` first drops effects that ended, then detects the starts of that tick (R6), asks the budget (R5) for each start's particles, trail and light, records them, bumps `started` and updates `live` and `peak`. Drawing reads the engine once per frame with `(state.tick, alpha)`.
- **Rationale**: the reviewer's note: `step(ticks)` draws once after many `stepRun`s, so FR-007's "counting those started by `step(ticks)` even when they end before they are drawn" needs per-tick processing inside `step`; diffing ids once per frame would also miss enemies that appear and vanish between frames. The engine is pure TypeScript (no Phaser), so detection and counting are unit-tested.
- **Alternatives considered**: detection in `draw()` (misses ticks of multi-tick frames and of `step`); new core events (forbidden: no file in `src/core/` changes).

## R5. Limits and the drop order (FR-006)

- **Decision**: three fixed caps in `src/render/effects/budget.ts`: `PARTICLE_CAP` = 256 (reduced: 64, exactly a quarter), `TRAIL_CAP` = 64 trails, `LIGHT_CAP` = 12 lights. A pure `grant(request, live, caps)` returns what a new effect may start with: its shape always; its particles only if `live.particles + n ≤ caps.particles` (partial grants allowed, so the last shatter before the cap still gets some fragments); then its trail if `live.trails < caps.trails`; then its light under R7's rule. Nothing already live is cut short. Under Reduce effects a burst asks for at most 2 particles (`min(n, 2)`).
- **Rationale**: FR-006's order "particles first, then the trail, then the light", with heroes' lights always kept. 256 particles cover the prototype's 150 to 300 busy moments at one draw call; 64 trails cover 6 Satellites, 8 Skimmer tiles, the Bolts in flight and a burst of gem streaks; 12 lights is the middle of the prototype's "8 to 12 on phones" and below its 16. These are start values, confirmed or lowered by the throttled measurement (R10), which the plan records.
- **Alternatives considered**: recycling the oldest particle at the cap (cuts effects short, against FR-006); caps per effect kind (more numbers to tune, no player benefit).

## R6. What starts each effect

All starts are read from the run state and the step's events, comparing with the previous tick (FR-004). One detector per effect kind in two files, so slices 2 and 3 do not share a file: `src/render/effects/weapons.ts` and `src/render/effects/moments.ts`.

| Effect (`started` key) | Started when, in the tick just run |
|---|---|
| `boltSparks` | a Bolt id gone from `state.bolts` whose last position is within reach of an enemy that took damage this tick (`hit` event for its owner and an enemy within enemy half + Bolt half + one Bolt step of the last position); sparks there. A Bolt that ran out of range starts nothing. The muzzle flash starts once per tick in which new Bolt ids of that owner appear (the `fire` event is shared by every weapon, so it is not used). |
| `pulseWave` | the Pulse slot fired this tick, read from its timer as `pulseFlashShown` does today (the `pulse` event is also recorded by Emberstep's burns, `src/core/emberstep.ts:63`, so it is not used); wave, grid light-up and warm flash start together |
| `hopwireArc` | the Hopwire slot's `strike.tick` equals `state.tick` |
| `stamperImpact` | a block of the Stamper slot reached `landsIn` 0 (the existing `trackLandings`) |
| `swathSweep` | Swath's last swipe tick equals `state.tick` (`swathSummary`) |
| `tagalongTracer` | Tagalong's last volley tick equals `state.tick` (`tagalongSummary`), one per tracer |
| `shatter` | an enemy id present in the previous tick and gone now (spec Assumption, verified by the reviewer: ids gone equal `defeat` events on every tick); fragments in that enemy kind's colours at its last position |
| `gemStreak` | a gem whose `target` was −1 and is now a player id |
| `levelUpBeam` | a player's `level` rose; while the run then holds on its offer the beam waits (its start tick is the tick the run next advances), an auto-picked Breather level-up plays it at once |
| `flash` | each light flash that actually starts (Bolt muzzle, Pulse warm flash, Stamper impact flash, Emberstep flare, level-up beam flash); never under Reduce effects |
| `shake` | a Stamper landing (one shake per tick however many land); never under Reduce effects |

Emberstep's flare starts when the Emberstep slot's timer restarts (a burn, the same signal `emberGlow` reads today); it counts in `flash`, not in a kind of its own (FR-007 lists no `emberstep` key).

## R7. Light budget with a reserve for flashes

- **Decision**: of `LIGHT_CAP` = 12 lights, one per player is the hero's (always kept), `FLASH_RESERVE` = 4 are only ever used by flashes, and the rest (7 with one player) are the steady pool. Steady lights are re-assigned every frame in a fixed priority: Satellites (up to `MAX_SATELLITES` 8, nearest the hero first), then Tagalong drones (up to 4), then Emberstep's warm light (one light per player at the newest burning tile, not one per tile: the tiles glow by themselves, up to 100 of them). A steady source that gets no light keeps its additive halo, so it still reads as glowing. A flash takes a reserve slot when one is free; with all four in use it starts without its light (R5). Flashes last at most 8 ticks, so the reserve frees quickly even under Pulse at 7 ticks plus Stamper landings.
- **Rationale**: the reviewer's hint: steady lights (up to 6 Satellites, 4 drones, every burning tile) could hold the whole budget, since FR-006 never cuts an effect short, and the flashes FR-002 asks for would then always be dropped. Re-assigning steady lights per frame is not "cutting an effect short": a steady light is a property of a source drawn every frame, not a started effect.
- **Alternatives considered**: one light per Emberstep tile (100 lights); first come first served (steady sources win forever).

## R8. Hit flash: additive tint, strongest first

- **Decision**: `applyTint` (`src/render/visuals.ts:70`) draws `hit` with Phaser 4's `TintModes.ADD` and white at a strength that falls over the 6 ticks (`tintOf` returns `{ kind: 'hit', strength }`, about 0.85, 0.7, 0.55, 0.4, 0.3, 0.2 of white). `drawn()` still reports only the tint kind (`'hit'` for 6 ticks), so spec 013's SC-003 holds unchanged; `TINTS.hit` stays the colour key. The hero's `hurt` tint is unchanged.
- **Rationale**: the prototype note: under glow, a white fill tint turned the big Slab into a shapeless white cloud, while an additive tint still reads as a flash and keeps the outline (FR-003). It must be checked on a lit sprite (Phaser's lit shader applies tint before lighting), which T032's Web QA screenshot of a Slab does.
- **Slice 3 result (T031, T032)**: Phaser's lit shader multiplies the tinted colour by the light, so since slice 1 the white hit fill and the red hurt fill reached at most the dim ambient and read dimmer than on `main` (the slice 1 review). A tinted character is now drawn unlit (`applyTint` switches `setLighting` off while any tint shows and back on after), so both flashes are as bright as before the lighting. Unlit, an additive white of 0.85 still washed out the Slab's face, so the strengths are 0.55, 0.46, 0.38, 0.3, 0.22, 0.14 (`HIT_STRENGTH`): the Slab's outline, eyes and mouth stay visible at the strongest tick. The hurt tint keeps its red fill and fade.

## R9. Reduce effects: setting, service and what it turns off

- **Decision**: `src/save/effectsSettings.ts` mirrors `src/save/soundSettings.ts`: `EFFECTS_SETTINGS_KEY = 'blocky-survivors.effects'`, `parseEffectsSettings(raw)` (missing, wrong-typed or unreadable → `reduce: false`), and `createEffectsSettingsStore(storage)` with the same in-memory copy and `behind` flag. A page-level `Effects` service (`src/render/effects/service.ts`, created in `src/main.ts` like `Sound`) holds the setting, the caps in force, `live`, `peak` and `started`; `OptionsScene`, `GameScene` and the debug API receive it. Changing the setting resets `peak` to the current live counts (FR-007) and applies from the next frame, also while paused (the engine reads `service.reduce()` at each start and the scene each frame).
- **Turned off while on**: every light flash of FR-005 (Bolt muzzle flash, Pulse's warm flash, Stamper's impact flash, Emberstep's flare, the level-up beam's flash), every camera shake, **and Pulse's floor-grid light-up** (settled here: it is part of Pulse's flash moment, a bright square that blinks as often as every 7 ticks, `PULSE_MIN_TICKS`, so it goes with the warm flash; the square shockwave alone still marks every pulse, as the spec's "Changes to earlier specs" says). The grid light-up does not count in `started.flash` on its own (it starts together with Pulse's warm flash, which counts). Particles per burst at most 2, particle cap 64.
- **Kept**: hero and steady lights, shapes, trails, shockwaves, arcs, beams (without their flash), the hit flash.
- **Rationale**: the reviewer noted the grid light-up is in neither of FR-005's lists; dropping it is the reading that best fits a switch for players sensitive to flashing, and the spec's wording fix rides in slice 1 (T014).
- **Alternatives considered**: keep the grid light-up (a blinking bright area every 7 ticks would undo the switch's purpose).

## R10. Measuring the cost first (FR-006, SC-005)

- **Decision**: slice 1 measures spec 012's SC-005 setup (Chromium 390×844 touch, 4× CPU throttling, the six-weapon build, 100 enemies, 10 s joystick circle) three ways before any weapon effect is built: on `main`, with lighting on (ambient, hero light and the full 12-light pool switched on at dummy positions around the hero), and with the fake-light fallback of R1. The numbers go into this file (R10 table) and decide R1. Slice 5 repeats the measurement with every effect on and the caps live (`effects.peak` at or under `effects.caps`) and records the final caps.
- **Rationale**: the reviewer: per-pixel floor lighting and bloom are the costly parts, so measure them first; FR-006 asks the plan to record the limits and how they were measured.

| Measurement (filled in by T013 and T041) | Median ms | Max ms | Peak particles / trails / lights |
|---|---|---|---|
| `main` before the feature | 16.7 | 16.8 | – |
| Lighting only, 12 lights on | 33.4 | 50.1 | – / – / 12 |
| Lighting only, hero's light alone | 33.3 | 50.1 | – / – / 1 |
| Fake-light fallback, 12 lights | 16.7 | 33.3 | – / – / 12 |
| Point lights on the characters only, 12 lights | 16.7 | 33.4 | – / – / 12 |
| Chosen hybrid (character lights + floor glows), 12 lights | 16.7 | 33.5 | – / – / 12 |
| Chosen hybrid, hero's light alone (the slice-1 game) | 16.7 | 33.4 | – / – / 1 |
| Every effect on, final caps (T041: 256 / 64 / 12, no change) | 16.7 | 50.0 | 166 / 12 / 10 |
| Every effect on, final caps, second run | 16.7 | 33.4 | 166 / 12 / 10 |
| Reduce effects on (caps 64 / 64 / 12) | 16.7 | 33.4 | 46 / 12 / 6 |
| `main` before the feature (e5a0db8), same session as T041 | 16.7 | 33.3 | – |

T013 setup notes: headless Chromium (software WebGL) through Playwright, 390×844 touch, CDP 4× CPU throttling, Q0's URL as Dash; `step(6000)` then `step(600)` up to 100 times stopped at 89 enemies on this seed (the crowd never reached 100 within those ticks, on `main` too), then a 10 s joystick circle recording `requestAnimationFrame` intervals. The 12-light rows switched every light of the pool on at fixed spots around the hero through a temporary build-only hook that is not committed. The per-pixel rows also ran at about 26 to 28 frames per second against 60 on `main`.

T041 setup notes (slice 5): the same setup on the final build (Reduce effects off) and on a build of `main` before slice 1 (e5a0db8), served side by side in one session; stepping `step(600)` up to 80 times reached 77 enemies on this seed for both builds, and the crowd grew to 96 to 100 during the 10 s circle. Every-effect-on runs: p95 33.3 and 16.8 ms, 5.6 % and 4.5 % of frames over 18 ms (one vsync missed), none above 50 ms; Reduce effects on: p95 33.3 ms, 5.9 %; `main` before the feature: p95 16.7 ms, 0.2 %. Both runs meet spec 012's SC-005 (median ≤ 18 ms, none above 50 ms), and each `effects.peak` stayed under its `effects.caps` value, so the caps stay at their start values (T042: no change). The cost of the effects shows as about 5 % of frames taking two vsyncs instead of one under 4× throttling.


## R11. Camera shake on run ticks, field only

- **Decision**: a pure `shakeOffset(age)` (`src/render/effects/shake.ts`) gives a small integer offset (at most 3 world units, 6 ticks, falling) from the age of the newest shake; `draw()` applies it with `camera.centerOn(cx + dx, cy + dy)` on the main camera only. The UI camera (HUD, joystick, menus, overlays) never moves, and taps are read in UI-camera coordinates, so a shake never changes where a tap lands. `cameraCentre`, which `drawn()` uses, stays the unshaken centre (contract note).
- **Rationale**: Phaser's `camera.shake` runs on real time and would continue on a paused screen; FR-004 requires effects to hold while the run holds.

## R12. Hopwire arcs and other jitter: change only while the run advances

- **Decision**: the jagged arc between two points is a pure function `jaggedArc(from, to, tick, linkIndex)` with jitter from a hash of `(tick, linkIndex)`, so it re-jitters every run tick (and every frame while the game runs at 60 ticks per second) and holds still while the run holds. Emberstep's flicker and the gem glow pulse are likewise functions of the run tick.
- **Rationale**: the reviewer's note that "re-jittered every frame" and "hold their look while the run does not advance" disagree on a paused screen; ticking with the run satisfies both in play and keeps screenshots stable for Web QA. The spec wording note ("jitter and flicker change only while the run advances") rides in slice 1's wording fixes (T014).

## R13. Draw order and layers

- **Decision**: two additive `Graphics` objects plus pooled images: `floorFx` in the ground layer above the gems' slides and under the character shadows (Pulse shockwave and grid light-up, Emberstep tile glow and embers' base, Stamper's growing shadow halo and dust ring, gem glows), and `airFx` in the air layer above every weapon (sparks, arcs, tracers, sweeps, trails, fragments, beams and rings, gem streaks). Gem glows sit under the gems (gems stay unlit and on top of their glow). The Stamper shadow keeps its key and grows from a quarter of the impact size to the impact size as the block falls (the review note on spec 011's "keeps its sizes", fixed in wording by T004).
- **Rationale**: spec 013's order (floor under characters, weapons over); FR-004.

## R14. Options layout for a fourth row (640×280 and 375×548)

- **Decision**: `optionsLayout` gains a `reduceEffects` rectangle and keeps every button `MENU_BUTTON_HEIGHT` (56) tall. Regular and compact spacing stack four rows (Volume, Mute, Reduce effects, Back) when `titleHeight + titleGap + 4 × 56 + 3 × rowGap ≤ height − 2 × MENU_MARGIN`; otherwise (short landscape, for example 640×280: compact needs 288 > 248) a **paired** layout puts Mute and Reduce effects side by side in one row, each `(column − 8) / 2` wide, with the column allowed up to `min(560, width − 32)` so "Reduce effects: Off" fits (three rows need 32 + 8 + 3 × 56 + 2 × 8 = 224 ≤ 248). Checks: 1280×720 regular stacked (344 px); 390×844 regular stacked; 844×390 regular stacked (344 ≤ 358); 375×548 regular stacked (344 ≤ 516); 640×280 paired. The keyboard order stays Volume → Mute → Reduce effects → Back in both layouts. The hint under Back shows only when it fits, as today.
- **Rationale**: the reviewer's measurement (`src/ui/optionsLayout.ts:50-91`, `tests/ui/optionsLayout.test.ts:59-60` pin buttons at 56 tall); keeping 56 px keeps the thumb target and the pinned test.
- **Alternatives considered**: shorter buttons on short screens (breaks the 56 px pin and FR-005's 44 px minimum margin of comfort); scrolling (a new UI pattern for one row).

## R15. View memory reset on Restart and Change hero

- **Decision**: `startRun()` calls `engine.reset()`, which clears the previous enemy, Bolt and gem memory, the remembered levels and weapon ticks, every live effect and the shake; the page-level `started` and `peak` counters stay (since page load, FR-007). `GameScene` is one instance for the page (constructed in `src/main.ts`) whose `create()` runs again on Change hero and calls `startRun()`, so both paths reset.
- **Rationale**: the reviewer's hint: without the reset every enemy of the old run would shatter on the new run's first tick.

## R16. Effects colours and sizes live in the manifest

- **Decision**: `src/assets/manifest.ts` gains `LIGHTING` (ambient, per-hero light colour, radius, intensity) and `EFFECT_STYLE` (per effect: core colour, halo colour, sizes in world units); enemy fragment colours come from each enemy kind's existing manifest colours (two per kind). `effect.pulseFlash` is removed (replaced by the shockwave) and `effect.glowSoft` is added as a generated texture key. Durations in ticks are constants next to each effect in `src/render/effects/`.
- **Rationale**: the repo rule "scenes never set colors or sizes of entities themselves" and constitution II (looks behind the manifest).

## R17. Wording outside the spec

- **Decision**: slice 1 applies the spec wording fixes the reviewer suggested (Pulse grid light-up in FR-005's off list, "jitter and flicker change only while the run advances", Stamper's shadow growing to the impact size) as wording only, in the first PR that touches the spec (constitution VI). The last slice updates `README.md` (look, Options, Roadmap #77 from Next to Done and Next renumbered) and `CLAUDE.md` ("nothing else is saved" → the effects entry; the `snapshot()` paragraph gains `effects`; the contract list gains `specs/017-power-glow/contracts/debug-api.md`; `src/save/` and `src/render/` descriptions).
