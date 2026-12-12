# Contract: `pnpm balance` — changes

Extends the lab contracts of specs 008 to 024; options, report format, targets and exit codes stay as they are (FR-008).

## The standard bot uses its hero's skill

Every tick without an offer, after the bot's move for that tick is known, it adds `skill: true` to its command when the skill is ready and the hero's rule holds:

| Hero | Rule |
|---|---|
| Dash | its move is not zero, and either its body overlaps a boss warning area or a burning path or it is crowded (no Zip without a move in either case) |
| Brick | its body overlaps a boss warning area or a burning path, or it is crowded |
| Orbit | a boss's centre is within 300 units on both axes, or it is crowded |

**Crowded**: at least `BOT_CROWD` (5; tunable 4 to 6, the same for every hero) enemies with an edge gap of at most `BOT_GAP` (5 units) to the body.

The rule reads only the run state, draws no random number and leaves the bot's moves and picks as they are. The damage bench has no bot and does not change.

## Targets checked for this feature

The report's own lines: `Band` for Brick and Orbit, `Spread`, and `Boss targets` (a) and (c). The Dash part of the `Band` line (25 to 65%) is reported, not required. If only that part fails, the line reads FAIL and the PR says so.
