# Quickstart: verify the opening first and the title screen

## Setup

```powershell
pnpm install
pnpm lint; pnpm typecheck; pnpm test; pnpm build
pnpm preview   # http://localhost:4173
```

Playwright, Chromium, a new browser context per check. `S()` is `window.__blocky.snapshot()`. Base URL `http://localhost:4173/?debug=1&opening=1` unless a check says otherwise. Each check runs once; record the console and fail on any error.

## Unit tests (CI)

`pnpm test` covers the first screen's table, the held pose, the layout at ten sizes (SC-002), the link press and release, the idle count and the snapshot field.

## A. From page load to a run (US1, SC-001, SC-002)

A1. 1280×720, keyboard: `S().opening.playing` turns true within 5 s while `S().select` stays null. Enter: within 0.2 s `S().titleScreen` is non-null and `S().run` null; screenshot (name and prompt). Enter: within 0.2 s `S().select.highlight` is `dash`, `S().titleScreen` null, `S().run` null. Enter: a run starts with `dash`.

A2. 390×844, touch: tap the place of a hero card (read it from `S().select` in a separate `?debug=1` page) during the opening: `S().titleScreen` non-null, `S().run` null. Tap there again: `S().select.highlight` `dash`, `S().run` null. Tap another hero's card: that hero's run starts.

A3. 1280×720, second page load: M during the opening shows the title screen, M there shows the select, and `S().sound.muted` never changes. M on the select then mutes, as today.

A4. Skip the opening at 1280×720, 390×844 and 844×390 and screenshot the title screen: everything it shows is whole and inside the screen. At one size, resize while it is shown: it is laid out again and stays.

## B. The loop (US2, SC-003, SC-006)

B1. 1280×720, no input: `S().titleScreen` turns non-null 29.1 to 29.6 s after `S().opening.playing` turned true; `S().opening.playing` turns true again 14.5 to 16 s later, with `S().titleScreen` null while it plays.

B2. New context: the first opening has `S().opening.music` `silent`; Enter skips it; the next opening, 14.5 to 16 s later with no input, has `music` `playing`.

B3. On the title screen, move the mouse every 5 s for 20 s: `S().titleScreen` stays non-null and no opening starts.

B4. During an opening bring another tab to the front for 2 s, then back: `S().opening.playing` false, `S().opening.music` `off`, `S().titleScreen` non-null. Playwright keeps every page visible (focus emulation), so `bringToFront` hides nothing: start its Chromium with `--remote-debugging-port` and `--headless=new`, drive the page over plain CDP and switch tabs with `/json/activate/<id>`; check that `document.hidden` turned true.

## C. Every other start (US3, SC-004)

C1. `?debug=1` alone: `S().select` is non-null at load; over 20 s `S().opening.playing` stays false and `S().titleScreen` null.

C2. With `pnpm relay` running and a room created in another context: `?debug=1&opening=1&room=<code>` opens the friend menu (`S().roomScreen` non-null), and `S().opening.playing` never turns true nor `S().titleScreen` non-null.

C3. Base URL: skip to the select, start a run, give up (Escape, Q, then Y once the confirmation has been up for a moment), choose Change hero: 20 s on the select leave `S().opening.playing` false.

## D. The version and the links (US4, SC-005, SC-002)

D1. At 1280×720, 390×844, 844×390 and 360×640: `S().titleScreen.version.text` is `v` + `package.json`'s version; `name`, `prompt`, `version.rect` and both links' `rect` lie inside the screen and none overlaps another; each link's `rect` is at least 44×44; screenshot.

D2. **With the popup blocker on.** Launch with `chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-popup-blocking'] })`; the default headless shell blocks nothing, even without the flag (research.md R7), so a pass there proves nothing. At 1280×720 with a mouse and at 390×844 with touch: a click or tap in each link's `rect` opens one new tab at exactly its address, whose `window.opener` is null, while `S().titleScreen` stays non-null and `S().select` null. Then a click or tap outside the links makes `S().select` non-null with `S().run` null. `context.route('https://github.com/**', …)` may answer the new tabs locally.

D3. At 1280×720, press the mouse on a link and release it elsewhere: no tab opens and the title screen stays.

D4. Screenshot the opening at `S().opening.time` 27: no version or link, and `S().titleScreen` is null.

## E. View only (SC-006)

E1. Reduce effects on (Options on the select, saved; then reload the base URL): a whole opening and 5 s on the title screen leave `S().effects.started.flash` and `.shake` unchanged.

E2. `git diff --stat <the commit before this feature> -- src/core` is empty; after an opening, the title screen and the select, `localStorage` holds only the keys it held before.

Not verifiable here: a real phone's Safari opening the links (Playwright's WebKit never blocks a tab). It rests on the HTML standard's activating events (research.md R7); the owner can confirm it on the PR preview, and it gates nothing.
