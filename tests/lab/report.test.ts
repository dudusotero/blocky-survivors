import { describe, expect, it } from 'vitest';
import type { HeroKind } from '../../src/core/types';
import type { RunRow } from '../../lab/play';
import {
  bandChecks,
  bandLine,
  damageMeasure,
  killMeasure,
  median,
  renderReport,
  summarize,
  type BenchRow,
  type LabOptions,
} from '../../lab/report';

function row(hero: HeroKind, seed: number, minutes: number, kills5: number, level = 10): RunRow {
  const ticks = Math.round(minutes * 3600);
  return {
    hero,
    seed,
    ticks,
    capped: minutes >= 10,
    level,
    kills5,
    damage5: kills5 * 2,
    ticks5: Math.min(ticks, 18000),
  };
}

describe('median', () => {
  it('takes the middle value of an odd count and the mean of the two middle values of an even count', () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('kill and damage measures (FR-004)', () => {
  it('uses the run time of a run that dies before minute 5', () => {
    const early = row('dash', 1, 2.5, 200);
    expect(killMeasure(early)).toBe(80);
    expect(damageMeasure(early)).toBe(160);
  });

  it('uses the first 5 minutes of a run that passes minute 5', () => {
    const long = row('dash', 1, 10, 750);
    expect(killMeasure(long)).toBe(150);
    expect(damageMeasure(long)).toBe(300);
  });
});

describe('band (FR-004)', () => {
  const dash = [row('dash', 1, 10, 750), row('dash', 2, 4, 400)];

  it('passes inside ±20 points, 0.80-1.20 and Dash 25-65%', () => {
    const brick = [row('brick', 1, 10, 700), row('brick', 2, 3, 300)];
    const checks = bandChecks([summarize('dash', dash), summarize('brick', brick)])!;
    expect(bandLine(checks)).toBe(
      'Band: brick cap share +0 pp (inside ±20), kills 0.96 (inside 0.80-1.20); dash cap share 50% (inside 25-65%). Result: PASS',
    );
  });

  it('fails outside the band and lists the failing checks first', () => {
    const orbit = [row('orbit', 1, 4, 300), row('orbit', 2, 4, 300)];
    const checks = bandChecks([summarize('dash', dash), summarize('orbit', orbit)])!;
    expect(bandLine(checks)).toBe(
      'Band: orbit cap share -50 pp (outside ±20), kills 0.60 (outside 0.80-1.20); dash cap share 50% (inside 25-65%). Result: FAIL',
    );
  });

  it('fails when Dash caps outside 25-65%', () => {
    const allCapped = [row('dash', 1, 10, 750), row('dash', 2, 10, 750)];
    const brick = [row('brick', 1, 10, 750), row('brick', 2, 10, 750)];
    const checks = bandChecks([summarize('dash', allCapped), summarize('brick', brick)])!;
    expect(bandLine(checks)).toBe(
      'Band: dash cap share 100% (outside 25-65%); brick cap share +0 pp (inside ±20), kills 1.00 (inside 0.80-1.20). Result: FAIL',
    );
  });

  it('has no band without Dash or without Brick and Orbit', () => {
    expect(bandChecks([summarize('dash', dash)])).toBeNull();
    expect(bandChecks([summarize('brick', [row('brick', 1, 10, 700)])])).toBeNull();
  });
});

describe('renderReport (contracts/lab-cli.md)', () => {
  it('renders the Markdown report of a small fixed set of rows', () => {
    const options: LabOptions = {
      seeds: [1, 2],
      capMinutes: 10,
      heroes: ['dash', 'brick'],
      pick: 'random',
      threads: 4,
      bench: true,
    };
    const rows = [
      row('dash', 1, 10, 750, 30),
      row('dash', 2, 4, 400, 15),
      row('brick', 1, 10, 700, 28),
      row('brick', 2, 3, 300, 12),
    ];
    const bench: BenchRow[] = [
      { weapon: 'bolt', level: 1, passive: null, dummies: 1, dps: 4 / 3 },
      { weapon: 'bolt', level: 1, passive: null, dummies: 5, dps: 4 / 3 },
      { weapon: 'bolt', level: 1, passive: null, dummies: 30, dps: 4 / 3 },
      { weapon: 'pulse', level: 8, passive: null, dummies: 1, dps: 2.4 },
      { weapon: 'pulse', level: 8, passive: null, dummies: 5, dps: 12 },
      { weapon: 'pulse', level: 8, passive: null, dummies: 30, dps: 72 },
      // A passive measure row is not an own-hero row: the bench table leaves it out.
      { weapon: 'bolt', level: 8, passive: { item: 'quickStep', level: 1 }, dummies: 1, dps: 99 },
    ];
    expect(renderReport(options, rows, bench)).toBe(
      [
        '# Blocky Survivors balance lab',
        '',
        'Settings: seeds 1-2, cap 10 min, pick random, bot gap 5 delay 2.',
        '',
        '| Hero | Capped | Cap share | Time median | Time min | Time max | Level median | Kills/min (5 min) median | Kills/min (5 min) mean | Damage/min (5 min) median |',
        '|---|---|---|---|---|---|---|---|---|---|',
        '| dash | 1/2 | 50% | 7.00 | 4.00 | 10.00 | 22.5 | 125.0 | 125.0 | 250.0 |',
        '| brick | 1/2 | 50% | 6.50 | 3.00 | 10.00 | 20 | 120.0 | 120.0 | 240.0 |',
        '',
        'Band: brick cap share +0 pp (inside ±20), kills 0.96 (inside 0.80-1.20); dash cap share 50% (inside 25-65%). Result: PASS',
        '',
        '## Damage bench (damage per second, 30 s; own hero, no passive items)',
        '',
        '| Weapon | Level | 1 dummy | 5 dummies | 30 dummies |',
        '|---|---|---|---|---|',
        '| bolt | 1 | 1.33 | 1.33 | 1.33 |',
        '| pulse | 8 | 2.40 | 12.00 | 72.00 |',
        '',
      ].join('\n'),
    );
  });
});
