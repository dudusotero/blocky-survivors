import { describe, expect, it } from 'vitest';
import { BOSS_BASE_HEALTH } from '../../src/core/balance';
import type { BossKind, HeroKind } from '../../src/core/types';
import type { RoomRow, RunRow } from '../../lab/play';
import {
  bandChecks,
  bandLine,
  bossTargetsLine,
  damageMeasure,
  difficultyLine,
  fusionTargetsLine,
  killMeasure,
  median,
  renderReport,
  renderRoomsReport,
  risingFailures,
  spreadLine,
  summarize,
  summarizeBosses,
  targetsLine,
  type BenchRow,
  type FusedRow,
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
    bossesMet: 0,
    bossesDefeated: 0,
    bossTimes: { anvil: undefined, streak: undefined, glyph: undefined },
    bossCuts: { anvil: false, streak: false, glyph: false },
    attackDamage: 0,
    burnDamage: 0,
    buildAtBoss: null,
    bossDps: null,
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

describe('harder runs (specs/030-harder-runs contracts/lab-cli.md)', () => {
  const SEEDS = Array.from({ length: 20 }, (_, index) => index + 1);
  const OPTIONS: LabOptions = {
    seeds: SEEDS,
    capMinutes: 20,
    heroes: ['dash', 'brick', 'orbit'],
    pick: 'random',
    threads: 1,
    bench: false,
    players: 1,
  };
  /** 20 runs: `early` of 2 minutes, `capped` at the 20 minute cap and the others of `minutes`. */
  function runs(hero: HeroKind, early: number, capped: number, minutes: number): RunRow[] {
    return SEEDS.map((seed) => {
      const time = seed <= early ? 2 : seed > 20 - capped ? 20 : minutes;
      return { ...row(hero, seed, time, 100), capped: time === 20 };
    });
  }
  const difficulty = (rows: readonly RunRow[], options = OPTIONS) =>
    difficultyLine(
      options,
      options.heroes.map((hero) => summarize(hero, rows)),
    );

  it('counts the runs ended before 3:00 in the last column', () => {
    const rows = [row('dash', 1, 2.99, 100), row('dash', 2, 3, 100), row('dash', 3, 10, 750)];
    const report = renderReport({ ...OPTIONS, seeds: [1, 2, 3], heroes: ['dash'] }, rows, null);
    expect(report).toMatch(/median \| Ended before 3:00 \|\n/);
    expect(report).toMatch(/\n\| dash \| .* \| 1\/3 \|\n/);
  });

  it('reads the Band at 10:00 with a 20 minute cap', () => {
    const at = (hero: HeroKind, times: readonly number[]) =>
      times.map((time, i) => ({ ...row(hero, i + 1, time, 750), capped: time === 20 }));
    // A run that ends in the step that reaches 10:00 does not count; one that ends later does.
    const rows = [...at('dash', [20, 12, 10, 4]), ...at('brick', [11, 10.5, 4, 4])];
    const report = renderReport(
      { ...OPTIONS, seeds: [1, 2, 3, 4], heroes: ['dash', 'brick'] },
      rows,
      null,
    );
    expect(report).toContain(
      'Band (cap shares at 10:00): brick cap share +0 pp (inside ±20), kills 1.13 (inside 0.80-1.20); dash cap share 50% (inside 25-65%). Result: PASS',
    );
    expect(report).toContain('| dash | 1/4 | 25% |');
  });

  it('passes Difficulty at its limits and fails on each of them', () => {
    // 20% at the cap, medians of 8 and 14 minutes and 6, 5 and 7 early runs are still inside.
    const brick = runs('brick', 5, 4, 14);
    const orbit = runs('orbit', 7, 4, 8);
    expect(difficulty([...runs('dash', 6, 4, 11), ...brick, ...orbit])).toBe(
      'Difficulty: dash 4/20 at the cap, median 11.00, 6 before 3:00; brick 4/20 at the cap, median 14.00, 5 before 3:00; orbit 4/20 at the cap, median 8.00, 7 before 3:00 (at most 20% at the cap, median 8-14 min, at most 6/5/7 before 3:00). Result: PASS',
    );
    for (const [dash, text] of [
      [runs('dash', 6, 5, 11), 'dash 5/20 at the cap (outside), median 11.00, 6 before 3:00;'],
      [runs('dash', 6, 4, 7.9), 'dash 4/20 at the cap, median 7.90 (outside), 6 before 3:00;'],
      [runs('dash', 7, 4, 11), 'dash 4/20 at the cap, median 11.00, 7 before 3:00 (outside);'],
    ] as const) {
      const line = difficulty([...dash, ...brick, ...orbit]);
      expect(line).toContain(text);
      expect(line).toMatch(/Result: FAIL$/);
    }
  });

  it('prints Difficulty after Spread, and not with another cap', () => {
    const rows = OPTIONS.heroes.flatMap((hero) => runs(hero, 5, 0, 11));
    expect(renderReport(OPTIONS, rows, null)).toMatch(
      /\nSpread: .*\n\nDifficulty: .*\n\n### Bosses/,
    );
    expect(renderReport({ ...OPTIONS, capMinutes: 10 }, rows, null)).not.toContain('Difficulty');
  });

  it('renders the rooms report, passing at the solo median and failing above it', () => {
    const options: LabOptions = { ...OPTIONS, seeds: [1, 2], heroes: ['dash'], players: 2 };
    const solo = [row('dash', 1, 8, 750), row('dash', 2, 4, 400)];
    const room = (seed: number, minutes: number, level: number, revives: number): RoomRow => ({
      hero: 'dash',
      seed,
      players: 2,
      ticks: minutes * 3600,
      capped: false,
      level,
      revives,
    });
    expect(renderRoomsReport(options, solo, [room(1, 9.5, 20, 3), room(2, 2.5, 9, 0)])).toBe(
      [
        '# Blocky Survivors balance lab',
        '',
        'Settings: seeds 1-2, cap 20 min, pick random, players 2, bot gap 5 delay 2.',
        '',
        '| Hero | Capped | Time median | Time mean | Time min | Time max | Ended before 3:00 | Level median | Revives median | Solo time median |',
        '|---|---|---|---|---|---|---|---|---|---|',
        '| dash | 0/2 | 6.00 | 6.00 | 2.50 | 9.50 | 1/2 | 14.5 | 1.5 | 6.00 |',
        '',
        'Rooms (2 players): dash 6.00 of solo 6.00. No room median above its solo median: yes. Result: PASS',
        '',
      ].join('\n'),
    );
    const above = [room(1, 9.5, 20, 3), { ...room(2, 2.5, 9, 0), ticks: 9001 }];
    expect(renderRoomsReport(options, solo, above)).toMatch(
      /dash 6\.00 of solo 6\.00 \(above\)\. No room median above its solo median: no\. Result: FAIL\n$/,
    );
  });
});

describe('time mean and spread (FR-008 d, research.md R7)', () => {
  it('counts a capped run as the cap in the mean', () => {
    const s = summarize('dash', [
      row('dash', 1, 10, 700),
      row('dash', 2, 4, 400),
      row('dash', 3, 7, 600),
    ]);
    expect(s.timeMean).toBeCloseTo(7, 10);
    expect(s.timeMedian).toBe(7);
  });

  it('passes when the lowest median time is at least 0.80 of the highest', () => {
    const rows = [
      row('dash', 1, 10, 700),
      row('dash', 2, 8, 600),
      row('brick', 1, 10, 700),
      row('brick', 2, 10, 700),
    ];
    const line = spreadLine([summarize('dash', rows), summarize('brick', rows)]);
    expect(line).toBe(
      'Spread: lowest median time 0.90 of highest (inside ≥ 0.80); mean 0.90 (informative). Result: PASS',
    );
  });

  it('fails when the lowest median time is under 0.80 of the highest', () => {
    const rows = [
      row('dash', 1, 5, 400),
      row('dash', 2, 6, 500),
      row('orbit', 1, 10, 700),
      row('orbit', 2, 10, 700),
    ];
    const line = spreadLine([summarize('dash', rows), summarize('orbit', rows)]);
    expect(line).toBe(
      'Spread: lowest median time 0.55 of highest (outside ≥ 0.80); mean 0.55 (informative). Result: FAIL',
    );
  });

  it('has no spread line for one hero', () => {
    expect(spreadLine([summarize('dash', [row('dash', 1, 10, 700)])])).toBeNull();
  });
});

function own(weapon: BenchRow['weapon'], level: number, dps: [number, number, number]): BenchRow[] {
  return ([1, 5, 30] as const).map((dummies, i) => ({
    weapon,
    level,
    passive: null,
    dummies,
    dps: dps[i]!,
  }));
}

/** Level 7 and 8 rows of every weapon and one passive measure, every target inside. */
const BENCH: BenchRow[] = [
  ...own('bolt', 7, [70, 71, 71]),
  ...own('bolt', 8, [142, 144, 144]),
  ...own('pulse', 7, [4, 20, 120]),
  ...own('pulse', 8, [4.8, 24, 144]),
  ...own('satellites', 7, [5.3, 25.9, 133.4]),
  ...own('satellites', 8, [5.97, 29.83, 157.17]),
  ...own('hopwire', 7, [4.4, 15, 130]),
  ...own('hopwire', 8, [9, 45, 144]),
  ...own('stamper', 7, [2.8, 42.5, 78.4]),
  ...own('stamper', 8, [4.27, 80.53, 146.53]),
  ...own('skimmer', 7, [5.25, 36.75, 88.55]),
  ...own('skimmer', 8, [7.5, 37.5, 153.9]),
  ...own('swath', 7, [4.9, 14.7, 87.73]),
  ...own('swath', 8, [9, 27, 161.1]),
  ...own('emberstep', 7, [4.45, 22.25, 79.6]),
  ...own('emberstep', 8, [8.9, 44.5, 159.2]),
  ...own('tagalong', 7, [25.6, 25.6, 25.6]),
  ...own('tagalong', 8, [144, 144, 144]),
  { weapon: 'bolt', level: 8, passive: { item: 'spareParts', level: 0 }, dummies: 5, dps: 144 },
  { weapon: 'bolt', level: 8, passive: { item: 'spareParts', level: 1 }, dummies: 5, dps: 168 },
  { weapon: 'bolt', level: 8, passive: { item: 'spareParts', level: 2 }, dummies: 5, dps: 191.4 },
];

describe('targets line (FR-008 a, b, c)', () => {
  it('passes when every target holds', () => {
    expect(targetsLine(BENCH)).toBe(
      'Targets: (a) L8 vs 30 within 75%-125% of median 146.53: bolt 98%, pulse 98%, satellites 107%, hopwire 98%, stamper 100%, skimmer 105%, swath 110%, emberstep 109%, tagalong 98% (inside); (b) L8 vs 1: bolt 100% of 142.0 (inside 90%-110%), tagalong 101% of 142.0 (inside 90%-110%), pulse 4.80, satellites 5.97, hopwire 9.00, stamper 4.27, skimmer 7.50, swath 9.00, emberstep 8.90 (inside 3-15); (c) every level rises: yes. Result: PASS',
    );
  });

  it('fails and names the level that drops and the passive level that does not rise', () => {
    const bench = BENCH.map((r) =>
      r.weapon === 'pulse' && r.level === 8 && r.dummies === 30 ? { ...r, dps: 100 } : r,
    ).map((r) => (r.passive?.level === 2 ? { ...r, dps: 168 } : r));
    expect(risingFailures(bench)).toEqual(['pulse 8 (30 dummies 100.00 < 120.00)', 'spareParts 2']);
    expect(targetsLine(bench)).toContain('pulse 68%');
    expect(targetsLine(bench)).toContain('(outside)');
    expect(targetsLine(bench)).toContain(
      '(c) every level rises: no: pulse 8 (30 dummies 100.00 < 120.00); spareParts 2. Result: FAIL',
    );
  });

  it('fails when Bolt level 8 against one dummy leaves 90-110% of 142.0', () => {
    const bench = BENCH.map((r) =>
      r.weapon === 'bolt' && r.level === 8 && r.dummies === 1 ? { ...r, dps: 160 } : r,
    );
    expect(targetsLine(bench)).toContain('bolt 113% of 142.0 (outside 90%-110%)');
    expect(targetsLine(bench)).toMatch(/Result: FAIL$/);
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
      players: 1,
    };
    const rows = [
      row('dash', 1, 10, 750, 30),
      row('dash', 2, 4, 400, 15),
      row('brick', 1, 10, 700, 28),
      row('brick', 2, 3, 300, 12),
    ];
    expect(renderReport(options, rows, BENCH)).toBe(
      [
        '# Blocky Survivors balance lab',
        '',
        'Settings: seeds 1-2, cap 10 min, pick random, bot gap 5 delay 2.',
        '',
        '| Hero | Capped | Cap share | Time median | Time mean | Time min | Time max | Level median | Kills/min (5 min) median | Kills/min (5 min) mean | Damage/min (5 min) median | Ended before 3:00 |',
        '|---|---|---|---|---|---|---|---|---|---|---|---|',
        '| dash | 1/2 | 50% | 7.00 | 7.00 | 4.00 | 10.00 | 22.5 | 125.0 | 125.0 | 250.0 | 0/2 |',
        '| brick | 1/2 | 50% | 6.50 | 6.50 | 3.00 | 10.00 | 20 | 120.0 | 120.0 | 240.0 | 0/2 |',
        '',
        'Band: brick cap share +0 pp (inside ±20), kills 0.96 (inside 0.80-1.20); dash cap share 50% (inside 25-65%). Result: PASS',
        '',
        'Spread: lowest median time 0.93 of highest (inside ≥ 0.80); mean 0.93 (informative). Result: PASS',
        '',
        '### Bosses',
        '',
        '| Hero | Runs | Met | Defeated | 3:00 Anvil (s) | 6:00 Streak (s) | 9:00 Glyph (s) | Anvil bench estimate (s) | Median attack + burn damage |',
        '|---|---|---|---|---|---|---|---|---|',
        '| dash | 2 | 0 | 0 | – | – | – | – | 0 |',
        '| brick | 2 | 0 | 0 | – | – | – | – | 0 |',
        '',
        'Boss targets: (a) median 3:00 Anvil defeat within 30-60 s: dash –, brick – (outside); (c) median 6:00 Streak defeat within 12-60 s and 9:00 Glyph within 20-60 s: dash –/–, brick –/– (dash Streak, dash Glyph, brick Streak, brick Glyph outside). Result: FAIL',
        '',
        '## Damage bench (damage per second, 30 s; own hero, no passive items)',
        '',
        '| Weapon | Level | 1 dummy | 5 dummies | 30 dummies |',
        '|---|---|---|---|---|',
        '| bolt | 7 | 70.00 | 71.00 | 71.00 |',
        '| bolt | 8 | 142.00 | 144.00 | 144.00 |',
        '| pulse | 7 | 4.00 | 20.00 | 120.00 |',
        '| pulse | 8 | 4.80 | 24.00 | 144.00 |',
        '| satellites | 7 | 5.30 | 25.90 | 133.40 |',
        '| satellites | 8 | 5.97 | 29.83 | 157.17 |',
        '| hopwire | 7 | 4.40 | 15.00 | 130.00 |',
        '| hopwire | 8 | 9.00 | 45.00 | 144.00 |',
        '| stamper | 7 | 2.80 | 42.50 | 78.40 |',
        '| stamper | 8 | 4.27 | 80.53 | 146.53 |',
        '| skimmer | 7 | 5.25 | 36.75 | 88.55 |',
        '| skimmer | 8 | 7.50 | 37.50 | 153.90 |',
        '| swath | 7 | 4.90 | 14.70 | 87.73 |',
        '| swath | 8 | 9.00 | 27.00 | 161.10 |',
        '| emberstep | 7 | 4.45 | 22.25 | 79.60 |',
        '| emberstep | 8 | 8.90 | 44.50 | 159.20 |',
        '| tagalong | 7 | 25.60 | 25.60 | 25.60 |',
        '| tagalong | 8 | 144.00 | 144.00 | 144.00 |',
        '',
        '## Passive measures (damage per second, 30 s)',
        '',
        '| Passive | Measure | 0 | 1 | 2 | 3 | 4 | 5 |',
        '|---|---|---|---|---|---|---|---|',
        '| spareParts | bolt 8, 5 dummies | 144.00 | 168.00 | 191.40 | - | - | - |',
        '',
        'Targets: (a) L8 vs 30 within 75%-125% of median 146.53: bolt 98%, pulse 98%, satellites 107%, hopwire 98%, stamper 100%, skimmer 105%, swath 110%, emberstep 109%, tagalong 98% (inside); (b) L8 vs 1: bolt 100% of 142.0 (inside 90%-110%), tagalong 101% of 142.0 (inside 90%-110%), pulse 4.80, satellites 5.97, hopwire 9.00, stamper 4.27, skimmer 7.50, swath 9.00, emberstep 8.90 (inside 3-15); (c) every level rises: yes. Result: PASS',
        '',
      ].join('\n'),
    );
  });
});

describe('fused forms in the report (specs/018-fusions contracts/lab-cli.md)', () => {
  const FUSED: FusedRow[] = [
    { fused: 'rivetstorm', base: 'bolt', dummies: 1, dps: 213 },
    { fused: 'rivetstorm', base: 'bolt', dummies: 5, dps: 300 },
    { fused: 'rivetstorm', base: 'bolt', dummies: 30, dps: 300 },
    { fused: 'plateshock', base: 'pulse', dummies: 1, dps: 7.2 },
    { fused: 'plateshock', base: 'pulse', dummies: 5, dps: 36 },
    { fused: 'plateshock', base: 'pulse', dummies: 30, dps: 230.4 },
  ];

  it('prints the Fused forms section and the Fusion targets line after the Targets line', () => {
    const options: LabOptions = {
      seeds: [1],
      capMinutes: 10,
      heroes: ['dash'],
      pick: 'random',
      threads: 1,
      bench: true,
      players: 1,
    };
    const report = renderReport(options, [row('dash', 1, 10, 750, 30)], BENCH, FUSED);
    expect(report).toContain(
      [
        '## Fused forms (damage per second, 30 s; held as the base weapon, no passive items)',
        '',
        '| Fused form | Base | vs 1 | vs 5 | vs 30 | L8 in role | Margin |',
        '|---|---|---|---|---|---|---|',
        '| rivetstorm | bolt | 213.00 | 300.00 | 300.00 | 142.00 (1) | 1.50 |',
        '| plateshock | pulse | 7.20 | 36.00 | 230.40 | 144.00 (30) | 1.60 |',
        '',
        'Targets: ',
      ].join('\n'),
    );
    expect(report.trimEnd().split('\n').at(-1)).toBe(
      'Fusion targets: (a) margin in role within 1.40-1.80: rivetstorm 1.50, plateshock 1.60 (inside); (b) vs 30 within 75%-125% of median 265.20: rivetstorm 113%, plateshock 87% (inside). Result: PASS',
    );
    // Without fused rows the report is as before.
    expect(renderReport(options, [row('dash', 1, 10, 750, 30)], BENCH)).not.toContain('Fused');
  });

  it('fails a margin outside 1.40-1.80', () => {
    const weak = FUSED.map((r) =>
      r.fused === 'rivetstorm' && r.dummies === 1 ? { ...r, dps: 150 } : r,
    );
    expect(fusionTargetsLine(BENCH, weak)).toContain('rivetstorm 1.06');
    expect(fusionTargetsLine(BENCH, weak)).toMatch(/\(outside\); .*Result: FAIL$/);
  });
});

describe('Bosses table and Boss targets (specs/024-bosses-streak-glyph contracts/lab-cli.md)', () => {
  type Times = Partial<Record<BossKind, number | null>>;
  /**
   * A run that met the round 1 bosses in `times` and took those seconds to defeat each (null: not
   * defeated); `cut` names the kinds whose fight the cap ended before 60 s.
   */
  function fight(
    hero: HeroKind,
    seed: number,
    times: Times,
    damage = 0,
    cut: readonly BossKind[] = [],
  ): RunRow {
    const kinds = ['anvil', 'streak', 'glyph'] as const;
    const met = kinds.filter((k) => times[k] !== undefined || cut.includes(k));
    const at = (k: BossKind) => {
      const t = times[k];
      return t === undefined ? undefined : t === null ? null : t * 60;
    };
    return {
      ...row(hero, seed, 10, 750),
      bossesMet: met.length,
      bossesDefeated: kinds.filter((k) => typeof times[k] === 'number').length,
      bossTimes: { anvil: at('anvil'), streak: at('streak'), glyph: at('glyph') },
      bossCuts: {
        anvil: cut.includes('anvil'),
        streak: cut.includes('streak'),
        glyph: cut.includes('glyph'),
      },
      attackDamage: damage,
      burnDamage: damage / 2,
      buildAtBoss: times.anvil === undefined ? null : [{ item: 'bolt', level: 4 }],
      bossDps: times.anvil === undefined ? null : 3,
    };
  }

  it('summarizes met, defeated, each median, the Anvil bench estimate and attack plus burn damage', () => {
    const rows = [
      fight('dash', 1, { anvil: 40, streak: 25, glyph: 30 }, 120),
      fight('dash', 2, { anvil: 50, streak: 35 }, 0),
      fight('dash', 3, { anvil: null }, 240),
      row('dash', 4, 2, 100),
    ];
    const s = summarizeBosses('dash', rows);
    expect(s).toMatchObject({ runs: 4, met: 6, defeated: 5 });
    expect(s.kinds.anvil).toEqual({ median: 50, fights: 3, cut: 0 });
    expect(s.kinds.streak).toEqual({ median: 30, fights: 2, cut: 0 });
    expect(s.kinds.glyph).toEqual({ median: 30, fights: 1, cut: 0 });
    expect(s.benchEstimate).toBeCloseTo(BOSS_BASE_HEALTH.anvil / 3);
    // Attack plus burn damage over every run, the one that never met a boss included: 0, 0, 180, 360.
    expect(s.attackDamageMedian).toBe(90);
  });

  it('leaves a cut fight out of the median and counts it in the table', () => {
    const rows = [
      fight('orbit', 1, { anvil: 40, streak: 30, glyph: 45 }),
      fight('orbit', 2, { anvil: 40, streak: 30 }, 0, ['glyph']),
      fight('orbit', 3, { anvil: 40, streak: 30, glyph: 25 }),
    ];
    const s = summarizeBosses('orbit', rows);
    expect(s.kinds.glyph).toEqual({ median: 35, fights: 2, cut: 1 });
    const report = renderReport(
      {
        seeds: [1, 2, 3],
        capMinutes: 10,
        heroes: ['orbit'],
        pick: 'random',
        threads: 1,
        bench: false,
        players: 1,
      },
      rows,
      null,
    );
    expect(report).toContain(
      '| orbit | 3 | 9 | 8 | 40.0 (3) | 30.0 (3) | 35.0 (2, 1 cut) | 30.0 | 0 |',
    );
  });

  it('counts an undefeated boss as above 60 s and prints >60 when it is the median', () => {
    const rows = [
      fight('brick', 1, { anvil: 40, streak: 30, glyph: 30 }),
      fight('brick', 2, { anvil: null, streak: 30, glyph: 30 }),
      fight('brick', 3, { anvil: null, streak: 30, glyph: 30 }),
    ];
    const s = summarizeBosses('brick', rows);
    expect(s.kinds.anvil.median).toBe(Infinity);
    expect(bossTargetsLine([s])).toBe(
      'Boss targets: (a) median 3:00 Anvil defeat within 30-60 s: brick >60 (outside); (c) median 6:00 Streak defeat within 12-60 s and 9:00 Glyph within 20-60 s: brick 30.0/30.0 (inside). Result: FAIL',
    );
  });

  it('lets the fast Streak pass from 12 s while Glyph still needs 20 s', () => {
    const rows = [
      summarizeBosses('dash', [fight('dash', 1, { anvil: 30, streak: 12, glyph: 15 })]),
    ];
    expect(bossTargetsLine(rows)).toMatch(
      /dash 12\.0\/15\.0 \(dash Glyph outside\)\. Result: FAIL$/,
    );
  });

  it("passes when every median is inside and fails on one hero's Glyph", () => {
    const pass = [
      summarizeBosses('dash', [fight('dash', 1, { anvil: 30, streak: 20, glyph: 60 })]),
      summarizeBosses('orbit', [fight('orbit', 1, { anvil: 60, streak: 45, glyph: 21.5 })]),
    ];
    expect(bossTargetsLine(pass)).toBe(
      'Boss targets: (a) median 3:00 Anvil defeat within 30-60 s: dash 30.0, orbit 60.0 (inside); (c) median 6:00 Streak defeat within 12-60 s and 9:00 Glyph within 20-60 s: dash 20.0/60.0, orbit 45.0/21.5 (inside). Result: PASS',
    );
    const glyph = [
      summarizeBosses('dash', [fight('dash', 1, { anvil: 30, streak: 20, glyph: 40 })]),
      summarizeBosses('brick', [fight('brick', 1, { anvil: 40, streak: 30, glyph: null })]),
    ];
    expect(bossTargetsLine(glyph)).toMatch(
      /brick 30\.0\/>60 \(brick Glyph outside\)\. Result: FAIL$/,
    );
    const fast = [
      summarizeBosses('dash', [fight('dash', 1, { anvil: 29.5, streak: 25, glyph: 25 })]),
    ];
    expect(bossTargetsLine(fast)).toMatch(/dash 29\.5 \(outside\); .* \(inside\)\. Result: FAIL$/);
  });
});
