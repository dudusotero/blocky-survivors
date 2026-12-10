---
description: "Task list for pixel art for the heroes, enemies and item icons"
---

# Tasks: Pixel art for the heroes, enemies and item icons

**Input**: Design documents from `specs/013-pixel-art/` ([plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md))

**Tests**: unit tests for the pure view rules (SC-003 asks them to pin durations, facing and start frames), the manifest against the atlas JSON, the layouts at the Web QA sizes and the `drawn()` shape; one test per acceptance scenario where it can run without Phaser. Drawing, crispness and frame rate are checked once by Web QA per [quickstart.md](./quickstart.md). No tests for cases under Later. No file under `src/core/` changes in any task (SC-006).

**Organization**: three slices, one PR each, in dependency order; the plan docs ship on branch `013-pixel-art-plan` and ride with slice 1's PR. Every task is player-visible except the tests and docs, so every slice carries the `ui` label.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: user story from spec.md (US1 characters alive, US2 hits, US3 art everywhere, US4 crisp and smooth)

---

## Phase 1: Foundational — manifest and render layer (blocking; slice 1)

**Goal**: the manifest can describe sprites and ellipses, the atlases are loaded, and the render layer can draw a character image and an icon image from a key.

- [x] T001 Change `Visual` to `ShapeVisual | SpriteVisual` in src/assets/manifest.ts per data-model.md Manifest (`ShapeVisual.kind`, `ShapeVisual.height`, `SpriteVisual.texture`, `SpriteVisual.still`, `SpriteVisual.frameSize`, `SpriteVisual.anchor`, `SpriteVisual.walk`, `SpriteVisual.idle`, `SpriteVisual.shadow`); turn the six character keys into sprites of `characters` with the anchors of research.md R3; add `shadow.character` (ellipse), `TINTS` and `UI_COLORS.healthBarFlash`; leave the 20 `icon.*` keys as shapes for now (slice 3) (research.md R1)
- [x] T002 [P] Add tests/assets/manifest.test.ts: every frame named by a sprite entry exists in src/assets/sprites/characters.json or icons.json, each character frame is `frameSize` square, each anchor lies inside its frame (data-model.md Manifest validation)
- [x] T003 In src/ui/selectLayout.ts make `HERO_BOX`/`HERO_SWEEP` the literal 57 instead of reading `VISUALS[...].size`, and pin it in tests/ui/selectLayout.test.ts together with "every hero `frameSize` ≤ 57" (research.md R8); update tests/core/balance.test.ts:51 to pin each enemy key's sprite `frameSize` instead of the square side (SC-006)
- [x] T004 In src/render/visuals.ts build a `Rectangle` or an `Ellipse` by `ShapeVisual.kind` in `addVisual`/`setVisual`, and add `addCharacter(scene, key)` returning a `Phaser.GameObjects.Image` on the sprite's texture with origin `anchor / frameSize` (research.md R2, R3)
- [x] T005 Load both atlases once in `TitleScene.preload()` (src/scenes/TitleScene.ts) with PNG URLs and JSON imported through Vite; right after loading call `setSmoothPixelArt(true)` on `characters` and `setFilter(NEAREST)` on `icons` (research.md R7, R12)

**Checkpoint**: `pnpm typecheck` and `pnpm test` pass; the game still draws squares except where the next phase switches to images.

---

## Phase 2: User Story 1 — the heroes and enemies come alive (P1; slice 1)

**Goal**: heroes and enemies are drawn with their art, walk and idle, face left or right, stand on shadows and are y-sorted.

**Independent Test**: tests/render/characterView.test.ts; quickstart.md Q1, Q2.

- [x] T006 [US1] Create src/render/characterView.ts (no Phaser import) with data-model.md DrawnCharacter (`DrawnCharacter.flipX`, `DrawnCharacter.animation`, `DrawnCharacter.phase`, `DrawnCharacter.frameRate`, `DrawnCharacter.lastHealth`, `DrawnCharacter.lastDrop`, `DrawnCharacter.tick`) and `applyTick(memory, state)`: walk/idle, start frame `id mod count`, idle 5 fps, walk `clamp(dist × 4, 6, 14)`, `phase += rate / 60` per tick, hero facing from `x − px`, enemy facing toward the nearest living hero with the 4-unit dead zone, memory dropped for ids gone; `shownFrame(visual, drawn)` (research.md R4)
- [x] T007 [P] [US1] Add tests/render/characterView.test.ts: walk vs idle, start frames differ by id, rates (Dash 12 > Brick 8, Chip 13.2, Cube and Slab 6, cap 14), hero facing incl. straight up/down keeping its side, enemy facing with the dead zone and crowd shoves under 4 units never flipping, nothing advances when the tick does not change, memory dropped for removed ids (spec US1 scenarios 1 and 2, edge cases)
- [x] T008 [US1] In src/scenes/GameScene.ts create three Phaser Layers (ground, characters, air) and move every world object into its layer per research.md R6; make the UI camera ignore the three layers; remove `ENEMY_DRAW_ORDER`'s role as draw order
- [x] T009 [US1] In src/scenes/GameScene.ts replace the hero rectangles and the enemy `VisualPool`s with character images (a pool of images per enemy kind via `addCharacter`, same id matching as `VisualPool`) placed at the interpolated feet point (`x`, `y + half`), with `setFrame`, `setFlipX` from `characterView` and `setDepth(feetY + id × 1e-9)` in the characters layer; call `applyTick` once per new run tick
- [x] T010 [US1] Add a shadow pool of `shadow.character` ellipses in the ground layer of src/scenes/GameScene.ts, one under each drawn character's feet, scaled to `SpriteVisual.shadow / size` (data-model.md Manifest)
- [x] T011 [US1] While the pause screen or the give-up confirmation is shown, draw the hero's idle frame from scene time on the side it last faced (src/scenes/GameScene.ts, research.md R4); offers and results hold frames
- [x] T012 [US1] Add `drawn()` per contracts/debug-api.md: a `drawnFrame()` method on GameScene (characters back to front with feet point and size in CSS px through the world camera, `icons: []`, `healthBarFlash: false` for now) and on TitleScene (empty lists until slice 3), a fifth getter in `installDebugApi` (src/debug/api.ts) wired in src/main.ts; unit test of the frozen shape in tests/debug/api.test.ts (research.md R10)

**Checkpoint**: quickstart.md Q1 and Q2 pass.

---

## Phase 3: User Story 4 — crisp and smooth (P2; slice 1)

**Goal**: no blur and no shimmer, frame rate kept.

**Independent Test**: quickstart.md Q3, Q4.

- [x] T013 [US4] Run quickstart.md Q3 and Q4 on the slice-1 build; if Q3 shows a blurred halo at 1280×720, apply research.md R7's fallback (NEAREST on `characters`, feet positions rounded to screen pixels) in src/scenes/TitleScene.ts and src/scenes/GameScene.ts; if Q4 fails, apply research.md R11's fallback (one generated oval texture for shadows); record the DPR 3 screenshot in the PR

**Checkpoint (slice 1 PR)**: CI green, `git diff origin/main -- src/core` empty, Web QA Q1 to Q4.

---

## Phase 4: User Story 2 — hits read at a glance (P1; slice 2)

**Goal**: enemies flash white when hit; the hero turns red and the health bar flashes while hurt.

**Independent Test**: tests/render/characterView.test.ts tint cases; quickstart.md Q5.

- [x] T014 [US2] In src/render/characterView.ts track `DrawnCharacter.lastHealth` and `DrawnCharacter.lastDrop` in `applyTick` (a drop only when health is lower than at the previous applied tick) and add `tintOf(drawn, tick, isHero)` returning null, `hit` (enemy, age < 6) or `hurt` with its strength (hero, full for ages 0–11, fading 12–23) and `barFlash(drawn, tick)` (age < 12) (research.md R4)
- [x] T015 [P] [US2] Add tint tests to tests/render/characterView.test.ts: enemy `hit` for exactly 6 ticks after its last drop and renewed by a new drop; hero `hurt` without a gap while health drops every tick, full for 12 ticks then fading, null at age 24; bar flash for 12 ticks; regeneration (health rising) never flashes; nothing changes while the tick stands still (spec US2 scenarios 1 and 2, edge cases)
- [x] T016 [US2] Add `applyTint(image, tint)` to src/render/visuals.ts: FILL with `TINTS.hit`; FILL with `TINTS.hurt` while full; MULTIPLY with the colour interpolated from `TINTS.hurt` to white while fading; `clearTint()` and MULTIPLY for null (research.md R5)
- [x] T017 [US2] In src/scenes/GameScene.ts apply the tint to every character image each frame from `tintOf`, and draw the health bar fill in `UI_COLORS.healthBarFlash` while `barFlash` holds for the local hero
- [x] T018 [US2] Report `tint` per character and `healthBarFlash` in GameScene's `drawnFrame()` (src/scenes/GameScene.ts) per contracts/debug-api.md; extend tests/debug/api.test.ts if the shape helper changed
- [x] T019 [US2] Run quickstart.md Q5 and the smoke check on the slice-2 build

**Checkpoint (slice 2 PR)**: CI green, `src/core` untouched, Web QA Q5.

---

## Phase 5: User Story 3 — the art everywhere a hero or item shows (P2; slice 3)

**Goal**: idle heroes on the select and pause screen; pixel art icons on offer cards and HUD slots; layouts still fit.

**Independent Test**: tests/ui layout tests; quickstart.md Q6, Q7.

- [x] T020 [US3] Turn the 20 `icon.*` keys of src/assets/manifest.ts into sprites of `icons` (`still: 'icon/<item>'`, `frameSize: 32`); update the icon pins in tests/render/{hopwire,skimmer,stamper,emberstep,swath}.test.ts to pin the icon frame instead of size 24 and colour (SC-006); extend tests/assets/manifest.test.ts to cover the icon frames (research.md R1)
- [x] T021 [US3] Add `addIcon(scene, key)` and the `ItemIcon` helper (an icon image and a `slot.empty` rectangle at one place, `show(key)` showing one of them) to src/render/visuals.ts (research.md R2)
- [x] T022 [P] [US3] In src/ui/hudLayout.ts set `SLOT_ICON` 32, `SLOT_PITCH_X` 40, `SLOT_PITCH_Y` 52 (label box as wide as the pitch); update tests/ui/hudLayout.test.ts: slots inside the screen and clear of the timer and pause button at 1280×720, 390×844 and 844×390 (research.md R9)
- [x] T023 [P] [US3] Add `offerCardParts(rect)` to src/ui/offerLayout.ts (icon 32 px at the inner top-left, name at x + 40, level at x + 40 and y + 26, description at y + 50) with tests in tests/ui/offerLayout.test.ts: parts inside each card and not overlapping at the three sizes (research.md R9)
- [x] T024 [US3] Use `ItemIcon` for the HUD slots and hide the slots while an offer is shown, as under the pause screen, in src/scenes/GameScene.ts; use `addIcon` and `offerCardParts` for the offer card icons in src/scenes/OfferPanel.ts (research.md R9)
- [x] T025 [US3] In src/scenes/TitleScene.ts replace each card's spinning square with `addCharacter` centred in the card's 57 px box at scale 1 on whole pixels, playing idle from scene time; remove the spin tween; implement TitleScene's `drawnFrame()` characters (`id: null`) (research.md R8)
- [x] T026 [US3] Add the `icons` list (offer `card` icons and shown `slot` icons, size 32) to GameScene's `drawnFrame()` in src/scenes/GameScene.ts per contracts/debug-api.md
- [x] T027 [US3] Run quickstart.md Q6 and Q7 (select, offer, HUD and pause at the Web QA sizes) on the slice-3 build

**Checkpoint**: select, offer, HUD and pause layouts fit; icons drawn at 32 px.

---

## Phase 6: Polish and docs (slice 3)

- [x] T028 Take `docs/images/title-card.png` from a run with the art (the three heroes among Cubes, Chips and Slabs) and update README.md per FR-008: title image and alt text, the Heroes table's Look column, the enemy descriptions in How to play (Slab a magenta monolith), the "simple blocks / geometric shapes for now" sentences (intro, Heroes, Architecture manifest line) saying heroes, enemies and item icons are art and weapons, bolts, gems and effects are shapes; move the feature from Next to Done in the Roadmap
- [x] T029 [P] Add `drawn()` and `specs/013-pixel-art/contracts/debug-api.md` to the Debug and test mode section of CLAUDE.md, and update the manifest line in its Architecture section (visual key → flat shape or sprite)
- [x] T030 Run quickstart.md Q4 again with the icons in, Q8 (snapshot keys against specs 001 to 012's contracts, README) and the smoke check; confirm `git diff origin/main -- src/core` is empty across the feature

---

## Dependencies and Execution Order

- Phase 1 blocks everything; phases 1 to 3 ship together (slice 1).
- Phase 4 (slice 2) depends on slice 1 (`characterView`, character images, `drawn()`).
- Phases 5 and 6 (slice 3) depend on slice 1 (manifest union, atlas loading, `drawn()`, layers); they touch `GameScene.ts` and `characterView` users as slice 2 does, so they follow slice 2.
- Within a phase: manifest and pure rules → tests → scene wiring → `drawn()` → Web QA.

### Parallel opportunities

- Phase 1: T002 alongside T003 to T005 once T001 is in.
- Phase 2: T007 alongside T008 to T011 once T006 is in.
- Phase 4: T015 alongside T016 once T014 is in.
- Phase 5: T022 and T023 alongside T020 and T021.
- Phase 6: T029 alongside T028.

## Implementation Strategy

- MVP: slice 1 (characters drawn, animated, facing, y-sorted, crisp; `drawn()`).
- Then hit feedback (slice 2), then select, pause, icons and docs (slice 3). Each slice keeps CI green and `src/core` untouched.
- Proportionate rigor: pure rule tests plus one test per acceptance scenario; Web QA once per scenario.

## Slices

| Slice | Tasks | Risk tier | `ui` and Web QA | Depends on |
|---|---|---|---|---|
| 1. Characters | T001–T013 (13) | normal (render and scene code; no core, input or timing change; frame rate checked by Q4) | yes: Q1–Q4 | – |
| 2. Hit feedback | T014–T019 (6) | normal (view rules and tints) | yes: Q5 | Slice 1 |
| 3. Select, pause, icons and docs | T020–T030 (11) | normal (UI layouts and README) | yes: Q4, Q6–Q8 | Slices 1 and 2 |
