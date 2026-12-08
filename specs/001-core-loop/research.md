# Research: Core loop as Dash

No `NEEDS CLARIFICATION` remained in the Technical Context; these are the design decisions behind [plan.md](./plan.md).

## R1. Fixed-timestep loop in Phaser 4

- **Decision**: `GameScene.update(time, delta)` keeps a millisecond accumulator: `acc += min(delta, 250)`; while `acc >= TICK_MS` and fewer than 5 ticks ran this frame, step the core and subtract `TICK_MS` (1000 / 60). If 5 ticks ran, the leftover is dropped (the game slows down instead of spiralling). Entities are drawn at `prev + (cur - prev) * (acc / TICK_MS)`. While paused or game over, the accumulator is reset to 0 and not filled. The helper is a pure function in `src/scenes/fixedStep.ts`.
- **Rationale**: standard fixed-step pattern; frame-rate independent rules; bounded work per frame (constitution VII); clamping `delta` avoids a burst of ticks after the tab was hidden.
- **Alternatives**: Phaser's `fps.target`/`forceSetTimeOut` (ties the rules to the render loop, not exact); stepping by `delta` (non-deterministic).

## R2. Visible area as core constants

- **Decision**: core constants `TARGET_HALF = 300`, `VIEW_MAX_HALF = 720`, `SPAWN_HALF = 760` (world units, squares centred on the hero). `src/render/view.ts` computes `zoom = max(min(w, h) / 600, max(w, h) / 1440)`. Examples: 1280×720 → zoom 1.2, visible ±533 × ±300; 390×844 → zoom 0.65, visible ±300 × ±649; 844×390 the same rotated.
- **Rationale**: the core never sees the screen; one rule makes Cubes enter from off-screen on every shape and keeps the target square on screen up to 2.4:1, which covers phones (≈2.17–2.22) and 16:9 / 21:9 monitors (2.33–2.37). Wider screens (32:9) are not normal play; there the target square is slightly cut at the short side.
- **Alternatives**: a fixed 16:9 letterboxed view (wastes a phone screen in portrait); a circle area (needs distance checks only, but spawning on a circle needs trigonometry).

## R3. Targeting and Bolt lifetime (FR-004)

- **Decision**: nearest Cube by squared distance among Cubes whose centre satisfies `|dx| <= TARGET_HALF && |dy| <= TARGET_HALF` from the owner; ties → lowest id. Bolt direction is the normalised vector to the target at fire time (`Math.sqrt`). A Bolt is removed on its first hit (axis-aligned box overlap), when its travelled distance reaches `BOLT_RANGE`, or when its centre leaves its owner's target square.
- **Rationale**: guarantees Bolt kills only on-screen Cubes (review note b) with no screen information in the core; squared distances avoid square roots in the search.
- **Alternatives**: range circle without the square (can reach off-screen in portrait); homing Bolts (spec says straight line).

## R4. Determinism and state hash

- **Decision**: numbers are doubles, updated only with `+ - * /`, `Math.sqrt`, `Math.floor`, `Math.min/max/abs` (all exactly specified by ECMAScript/IEEE 754). `hashState(state)` = FNV-1a 32-bit over the UTF-16 code units of `JSON.stringify(state)`, returned as an unsigned integer. Objects are always created with the same key order (factory functions), arrays are kept in id order.
- **Rationale**: the arithmetic is identical on every engine. `JSON.stringify` prints numbers by ECMAScript's shortest round-trip rule, which leaves the last digit not strictly unique but is implemented alike by V8, JavaScriptCore and SpiderMonkey; the Web QA cross-browser hash check (SC-005) is the real proof. Cheap enough to call on demand (snapshot), not every frame.
- **Alternatives**: fixed-point integers everywhere (more code, no benefit for these operations); hashing a hand-written field walk (more code to keep in sync).

## R5. Balance numbers (original, tuned during implementation)

| Constant | Start value | Note |
|---|---|---|
| `HERO_SPEED` | 2.5 units/tick (150/s) | "fast" |
| `HERO_MAX_HEALTH` | 600 | |
| `HERO_HALF` / `CUBE_HALF` / `BOLT_HALF` | 12 / 12 / 4 | collision boxes, equal to manifest sizes / 2 |
| `CUBE_SPEED` | 1.2 units/tick | raised from the start value 0.8 so a Cube without input reaches the target square within 10 s (SC-001 pin) |
| `CUBE_HEALTH` | 2 | dies in two hits |
| `CUBE_CONTACT_DAMAGE` | 1 per touching Cube per tick | crowds hurt more |
| `CUBE_CAP` | 100 | spec |
| `BOLT_COOLDOWN` | 45 ticks | 0.75 s |
| `BOLT_DAMAGE` | 1 | |
| `BOLT_SPEED` | 8 units/tick | |
| `BOLT_RANGE` | 420 units | |
| Spawn interval | `max(12, 90 - floor(tick / 120))` ticks, first spawn at tick 30 | grows slowly; overwhelms a still hero within 3 minutes |
| `RECYCLE_DISTANCE` | 1400 units | the hero outruns Cubes, so a Cube farther than this from every living hero moves to a fresh spawn point (keeping id and health); beyond the spawn square's corner (~1075) so new Cubes are never recycled at once; keeps FR-003 holding for a hero who runs one way with the cap reached |

Unit tests pin the success criteria (Cubes inside the visible area by 10 s, a kill by 30 s, game over before 3 minutes without input) so tuning cannot silently break them.

## R6. Input quantization

- **Decision**: `InputCommand = { moveX, moveY }` integers in `[-127, 127]`. Keyboard: each axis is `127 * (positive held) - 127 * (negative held)`. Joystick: offset from the touch origin divided by the joystick radius (64 px), scaled by 127, rounded, and clamped so the vector length is at most 127; a dead zone of 8 px gives `0, 0`. The core scales movement by `HERO_SPEED / max(127, sqrt(mx² + my²))`.
- **Rationale**: small plain values, identical on every device, ready to send over the network; same top speed in all directions.

## R7. Pause, visibility and restart

- **Decision**: `GameScene` owns `paused: boolean`. Paused on `document.visibilitychange` to hidden (Phaser `HIDDEN` game event), P/Escape, or the pause button; resumed only by P, Escape, Enter, Space or a tap on the pause button or the paused overlay. Game-over overlay ignores input for 500 ms of real time, then Enter, Space or a tap on Restart creates a fresh run with the same seed source (`?seed` or a new random seed picked in the adapter).
- **Rationale**: spec clarifications; pause is a view concern so the core stays a pure step function.

## R8. Test mode

- **Decision**: with `?debug=1`, runs start paused at tick 0. `pause()`, `resume()` and `step(ticks)` call into the active game session; `step` works only while paused, runs exactly `ticks` core ticks with empty commands (stops early at game over) and returns the new snapshot. `?invulnerable=1` (read only with `?debug=1`) sets `RunConfig.invulnerable`.
- **Rationale**: exact, browser-independent tick count for SC-005 (review note a); reachable Cube cap for SC-006 (review note d).
- **Alternatives**: comparing hashes at `step(3600 - snapshot().tick)` (works, but every check would have to remember it, and paused-at-0 is simpler for all later features).
