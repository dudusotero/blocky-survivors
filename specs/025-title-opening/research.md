# Research: An animated opening on the title screen

Facts from `main` at 63d6240 (after spec 024 merged). No item was left as NEEDS CLARIFICATION.

## R0. Spec 024's keys are on main

- **Finding**: `src/assets/manifest.ts` defines `boss.streak` (`bossStill('streak', 96, 64, …, { rotate: true })`) and `boss.glyph` (`bossStill('glyph', 72, 96, …, { shadow: 40, float: true })`); `BOSS_NAMES` in `src/ui/text.ts` holds STREAK and GLYPH and `bossBanner(name)` builds the "BOSS · NAME" line.
- **Decision**: FR-004's fallback (adding the keys) is not needed; the opening uses the keys and `bossName(kind)` / `bossBanner` as they are.

## R1. The opening is its own scene over the paused select

- **Decision**: `OpeningScene` (key `opening`), added to the scene list after `TitleScene` and before `OptionsScene`. To start, the select calls `this.scene.pause()`, `this.scene.launch('opening')` and `this.scene.bringToTop('opening')`. To end, the opening calls `this.scene.stop()` and `this.scene.resume('title', { closedAt })` with the `OptionsClosedData` shape the select already handles.
- **Rationale**: a paused Phaser scene gets no input events and no `update`, so the select's global `POINTER_DOWN` handler (`TitleScene.ts`, it moves the highlight to the tapped card) and its key handler cannot act during the opening, and its idle count stops. Resume keeps the scene's objects and fields: `init` (which resets the highlight) and `create` (which clears the co-op notice) do not run again. This is the Options pattern already proven on the select. `snapshot().select` is already null when `title` is not on top (`src/debug/api.ts`), as FR-008 wants.
- **Alternatives**: drawing the opening inside `TitleScene` with a guard flag on every handler (more state in a 440-line scene, easy to miss a handler); `scene.sleep` (also stops input, but `RESUME` is what the select's existing reset hangs on); restarting the select (loses the highlight and notice, against FR-002).

## R2. Swallowing the ending input

- **Decision**: the opening ends on its first `ANY_KEY_DOWN` (not a repeat) or `POINTER_DOWN`, setting `closedAt = performance.now()`. The select's existing `onResume` raises `ignoreKeysBefore` to `closedAt` and clears `press`, `optionsPress`; it also clears `friendPress` (today it does not). The select's `POINTER_DOWN` handler gains `if (pointer.downTime < ignoreKeysBefore) return;` (Phaser sets `downTime` to the DOM event's `timeStamp`, the same clock as `performance.now()`).
- **Rationale**: `closedAt` is later than the ending event's `timeStamp`, so if Phaser hands the same queued key or pointer event to the resumed select in the same frame, it is dropped; auto-repeats are already dropped (`event.repeat`); the key's release and the pointer's release do nothing on the select without a matching press. The guard also holds for a tap that closes Options, which never reached the select anyway, so Options behaviour does not change.
- **Alternatives**: delaying the resume by a frame (still leaves Phaser's key queue; the timestamp guard is simpler and exact).

## R3. M while the opening plays

- **Decision**: `src/main.ts` creates `const openingStatus = { playing: false }`, passed to `OpeningScene`, which sets it true at create and false when it ends. The page's `window` M listener returns before `toggleMute()` while `openingStatus.playing`.
- **Rationale**: the M listener is registered before Phaser boots, so it fires before Phaser's keyboard listener; at that moment the opening is still playing. The opening then ends on the same key like any other. Audio unlock (capture listeners) still runs, so a later opening can play the theme.

## R4. The idle count

- **Decision**: `src/ui/openingIdle.ts` exports `IDLE_MS = 15000` and pure helpers: `createIdle()`, `restartIdle(idle)`, `advanceIdle(idle, deltaMs)` returning whether the opening is due. The select advances it in `update(time, delta)`, restarts it in `create`, on `RESUME`, on `ANY_KEY_DOWN` (any key, also those it ignores), `POINTER_DOWN`, `POINTER_MOVE`, and on the game's `VISIBLE` event. It never fires in test mode without `opening=1`, and only once the select is created (after its atlases loaded, `preload`). With `?debug=1&opening=1` the first `create` of the page load starts the opening at once (a module-level flag in the scene keeps it to once).
- **Rationale**: deltas stop while the select is paused (Options, opening) and Phaser stops its loop on a hidden page, so neither counts; restarting on resume and on visible gives "from 15 s again". Not starting while a room link is joined follows from `create` returning early to `RoomScene`.
- **Alternatives**: a Phaser `TimerEvent` (needs to be recreated on every input; the pure count is easier to test).

## R5. Shot list and beat grid

- **Decision**: `src/render/opening/shots.ts` exports `BEAT_ORIGIN = 0.3`, `BEAT = 0.4`, `beat(k)`, `OPENING_LENGTH = 29.124`, `ACCENT_BRACE = 17.3` and `SHOTS`, ten frozen records `{ name, start, end, hits }` in FR-003's order with cuts at beats k = 12, 16, 20, 24, 28, 32, 40, 48, 60 (5.1, 6.7, 8.3, 9.9, 11.5, 13.1, 16.3, 19.5, 24.3). Hits: horde `rush` 0.3; burst `flash` 6.7 (at the cut, the burst's peak); dash, brick, orbit `panel` on the shot's first beat and `card` on its third (7.5, 9.1, 10.7); trio `panel` 11.5, 11.9, 12.3; chase `bolt` on every beat 13.1 to 15.9 (eight); clear `brace` 17.3 and `wave` 17.9; bosses `reveal` 19.5 (Anvil), 21.5 (Streak), 22.7 (Glyph); logo `slam` 24.3, `lightning` on the 12 beats 24.3 to 28.7, `prompt` 25.9. `shotAt(t)` returns the shot playing at time t.
- **Rationale**: plain data the unit test pins (SC-001); all values are beat-exact except the brace accent, which FR-003 allows.

## R6. Poses are functions of time; resize re-lays

- **Decision**: `src/render/opening/poses.ts` turns (shot, time, layout) into plain poses (each character's key, frame, x, y, scale, flip, alpha; each shape's rectangle or polyline and alpha). `draw.ts` creates a shot's fixed set of Phaser objects at its cut and applies its pose every frame; at the next cut it destroys them. On `Scale.Events.RESIZE` the scene recomputes the layout and the next pose uses it, so the rest of the shot is laid out from the new size.
- **Rationale**: one code path for the theme clock and the scene clock; no tweens to restart on resize or to drift from the music; the per-frame work is the fixed set of objects of one shot.
- **Alternatives**: Phaser tweens per shot (drift from the audio clock and must be rebuilt on resize).

## R7. Whole-number scales and non-square frames

- **Decision**: `src/ui/openingLayout.ts` exports `openingLayout(width, height)` with, per shot, the scale of each character group and the rectangles of panels, cards, banners, logo and prompt. A scale is `wholeScale(artW, artH, boxW, boxH) = max(1, floor(min(boxW / artW, boxH / artH)))`, applied to both axes, where `artW = frameSize` and `artH = frameHeight ?? frameSize`. "Seen from below": each boss rises from below the bottom edge to a low placement filling about 60 % of the screen's height at that uniform scale, never skewed or stretched. Streak is drawn at angle 0 and Glyph without its float bob, so `drawn().characters` reports width = frame width × s and height = frame height × s.
- **Rationale**: crisp pixel art (FR-004) and the review note on `frameSize`; the layout tests check every box lies inside the screen at the three sizes (SC-001).

## R8. Theme playback and the opening clock

- **Decision**: the manifest exports `OPENING_THEME` (the `?url` import of `src/assets/audio/opening-theme.mp3`). `src/audio/theme.ts` fetches it once (`loadTheme`), called by the select's first `create` after its layout; the bytes are decoded with `decodeAudioData` the first time the player has a context (at the next opening start or right after unlock). The player gains `decode(bytes)`, `startTheme(buffer, onEnded)`, `fadeTheme(seconds)`, `themeState()` and `running()`. `Sound.startTheme(onEnded)` wraps them and returns the start time on the audio clock, or null at output level 0, before the first input, without Web Audio or without a decoded buffer; `Sound.now()` and `Sound.running()` expose the audio clock. While started, the opening time is `openingTime(startAt, Sound.now(), clock, playing, running)` = `context.currentTime − startAt` and `music` is `playing`; otherwise the scene clock (sum of frame deltas) and `silent`. A context that stops running mid-opening without a hidden page (a phone call on iOS) stops the theme and the opening goes on `silent` on the scene clock. A run that starts while the theme still fades stops it at once. On a skip, the theme's own gain ramps to silence over 0.5 s, then the source stops: `fading`, then `off`. At the natural end the theme has ended by itself: `off`.
- **Rationale**: through the master gain, Options volume and mute apply (FR-005), including a change mid-opening; following `sound.play`'s rule of not starting at level 0 matches the review note; the audio clock is the only clock on the beat.
- **Alternatives**: `HTMLAudioElement` (outside the master gain, coarse position); Phaser's sound manager (disabled, `noAudio: true`).

## R9. Hidden page silences the theme

- **Decision**: `player.stopAll()` stops the theme source too, so the existing `HIDDEN → sound.stopAll()` in `src/main.ts` covers it; `music` becomes `off`.

## R10. Effects and Reduce effects

- **Decision**: the opening scene receives the page's `Effects`. A flash is a full-screen white rectangle with `ADD` blending fading over 0.15 s; the logo's shake is `cameras.main.shake(250, 0.008)`. Under `effects.reduce()` neither is created nor counted; otherwise each counts once in `effects.started.flash` or `effects.started.shake`. The CRT look (scanlines every 3 px, darkened corners) is not a flash and stays.

## R11. Hidden page ends the opening

- **Decision**: `OpeningScene` listens once to `game.events` `HIDDEN` and ends as on a skip (without a fade, since `stopAll` already stopped the theme); the listener is removed on shutdown. The select restarts its count on `VISIBLE`.

## R12. Test mode

- **Decision**: `UrlFlags.opening` (`debug && opening === '1'`); `snapshot().opening` from `OpeningStatus` and the scene (contract); `drawn()` returns `openingScene.drawnFrame()` while `opening` is on top.

## R13. Screenshot times for Web QA

- **Decision**: each shot on its last beat, 0.4 s before its end: 4.7, 6.3, 7.9, 9.5, 11.1, 12.7, 15.9, 19.1, 23.9, plus 27 for the prompt. At these times Streak and Glyph are up, the clear's wave has fired and the panels and cards have landed.

## R14. Spec wording carried with this plan

- US1 AS2 "When each shot starts" → "on each shot's last beat"; FR-003 cut wording (nine cuts between shots on bar downbeats; starts at 0, ends at 29.124); SC-001 "every cut between two shots"; SC-002 screenshot times and per-axis multiples; SC-003 names `?debug=1&opening=1`; FR-007 folder list with `src/main.ts`, `src/debug/` and the manifest, and a resize re-lays the current shot; FR-008 `silent` also when muted or at volume 0; the 40-character assumption "reads as a horde". Wording only, no requirement changes.
