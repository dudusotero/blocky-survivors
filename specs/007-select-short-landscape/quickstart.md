# Quickstart: verifying the hero select on short landscape screens

Web QA plays the production build: `pnpm build`, then `pnpm preview` (http://localhost:4173), Playwright in Chromium, `?debug=1` on every URL. The select's layout is read from `window.__blocky.snapshot().select` ([contracts/debug-api.md](./contracts/debug-api.md)).

**Fit check** (used below): for `s = snapshot().select`, with `W = s.width`, `H = s.height`:

- every rectangle (`title`, `hint`, `options`, each card's `rect` and `content`) has `x ≥ 0`, `y ≥ 0`, `x + width ≤ W`, `y + height ≤ H`;
- no two of `title`, `hint`, `options` and the three card rects overlap;
- each card's `content` lies inside its `rect`;
- the cards are in the order Dash, Brick, Orbit from left to right at the same y;
- `document.documentElement.scrollHeight === innerHeight` and `scrollWidth === innerWidth`;
- a screenshot shows every card's name, weapon line and passive line in full, the hint in full and the Options button.

## 1. Touch, short landscape (User Story 1, SC-001)

At 640×250, 568×320, 640×280, 667×375 and 844×390, touch enabled (`hasTouch: true`, `isMobile: true`):

1. Open `/?debug=1`; `snapshot().scene` is `title`; run the fit check and take a screenshot. The Options button is in the top-right corner (`options.y` ≤ 16 + 1 and `options.x + options.width` ≥ W − 16 − 1) at 640×250, 568×320 and 640×280, and the title lies left of it.
2. For each hero (one page load each): tap the centre of its card; `snapshot().scene` becomes `game` and `run.players[0].hero` is that hero.
3. Fresh load: tap the centre of `options`; `snapshot().scene` is `options`.

## 2. Keyboard, short window (User Story 2, SC-002)

At 640×250 and 568×320 without touch:

1. Open the select; `select.highlight` is `dash`. Press Right (or D) twice: `brick`, then `orbit`; Left (or A) twice: back to `dash`. Screenshot with Orbit highlighted: the highlight border is fully visible.
2. Move to Brick and press Enter: `scene` is `game` with hero `brick`.
3. Fresh load: press O: `scene` is `options`.

## 3. Rotation (User Story 3, SC-004)

Touch context at 390×844, without reloading:

1. Press Right once (the keyboard also works in a touch context): `highlight` is `brick`.
2. Resize to 844×390, then 640×250, then 390×844. After each resize (wait one animation frame): `scene` is `title`, `highlight` is still `brick`, and the fit check passes at the landscape sizes.
3. Open Options (O), resize to 640×250, close Options (Back): `scene` is `title` and the fit check passes at 640×250.

## 4. No regression (SC-003, feature #14)

1. At 1280×720 with the keyboard: `select` matches the v0.6.0 rule values within 1 px: cards `(204, 290, 280, 140)`, `(500, 290, 280, 140)`, `(796, 290, 280, 140)`; `hint.y` = 446 and the hint centred on x = 640; `options` = `(570, hint.y + hint.height + 16, 140, 56)`; title bottom (`title.y + title.height`) = 274, centred on x = 640. Each hero started with Enter starts a run with it.
2. At 390×844 with touch: cards `(16, 226, 358, 120)`, `(16, 362, 358, 120)`, `(16, 498, 358, 120)`; `hint.y` = 634; `options` = `(125, hint.y + hint.height + 16, 140, 56)`; title bottom 210, centred on x = 195. Tapping each card starts a run with that hero.
3. At 375×548 (short portrait, feature #14): the fit check passes, the Options button is in the top-right corner and the title lies left of it.
4. Screenshots at 1280×720 and 390×844 compared by eye with the same sizes on the v0.6.0 build (`git worktree add <dir> v0.6.0`, build and preview on another port): same positions and sizes; the squares spin, so no pixel diff.

## 5. Smoke

Console has no errors or warnings during scenarios 1 to 4. `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass.
