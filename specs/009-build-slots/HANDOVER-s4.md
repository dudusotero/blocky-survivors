# Slice 4 handover (not to be merged)

Delete this file before opening the PR (or in the PR's first commit).

## Branch

- `009-s4b` on origin: origin/main 376fe19 (slice 3) plus slice 4's three commits cherry-picked from `009-s4` (e9c7f67, already on origin, left as is: no force-push) and one fix commit 093c751, then this handover commit. Open the PR from `009-s4b`.

## Done

- Rebase: cherry-picks applied cleanly on 376fe19.
- Self-review BLOCKING fix: Sturdy Frame NEW card text is built from `PASSIVE_STATS.sturdyFrame.step` (now "+20 max health, and heal 20 now."); Spare Parts level line built from `SPARE_PARTS_PULSE_ECHO`. All other card lines already derive from `levelAdditions`; Breather from `BREATHER_HEAL`. New test in `tests/ui/text.test.ts` pins every passive's level-2 line and the Sturdy Frame NEW text to the tuned numbers.
- Docs: Breather 25% → `BREATHER_HEAL` (5% after tuning) in spec.md (Clarifications Q, FR-002 wording, Assumptions), data-model.md (passive steps, BREATHER_HEAL, Quick Step), research.md (R5, R14), contracts/debug-api.md (Pulse interval 20, example values). The spec's original "Passive items" and weapon tables are left as drafted (FR-008 allows tuning them).
- T050: CLAUDE.md debug section lists `build`, `offer` cards, `weapons`, the `?build=` flag, the 009 debug contract, and the 009 lab-cli contract. T050 ticked; T051-T053 were already ticked.
- On 093c751: `pnpm lint`, `pnpm typecheck`, `pnpm build` green; `pnpm test` 48 files, 441 tests passed.

## Left

1. Full `pnpm balance` on the final head; confirm Targets, band and spread PASS (implementer's numbers: Dash 12/20 capped, Brick 16/20 (+20 pp, at the limit), Orbit 15/20; Targets pulse 86%, bolt 100%, satellites 109%). The source change since the implementer's run is text only, so the numbers should match exactly.
2. "Before" tables: run the slice-4 lab with `src/core/items.ts` and `src/core/balance.ts` checked out from 376fe19 (numbers only differ; the code compiles), then restore. The implementer's before tables (on 0eac235 numbers, identical to 376fe19's) are in their report.
3. Idle SC-003 table (seeds 1-4 and 12345, card 0, no input): no lab option; use a throwaway Vitest file looping `stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }])` as in `tests/core/balance.test.ts`, for before and after, same cap both times (10 min). Don't commit it.
4. Open the PR per the Coordinator's task (title `feat(build): lab per level, balance tuning and polish (#43, slice 4/4)`, label `ui`, body with `Closes #43`, `Risk: normal`, before/after tables, idle tables, tuned-table changes, the "Player-visible changes" section, the owner decision on PR #59, Web QA scope).

## Gotchas

- `009-s4` on origin is stale (based on 0eac235); do not push to it.
- Brick's cap share sits exactly at +20 pp and the CI kill-band seeds need Dash alive at minute 5; any number change can flip them.
