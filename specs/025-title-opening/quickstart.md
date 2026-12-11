# Quickstart: verify the opening

## Setup

```powershell
pnpm install
pnpm lint; pnpm typecheck; pnpm test; pnpm build
pnpm preview   # http://localhost:4173
```

Playwright, Chromium, one browser context per check. `S()` is `window.__blocky.snapshot()`, `D()` is `window.__blocky.drawn()`. Base URL `http://localhost:4173/?debug=1&opening=1` unless a check says otherwise. Each check runs once; record the console and fail on any error.

## Unit tests (CI)

`pnpm test` covers SC-001 and US1 AS1: the shot list (ten shots in order, contiguous from 0, nine inner cuts within 1 ms of `0.3 + 0.4 k` on bar downbeats, every hit on a beat or 17.3, 12 lightning strikes 24.3 to 28.7, total 29.124) and the layout at 1280×720, 390×844 and 844×390 (every rect inside the screen, whole scales on both axes), plus the idle count, the music state, the flag and the snapshot field.

## A. The opening plays (US1, SC-002, SC-004)

A1. At each of 1280×720 (keyboard), 390×844 and 844×390 (touch): load the base URL; `S().opening.playing` is true within 1 s and `S().scene` is `opening`.

A2. Without input, poll `S().opening.time` and screenshot as soon as it reaches each of 4.7, 6.3, 7.9, 9.5, 11.1, 12.7, 15.9, 19.1, 23.9 and 27 (each shot's last beat, research.md R13). At each: the shot's content fills the screen and nothing it means to show is cut off; Streak and Glyph are visible at 23.9; the prompt "Tap or press a key to play" at 27; `D().characters.length ≤ 40`; for every entry, width ÷ frame width and height ÷ frame height (Streak 96×64, Glyph 72×96, others from their manifest `frameSize`) are the same whole number.

A3. Leave it to its end: `S().opening.playing` turns false 29.1 to 29.6 s after it started, `S().scene` is `title`, `S().select.highlight` is the one before, and the hint is unchanged.

A4. With no input, `S().opening.playing` turns true again 14.5 to 16 s after A3's end.

A5. Resize during a shot (1280×720 → 844×390 at `time` ≈ 10): the rest of the shot is laid out from the new size (screenshot at 11.1 shows Orbit's panel and card inside the screen).

## B. One input takes the player back (US2, SC-003, SC-004)

B1. 1280×720: during the opening press Enter; within 0.2 s `S().opening.playing` is false, `S().select.highlight` unchanged, `S().run` null, `S().sound.muted` unchanged. Press Enter again: a run starts with the highlighted hero.

B2. 1280×720, new context: press Right during the first opening (it only ends the opening; the highlight does not move); wait for the next opening and press M: same checks as B1, with `S().sound.muted` unchanged.

B3. 390×844 touch: during the opening tap where a hero card is on the select: the select is back, `S().run` null, highlight unchanged. Tap a card: that hero's run starts.

B4. After a skip, with no input, `S().opening.playing` turns true 14.5 to 16 s later; with the mouse moving every 2 s it does not within 20 s; with Options open (O) for 20 s it does not, and after Back it does 14.5 to 16 s later.

B5. 1280×720: during the opening bring another tab to the front for 2 s, then back: `S().opening.playing` false, `S().opening.music` `off`, `S().scene` `title`.

B6. `http://localhost:4173/?debug=1` alone: 20 s on the select never start the opening.

## C. The theme (US3, SC-005)

C1. Base URL, Chromium: the first opening has `S().opening.music` `silent`, and no sound prompt shows.

C2. Press a key to end it; at the next opening (15 s later) `music` is `playing`. Press a key: `music` is `fading`, then `off` within 0.6 s.

C3. With Reduce effects on (Options, then Back), read `S().effects.started.flash` and `.shake`, play a whole opening: both unchanged. With it off: both rise.

## D. Bounded and view only (SC-006)

D1. `git diff --stat origin/main -- src/core` is empty; determinism and state hash tests pass unchanged.

D2. Before and after A3 plus a skip, `localStorage` holds only the keys it held before (`blocky-survivors.best`, `.sound`, `.effects` as present).

D3. 390×844 with 4× CPU throttling: spec 012's frame-interval measure over a whole opening: median ≤ 18 ms, none above 50 ms.
