# Contract: `pnpm balance` — changes

Extends `specs/008-balance-lab/contracts/lab-cli.md`, `specs/009-build-slots/contracts/lab-cli.md` and `specs/011-new-weapons-1/contracts/lab-cli.md`; options, exit codes and determinism are unchanged except below.

## Options

`--pick <policy>` also accepts `swath`, `emberstep` and `tagalong`. Under the default random policy the bot is offered and may take the new cards like any other.

## Damage bench

Nine weapons at levels 1 to 8 (72 rows). Swath, Emberstep and Tagalong are held by Dash with Dash's own Bolt removed and no passive item, standing still and facing right (FR-006), as spec 011's weapons are. Passive measures are unchanged.

## Targets line

```markdown
Targets: (a) L8 vs 30 within 75-125% of median 144.00: bolt 100%, …, swath 104%, emberstep 98%, tagalong 100% (inside); (b) L8 vs 1: bolt 100% of 142.0 (inside 90-110%), tagalong 101% of 142.0 (inside 90-110%), pulse 4.96, …, swath 9.80, emberstep 11.70 (inside 3-15); (c) every level rises: yes. Result: PASS
```

The median of (a) is taken over the nine weapons; (b) applies the single-target band (90% to 110% of 142.0) to every weapon whose role is single (Bolt and Tagalong) and the crowd band (3 to 15) to the others. Numbers above are illustrative; the report prints what the code measures.
