# Contract: `pnpm balance` — changes

Extends the lab contracts of specs 008 to 029. Everything not named here stays: options, report format, targets, exit codes, and the same report for the same code and options whatever the thread count.

## Option

| Option | Default | Meaning |
|---|---|---|
| `--players <n>` | `1` | Heroes in a run, a whole number from 1 to 4. With 2 to 4 the lab plays rooms (below). Any other value prints `Invalid --players <value>: expected a whole number from 1 to 4.` on stderr and exits 1 |

## Solo report (`--players 1`)

The per-hero table gains `Ended before 3:00` as its last column, as `6/20`.

**Band** reads its cap shares as the share of runs that reach 10:00, or the cap if lower. With a cap of 10 minutes or less the line is today's. With a higher cap it begins `Band (cap shares at 10:00):`, because the table's `Cap share` column is then another number.

**Difficulty**, after the `Spread` line, only when the seeds are exactly 1-20, the cap is 20, the pick is `random` and `--players` is 1:

```text
Difficulty: dash 0/20 at the cap, median 11.22, 6 before 3:00; brick 0/20 at the cap, median 11.20, 5 before 3:00; orbit 2/20 at the cap, median 9.32, 7 before 3:00 (at most 20% at the cap, median 8-14 min, at most 6/5/7 before 3:00). Result: PASS
```

It lists the heroes of `--heroes`; the limits include their end values and are compared before rounding. A value outside its limit is followed by ` (outside)` and makes the result `FAIL`.

## Rooms report (`--players 2` to `4`)

For each hero and seed the command plays one solo run and one room of n heroes of that kind, with the same seeds, cap and picks. The settings line gains `players <n>` after the pick. The report is that line, one table and one line:

```markdown
| Hero | Capped | Time median | Time mean | Time min | Time max | Ended before 3:00 | Level median | Revives median | Solo time median |
|---|---|---|---|---|---|---|---|---|---|

Rooms (2 players): dash 7.49 of solo 11.22, brick 7.56 of solo 11.20, orbit 8.67 of solo 9.32. No room median above its solo median: yes. Result: PASS
```

A hero whose room median is above its solo median, compared before rounding, is followed by ` (above)`; the sentence then ends `no` and the result is `FAIL`. There is no Band, Spread, Difficulty, boss table or bench, with or without `--no-bench`. The `Level` of a room is the highest of its players.

## The standard bot in a room

Every player is the standard bot of specs 008 to 029 reading its own hero. Additions:

- **Picks**: player `id` draws from its own generator, seeded with `(pickSeed(seed) + id × 0x9e3779b9) >>> 0`. Player id 0 therefore draws as the solo bot does on that seed.
- **Reviving**: when no warning, burning path or near enemy moves the bot, its target is the nearest down hero that is not away (squared centre distance; the lowest id on a tie), before chests and gems. It walks straight at that hero's centre and stands still, with a zero move, while its own centre is within `REVIVE_RADIUS` of it, inclusive: the same test on squared distances as the core's revive step. It does not walk on to the centre. The move is recomputed on even ticks and dropped in front of a burning path, as every other move to a target.
- **Down**: a down bot sends a zero move and no skill, and forgets the move it held; it still answers an offer it holds.

A solo run never reaches the last two rules, so solo rows are those of the lab before this change.
