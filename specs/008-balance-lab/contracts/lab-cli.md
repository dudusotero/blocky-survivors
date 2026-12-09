# Contract: `pnpm balance` (balance lab, dev only)

The lab command of FR-006 and FR-007. It runs in Node with no browser, Phaser or DOM, prints a Markdown report on stdout and exits 0; it exits 1 only on invalid options (message on stderr). It never writes files.

## Options

| Option | Default | Meaning |
|---|---|---|
| `--seeds <from>-<to>` | `1-20` | Seeds played per hero, inclusive range of unsigned 32-bit integers |
| `--cap <minutes>` | `10` | Run-time cap in whole minutes (≥ 5, so the kill measure is defined) |
| `--heroes <list>` | `dash,brick,orbit` | Comma-separated heroes, in report order |
| `--pick <policy>` | `random` | `random` (bot's own generator), `first` (always card 0), or an upgrade kind such as `pulseDamage` (that kind when offered, otherwise card 0) |
| `--threads <n>` | number of CPU cores, at most 8 | Worker threads; `1` runs in the main thread; never changes the report |
| `--no-bench` | bench on | Skip the damage bench |

Bot settings (gap 5, delay 2) are constants of `lab/bot.ts`, printed in the report but not options, so every report uses the standard bot.

## Report

The report is the same byte for byte for the same code and options (no time, date, path or thread count in it).

```markdown
# Blocky Survivors balance lab

Settings: seeds 1-20, cap 10 min, pick random, bot gap 5 delay 2.

| Hero | Capped | Cap share | Time median | Time min | Time max | Level median | Kills/min (5 min) median | Kills/min (5 min) mean | Damage/min (5 min) median |
|---|---|---|---|---|---|---|---|---|---|
| dash | 11/20 | 55% | 10.00 | 3.30 | 10.00 | 38 | 154.1 | 130.3 | … |
| brick | … |
| orbit | … |

Band: brick cap share +5 pp (inside ±20), kills 1.03 (inside 0.80-1.20); orbit cap share +15 pp (inside ±20), kills 1.04 (inside 0.80-1.20); dash cap share 55% (inside 25-65%). Result: PASS

## Damage bench (damage per second, 30 s)

| Weapon | Upgrades | 1 dummy | 5 dummies | 30 dummies |
|---|---|---|---|---|
| bolt | none | … | … | … |
| bolt | damage 5, cooldown 5, multishot 5 | … | … | … |
| pulse | none | … | … | … |
| pulse | pulseSize 5, pulseDamage 5 | … | … | … |
| satellites | none | … | … | … |
| satellites | satelliteCount 5, satelliteSpeed 5 | … | … | … |
```

- Times are minutes with two decimals; a capped run counts as the cap.
- Kills and damage per minute use the first 5 minutes as FR-004 defines (a run that dies earlier uses its own time); medians of an even count are the mean of the two middle values; numbers have one decimal, ratios two.
- The band line is printed only when Dash and at least one of Brick or Orbit are in the run; `Result: PASS` when every listed check is inside, otherwise `Result: FAIL` with the failing checks first. The exit code stays 0 either way (the band is read by people and by the PR description, the CI tests check the kill measure).
