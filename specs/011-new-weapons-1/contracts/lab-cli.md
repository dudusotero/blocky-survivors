# Contract: `pnpm balance` — changes

Extends `specs/008-balance-lab/contracts/lab-cli.md` and `specs/009-build-slots/contracts/lab-cli.md`; options, exit codes and determinism are unchanged except below.

## Options

`--pick <policy>` also accepts `hopwire`, `stamper` and `skimmer`. Under the default random policy the bot is offered and may take the new cards like any other.

## Damage bench

Six weapons at levels 1 to 8 (48 rows). Bolt, Pulse and Satellites are held by the hero that starts with them, as before; Hopwire, Stamper and Skimmer by Dash with Dash's own Bolt removed and no passive item (FR-006). Passive measures are unchanged.

```markdown
| Weapon | Level | 1 dummy | 5 dummies | 30 dummies |
|---|---|---|---|---|
| … 24 rows: bolt, pulse, satellites at levels 1-8 … |
| hopwire | 1 | 2.00 | 6.00 | 6.00 |
| … 24 rows: hopwire, stamper, skimmer at levels 1-8 … |
```

## Targets line

```markdown
Targets: (a) L8 vs 30 within 75-125% of median 144.00: bolt 100%, pulse 83%, satellites 109%, hopwire 100%, stamper 101%, skimmer 99% (inside); (b) L8 vs 1: bolt 100% of 142.0 (inside 90-110%), pulse 4.80, satellites 5.97, hopwire 9.00, stamper 4.50, skimmer 7.00 (inside 3-15); (c) every level rises: yes. Result: PASS
```

The median of (a) is taken over the six weapons; (b) applies the crowd band (3 to 15) to every weapon whose role is crowd (all but Bolt). Numbers above are illustrative; the report prints what the code measures.
