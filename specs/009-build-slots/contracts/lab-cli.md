# Contract: `pnpm balance` — changes

Extends `specs/008-balance-lab/contracts/lab-cli.md`; options, exit codes and determinism are unchanged except below.

## Options

`--pick <policy>`: `random`, `first`, or an item such as `pulse` or `hardEdge` (that item's card, NEW or level, when offered; otherwise card 0). Upgrade kinds are no longer accepted.

## Report

Per-hero table gains `Time mean` after `Time median` (a capped run counts as the cap). Under the band line comes the spread line of FR-008 (d):

```markdown
Spread: lowest median time 0.92 of highest (inside ≥ 0.80); mean 0.88 (informative). Result: PASS
```

The damage bench section becomes:

```markdown
## Damage bench (damage per second, 30 s; own hero, no passive items)

| Weapon | Level | 1 dummy | 5 dummies | 30 dummies |
|---|---|---|---|---|
| bolt | 1 | 1.33 | 1.33 | 1.33 |
| … 24 rows: bolt, pulse, satellites at levels 1-8 … |

## Passive measures (damage per second, 30 s)

| Passive | Measure | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|---|
| hardEdge | bolt 8, 1 dummy | 142.00 | … |
| tightSpring | bolt 8, 1 dummy | … |
| wideGrid | pulse 1, 30 dummies | … |
| spareParts | bolt 8, 5 dummies | … | … | … | - | - | - |

Targets: (a) L8 vs 30 within 75-125% of median 144.00: bolt 100%, pulse 100%, satellites 109% (inside); (b) L8 vs 1: bolt 100% of 142.0 (inside 90-110%), pulse 4.80, satellites 5.97 (inside 3-15); (c) every level rises: yes. Result: PASS
```

Numbers above are illustrative; the report prints what the code measures.
