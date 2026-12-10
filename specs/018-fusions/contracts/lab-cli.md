# Contract: `pnpm balance` — changes

Extends the lab contracts of specs 008, 009, 011 and 012 (latest: `specs/012-new-weapons-2/contracts/lab-cli.md`); options, exit codes and determinism are unchanged except below.

## Options

`--pick <policy>` also accepts the nine fused forms (the bot takes that fusion card whenever offered, else the first card). Under the default random policy the bot may take fusion cards like any other card (FR-007).

## Damage bench

After the 72 weapon rows and the passive measures, a **Fused forms** section: one row per fused form against 1, 5 and 30 dummies (27 rows), each held as its base weapon is (the base's owner hero with its own weapon replaced, or Dash without Bolt), with no passive item, plus its base weapon's level 8 row for comparison and the margin (fused / level 8) in its role:

```markdown
| Fused form | Base | vs 1 | vs 5 | vs 30 | L8 in role | Margin |
|---|---|---|---|---|---|---|
| rivetstorm | bolt | 210.4 | … | … | 142.0 (1) | 1.48 |
| plateshock | pulse | … | … | 245.1 | 150.3 (30) | 1.63 |
```

## Fusion targets line

```markdown
Fusion targets: (a) margin in role within 1.40-1.80: rivetstorm 1.48, …, entourage 1.52 (inside); (b) vs 30 within 75-125% of median 238.00: rivetstorm 92%, … (inside). Result: PASS
```

Single role (vs 1 dummy): Rivetstorm, Entourage; crowd role (vs 30): the other seven. Numbers are illustrative; the report prints what the code measures. The existing `Targets`, band and spread lines are unchanged.
