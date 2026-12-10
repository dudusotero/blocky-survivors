# Research: Pixel art for the heroes, enemies and item icons

Decisions for [plan.md](./plan.md), checked against `main` at 2b3b5cd (spec 012 merged, so the manifest has all 20 `icon.*` keys and `src/assets/sprites/` holds both atlases).

## R1. Manifest: `ShapeVisual | SpriteVisual`

- **Decision**: `ShapeVisual` keeps `size`, `color`, `alpha` and gains `kind: 'rect' | 'ellipse'` and an optional `height` (the ellipse's, `size` when left out). A new `SpriteVisual` is `{ kind: 'sprite', texture: 'characters' | 'icons', still: string, frameSize: number, anchor?: { x, y }, walk?: { frames: readonly string[] }, idle?: { frames: readonly string[] }, shadow?: number }` (data-model.md). The six character keys become sprites of `characters` (frames `<kind>/walk/0..5`, `<kind>/idle/0..3`, still `<kind>/south-east`), the 20 `icon.*` keys sprites of `icons` (`icon/<item>`), and a new `shadow.character` key is a black `ellipse`. Every other key stays a `rect`. `VISUALS` keeps `satisfies Record<string, Visual>`, so a typo in a frame name list is caught by a unit test that loads both JSON atlases and checks every named frame exists (they are imported as JSON by Vite and in Vitest, never through Phaser).
- **Rationale**: FR-001 and constitution II; the manifest comment already plans this union. Sizes and colours of the six character keys and the icons disappear from the manifest, so the four tests that pin them (`tests/core/balance.test.ts:51`, `tests/render/{hopwire,skimmer,stamper,emberstep,swath}.test.ts` icon lines) change to pin the frame size and the icon frame instead (SC-006 allows exactly this).
- **Alternatives**: a separate sprite manifest (two places to look up a key, against FR-001's "only the render layer knows"); Phaser's AnimationManager entries in the manifest (real-time clock, see R4).

## R2. Render layer: images, never `anims`

- **Decision**: `src/render/visuals.ts` gains `addCharacter(scene, key)` returning a `Phaser.GameObjects.Image` on the sprite's texture with its fixed origin (R3), `addIcon(scene, key)` returning an `Image` of the icon frame, and `addVisual` builds a `Rectangle` or an `Ellipse` by `kind`. `VisualObject` stays the shape type used by weapons (no change in the weapon code). A small `ItemIcon` helper holds one icon `Image` and one `slot.empty` rectangle at the same place and shows one of them, so a HUD slot switches between empty and an item without scenes knowing which is a shape (reviewer note: the slot switches between a shape and a sprite). Frames are set with `setFrame(name)` from the pure frame rules of R4; no Phaser animation is created.
- **Rationale**: `Image` is cheaper than `Sprite` and needs no AnimationManager; frames driven by run ticks hold while the run is paused (FR-002, reviewer note that Phaser's real-time `anims` would keep playing).
- **Alternatives**: Phaser `anims` with `timeScale = 0` on pause (two clocks to keep in step, and offer/results screens must also freeze).

## R3. One fixed anchor per character

- **Decision**: each character's origin is fixed from its `idle/0` frame: the horizontal centre and the lowest row of its opaque pixels (measured on `characters.png`): Dash (17, 29) of 32, Brick (28, 53) of 56, Orbit (21, 34) of 40, Cube (15.5, 26) of 32, Chip (16, 28) of 32, Slab (33.5, 57) of 64. The same origin is used for every still, walk and idle frame, so the walk bob and the sideways sway of the art stay visible and nothing jitters. The image is placed at the middle of the entity square's bottom edge (`x`, `y + half` interpolated), so the feet rest on the square's bottom edge (spec clarification 2). `drawn()` reports that point in CSS pixels.
- **Rationale**: reviewer note: the opaque bottom row and centre change per frame (Dash walk 27 to 29, Brick centre 25 to 29), and a per-frame anchor cancels the bob and makes sprites jitter.
- **Body widths**: the drawn idle and walk bodies are about 20 to 25% narrower than the collision squares for most characters (idle Dash 18 for 24, Cube 19 for 24, Orbit 22 to 24 for 30, Brick 30 to 43 for 40, Chip 17 to 18 for 20; Slab 47 to 48 for 44). This follows from the issue's fixed core sizes and is accepted: Web QA does not report it. A weapon may visibly hit an enemy a few pixels outside its drawn body.

## R4. Animation, facing and tint as pure view rules

- **Decision**: a new pure module `src/render/characterView.ts` (no Phaser import, unit-tested in `tests/render/characterView.test.ts`) holds `DrawnCharacter` memory per entity id and the rules, applied once per new run tick (when `state.tick` differs from the tick last applied; several ticks at once apply the advance once per tick):
  - `moved = x !== px || y !== py`; animation `walk` if moved, else `idle`.
  - Start frame: on an animation change, `phase = id mod frameCount` (hero id 0 starts at 0).
  - Rate: idle 5 fps; walk `clamp(dist × 60 / 15, 6, 14)` fps with `dist = √((x−px)² + (y−py)²)`; `phase += rate / 60` per tick; shown frame `floor(phase) mod frameCount`. `frameRate` in `drawn()` is that rate.
  - Facing, hero: mirrored when `x < px`, unmirrored when `x > px`, else unchanged (unmirrored at first).
  - Facing, enemy: the nearest living hero by squared distance (ties to the lower player id), the same rule as `nearestLivingPlayer` in `src/core/combat.ts`, re-written in the view because that function is not exported and no core file may change (SC-006); mirrored when `hero.x < enemy.x − 4`, unmirrored when `hero.x > enemy.x + 4`, else unchanged (unmirrored at first). With no living hero it keeps its side.
  - Health: when `health < lastHealth`, `lastDrop = tick`. Enemy tint `hit` while `tick − lastDrop < 6`. Hero tint `hurt` while `tick − lastDrop < 24`: full red for ages 0 to 11, fading for ages 12 to 23; `healthBarFlash` for ages 0 to 11. Regeneration (health rising) never sets a drop. An enemy defeated in the tick it is hit is gone from the state, so it is never drawn and never flashes.
  - Memory for ids no longer in the run is dropped each tick, so it holds at most the living characters (spec Key Entities).
- **Rationale**: FR-002 and FR-004 as exact, testable functions (SC-003 asks unit tests to pin them); all in run ticks, so they hold while the run does not advance and Web QA can step them. `tint` stays `'hurt'` through the 12 fade ticks and is null from age 24 (reviewer note; matches SC-003's "within 24 ticks").
- **Pause screen hero**: while the pause screen (or the give-up confirmation) is shown, the hero's idle frame comes from the scene's real time (`floor(time × 5 / 1000) mod 4`) on the side it last faced; on the offer and results screens it holds its frame like the enemies (spec clarification 5).
- **Alternatives**: facing from the raw `x − px` sign for enemies (flicker of 2 to 3.6 flips per second measured by the reviewer, rejected in the spec).

## R5. Tints in Phaser 4

- **Decision**: enemy `hit`: `setTintMode(Phaser.TintModes.FILL)` with `TINTS.hit` (white). Hero `hurt`, ages 0 to 11: FILL with `TINTS.hurt` (red); ages 12 to 23: MULTIPLY with a colour interpolated from `TINTS.hurt` to white over the 12 ticks; age 24 on: `clearTint()` and MULTIPLY. The health bar fill uses `UI_COLORS.healthBarFlash` while flashing. The colours live in the manifest (`TINTS`, `UI_COLORS.healthBarFlash`).
- **Rationale**: spec Assumptions let the plan pick the hero's mode; FILL reads red on every hero, including red Brick, where a multiply tint would barely show; the multiply fade gives the "fades back" of FR-004 without a flicker.
- **Alternatives**: MULTIPLY red only (invisible on Brick); FILL with alpha fade (fades the whole hero, not the tint).

## R6. Draw layers and order

- **Decision**: the world gets three Phaser Layers, created in this order: **ground** (grid, Emberstep tiles, gems, Pulse area and flash, Stamper shadows, character shadows), **characters** (heroes and enemies, `setDepth(feetY + id × 1e-9)` each frame so the lower one is in front and equal feet put the lower id behind; Layers sort their children by depth), **air** (Bolts, tethers, Hopwire links, Stamper blocks and impact flashes, Skimmer tiles, Swath bars, Tagalong tracers and drones, satellites). The UI camera ignores the three layers; the world camera ignores the UI objects as today.
- **Rationale**: FR-003 replaces today's fixed order (`ENEMY_DRAW_ORDER`, heroes created after enemies). The reviewer noted that the in-between place of bolts and weapon shapes (over enemies, under heroes, `GameScene.ts:437-466`) cannot survive y-sorting; floor-like things go under every character and weapon things over every character. Stamper shadows move from over enemies to the ground, where a shadow belongs. "No enemy hides a hero" (spec 004 research) is given up by FR-003; a hero covered by enemies is still read by its red tint and the flashing health bar (FR-004).
- **Alternatives**: depth bands on one display list (every world object would need a depth); manual array sort each frame (Layer does it).

## R7. Crispness and the device pixel ratio

- **Decision**: the `characters` texture uses Phaser 4's per-texture `setSmoothPixelArt(true)` (it sets LINEAR filtering and the smoothing shader), since world zooms are non-integer (0.467 to 1.2): art pixels stay hard blocks with at most a one-pixel smoothed edge and no row or column drops in and out while moving (no shimmer). The `icons` texture uses `setFilter(NEAREST)`, since icons are drawn at whole multiples (32 px) on the unzoomed UI camera. No game-wide `pixelArt` or `smoothPixelArt` flag: text and shapes keep today's rendering. Fallback if Web QA sees blur at 1280×720: `characters` on NEAREST with positions rounded to screen pixels.
- **Device pixel ratio**: the canvas stays at CSS size as today (`src/main.ts`, `Scale.RESIZE`), so a phone at DPR 2 to 3 upscales the whole canvas, art and text alike. Rendering at device resolution would change every layout, text size and touch rectangle in the game and is outside this feature (Later). Web QA adds one 390×844 screenshot at `deviceScaleFactor: 3` to record what a phone shows (reviewer note); it is evidence, not a pass condition, since the DPR 1 screenshots of SC-005 are the measure.
- **Alternatives**: global `pixelArt: true` (nearest minification at 0.65 drops art rows and shimmers; also changes text filtering); CSS `image-rendering: pixelated` (uneven pixels at DPR 2.625 and blocky text everywhere).

## R8. Select: idle art in the 57 px box

- **Decision**: `HERO_BOX` and `HERO_SWEEP` in `src/ui/selectLayout.ts` stop reading `VISUALS[...].size` (sprite entries have none); `HERO_SWEEP` becomes the literal 57 with a test pinning it and pinning that every hero's `frameSize` fits in it, so spec 007's layout does not move (reviewer note: deriving it from the 56 px frame would give 80). The spin tween is removed; each hero `Image` is centred in its card's box at scale 1, positions rounded to whole pixels, playing idle from scene time.
- **Rationale**: FR-005 and the spec assumption that the select layout stays as spec 007 fixes it.

## R9. Item icons, HUD slots and offer cards

- **Decision**: HUD slots: `SLOT_ICON` 32, `SLOT_PITCH_X` 40, `SLOT_PITCH_Y` 52 (label box 40 wide under each icon), so the two rows span x 16 to 256 and y 72 to 172: clear of the timer (x ≥ 310 at 390 px wide, y 80 to 104 is to its right) and of the pause button at every Web QA size. Offer cards: icon 32 px at the card's top-left inner corner; name (20 px) and level (14 px) move right of it (x + 40, at y and y + 26); description stays at y + 50, so card heights do not change. A pure `offerCardParts(rect)` in `src/ui/offerLayout.ts` returns those rectangles and is unit-tested at the three sizes. All cards use 32 px; 64 px is not used (spec FR-005 allows 32 or 64, and 32 needs no new card height).
- **Offer over HUD slots at 844×390** (reviewer note, already on `main`: first card at y 125 over slots at y 72 to 154): in scope, because FR-005 asks the offer and HUD layouts to fit with no two elements overlapping and the larger slots widen the overlap. Decision: the HUD slots are hidden while an offer is shown, as they already are under the pause screen (`slotsShown` in `GameScene.ts`); the offer cards show each item's level, so nothing is lost. A unit test checks `hudLayout` slots and `offerCards` at 844×390 and that the slot rule hides them under an offer.
- **Rationale**: FR-005, spec assumption that the slot pitch may grow; spec 009's SC-005 checks still hold.

## R10. `drawn()` reader

- **Decision**: `installDebugApi` gains a fifth getter, `drawn: () => DrawnFrame`, which `main.ts` wires to the top scene's `drawnFrame()` (`GameScene` and `TitleScene`; any other scene on top returns empty lists and `healthBarFlash: false`). Each scene builds the entries from its own objects and the `characterView` memory (frame name, flipX, animation, rate, tint, feet point converted to CSS px with the world camera, frame size × zoom). Lists are frozen like `snapshot()`. Contract: [contracts/debug-api.md](./contracts/debug-api.md).
- **Rationale**: FR-007; nothing enters the run state or the hash.

## R11. Batching and frame rate

- **Decision**: all six characters draw from the one `characters` texture in one layer, shadows are shapes in the ground layer and weapons in the air layer, so per frame the batches stay few. Work per frame is bounded by the enemy cap (100) plus heroes: one image, one shadow and one memory entry each. SC-005's measure is run once in the characters slice and again in the last slice.
- **Risk**: mixed tint modes in one batch are handled per vertex in Phaser 4; if SC-005 fails, the first fallback is replacing the shadow ellipses with one generated oval texture drawn as images.

## R12. Preloading the atlases

- **Decision**: `TitleScene.preload()` loads both atlases once with `this.load.atlas('characters', charactersPng, charactersJson)` and `this.load.atlas('icons', iconsPng, iconsJson)`, the files imported through Vite (`?url` for the PNGs, the JSON as data), so they work at a domain root or a sub-path. GameScene and the offer panel use the loaded textures; the textures' filter modes (R7) are set right after loading.
- **Rationale**: the select is the first scene and needs the hero art; one load for the page.
