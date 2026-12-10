# Contract: `pnpm balance` — changes

Extends the lab contracts of specs 008, 009, 011, 012 and 018 (latest: `specs/018-fusions/contracts/lab-cli.md`); options, exit codes and determinism are unchanged except below.

## Standard bot

Before its other rules the bot leaves any warning area its body overlaps by the shortest way (research.md R14); it flees Anvil's body as any enemy's; with no enemy near it walks to the nearest chest before gems; it takes chest offers by its pick policy like level-up offers.

## Kill measure

`damage5` counts only health removed from regular enemies (research.md R15); `kills5` counts every defeat, the boss's included.

## Bosses table

After the per-hero table:

```markdown
### Bosses

| Hero | Runs | Met | Defeated | Median 3:00 defeat (s) | Bench estimate (s) | Median attack damage |
|---|---|---|---|---|---|---|
| dash | 20 | 19 | 17 | 44.2 | 41.0 | 120 |
| brick | 20 | 20 | 18 | 58.9 | 52.3 | 75 |
| orbit | 20 | 18 | 16 | 47.5 | 44.8 | 240 |
```

- **Met**: runs whose hero lived at a boss's arrival, counting each boss once.
- **Median 3:00 defeat**: over runs whose hero lived at the 3:00 arrival, seconds from arrival to defeat; an undefeated boss counts as above 60 s (printed `>60` when it is the median).
- **Bench estimate**: median over those runs of the base health ÷ the dps of the build held at arrival against one static dummy of Anvil's size (tuning aid only, no target).
- **Median attack damage**: health lost to attack hits per run.

## Boss targets line

```markdown
Boss targets: (a) median 3:00 defeat within 30-60 s: dash 44.2, brick 58.9, orbit 47.5 (inside). Result: PASS
```

Numbers are illustrative; the report prints what the code measures. The `Targets`, `Fusion targets`, band and spread lines are unchanged.
