import { TICKS_PER_SECOND } from '../src/core/balance';
import type { HeroKind, UpgradeKind, WeaponKind } from '../src/core/types';
import { BOT_DELAY, BOT_GAP, type PickPolicy } from './bot';
import type { RunRow } from './play';

/** Options of `pnpm balance` (specs/008-balance-lab/contracts/lab-cli.md). */
export interface LabOptions {
  readonly seeds: readonly number[];
  readonly capMinutes: number;
  readonly heroes: readonly HeroKind[];
  readonly pick: PickPolicy;
  readonly threads: number;
  readonly bench: boolean;
}

/** One line of the damage bench. */
export interface BenchRow {
  readonly weapon: WeaponKind;
  readonly upgraded: boolean;
  readonly dummies: 1 | 5 | 30;
  /** Health removed per second over 1800 ticks. */
  readonly dps: number;
}

/** Upgrade levels of each weapon's "upgraded" bench line: its hero's own upgrades at 5. */
export const BENCH_UPGRADES: Readonly<Record<WeaponKind, readonly UpgradeKind[]>> = {
  bolt: ['damage', 'cooldown', 'multishot'],
  pulse: ['pulseSize', 'pulseDamage'],
  satellites: ['satelliteCount', 'satelliteSpeed'],
};

const TICKS_PER_MINUTE = 60 * TICKS_PER_SECOND;
/** FR-004's band: cap share within this many points of Dash, kill ratio in the range, Dash's share. */
const BAND_POINTS = 20;
const BAND_KILLS_MIN = 0.8;
const BAND_KILLS_MAX = 1.2;
const DASH_SHARE_MIN = 25;
const DASH_SHARE_MAX = 65;

/** Median; of an even count, the mean of the two middle values. */
export function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  if (n === 0) return NaN;
  return n % 2 === 1 ? sorted[(n - 1) / 2]! : (sorted[n / 2 - 1]! + sorted[n / 2]!) / 2;
}

export function mean(values: readonly number[]): number {
  return values.length === 0 ? NaN : values.reduce((sum, v) => sum + v, 0) / values.length;
}

/** Kills per minute over the first 5 minutes (or the run's own time, if it died earlier). */
export function killMeasure(row: RunRow): number {
  return row.kills5 / (row.ticks5 / TICKS_PER_MINUTE);
}

/** Health removed per minute over the first 5 minutes. */
export function damageMeasure(row: RunRow): number {
  return row.damage5 / (row.ticks5 / TICKS_PER_MINUTE);
}

/** One hero's line of the report. */
export interface HeroSummary {
  readonly hero: HeroKind;
  readonly runs: number;
  readonly capped: number;
  /** Capped runs in percent of the runs. */
  readonly capShare: number;
  /** Minutes played. */
  readonly timeMedian: number;
  readonly timeMin: number;
  readonly timeMax: number;
  readonly levelMedian: number;
  readonly killsMedian: number;
  readonly killsMean: number;
  readonly damageMedian: number;
}

export function summarize(hero: HeroKind, rows: readonly RunRow[]): HeroSummary {
  const own = rows.filter((row) => row.hero === hero);
  const minutes = own.map((row) => row.ticks / TICKS_PER_MINUTE);
  const kills = own.map(killMeasure);
  const capped = own.filter((row) => row.capped).length;
  return {
    hero,
    runs: own.length,
    capped,
    capShare: own.length === 0 ? NaN : (capped * 100) / own.length,
    timeMedian: median(minutes),
    timeMin: Math.min(...minutes),
    timeMax: Math.max(...minutes),
    levelMedian: median(own.map((row) => row.level)),
    killsMedian: median(kills),
    killsMean: mean(kills),
    damageMedian: median(own.map(damageMeasure)),
  };
}

/** One check of the band line. */
export interface BandCheck {
  readonly hero: HeroKind;
  /** Text without the hero's name, for example "kills 1.03 (inside 0.80-1.20)". */
  readonly text: string;
  readonly inside: boolean;
}

function where(inside: boolean): string {
  return inside ? 'inside' : 'outside';
}

function signed(value: number): string {
  const rounded = Math.round(value);
  return rounded >= 0 ? `+${rounded}` : `${rounded}`;
}

/**
 * The band checks of FR-004 (data-model.md, band), or null when Dash or both of Brick and Orbit are
 * missing: for Brick and Orbit the cap share against Dash's and the kill ratio, then Dash's share.
 */
export function bandChecks(summaries: readonly HeroSummary[]): BandCheck[] | null {
  const dash = summaries.find((s) => s.hero === 'dash');
  const others = summaries.filter((s) => s.hero === 'brick' || s.hero === 'orbit');
  if (dash === undefined || others.length === 0) return null;
  const checks: BandCheck[] = [];
  for (const s of others) {
    const points = s.capShare - dash.capShare;
    const pointsInside = Math.abs(points) <= BAND_POINTS;
    checks.push({
      hero: s.hero,
      text: `cap share ${signed(points)} pp (${where(pointsInside)} ±${BAND_POINTS})`,
      inside: pointsInside,
    });
    const ratio = s.killsMedian / dash.killsMedian;
    const ratioInside = ratio >= BAND_KILLS_MIN && ratio <= BAND_KILLS_MAX;
    checks.push({
      hero: s.hero,
      text: `kills ${ratio.toFixed(2)} (${where(ratioInside)} ${BAND_KILLS_MIN.toFixed(2)}-${BAND_KILLS_MAX.toFixed(2)})`,
      inside: ratioInside,
    });
  }
  const shareInside = dash.capShare >= DASH_SHARE_MIN && dash.capShare <= DASH_SHARE_MAX;
  checks.push({
    hero: 'dash',
    text: `cap share ${Math.round(dash.capShare)}% (${where(shareInside)} ${DASH_SHARE_MIN}-${DASH_SHARE_MAX}%)`,
    inside: shareInside,
  });
  return checks;
}

/** The band line: failing checks first, consecutive checks of one hero joined under its name. */
export function bandLine(checks: readonly BandCheck[]): string {
  const pass = checks.every((check) => check.inside);
  const ordered = [...checks.filter((c) => !c.inside), ...checks.filter((c) => c.inside)];
  const groups: string[] = [];
  let previous: HeroKind | null = null;
  for (const check of ordered) {
    if (check.hero === previous) groups[groups.length - 1] += `, ${check.text}`;
    else groups.push(`${check.hero} ${check.text}`);
    previous = check.hero;
  }
  return `Band: ${groups.join('; ')}. Result: ${pass ? 'PASS' : 'FAIL'}`;
}

function seedRange(seeds: readonly number[]): string {
  const first = seeds[0];
  const last = seeds[seeds.length - 1];
  return first === last ? `${first}` : `${first}-${last}`;
}

function wholeOrOne(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

function benchLabel(weapon: WeaponKind, upgraded: boolean): string {
  return upgraded ? BENCH_UPGRADES[weapon].map((kind) => `${kind} 5`).join(', ') : 'none';
}

/** The Markdown report of contracts/lab-cli.md; the same bytes for the same rows and options. */
export function renderReport(
  options: LabOptions,
  rows: readonly RunRow[],
  benchRows: readonly BenchRow[] | null,
): string {
  const lines: string[] = [
    '# Blocky Survivors balance lab',
    '',
    `Settings: seeds ${seedRange(options.seeds)}, cap ${options.capMinutes} min, pick ${options.pick}, bot gap ${BOT_GAP} delay ${BOT_DELAY}.`,
    '',
    '| Hero | Capped | Cap share | Time median | Time min | Time max | Level median | Kills/min (5 min) median | Kills/min (5 min) mean | Damage/min (5 min) median |',
    '|---|---|---|---|---|---|---|---|---|---|',
  ];
  const summaries = options.heroes.map((hero) => summarize(hero, rows));
  for (const s of summaries) {
    lines.push(
      `| ${s.hero} | ${s.capped}/${s.runs} | ${Math.round(s.capShare)}% | ${s.timeMedian.toFixed(2)} | ${s.timeMin.toFixed(2)} | ${s.timeMax.toFixed(2)} | ${wholeOrOne(s.levelMedian)} | ${s.killsMedian.toFixed(1)} | ${s.killsMean.toFixed(1)} | ${s.damageMedian.toFixed(1)} |`,
    );
  }
  const checks = bandChecks(summaries);
  if (checks !== null) lines.push('', bandLine(checks));
  if (benchRows !== null) {
    lines.push(
      '',
      '## Damage bench (damage per second, 30 s)',
      '',
      '| Weapon | Upgrades | 1 dummy | 5 dummies | 30 dummies |',
      '|---|---|---|---|---|',
    );
    const keys: string[] = [];
    for (const row of benchRows) {
      const key = `${row.weapon}/${row.upgraded}`;
      if (!keys.includes(key)) keys.push(key);
    }
    for (const key of keys) {
      const line = benchRows.filter((row) => `${row.weapon}/${row.upgraded}` === key);
      const first = line[0]!;
      const dps = (dummies: number) =>
        line.find((row) => row.dummies === dummies)?.dps.toFixed(2) ?? '-';
      lines.push(
        `| ${first.weapon} | ${benchLabel(first.weapon, first.upgraded)} | ${dps(1)} | ${dps(5)} | ${dps(30)} |`,
      );
    }
  }
  return `${lines.join('\n')}\n`;
}
