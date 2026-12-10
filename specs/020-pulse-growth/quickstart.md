# Quickstart: validating the Pulse growth moment

## CI (every slice)

```sh
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

- `tests/render/effects/growth.test.ts`: the start rule and the engine path (SC-001, US2 scenario 2).
- Existing `tests/core/` state hash and determinism tests and `tests/render/effects/engine.test.ts` pass unchanged (SC-005).
- `git diff --stat origin/main -- src/core` is empty (SC-005).

## Web QA

Build with `pnpm build`, serve with `pnpm preview`, Playwright as in the repo guide. Pick Brick on the character select. Choose a seed with `?debug=1&seed=<n>` on which a standing Brick reaches an offer with a Wide Grid card (the spec review found seeds 3, 6, 8, 10 and 12 on 58153f2; check `snapshot().run.players[0].offer`, step on with a non-area card if needed).

Counting ticks (research.md R8): an offer reached with `step()` is shown paused; the first key or tap only resumes, and after the choice the run plays in real time. Call `pause()` right after the choice, read `snapshot().run.tick` as the choice's tick `c`, and step to the target tick counted from `c`. The phase windows (copy ages 0 to 17, edge 18 to 47) absorb a few ticks of slip.

### Q1. Wide Grid pick (US1 scenario 1, SC-002), 1280×720 keyboard and 390×844 touch

1. Step to an offer holding Wide Grid; screenshot; note the Pulse entry's `half` in `run.players[0].weapons`, `effects.started.pulseGrowth` and `effects.started.flash`.
2. Choose Wide Grid (keys 1 to 3 or Enter; a tap), then `pause()`.
3. Expect: `half` rose; `pulseGrowth` +1; `flash` +1 exactly (the level-up beam's; the moment adds none).
4. Step to `c + 9`: screenshot shows a bright copy at the area's edge, brighter than the faint glow. Step to `c + 30`: the brighter edge. Step to `c + 60`: the normal faint glow.
5. Later offer: choose a Pulse level 2, 4 or 6 card when offered, otherwise any card other than Wide Grid (US1 scenario 2): `pulseGrowth` unchanged.
6. No console error; each of `effects.peak` at or under `effects.caps`.

### Q2. Reduce effects (SC-003), 1280×720

Turn Reduce effects on in Options, then repeat Q1 steps 1 to 3 (`pulseGrowth` +1, `flash` unchanged) and step to `c + 9`: the brighter edge without the expanding copy.

### Q3. Plateshock (US2 scenario 1, SC-004), 390×844 touch

`?debug=1&seed=<n>&build=plateshock:1,wideGrid:1`: `pulseGrowth` does not rise when the run starts (step a few ticks). Step to an offer holding the Wide Grid level card, tap it, `pause()`: `pulseGrowth` +1; at `c + 9` the screenshot shows the copy with Plateshock's double plated edge.

### Q4. README (FR-006, last slice)

`README.md` names Pulse's growth moment in the effects description, and its Roadmap lists #128 under Done, not Next.
