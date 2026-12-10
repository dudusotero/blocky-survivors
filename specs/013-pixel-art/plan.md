# Implementation Plan: Pixel art for the heroes, enemies and item icons

**Branch**: `013-pixel-art-plan` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/013-pixel-art/spec.md` (GitHub issue #76), building on the atlases of PR #75 and PR #79 and on specs 007, 009, 010 and 012

## Summary

The six characters (Dash, Brick, Orbit, Cube, Chip, Slab) and the 20 item icons are drawn with the PixelLab art already on `main`, through the same visual keys. The manifest's `Visual` becomes `ShapeVisual | SpriteVisual`; the render layer draws sprites as Phaser `Image`s whose frame, facing and tint come from pure, unit-tested view rules driven by run ticks (walk and idle, facing with a dead zone for enemies, hit and hurt flashes, health bar flash). Characters are y-sorted in their own layer between a ground layer and an air layer, each on a small oval shadow. The select and the pause screen show the heroes idling; offer cards and HUD slots show the 32 px icons. A debug-only `drawn()` lets Web QA read what is drawn. No file in `src/core/` changes.

## Technical Context

**Language/Version**: TypeScript 6.0 (strict)

**Primary Dependencies**: Phaser 4.2, Vite 8, Vitest 5; no new dependencies

**Storage**: N/A

**Testing**: Vitest for the pure view rules (`tests/render/characterView.test.ts`), the manifest against the atlas JSON, the select/offer/HUD layouts at the Web QA sizes, and `drawn()` shape; Web QA per [quickstart.md](./quickstart.md)

**Target Platform**: as spec 001 (desktop browsers, Chrome on Android, Safari on iOS)

**Project Type**: static single-page browser game

**Performance Goals**: spec 012's SC-005 (median frame ≤ 18 ms, none > 50 ms at 4× CPU throttling, 100 enemies); per frame one image, one shadow and one memory entry per living character, all characters from one texture

**Constraints**: no change under `src/core/`, to `snapshot()` or the state hash; scenes name visual keys only; frames, tints and rates in run ticks; strings in `src/ui/text.ts` (none added)

**Scale/Scope**: `src/assets/manifest.ts`, `src/render/visuals.ts`, new `src/render/characterView.ts`, `src/scenes/{GameScene,TitleScene,OfferPanel}.ts`, `src/ui/{hudLayout,offerLayout,selectLayout}.ts`, `src/debug/api.ts`, `src/main.ts`, tests, README.md, CLAUDE.md (debug API line)

## Key Decisions

Details and alternatives in [research.md](./research.md), data in [data-model.md](./data-model.md), test mode in [contracts/debug-api.md](./contracts/debug-api.md).

1. **Manifest** (R1): `ShapeVisual` gains `kind: 'rect' | 'ellipse'` and `height`; `SpriteVisual` names texture, still frame, frame size, anchor, walk and idle frames and shadow width; a unit test checks every frame name against the atlas JSON.
2. **Images, not `anims`** (R2): frames set with `setFrame` from pure rules; `ItemIcon` switches a slot between the empty shape and an icon image.
3. **One anchor per character** (R3): origin from each character's `idle/0` (centre and feet row), used for every frame; feet on the square's bottom edge.
4. **View rules** (R4): `src/render/characterView.ts`, applied once per run tick: walk/idle, start frame `id mod count`, rates (idle 5, walk `clamp(dist × 4, 6, 14)`), hero facing from `x − px`, enemy facing toward the nearest living hero with a 4-unit dead zone, `hit` 6 ticks, `hurt` 24 ticks (12 full, 12 fading), health bar flash 12 ticks. The pause-screen hero idles on real time.
5. **Tints** (R5): enemy FILL white; hero FILL red then a MULTIPLY fade to white.
6. **Layers** (R6): ground (grid, ember tiles, gems, Pulse, Stamper shadows, character shadows) → characters (depth = feet y, ties by id) → air (bolts, tethers, links, Stamper blocks and flashes, Skimmer tiles, Swath bars, Tagalong, satellites).
7. **Crispness** (R7): `characters` with per-texture smooth pixel art, `icons` NEAREST; canvas stays at CSS size; one DPR 3 screenshot as evidence.
8. **Select** (R8): `HERO_SWEEP` pinned at 57; no spin; idle from scene time.
9. **Icons** (R9): HUD slots 32 px at a 40 × 52 pitch; offer card icon 32 px with name and level beside it; HUD slots hidden while an offer is shown.
10. **`drawn()`** (R10): fifth getter of `installDebugApi`, from the top scene's objects and view memory.
11. **Atlas loading** (R12): once in `TitleScene.preload()`, URLs through Vite.

### Spec review notes (PR #87)

The Code Reviewer's non-blocking notes on [PR #87](https://github.com/dudusotero/blocky-survivors/pull/87#pullrequestreview-6269424042), each verified against `main` (2b3b5cd) and resolved:

1. **Draw layers of weapon shapes**: confirmed (`GameScene.ts:416-466` creates bolts, tethers, links, Stamper and Skimmer objects between enemies and heroes). R6 puts floor-like objects in a ground layer and weapon objects in an air layer around the y-sorted characters; "no enemy hides a hero" and "a Slab never hides a Cube or a Chip" are replaced by FR-003's y-sort, with the hurt tint and bar flash keeping hits readable.
2. **Drawn bodies narrower than collision squares**: confirmed by measuring `characters.png` (idle Dash 18 for 24, Cube 19 for 24, Chip 18 for 20). Accepted and recorded in R3 so Web QA does not report it.
3. **One fixed feet anchor**: confirmed (feet row and centre vary per frame). R3 fixes one origin per character from `idle/0`.
4. **DPR 3 crispness screenshot**: confirmed (`src/main.ts` sizes the canvas at CSS size). R7 and quickstart Q3 add one 390×844 screenshot at `deviceScaleFactor: 3` as evidence; rendering at device resolution is Later.
5. **`HERO_SWEEP` and Rectangle-only visuals**: confirmed (`selectLayout.ts:28-34`, `visuals.ts:15-22`). R8 pins `HERO_SWEEP` at 57; R1 and R2 add the ellipse shape, sprite images and `ItemIcon`.
6. **Offer cards over HUD slots at 844×390**: confirmed (first card y 125, slots y 72 to 154, both from x 16). In scope (R9): slots are hidden while an offer is shown.
7. **`#76` has no `Depends on #45`**: moot, #45 is merged; the manifest has the 20 icon keys.
8. **Hero `tint` during the fade**: `'hurt'` through all 24 ticks, null after (R4, contract).
9. **Animation rates advance with run time**: frames advance per run tick (R2, R4), so they hold while the run does not advance.

### Spec wording fixes in this branch (from `/speckit-analyze`)

- FR-003: "gems, bolts and weapon shapes keep their places relative to the characters as today" contradicted the code once heroes and enemies share one y-sorted order (`GameScene.ts:416-466` draws weapon shapes between enemies and heroes); it now says floor effects go under every character and weapon shapes over every character (R6, review note 1).
- Clarification 3: Chip walks at 13.2 fps, not 12, since #45 raised `CHIP_SPEED` to 3.3 (`src/core/balance.ts`).

### Recent change on main

Feature #45 raised `CHIP_SPEED` from 3 to 3.3 and re-picked `BAND_SEEDS`. Chip's walk rate becomes `clamp(3.3 × 4, 6, 14) = 13.2` fps (the spec's 12 was from the old speed); SC-002's "Chips faster than Slabs" holds. This feature changes no core number, so balance and band seeds are untouched (no `pnpm balance` table needed in the PRs).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. Simplicity | PASS | No new screen, option or dependency; art replaces shapes through existing keys. |
| II. Original content | PASS | Art is the owner-approved original PixelLab cast, credited in `CREDITS.md` (PR #75, #79); this feature adds no art. |
| III. Deterministic core | PASS | No file in `src/core/` changes; view rules read state only; `snapshot()` and hash unchanged; `drawn()` is a debug reader outside the state. |
| IV. Spec-driven factory | PASS | Issue #76, spec merged (#87); plan, tasks and slices follow; no deploy change. |
| V. Proof of Done | PASS | Unit tests for the view rules and layouts; every slice is `ui` with Web QA per quickstart.md. |
| VI. Proportionate rigor | PASS | One test per acceptance scenario plus the pure rules; QA once per scenario; DPR and 64 px icons left Later. |
| VII. Desktop and touch | PASS | No input change; layouts re-checked at phone sizes in both orientations; per-frame work bounded by the enemy cap; SC-005 measured at 390×844. |

Post-design re-check (after data-model and contracts): PASS. Complexity Tracking: nothing to justify.

## Project Structure

### Documentation (this feature)

```text
specs/013-pixel-art/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1 (local checks and Web QA guide)
├── contracts/
│   └── debug-api.md     # drawn()
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
src/assets/manifest.ts        # ShapeVisual | SpriteVisual, sprite keys, shadow, TINTS, healthBarFlash
src/assets/sprites/           # atlases (unchanged)
src/render/visuals.ts         # addVisual by kind, addCharacter, addIcon, ItemIcon
src/render/characterView.ts   # NEW: pure animation, facing, tint rules and memory
src/scenes/GameScene.ts       # layers, character images and shadows, tints, health bar flash, slots, drawnFrame()
src/scenes/TitleScene.ts      # atlas preload, idle heroes, drawnFrame()
src/scenes/OfferPanel.ts      # 32 px icons, card parts
src/ui/hudLayout.ts, offerLayout.ts, selectLayout.ts
src/debug/api.ts, src/main.ts # drawn()
tests/render, tests/ui, tests/debug, tests/core/balance.test.ts (visual size pin)
README.md, docs/images/title-card.png, CLAUDE.md
```

**Structure Decision**: single project as in earlier features; the new view rules get their own pure module so `GameScene.ts` grows only by wiring.

## Slices

Suggested split; tasks.md gives the task IDs and dependencies. Every slice is visible to the player and carries the `ui` label.

| Slice | Content | Web QA |
|---|---|---|
| 1. Characters | Manifest union, atlas loading, character images with anchors, walk/idle, facing, layers, shadows, crispness, `drawn()` characters (US1, US4) | Q1 to Q4 |
| 2. Hit feedback | Health-drop memory, enemy `hit`, hero `hurt` with fade, health bar flash, `drawn()` tints (US2) | Q5 |
| 3. Select, pause and icons | Select idle heroes, pause-screen idle, icon sprites in HUD and offer cards, slot pitch, slots hidden under offers, `drawn()` icons, README and Roadmap (US3, FR-008) | Q4, Q6 to Q8 |

## Verification

- Unit: view rules (SC-003's pinned durations, facing, start frames), manifest against atlas JSON, layouts at the Web QA sizes (SC-004), `drawn()` shape.
- CI: lint, typecheck, test, build; `git diff origin/main -- src/core` empty.
- Web QA: [quickstart.md](./quickstart.md) Q1 to Q8.

## Later

- Rendering at the device pixel ratio on phones (sharper art and text at DPR 2 to 3; changes every layout and touch rectangle).
- 64 px icons on offer cards (FR-005 allows 32 px everywhere).
- Everything under the spec's Later heading.

## Complexity Tracking

None.
