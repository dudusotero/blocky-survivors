# Feature Specification: Pixel art for the heroes, enemies and item icons

**Feature Branch**: `013-pixel-art`

**Created**: 2026-12-09

**Status**: Draft

**Input**: GitHub issue #76, "Pixel art for the heroes, enemies and item icons". The issue body is the source of truth. Every hero and enemy is still a flat square. The owner approved a pixel art cast made with PixelLab (heroes Dash, Brick and Orbit, enemies Cube, Chip and Slab, each with 8 still directions and two animations drawn facing south-east: walking, 6 frames, and breathing idle, 4 frames), on main since PR #75 as one atlas, `src/assets/sprites/characters.png` with `characters.json` (frames `<key>/<direction>`, `<key>/walk/<i>`, `<key>/idle/<i>`), and 32 px item icons since PR #79, `src/assets/sprites/icons.png` with `icons.json` (frames `icon/<item>` for the nine weapons, the ten passive items and Breather); both are recorded in `CREDITS.md` (constitution II). This feature draws the six characters and the item icons with that art; bolts, gems, weapon shapes and effects keep their flat shapes.

## Changes to earlier specs

This feature changes these statements of the merged specs; everything else in specs 001 to 012 stays as written.

- **Look of heroes and enemies** (spec 001, FR-003 "a square of their own color"; spec 003, FR-002 and User Stories 2 and 3, "a big, slow, sturdy red square", "a yellow square"; spec 004, FR-001): the six characters are drawn with their pixel art through the same visual keys (`hero.dash`, `hero.brick`, `hero.orbit`, `enemy.cube`, `enemy.chip`, `enemy.slab`). Their bodies (the squares of spec 006 used for contact, collisions and weapon hits), sizes, speeds and every other core number stay as they are.
- **Asset manifest** (spec 001 and every later spec that adds visual keys): the manifest's `Visual` becomes `ShapeVisual | SpriteVisual`, as its comment already plans; the six character keys and the item icon keys become sprites, every other key stays a flat shape.
- **Character select** (spec 003; spec 007, FR-001, FR-003 and FR-005): each card shows its hero's art playing its idle animation instead of today's spinning square, in the box the card already reserves for its hero; "hero square" in spec 007's FR-001 and FR-005 now means the hero's art. The positions and sizes of the title, cards, hint and Options button at 1280×720 and 390×844 stay as spec 007's FR-003 fixes them.
- **Item icons** (spec 009, FR-006 and the assumption "Item icons are flat original shapes"; spec 011, FR-002, and spec 012, FR-002, "an icon for cards and HUD slots (24 px, as spec 009)"): every item and Breather icon is its 32 px art, drawn at 32 px in the HUD slots and at 32 px or 64 px on offer cards (FR-005); empty slots stay a faint flat shape.
- **Pause screen** (spec 010, FR-006 and FR-007): the hero at the centre of the pause screen is drawn with its art playing its idle animation; the snapshot's `pause.hero` rectangle stays the hero's body square, which spec 010's fit rules keep the hint clear of.
- **Test mode** (the debug API contracts of specs 001 to 012): `window.__blocky` gains a read-only `drawn()` (FR-007); `snapshot()` and the run state hash keep their shape and values.

## Clarifications

### Session 2026-12-09

- Q: The issue lists "the pause screen's build list" among the places icons show today, but that list shows only item names and levels, with no icons. Does this feature add icons to it? → A: No. The issue's rule is "wherever icons show today", which today is the offer cards and the HUD slots; adding icons to the pause list would lay out again a list that spec 010 fitted at 640×280. The pause screen gets the hero's art (FR-005); icons in the pause list are listed under Later. (auto-answered by agent)
- Q: Where exactly does a sprite sit on its entity's square ("each sprite is placed so its body sits on the entity's square")? → A: The art's body is centred across the square and its feet (the lowest row of the body's pixels in the art) rest on the square's bottom edge, so a figure taller than its square rises above it, as a standing figure does in a top-down view, and the shadow and the draw order both follow the feet. (auto-answered by agent)
- Q: How long do the hit and hurt flashes last, and how fast do the animations play? → A: In run ticks (60 per second), so they hold while the run is paused and Web QA can step them: an enemy shows white for 6 ticks (0.1 s) after its health last dropped; the hero shows full red for 12 ticks (0.2 s) after its health last dropped and fades back over the next 12 ticks, and the health bar flashes during the same 12 full-red ticks. Idle plays at 5 frames per second; walk plays one frame per 15 world units moved, kept between 6 and 14 frames per second, so Dash (3 units per tick) walks at 12, Brick (2) at 8, Orbit (2.5) at 10, Chip (3.3 since #45) at 13.2, and Cube (1.2) and Slab (0.6) at the floor of 6. These are starting values; the plan may tune them within the rules of FR-002 and FR-004. (auto-answered by agent)
- Q: How does Web QA read facing, animation and tint, which a still screenshot shows poorly, without changing `snapshot()`? → A: A new read-only `window.__blocky.drawn()` (installed with `?debug=1`, like `snapshot()`) reports what the view draws in the current frame, taken from the game objects and the view's own memory, never from new run state (FR-007). (auto-answered by agent)
- Q: What do characters show while the run does not advance (pause screen, level-up offer, results)? → A: Enemies hold their current frame; the hero at the pause screen's centre plays its idle animation, facing the side it last faced, as the issue asks; on the offer and results screens the hero holds its frame like the enemies. Tints follow run ticks, so they hold too. Because test mode's `pause()` shows the pause screen, Web QA checks walking during live play and steps the run only for tints and the pause screen. (auto-answered by agent)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The heroes and enemies come alive (Priority: P1)

The player picks a hero and sees a small block-built character instead of a square. It walks when it moves, breathes when it stands, turns to face left or right with its movement, and stands on a small shadow. Cubes, Chips and Slabs come at it as their own characters, walking out of step with each other, the nearer ones drawn in front of the farther ones.

**Why this priority**: it is the issue: the game stops looking like placeholders.

**Independent Test**: play each hero, walk left, right and stand still, then let a crowd gather; compare screenshots and `drawn()` with FR-001 to FR-003.

**Acceptance Scenarios**:

1. **Given** a run as any hero, **When** the player holds left, **Then** the hero plays its walk animation drawn mirrored; **When** the player holds right, **Then** it walks unmirrored; **When** the player lets go after walking left, **Then** it plays its idle animation still mirrored (Web QA reads `drawn()` and takes screenshots).
2. **Given** a crowd of Cubes, Chips and Slabs walking toward the hero, **When** Web QA looks at it, **Then** each enemy shows its own art and shadow, enemies of one kind are not all on the same walk frame, a Chip's walk plays faster than a Slab's, and of two overlapping characters the lower one on screen is drawn in front.

---

### User Story 2 - Hits read at a glance (Priority: P1)

When a weapon hits an enemy, the enemy flashes white for an instant. When enemies touch the hero, the hero turns red and the health bar flashes, staying so while the damage keeps coming and fading back shortly after it stops, so the player notices a hit even when enemies cover the hero.

**Why this priority**: today nothing shows the hero taking damage (the owner noticed it on 2026-12-09), and the art makes square-colored hits unreadable otherwise.

**Independent Test**: step a run in test mode until a weapon hits and until enemies touch the hero; read `drawn()` tick by tick and take screenshots.

**Acceptance Scenarios**:

1. **Given** an enemy whose health dropped in the last step, **When** Web QA reads `drawn()`, **Then** that enemy's tint is `hit`, and it is back to none 6 ticks after its last drop.
2. **Given** enemies touching the hero and its health dropping every tick, **When** the run is stepped tick by tick, **Then** the hero's tint is `hurt` and the health bar flashes on every tick, never switching off in between; **When** its health stops dropping, **Then** both are back to normal within 24 ticks.

---

### User Story 3 - The art everywhere a hero or item shows (Priority: P2)

The character select shows each hero breathing on its card, the pause screen shows the hero with its art, and the level-up cards and HUD slots show each item's pixel art icon, all still fitting on a phone in portrait and landscape.

**Why this priority**: a square left on the select or a flat icon next to the art would look unfinished, but play works without it.

**Independent Test**: open the select, an offer, the HUD with a full build and the pause screen at the Web QA sizes; read `drawn()`, the `select` and `pause` snapshot layouts and screenshots.

**Acceptance Scenarios**:

1. **Given** the character select at 1280×720, 390×844, 844×390 or 640×280, **When** it is drawn, **Then** each card shows its hero's art playing its idle animation inside the card and the select still fits as spec 007 requires.
2. **Given** a level-up offer and a HUD with several items, **When** they are drawn, **Then** every offer card and filled slot shows its item's 32 px art icon at a whole multiple of 32 px, and every layout still fits.
3. **Given** a paused run, **When** the pause screen is shown, **Then** the hero at its centre plays its idle animation and the pause layout still fits as spec 010 requires.

---

### User Story 4 - Crisp and smooth on a phone (Priority: P2)

The art stays sharp, without blur, at every zoom the game uses, and the game stays as smooth as before with a full crowd.

**Why this priority**: blurry pixel art or a stutter on a phone would undo the gain (constitution VII).

**Independent Test**: enlarged crops of screenshots at both Web QA sizes, and the frame-rate measure of spec 012's SC-005.

**Acceptance Scenarios**:

1. **Given** screenshots at 1280×720 (zoom 1.2) and 390×844 (zoom 0.65), **When** a character is cropped and enlarged 4 times, **Then** its art shows hard pixel edges, with no blurred halo.
2. **Given** spec 012's frame-rate setup with 100 enemies, **When** it is measured, **Then** it meets spec 012's SC-005 targets.

---

### Edge Cases

- A hero moving straight up or down: it keeps the side it last faced (FR-002).
- An enemy directly above or below the hero (within 4 world units of its x), or pushed sideways in a crowd: it keeps the side it last faced, unmirrored if it has none yet (FR-002).
- An enemy defeated in the tick it is hit: it disappears as today, with no flash.
- Brick touched while regenerating: it flashes whenever its health ends a tick lower than the tick before; regeneration alone never flashes it.
- Pulse or Emberstep hitting a whole crowd at once: every enemy that lost health flashes on its own.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: **Sprite visuals, scale and placement**: the asset manifest MUST gain a sprite visual next to the flat shape (`Visual = ShapeVisual | SpriteVisual`) naming its atlas, its frames and its animations, and the six character keys (`hero.dash`, `hero.brick`, `hero.orbit`, `enemy.cube`, `enemy.chip`, `enemy.slab`) MUST become sprites of `characters.json`. Scenes MUST keep naming visual keys only; only the render layer (`src/render/`) knows whether a key is a shape or a sprite, and scenes never set colors, sizes, frames or tints themselves. Every character MUST be drawn at one art pixel per world unit (frames of 32 world units for Dash, Cube and Chip, 40 for Orbit, 56 for Brick and 64 for Slab, scaled by the camera zoom like the rest of the field), so the art keeps one pixel grid and the bodies come within about 15% of today's squares (body width for square side: Dash 21 for 24, Brick 41 for 40, Orbit 27 for 30, Cube 26 for 24, Chip 19 for 20, Slab 44 for 44). Each sprite's body MUST be centred across its entity's square with its feet on the square's bottom edge. Collision sizes and every other core number stay as they are.
- **FR-002**: **Animation and facing**: a character whose position changed since the previous tick MUST play its walk animation (6 frames) and one whose position did not MUST play its idle animation (4 frames). Enemies MUST NOT step in sync: an enemy starts each animation at the frame given by its id modulo the animation's frame count. Idle MUST play at a fixed rate (5 frames per second to start with) and walk at a rate that follows the distance moved per tick (one frame per 15 world units to start with), kept within limits (6 to 14 frames per second to start with), so a faster character walks faster. The art faces south-east: a hero whose x decreased since the previous tick MUST be drawn mirrored (flipX) and one whose x increased MUST not; one whose x did not change keeps the side it last faced, and a hero that has never moved sideways is unmirrored. An enemy MUST face the side of the hero it walks toward (the nearest living hero, spec 004 FR-001): mirrored when that hero's x is lower than its own, unmirrored when higher, and keeping the side it last faced (unmirrored at first) while the two x differ by less than 4 world units, so the small sideways shoves of crowd collisions (spec 006) never flip it. While the run does not advance, enemies MUST hold their current frame and the hero at the pause screen's centre MUST play its idle animation on the side it last faced.
- **FR-003**: **Draw order and shadow**: among the characters, the one lower on screen (larger y of its feet) MUST be drawn in front, and of two with feet at the same height the one with the lower id is drawn behind; gems and floor effects (Emberstep tiles, the Pulse area, Stamper shadows) are drawn under every character and bolts and the other weapon shapes over every character, since today's place of weapon shapes between the enemies and the heroes cannot hold once both are sorted together. Each character MUST stand on a small dark flat oval shadow under its feet, a visual key of its own in the manifest, drawn under every character.
- **FR-004**: **Hit feedback**: the view MUST compare each character's health with its health at the previous tick, with no new core event. An enemy whose health dropped MUST be drawn filled white (Phaser 4's fill tint mode, `setTint` with `setTintMode`) for 6 ticks after its last drop. The hero whose health dropped MUST be drawn red at full strength for 12 ticks after its last drop and then fade back to its own colors over the next 12 ticks, so it stays solid red while damage keeps coming and never flickers; for the same 12 full-red ticks the health bar MUST flash (its fill drawn in a flash color), so a hit reads even when enemies cover the hero. Tint and flash colors come from the manifest. Durations are counted in run ticks (starting values; the plan may tune them, keeping the enemy flash shorter than the hero's and no flicker).
- **FR-005**: **Select, pause screen and item icons**: the character select MUST show each hero with its art playing its idle animation, at one art pixel per CSS pixel, centred in the box each card reserves for its hero today (57 px, the largest square's spin box, which holds Brick's 56 px frame); the hero no longer spins. The pause screen MUST show the hero at its centre with its art (FR-002). Each item icon key (`icon.<item>` and `icon.breather`) MUST become a sprite of the frame `icon/<item>` of `icons.json`, replacing the flat icon squares on the offer cards and in the HUD slots; icons MUST be drawn at whole multiples of their 32 px art: 32 px in the HUD slots and 32 px or 64 px on offer cards (64 px where the card leaves room). The select, offer, HUD and pause layouts MUST still fit by the rules and at the sizes of specs 007, 009 and 010 (1280×720, 390×844 and 844×390 for all four, and 640×280 for the select and the pause screen): every element inside the screen, no two overlapping, touch targets at least 44 × 44 px.
- **FR-006**: **Crisp and fast**: pixel art MUST stay crisp at every zoom the game uses (about 0.47 at 640×280 to 1.2 at 1280×720, more on larger screens), with no blur on still or moving sprites and no shimmer while they move; the plan chooses between `pixelArt` and Phaser 4's `smoothPixelArt` and how to handle the device pixel ratio on phones, and records why. All six characters MUST come from the one `characters` texture so they draw in one batch, and spec 012's SC-005 frame-rate targets MUST still be met.
- **FR-007**: **Core untouched, test-mode view**: drawing MUST read only the run state (positions, previous positions, health) and the view's own memory; no file in `src/core/` changes, the state hash of every run stays as before and `snapshot()` keeps its shape. With `?debug=1`, `window.__blocky.drawn()` MUST return a frozen description of the current frame of the scene on top: `characters`, one entry per character drawn (the run's heroes and enemies on scene `game`, the three heroes on scene `title`), listed in drawing order from back to front, each `{ key, id, texture, frame, flipX, animation, frameRate, tint, x, y, width, height }` (`id` the entity id, null on the select; `animation` `'walk'` or `'idle'`; `frame` the atlas frame name shown; `tint` null, `'hit'` or `'hurt'`; `x`, `y` the point its feet rest on, the middle of its square's bottom edge, and `width`, `height` the size of the drawn frame, in CSS pixels); `icons`, one entry per item icon drawn, `{ key, texture, frame, place, size }` (`place` `'card'` or `'slot'`, `size` in CSS pixels); and `healthBarFlash`, whether the local hero's health bar is flashing. `drawn()` is available on every scene, before and during runs.
- **FR-008**: **README**: the PR of the feature's last slice MUST bring `README.md` up to date: a new title image `docs/images/title-card.png` taken from a run with the art (the three heroes among the three enemy kinds) with alt text to match; the Heroes table's Look column and the enemy descriptions in How to play describing the characters as drawn (Slab is now a magenta monolith, no longer a big blue square); and the sentences that say the game is drawn with simple blocks or geometric shapes "for now" (the intro, the Heroes section and the manifest line in Architecture) saying what is art now (heroes, enemies, item icons) and what still uses shapes (weapons, bolts, gems, effects). The Roadmap moves this feature from Next to Done.

### Key Entities

- **Sprite visual**: a manifest entry that draws a visual key from an atlas: the texture, its still frame and its walk and idle animations (frames and starting rates), or one frame for an icon.
- **Drawn character**: what the view keeps per character between frames: the side it last faced, its health at the previous tick and the tick of its last health drop; view memory only, never run state, dropped as soon as its character is gone, so it never holds more than the characters alive (at most the enemy cap of 100 plus the heroes).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Heroes walking and standing: Web QA, at 1280×720 with the keyboard and 390×844 with touch, in `?debug=1&seed=<n>`, for each of the three heroes picked on the select, holds left for about 1 s, then right for about 1 s, then left again and lets go, taking a screenshot and reading `drawn()` at each of the four moments: the hero's entry has key `hero.<kind>`, texture `characters`, and is `walk` mirrored, `walk` unmirrored, `walk` mirrored, then `idle` mirrored; its `width` and `height` are its frame size (32, 56 or 40) times the camera zoom (1.2 at 1280×720, 0.65 at 390×844) within 1 px; Dash's walk `frameRate` is greater than Brick's; no screenshot shows Phaser's green missing-texture box and the console has no error.
- **SC-002**: The crowd: in `?debug=1&seed=<n>&invulnerable=1` as Dash, stepped until the snapshot's `enemiesByKind` counts Cubes, Chips and Slabs (Slabs come from 2:00, so for example to tick 10800) and resumed while the hero walks for about 2 s, a screenshot shows Cubes, Chips and Slabs with their art and each with a shadow, and `drawn()` taken at that moment lists every enemy with texture `characters`, among the walking enemies of at least one kind two or more different frames, a median walk `frameRate` of the Chips greater than that of the Slabs, and entries whose `y` (their feet) never decreases from back to front.
- **SC-003**: Hits: in `?debug=1&seed=<n>` as Dash (not invulnerable), stepping one tick at a time: after the first step whose snapshot `events` include `hit` (an enemy damaged but not defeated), at least one enemy entry reports tint `hit`, and an enemy not hit again is back to tint null 6 ticks after its flash began; once the snapshot shows `touching` above 0 and the hero's health dropping every tick, the hero's entry reports tint `hurt` and `healthBarFlash` is true on every stepped tick, with a screenshot showing the red hero and the flashing bar; after its health stops dropping (the hero walked away or the run ended), both are back to null and false within 24 ticks. Unit tests pin the exact durations and the animation, facing and start-frame rules of FR-002 and FR-004 as pure view functions.
- **SC-004**: Select, offer, HUD and pause: at 1280×720, 390×844 and 844×390 (and 640×280 for the select and the pause screen), the select's `drawn()` lists the three heroes `idle` with `width` and `height` equal to their frame size within 1 px and the `select` snapshot layout fits as spec 007's SC requires; with `?build=hopwire:8,stamper:8,skimmer:8,hardEdge:5,quickStep:5,spareParts:2` (or any build filling at least 3 weapon and 3 passive slots), `drawn()` lists one `slot` icon per build item with texture `icons`, frame `icon/<item>` and `size` 32, the offer's `card` icons have the frames of the offered items and `size` 32 or 64, and the `pause` snapshot layout fits as spec 010's SC-004 requires with the hero `idle` on the pause screen; Web QA screenshots of the select, an offer, the HUD slots and the pause screen at 1280×720 and 390×844 show the art with no element overlapping another, no missing-texture box and no console error.
- **SC-005**: Crisp and smooth: from SC-001's screenshots at 1280×720 and 390×844, a crop of each hero enlarged 4 times with nearest-neighbour scaling shows hard pixel steps on its outline with no blurred halo; spec 012's SC-005 measure (Chromium 390×844 touch, 4× CPU throttling, `/?debug=1&seed=12345&invulnerable=1&build=swath:8,emberstep:8,tagalong:8,stamper:8,skimmer:8,spareParts:2` as Dash at 100 enemies, joystick dragged in a circle for 10 s) gives a median frame interval of at most 18 ms and none above 50 ms, with every character entry of `drawn()` on texture `characters`.
- **SC-006**: Core untouched: the feature's PRs change no file under `src/core/`; the existing unit tests pass, changed only where they pin the flat shape (size, color) of the six character keys and the item icon keys, and the state hash and determinism tests pass unchanged; `snapshot()` returns the same fields as before the feature (Web QA compares its top-level and per-player keys with the debug API contracts of specs 001 to 012); and the last slice's PR changes `README.md` as FR-008 lists.

## Assumptions

- The art is original and its origin is recorded in `CREDITS.md` (PR #75 and PR #79, constitution II); this feature adds no art and spends nothing.
- Spec 012 (#45, Swath, Emberstep and Tagalong) is built before this feature, as the owner's feature queue orders (#44, #45, then #76), so the manifest then has 20 icon keys, one for each of the 20 frames of `icons.json`; SC-005 reuses spec 012's measure, which needs those weapons.
- The five clarifications above were answered by the agent (CLAUDE.md, autonomous mode) and are assumptions of this spec: no icons in the pause screen's build list, which shows none today; each body centred across its square with its feet on the square's bottom edge; flash durations and animation rates in run ticks with the starting values of FR-002 and FR-004; a debug-only `drawn()` reader for Web QA; enemies holding their frame and the hero idling on the pause screen while the run does not advance.
- "Moved since the previous tick" compares a character's position with its previous position in the run state (`x`, `y` against `px`, `py`); a hero slowed by a crowd but still moving walks, at the slower rate.
- The hero's red and the enemies' white are tints of the drawn art; the plan picks the hero's tint mode (fill or multiply) as long as the hero clearly reads as red, as the issue asks.
- The health bar flash changes only the bar's fill color for the 12 full-red ticks; the bar's size and place stay as today.
- The select's hero box stays the size spec 007 laid out (57 px, `HERO_SWEEP` today); Brick's 56 px frame, the largest hero frame, fits it at one art pixel per CSS pixel, so the select layout and spec 007's FR-003 hold without moving anything.
- Spec 010's fit rules keep the pause hint clear of the hero's body square; the hero's art may reach a few pixels past that square (most above it), which is accepted as the hero standing at the screen's centre.
- The HUD slot pitch may grow so 32 px icons keep a gap between them; spec 009's SC-005 checks (readable, clear of the other HUD elements at 1280×720, 390×844 and 844×390) still apply.
- Web QA takes screenshots at the device pixel ratio its usual profiles set; the crispness check is made on those screenshots, and the plan records how the game treats higher ratios on real phones.
- `drawn()` is a debug-only reader like `snapshot()`, added only because facing, animation and tints are hard to judge from a still screenshot; it is not part of the run state and is not installed without `?debug=1`.
- Single-player view: in co-op every browser draws every player's hero with its art; the health bar flash belongs to the local player's hero, which is a view concern.

## Later

Not in this feature; neither built nor tested here.

- From the issue's "Out of scope": art for weapon shapes, projectiles and gems; light, glow and particle effects for the powers (#77); 8-way facing with the still directions (the atlas keeps them; note Orbit's still frames show a dish its walk and idle frames lack).
- Item icons in the pause screen's build list.
- Hit knock-back, death or spawn animations, damage numbers.
- A dedicated hurt animation or a hero damage effect beyond the tint and the health bar flash.
