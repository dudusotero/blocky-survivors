# Contract: `pnpm balance` — changes

Extends the lab contracts of specs 008, 009, 011, 012, 018 and 019 (latest: `specs/019-bosses-anvil/contracts/lab-cli.md`); options, exit codes and determinism are unchanged except below.

## Standard bot

Before its other rules the bot leaves any warning area its body overlaps (a path by its nearest overlapped lane, sideways), else any burning path its body overlaps, sideways out of the overlapped lane by the shortest way (research.md R14). It never chases a boss.

## Bosses table

Replaces spec 019's table:

```markdown
### Bosses

| Hero | Runs | Met | Defeated | 3:00 Anvil (s) | 6:00 Streak (s) | 9:00 Glyph (s) | Anvil bench estimate (s) | Median attack + burn damage |
|---|---|---|---|---|---|---|---|---|
| dash | 20 | 41 | 37 | 38.2 (19) | 31.0 (15) | 44.5 (9, 1 cut) | 7.4 | 120 |
| brick | 20 | 47 | 41 | 43.5 (20) | 52.3 (17) | >60 (12) | 16.9 | 262 |
| orbit | 20 | 39 | 35 | 34.6 (18) | 27.9 (14) | 40.1 (8, 2 cut) | 9.6 | 180 |
```

- **3:00 Anvil, 6:00 Streak, 9:00 Glyph**: median seconds from the arrival of boss n = 1, 2, 3 to its defeat, over runs whose hero lived at that arrival; an undefeated boss counts as above 60 s (printed `>60` when it is the median); a fight the cap ended before 60 s had passed is left out. In brackets: how many fights the median read, and how many the cap cut, when any. A median over no fights prints `–` and fails its target.
- **Anvil bench estimate**: spec 019's bench estimate for the 3:00 Anvil (tuning aid only).
- **Median attack + burn damage**: health lost per run to attack hits (`attackHit`) and burning paths (`burnHit`).

## Boss targets line

```markdown
Boss targets: (a) median 3:00 Anvil defeat within 30-60 s: dash 38.2, brick 43.5, orbit 34.6 (inside); (c) median 6:00 Streak defeat within 12-60 s and 9:00 Glyph within 20-60 s: dash 31.0/44.5, brick 52.3/>60, orbit 27.9/40.1 (brick Glyph outside). Result: FAIL
```

Numbers are illustrative; the report prints what the code measures. The `Targets`, `Fusion targets`, band and spread lines are unchanged.
