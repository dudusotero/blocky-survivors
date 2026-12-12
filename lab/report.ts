import { BOSS_BASE_HEALTH, TICKS_PER_SECOND } from '../src/core/balance';
import { WEAPON_KINDS } from '../src/core/items';
import type { BossKind, FusedKind, HeroKind, ItemKind, WeaponKind } from '../src/core/types';
import { BOT_DELAY, BOT_GAP, type PickPolicy } from './bot';
import type { RoomRow, RunRow } from './play';

/** Options of `pnpm balance` (specs/008-balance-lab/contracts/lab-cli.md). */
export interface LabOptions {
  readonly seeds: readonly number[];
  readonly capMinutes: number;
  readonly heroes: readonly HeroKind[];
  readonly pick: PickPolicy;
  readonly threads: number;
  readonly bench: boolean;
  /** Heroes in a run, 1 to 4; with 2 or more the lab plays rooms (specs/030-harder-runs). */
  readonly players: number;
}

/**
 * Role of each weapon in the balance targets (specs/009-build-slots FR-008, specs/011-new-weapons-1
 * FR-006): Bolt is the single-target weapon, every other weapon a crowd weapon held to (b)'s band
 * against one dummy.
 */
export const WEAPON_ROLE: Readonly<Record<WeaponKind, 'single' | 'crowd'>> = Object.freeze({
  bolt: 'single',
  pulse: 'crowd',
  satellites: 'crowd',
  hopwire: 'crowd',
  stamper: 'crowd',
  skimmer: 'crowd',
  swath: 'crowd',
  emberstep: 'crowd',
  tagalong: 'single',
});

/** The single-target-role weapons in `WEAPON_KINDS` order (specs/012-new-weapons-2 research.md R10). */
export const SINGLE_WEAPONS: readonly WeaponKind[] = Object.freeze(
  WEAPON_KINDS.filter((weapon) => WEAPON_ROLE[weapon] === 'single'),
);

/** The crowd-role weapons in `WEAPON_KINDS` order. */
export const CROWD_WEAPONS: readonly WeaponKind[] = Object.freeze(
  WEAPON_KINDS.filter((weapon) => WEAPON_ROLE[weapon] === 'crowd'),
);

/** One line of the damage bench: a weapon at a level, held as `benchDps` says. */
export interface BenchRow {
  readonly weapon: WeaponKind;
  /** Weapon level, 1..8. */
  readonly level: number;
  /** The one passive item held for a passive measure, or null for none. */
  readonly passive: { readonly item: ItemKind; readonly level: number } | null;
  readonly dummies: 1 | 5 | 30;
  /** Health removed per second over 1800 ticks. */
  readonly dps: number;
}

/** One line of the fused forms' bench (specs/018-fusions contracts/lab-cli.md). */
export interface FusedRow {
  readonly fused: FusedKind;
  readonly base: WeaponKind;
  readonly dummies: 1 | 5 | 30;
  /** Health removed per second over 1800 ticks. */
  readonly dps: number;
}

const TICKS_PER_MINUTE = 60 * TICKS_PER_SECOND;
/** FR-004's band: cap share within this many points of Dash, kill ratio in the range, Dash's share. */
const BAND_POINTS = 20;
const BAND_KILLS_MIN = 0.8;
const BAND_KILLS_MAX = 1.2;
const DASH_SHARE_MIN = 25;
const DASH_SHARE_MAX = 65;
/** The cap spec 008 defined the Band with, at which its cap shares are read (specs/030-harder-runs FR-006). */
const BAND_MINUTES = 10;
/** Runs shorter than this count as ended before 3:00. */
const EARLY_MINUTES = 3;
/** The options the limits of the Difficulty line belong to (specs/030-harder-runs FR-006). */
const DIFFICULTY_SEEDS = 20;
const DIFFICULTY_CAP = 20;
/** Difficulty: most runs at the cap in percent, the median time in minutes, most runs ended early. */
const DIFFICULTY_CAP_SHARE = 20;
const DIFFICULTY_MEDIAN_MIN = 8;
const DIFFICULTY_MEDIAN_MAX = 14;
const DIFFICULTY_EARLY: Readonly<Record<HeroKind, number>> = { dash: 6, brick: 5, orbit: 7 };
/** FR-008 (d): the lowest median time survived at least this share of the highest. */
const SPREAD_MIN = 0.8;
/** FR-008 (a): each weapon's level 8 against 30 dummies within this share of the median of all weapons. */
const CROWD_MIN = 0.75;
const CROWD_MAX = 1.25;
/** FR-008 (b): today's fully upgraded Bolt against 1 dummy, and the band around it. */
export const BOLT_REFERENCE_DPS = 142.0;
const BOLT_MIN = 0.9;
const BOLT_MAX = 1.1;
/** FR-008 (b): crowd weapons against 1 dummy, damage per second. */
const CROWD_SINGLE_MIN = 3;
const CROWD_SINGLE_MAX = 15;
/** specs/018-fusions FR-007 (a): a fused form against its level 8 weapon in its role. */
const MARGIN_MIN = 1.4;
const MARGIN_MAX = 1.8;
/** specs/018-fusions FR-007 (b): each fused form against 30 dummies, share of their median. */
const FUSED_MIN = 0.75;
const FUSED_MAX = 1.25;

/** specs/019-bosses-anvil FR-007 (a): each hero's median 3:00 defeat time, in seconds. */
const BOSS_MIN_SECONDS = 30;
const BOSS_MAX_SECONDS = 60;
/**
 * specs/024-bosses-streak-glyph FR-008 (c): the 6:00 Streak median within 12-60 s (Streak is a fast
 * boss) and the 9:00 Glyph median within 20-60 s.
 */
const LATE_BOSS_MIN_SECONDS: Readonly<Record<BossKind, number>> = {
  anvil: 30,
  streak: 12,
  glyph: 20,
};
const LATE_BOSS_MAX_SECONDS = 60;
const BOSS_ORDER: readonly BossKind[] = ['anvil', 'streak', 'glyph'];
const BOSS_NAMES: Readonly<Record<BossKind, string>> = {
  anvil: 'Anvil',
  streak: 'Streak',
  glyph: 'Glyph',
};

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
  /** Runs that reach 10:00, or the cap if lower, in percent of the runs: the Band's cap share. */
  readonly bandShare: number;
  /** Runs ended before 3:00. */
  readonly early: number;
  /** Minutes played. */
  readonly timeMedian: number;
  /** Minutes played, mean; a capped run counts as the cap. */
  readonly timeMean: number;
  readonly timeMin: number;
  readonly timeMax: number;
  readonly levelMedian: number;
  readonly killsMedian: number;
  readonly killsMean: number;
  readonly damageMedian: number;
}

/** Runs ended before 3:00. */
function endedEarly(rows: readonly { readonly ticks: number }[]): number {
  return rows.filter((row) => row.ticks < EARLY_MINUTES * TICKS_PER_MINUTE).length;
}

export function summarize(hero: HeroKind, rows: readonly RunRow[]): HeroSummary {
  const own = rows.filter((row) => row.hero === hero);
  const minutes = own.map((row) => row.ticks / TICKS_PER_MINUTE);
  const kills = own.map(killMeasure);
  const capped = own.filter((row) => row.capped).length;
  // A run that ends in the very step that reaches 10:00 does not count, as it is not capped there.
  const reached = own.filter(
    (row) => row.capped || row.ticks > BAND_MINUTES * TICKS_PER_MINUTE,
  ).length;
  return {
    hero,
    runs: own.length,
    capped,
    capShare: own.length === 0 ? NaN : (capped * 100) / own.length,
    bandShare: own.length === 0 ? NaN : (reached * 100) / own.length,
    early: endedEarly(own),
    timeMedian: median(minutes),
    timeMean: mean(minutes),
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
 * missing: for Brick and Orbit the cap share against Dash's and the kill ratio, then Dash's share. The
 * cap shares are `bandShare`, read at 10:00 whatever the cap.
 */
export function bandChecks(summaries: readonly HeroSummary[]): BandCheck[] | null {
  const dash = summaries.find((s) => s.hero === 'dash');
  const others = summaries.filter((s) => s.hero === 'brick' || s.hero === 'orbit');
  if (dash === undefined || others.length === 0) return null;
  const checks: BandCheck[] = [];
  for (const s of others) {
    const points = s.bandShare - dash.bandShare;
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
  const shareInside = dash.bandShare >= DASH_SHARE_MIN && dash.bandShare <= DASH_SHARE_MAX;
  checks.push({
    hero: 'dash',
    text: `cap share ${Math.round(dash.bandShare)}% (${where(shareInside)} ${DASH_SHARE_MIN}-${DASH_SHARE_MAX}%)`,
    inside: shareInside,
  });
  return checks;
}

/**
 * The band line: failing checks first, consecutive checks of one hero joined under its name. With a
 * cap above 10 minutes it says where the cap shares are read.
 */
export function bandLine(checks: readonly BandCheck[], capMinutes = BAND_MINUTES): string {
  const pass = checks.every((check) => check.inside);
  const ordered = [...checks.filter((c) => !c.inside), ...checks.filter((c) => c.inside)];
  const groups: string[] = [];
  let previous: HeroKind | null = null;
  for (const check of ordered) {
    if (check.hero === previous) groups[groups.length - 1] += `, ${check.text}`;
    else groups.push(`${check.hero} ${check.text}`);
    previous = check.hero;
  }
  const name = capMinutes > BAND_MINUTES ? 'Band (cap shares at 10:00)' : 'Band';
  return `${name}: ${groups.join('; ')}. Result: ${pass ? 'PASS' : 'FAIL'}`;
}

/** The spread line of FR-008 (d) (research.md R7), or null with fewer than two heroes. */
export function spreadLine(summaries: readonly HeroSummary[]): string | null {
  if (summaries.length < 2) return null;
  const medians = summaries.map((s) => s.timeMedian);
  const means = summaries.map((s) => s.timeMean);
  const ratio = Math.min(...medians) / Math.max(...medians);
  const meanRatio = Math.min(...means) / Math.max(...means);
  const inside = ratio >= SPREAD_MIN;
  return `Spread: lowest median time ${ratio.toFixed(2)} of highest (${where(inside)} ≥ ${SPREAD_MIN.toFixed(2)}); mean ${meanRatio.toFixed(2)} (informative). Result: ${inside ? 'PASS' : 'FAIL'}`;
}

/**
 * The Difficulty line of specs/030-harder-runs FR-006 (contracts/lab-cli.md), or null for options
 * other than the ones its limits belong to: solo runs on seeds 1-20 with random picks and a 20
 * minute cap.
 */
export function difficultyLine(
  options: LabOptions,
  summaries: readonly HeroSummary[],
): string | null {
  const { seeds, capMinutes, pick, players } = options;
  const ownSeeds =
    seeds.length === DIFFICULTY_SEEDS && seeds.every((seed, index) => seed === index + 1);
  if (!ownSeeds || capMinutes !== DIFFICULTY_CAP || pick !== 'random' || players !== 1) return null;
  let pass = true;
  const check = (text: string, inside: boolean): string => {
    if (!inside) pass = false;
    return inside ? text : `${text} (outside)`;
  };
  const parts = summaries.map((s) =>
    [
      check(`${s.hero} ${s.capped}/${s.runs} at the cap`, s.capShare <= DIFFICULTY_CAP_SHARE),
      check(
        `median ${s.timeMedian.toFixed(2)}`,
        s.timeMedian >= DIFFICULTY_MEDIAN_MIN && s.timeMedian <= DIFFICULTY_MEDIAN_MAX,
      ),
      check(`${s.early} before 3:00`, s.early <= DIFFICULTY_EARLY[s.hero]),
    ].join(', '),
  );
  const early = summaries.map((s) => DIFFICULTY_EARLY[s.hero]).join('/');
  return (
    `Difficulty: ${parts.join('; ')} (at most ${DIFFICULTY_CAP_SHARE}% at the cap, ` +
    `median ${DIFFICULTY_MEDIAN_MIN}-${DIFFICULTY_MEDIAN_MAX} min, at most ${early} before 3:00). ` +
    `Result: ${pass ? 'PASS' : 'FAIL'}`
  );
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** The weapon rows (no passive) of one weapon, by level and dummy count. */
function ownDps(rows: readonly BenchRow[], weapon: WeaponKind, level: number, dummies: number) {
  return rows.find(
    (r) => r.passive === null && r.weapon === weapon && r.level === level && r.dummies === dummies,
  )?.dps;
}

/**
 * FR-008 (c) on the bench rows: every weapon level deals at least as much as the level before
 * against every dummy group and more against at least one; every passive level raises its measure.
 * Returns the failing steps, for example "pulse 4 (30 dummies 96.10 < 97.30)" or "wideGrid 3".
 */
export function risingFailures(rows: readonly BenchRow[]): string[] {
  const failures: string[] = [];
  const weapons = [...new Set(rows.filter((r) => r.passive === null).map((r) => r.weapon))];
  for (const weapon of weapons) {
    const own = rows.filter((r) => r.passive === null && r.weapon === weapon);
    const levels = [...new Set(own.map((r) => r.level))].sort((a, b) => a - b);
    for (let i = 1; i < levels.length; i += 1) {
      const level = levels[i]!;
      const groups = [...new Set(own.map((r) => r.dummies))];
      let higher = false;
      const lower: string[] = [];
      for (const dummies of groups) {
        const now = ownDps(rows, weapon, level, dummies);
        const before = ownDps(rows, weapon, levels[i - 1]!, dummies);
        if (now === undefined || before === undefined) continue;
        if (now > before) higher = true;
        if (now < before) lower.push(`${dummies} dummies ${now.toFixed(2)} < ${before.toFixed(2)}`);
      }
      if (lower.length > 0) failures.push(`${weapon} ${level} (${lower.join(', ')})`);
      else if (!higher) failures.push(`${weapon} ${level} (no gain)`);
    }
  }
  const passives = [...new Set(rows.flatMap((r) => (r.passive === null ? [] : [r.passive.item])))];
  for (const item of passives) {
    const line = rows
      .filter((r) => r.passive?.item === item)
      .sort((a, b) => a.passive!.level - b.passive!.level);
    for (let i = 1; i < line.length; i += 1) {
      if (!(line[i]!.dps > line[i - 1]!.dps)) failures.push(`${item} ${line[i]!.passive!.level}`);
    }
  }
  return failures;
}

/** The Targets line of FR-008 (a), (b), (c) from the bench rows (contracts/lab-cli.md). */
export function targetsLine(rows: readonly BenchRow[]): string {
  const crowd = WEAPON_KINDS.map((weapon) => ({
    weapon,
    dps: ownDps(rows, weapon, 8, 30) ?? NaN,
  }));
  const crowdMedian = median(crowd.map((c) => c.dps));
  const aParts = crowd.map((c) => {
    const share = c.dps / crowdMedian;
    return {
      text: `${c.weapon} ${percent(share)}`,
      inside: share >= CROWD_MIN && share <= CROWD_MAX,
    };
  });
  const aInside = aParts.every((p) => p.inside);
  const singleParts = SINGLE_WEAPONS.map((weapon) => {
    const share = (ownDps(rows, weapon, 8, 1) ?? NaN) / BOLT_REFERENCE_DPS;
    const inside = share >= BOLT_MIN && share <= BOLT_MAX;
    return {
      text: `${weapon} ${percent(share)} of ${BOLT_REFERENCE_DPS.toFixed(1)} (${where(inside)} ${percent(BOLT_MIN)}-${percent(BOLT_MAX)})`,
      inside,
    };
  });
  const singleInside = singleParts.every((p) => p.inside);
  const crowdSingles = CROWD_WEAPONS.map((weapon) => ({
    weapon,
    dps: ownDps(rows, weapon, 8, 1) ?? NaN,
  }));
  const crowdSinglesInside = crowdSingles.every(
    ({ dps }) => dps >= CROWD_SINGLE_MIN && dps <= CROWD_SINGLE_MAX,
  );
  const failures = risingFailures(rows);
  const rising = failures.length === 0;
  const pass = aInside && singleInside && crowdSinglesInside && rising;
  return (
    `Targets: (a) L8 vs 30 within ${percent(CROWD_MIN)}-${percent(CROWD_MAX)} of median ${crowdMedian.toFixed(2)}: ` +
    `${aParts.map((p) => p.text).join(', ')} (${where(aInside)}); ` +
    `(b) L8 vs 1: ${singleParts.map((p) => p.text).join(', ')}, ` +
    `${crowdSingles.map((s) => `${s.weapon} ${s.dps.toFixed(2)}`).join(', ')} (${where(crowdSinglesInside)} ${CROWD_SINGLE_MIN}-${CROWD_SINGLE_MAX}); ` +
    `(c) every level rises: ${rising ? 'yes' : `no: ${failures.join('; ')}`}. Result: ${pass ? 'PASS' : 'FAIL'}`
  );
}

/** Dummies of a weapon's role: 1 for the single-target role, 30 for the crowd role. */
export function roleDummies(weapon: WeaponKind): 1 | 30 {
  return WEAPON_ROLE[weapon] === 'single' ? 1 : 30;
}

/** A fused form's damage per second against `dummies`, from its rows. */
function fusedDps(rows: readonly FusedRow[], fused: FusedKind, dummies: number): number {
  return rows.find((r) => r.fused === fused && r.dummies === dummies)?.dps ?? NaN;
}

/** The fused forms of `rows`, in row order. */
function fusedForms(rows: readonly FusedRow[]): FusedKind[] {
  return [...new Set(rows.map((r) => r.fused))];
}

/**
 * Each fused form's margin over its level 8 weapon in its role (FR-007 (a)): its damage per second
 * against the role's dummies over its base weapon's level 8 row.
 */
export function fusedMargins(
  bench: readonly BenchRow[],
  fused: readonly FusedRow[],
): { fused: FusedKind; base: WeaponKind; l8: number; margin: number }[] {
  return fusedForms(fused).map((form) => {
    const base = fused.find((r) => r.fused === form)!.base;
    const dummies = roleDummies(base);
    const l8 = ownDps(bench, base, 8, dummies) ?? NaN;
    return { fused: form, base, l8, margin: fusedDps(fused, form, dummies) / l8 };
  });
}

/** The Fusion targets line of specs/018-fusions FR-007 (a) and (b) (contracts/lab-cli.md). */
export function fusionTargetsLine(bench: readonly BenchRow[], fused: readonly FusedRow[]): string {
  const margins = fusedMargins(bench, fused);
  const aInside = margins.every((m) => m.margin >= MARGIN_MIN && m.margin <= MARGIN_MAX);
  const crowd = fusedForms(fused).map((form) => ({ form, dps: fusedDps(fused, form, 30) }));
  const crowdMedian = median(crowd.map((c) => c.dps));
  const bParts = crowd.map((c) => ({ form: c.form, share: c.dps / crowdMedian }));
  const bInside = bParts.every((p) => p.share >= FUSED_MIN && p.share <= FUSED_MAX);
  const pass = aInside && bInside;
  return (
    `Fusion targets: (a) margin in role within ${MARGIN_MIN.toFixed(2)}-${MARGIN_MAX.toFixed(2)}: ` +
    `${margins.map((m) => `${m.fused} ${m.margin.toFixed(2)}`).join(', ')} (${where(aInside)}); ` +
    `(b) vs 30 within ${percent(FUSED_MIN)}-${percent(FUSED_MAX)} of median ${crowdMedian.toFixed(2)}: ` +
    `${bParts.map((p) => `${p.form} ${percent(p.share)}`).join(', ')} (${where(bInside)}). ` +
    `Result: ${pass ? 'PASS' : 'FAIL'}`
  );
}

/** One round 1 boss kind's fights of one hero (specs/024-bosses-streak-glyph contracts/lab-cli.md). */
export interface BossFights {
  /** Median seconds from arrival to defeat; Infinity when an undefeated boss is the median; NaN over no fights. */
  readonly median: number;
  /** Fights the median read. */
  readonly fights: number;
  /** Fights the cap ended before 60 s, left out of the median. */
  readonly cut: number;
}

/** One hero's line of the Bosses table (specs/024-bosses-streak-glyph contracts/lab-cli.md). */
export interface BossSummary {
  readonly hero: HeroKind;
  readonly runs: number;
  readonly met: number;
  readonly defeated: number;
  /** The 3:00 Anvil, the 6:00 Streak and the 9:00 Glyph. */
  readonly kinds: Readonly<Record<BossKind, BossFights>>;
  /** Median of the Anvil base health over the bench dps of the build held at the 3:00 arrival, in seconds. */
  readonly benchEstimate: number;
  /** Median health lost per run to attack hits and burning paths. */
  readonly attackDamageMedian: number;
}

function bossFights(rows: readonly RunRow[], kind: BossKind): BossFights {
  const times = rows.flatMap((row) => {
    const time = row.bossTimes[kind];
    if (time === undefined) return [];
    return [time === null ? Infinity : time / TICKS_PER_SECOND];
  });
  return {
    median: median(times),
    fights: times.length,
    cut: rows.filter((row) => row.bossCuts[kind]).length,
  };
}

export function summarizeBosses(hero: HeroKind, rows: readonly RunRow[]): BossSummary {
  const own = rows.filter((row) => row.hero === hero);
  const atBoss = own.filter((row) => row.bossTimes.anvil !== undefined);
  const estimates = atBoss.flatMap((row) =>
    row.bossDps === null ? [] : [row.bossDps > 0 ? BOSS_BASE_HEALTH.anvil / row.bossDps : Infinity],
  );
  return {
    hero,
    runs: own.length,
    met: own.reduce((sum, row) => sum + row.bossesMet, 0),
    defeated: own.reduce((sum, row) => sum + row.bossesDefeated, 0),
    kinds: {
      anvil: bossFights(own, 'anvil'),
      streak: bossFights(own, 'streak'),
      glyph: bossFights(own, 'glyph'),
    },
    benchEstimate: median(estimates),
    attackDamageMedian: median(own.map((row) => row.attackDamage + row.burnDamage)),
  };
}

function seconds(value: number): string {
  if (Number.isNaN(value)) return '–';
  return value === Infinity ? `>${BOSS_MAX_SECONDS}` : value.toFixed(1);
}

/** A Bosses table cell: the median, then how many fights it read and how many the cap cut. */
function fightsCell(f: BossFights): string {
  if (f.fights === 0) return '–';
  return `${seconds(f.median)} (${f.fights}${f.cut > 0 ? `, ${f.cut} cut` : ''})`;
}

function within(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

/**
 * specs/019-bosses-anvil FR-007 (a): every hero's median 3:00 Anvil defeat lies within 30-60 s;
 * specs/024-bosses-streak-glyph FR-008 (c): every hero's median 6:00 Streak defeat lies within
 * 12-60 s and median 9:00 Glyph defeat within 20-60 s. An undefeated median, or one over no fights, is outside.
 */
export function bossTargetsLine(summaries: readonly BossSummary[]): string {
  const aInside = summaries.every((s) =>
    within(s.kinds.anvil.median, BOSS_MIN_SECONDS, BOSS_MAX_SECONDS),
  );
  const aParts = summaries.map((s) => `${s.hero} ${seconds(s.kinds.anvil.median)}`).join(', ');
  const late: readonly BossKind[] = BOSS_ORDER.filter((kind) => kind !== 'anvil');
  const outside = summaries.flatMap((s) =>
    late
      .filter(
        (kind) => !within(s.kinds[kind].median, LATE_BOSS_MIN_SECONDS[kind], LATE_BOSS_MAX_SECONDS),
      )
      .map((kind) => `${s.hero} ${BOSS_NAMES[kind]}`),
  );
  const cParts = summaries
    .map((s) => `${s.hero} ${late.map((kind) => seconds(s.kinds[kind].median)).join('/')}`)
    .join(', ');
  const cWhere = outside.length === 0 ? 'inside' : `${outside.join(', ')} outside`;
  const pass = aInside && outside.length === 0;
  return (
    `Boss targets: (a) median 3:00 Anvil defeat within ${BOSS_MIN_SECONDS}-${BOSS_MAX_SECONDS} s: ${aParts} (${where(aInside)}); ` +
    `(c) median 6:00 Streak defeat within ${LATE_BOSS_MIN_SECONDS.streak}-${LATE_BOSS_MAX_SECONDS} s and 9:00 Glyph within ${LATE_BOSS_MIN_SECONDS.glyph}-${LATE_BOSS_MAX_SECONDS} s: ${cParts} (${cWhere}). ` +
    `Result: ${pass ? 'PASS' : 'FAIL'}`
  );
}

function seedRange(seeds: readonly number[]): string {
  const first = seeds[0];
  const last = seeds[seeds.length - 1];
  return first === last ? `${first}` : `${first}-${last}`;
}

function wholeOrOne(value: number): string {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
}

/** The heading and the settings line both reports start with. */
function reportHead(options: LabOptions): string[] {
  const players = options.players > 1 ? `, players ${options.players}` : '';
  return [
    '# Blocky Survivors balance lab',
    '',
    `Settings: seeds ${seedRange(options.seeds)}, cap ${options.capMinutes} min, pick ${options.pick}${players}, bot gap ${BOT_GAP} delay ${BOT_DELAY}.`,
  ];
}

/** One hero's line of the rooms report (specs/030-harder-runs contracts/lab-cli.md). */
export interface RoomSummary {
  readonly hero: HeroKind;
  readonly runs: number;
  readonly capped: number;
  /** Minutes played. */
  readonly timeMedian: number;
  readonly timeMean: number;
  readonly timeMin: number;
  readonly timeMax: number;
  /** Rooms ended before 3:00. */
  readonly early: number;
  /** Median of the rooms' highest levels. */
  readonly levelMedian: number;
  readonly revivesMedian: number;
  /** Median minutes of the same hero's solo runs on the same seeds, cap and picks. */
  readonly soloMedian: number;
}

export function summarizeRooms(
  hero: HeroKind,
  solo: readonly RunRow[],
  rooms: readonly RoomRow[],
): RoomSummary {
  const own = rooms.filter((row) => row.hero === hero);
  const minutes = own.map((row) => row.ticks / TICKS_PER_MINUTE);
  return {
    hero,
    runs: own.length,
    capped: own.filter((row) => row.capped).length,
    timeMedian: median(minutes),
    timeMean: mean(minutes),
    timeMin: Math.min(...minutes),
    timeMax: Math.max(...minutes),
    early: endedEarly(own),
    levelMedian: median(own.map((row) => row.level)),
    revivesMedian: median(own.map((row) => row.revives)),
    soloMedian: summarize(hero, solo).timeMedian,
  };
}

/** The Rooms line: no hero's room median is above its solo median (specs/030-harder-runs SC-004). */
export function roomsLine(players: number, summaries: readonly RoomSummary[]): string {
  const above = (s: RoomSummary): boolean => s.timeMedian > s.soloMedian;
  const parts = summaries.map(
    (s) =>
      `${s.hero} ${s.timeMedian.toFixed(2)} of solo ${s.soloMedian.toFixed(2)}${above(s) ? ' (above)' : ''}`,
  );
  const pass = !summaries.some(above);
  return `Rooms (${players} players): ${parts.join(', ')}. No room median above its solo median: ${pass ? 'yes' : 'no'}. Result: ${pass ? 'PASS' : 'FAIL'}`;
}

/** The Markdown report of rooms of 2 to 4 heroes (specs/030-harder-runs contracts/lab-cli.md). */
export function renderRoomsReport(
  options: LabOptions,
  solo: readonly RunRow[],
  rooms: readonly RoomRow[],
): string {
  const summaries = options.heroes.map((hero) => summarizeRooms(hero, solo, rooms));
  const lines = [
    ...reportHead(options),
    '',
    '| Hero | Capped | Time median | Time mean | Time min | Time max | Ended before 3:00 | Level median | Revives median | Solo time median |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...summaries.map(
      (s) =>
        `| ${s.hero} | ${s.capped}/${s.runs} | ${s.timeMedian.toFixed(2)} | ${s.timeMean.toFixed(2)} | ${s.timeMin.toFixed(2)} | ${s.timeMax.toFixed(2)} | ${s.early}/${s.runs} | ${wholeOrOne(s.levelMedian)} | ${wholeOrOne(s.revivesMedian)} | ${s.soloMedian.toFixed(2)} |`,
    ),
    '',
    roomsLine(options.players, summaries),
  ];
  return `${lines.join('\n')}\n`;
}

/**
 * The Markdown report of contracts/lab-cli.md; the same bytes for the same rows and options. With
 * `fused` rows (specs/018-fusions contracts/lab-cli.md) the bench gains the Fused forms section and
 * the report the Fusion targets line.
 */
export function renderReport(
  options: LabOptions,
  rows: readonly RunRow[],
  benchRows: readonly BenchRow[] | null,
  fused: readonly FusedRow[] | null = null,
): string {
  const lines: string[] = [
    ...reportHead(options),
    '',
    '| Hero | Capped | Cap share | Time median | Time mean | Time min | Time max | Level median | Kills/min (5 min) median | Kills/min (5 min) mean | Damage/min (5 min) median | Ended before 3:00 |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
  ];
  const summaries = options.heroes.map((hero) => summarize(hero, rows));
  for (const s of summaries) {
    lines.push(
      `| ${s.hero} | ${s.capped}/${s.runs} | ${Math.round(s.capShare)}% | ${s.timeMedian.toFixed(2)} | ${s.timeMean.toFixed(2)} | ${s.timeMin.toFixed(2)} | ${s.timeMax.toFixed(2)} | ${wholeOrOne(s.levelMedian)} | ${s.killsMedian.toFixed(1)} | ${s.killsMean.toFixed(1)} | ${s.damageMedian.toFixed(1)} | ${s.early}/${s.runs} |`,
    );
  }
  const checks = bandChecks(summaries);
  if (checks !== null) lines.push('', bandLine(checks, options.capMinutes));
  const spread = spreadLine(summaries);
  if (spread !== null) lines.push('', spread);
  const difficulty = difficultyLine(options, summaries);
  if (difficulty !== null) lines.push('', difficulty);
  const bosses = options.heroes.map((hero) => summarizeBosses(hero, rows));
  lines.push(
    '',
    '### Bosses',
    '',
    '| Hero | Runs | Met | Defeated | 3:00 Anvil (s) | 6:00 Streak (s) | 9:00 Glyph (s) | Anvil bench estimate (s) | Median attack + burn damage |',
    '|---|---|---|---|---|---|---|---|---|',
  );
  for (const b of bosses) {
    const cells = BOSS_ORDER.map((kind) => fightsCell(b.kinds[kind])).join(' | ');
    lines.push(
      `| ${b.hero} | ${b.runs} | ${b.met} | ${b.defeated} | ${cells} | ${seconds(b.benchEstimate)} | ${wholeOrOne(b.attackDamageMedian)} |`,
    );
  }
  lines.push('', bossTargetsLine(bosses));
  if (benchRows !== null) {
    lines.push(
      '',
      '## Damage bench (damage per second, 30 s; own hero, no passive items)',
      '',
      '| Weapon | Level | 1 dummy | 5 dummies | 30 dummies |',
      '|---|---|---|---|---|',
    );
    const own = benchRows.filter((row) => row.passive === null);
    const keys: string[] = [];
    for (const row of own) {
      const key = `${row.weapon} | ${row.level}`;
      if (!keys.includes(key)) keys.push(key);
    }
    for (const key of keys) {
      const line = own.filter((row) => `${row.weapon} | ${row.level}` === key);
      const dps = (dummies: number) =>
        line.find((row) => row.dummies === dummies)?.dps.toFixed(2) ?? '-';
      lines.push(`| ${key} | ${dps(1)} | ${dps(5)} | ${dps(30)} |`);
    }
    const passiveLines: string[] = [];
    const items = [
      ...new Set(benchRows.flatMap((r) => (r.passive === null ? [] : [r.passive.item]))),
    ];
    for (const item of items) {
      const line = benchRows.filter((r) => r.passive?.item === item);
      const first = line[0]!;
      const cells = [0, 1, 2, 3, 4, 5].map(
        (level) => line.find((r) => r.passive!.level === level)?.dps.toFixed(2) ?? '-',
      );
      const measure = `${first.weapon} ${first.level}, ${first.dummies} ${first.dummies === 1 ? 'dummy' : 'dummies'}`;
      passiveLines.push(`| ${item} | ${measure} | ${cells.join(' | ')} |`);
    }
    if (passiveLines.length > 0) {
      lines.push(
        '',
        '## Passive measures (damage per second, 30 s)',
        '',
        '| Passive | Measure | 0 | 1 | 2 | 3 | 4 | 5 |',
        '|---|---|---|---|---|---|---|---|',
        ...passiveLines,
      );
    }
    if (fused !== null && fused.length > 0) {
      lines.push(
        '',
        '## Fused forms (damage per second, 30 s; held as the base weapon, no passive items)',
        '',
        '| Fused form | Base | vs 1 | vs 5 | vs 30 | L8 in role | Margin |',
        '|---|---|---|---|---|---|---|',
      );
      for (const m of fusedMargins(benchRows, fused)) {
        const dps = (dummies: number) => fusedDps(fused, m.fused, dummies).toFixed(2);
        lines.push(
          `| ${m.fused} | ${m.base} | ${dps(1)} | ${dps(5)} | ${dps(30)} | ${m.l8.toFixed(2)} (${roleDummies(m.base)}) | ${m.margin.toFixed(2)} |`,
        );
      }
    }
    lines.push('', targetsLine(benchRows));
    if (fused !== null && fused.length > 0) lines.push('', fusionTargetsLine(benchRows, fused));
  }
  return `${lines.join('\n')}\n`;
}
