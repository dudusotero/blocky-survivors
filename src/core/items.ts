import type { FusedKind, ItemKind, PassiveKind, SlotWeapon, WeaponKind } from './types';

/**
 * The build's items and their levels (specs/009-build-slots spec, "Weapon level tables" and "Passive
 * items"; research.md R2). Every number is original to Blocky Survivors and tuned with the balance
 * lab; tuning edits these tables, never a rule.
 */

/** Every weapon in its fixed order: the order of NEW weapon cards. */
export const WEAPON_KINDS: readonly WeaponKind[] = Object.freeze([
  'bolt',
  'pulse',
  'satellites',
  'hopwire',
  'stamper',
  'skimmer',
  'swath',
  'emberstep',
  'tagalong',
]);

/** Every passive in its fixed order: the order of NEW passive cards. */
export const PASSIVE_KINDS: readonly PassiveKind[] = Object.freeze([
  'hardEdge',
  'tightSpring',
  'wideGrid',
  'spareParts',
  'quickStep',
  'sturdyFrame',
  'gemPull',
  'thickPlating',
  'selfRepair',
  'fastLearner',
]);

/**
 * Every fused form in its base weapons' order (specs/018-fusions research.md R1): `FUSED_KINDS[i]`
 * is the fused form of `WEAPON_KINDS[i]`.
 */
export const FUSED_KINDS: readonly FusedKind[] = Object.freeze([
  'rivetstorm',
  'plateshock',
  'lodestar',
  'forkwire',
  'quakeblock',
  'scatterskim',
  'crosscut',
  'cinderpath',
  'entourage',
]);

/** Highest level of every weapon. */
export const WEAPON_TOP_LEVEL = 8;

export interface BoltRow {
  /** Damage per Bolt. */
  readonly damage: number;
  /** Ticks between shots, before hero passives and passive items. */
  readonly ticks: number;
  /** Bolts per shot. */
  readonly count: number;
}

export interface PulseRow {
  /** Half side of the area around the holder. */
  readonly half: number;
  /** Damage per pulse to each enemy inside. */
  readonly damage: number;
  /** Ticks between pulses, before hero passives and passive items. */
  readonly ticks: number;
}

export interface SatellitesRow {
  readonly count: number;
  /** Damage per hit of a satellite or a tether. */
  readonly damage: number;
  /** Turn units per tick (`TURN` = 5040 per turn). */
  readonly speed: number;
  /** Ticks before the Satellites may hit the same enemy again, before hero passives. */
  readonly rehit: number;
}

export interface HopwireRow {
  /** Enemies hit per strike. */
  readonly hits: number;
  /** Damage per hit. */
  readonly damage: number;
  /** Ticks between strikes, before hero passives and passive items. */
  readonly ticks: number;
  /** Largest distance from one hit enemy's centre to the next. */
  readonly jump: number;
}

export interface StamperRow {
  /** Blocks per drop. */
  readonly blocks: number;
  /** Impact half side of each block. */
  readonly half: number;
  /** Damage per block hit. */
  readonly damage: number;
  /** Ticks between drops, before hero passives and passive items. */
  readonly ticks: number;
}

export interface SkimmerRow {
  /** Tiles per throw. */
  readonly tiles: number;
  /** Damage per tile hit. */
  readonly damage: number;
  /** Ticks between throws, before hero passives and passive items. */
  readonly ticks: number;
  /** Units a tile flies per tick, out and back. */
  readonly speed: number;
}

export interface SwathRow {
  /** Damage per enemy per swipe. */
  readonly damage: number;
  /** Ticks between swipes, before hero passives and passive items. */
  readonly ticks: number;
  /** Width of the swipe across the facing, before Wide Grid. */
  readonly width: number;
}

export interface EmberstepRow {
  /** Damage per enemy per burn. */
  readonly damage: number;
  /** Half side of each new tile, before Wide Grid. */
  readonly half: number;
  /** Ticks each new tile lives, before Spare Parts. */
  readonly life: number;
}

export interface TagalongRow {
  /** Drones before Spare Parts. */
  readonly drones: number;
  /** Damage per shot. */
  readonly damage: number;
  /** Ticks between volleys, before hero passives and passive items. */
  readonly ticks: number;
  /** Range from each drone's centre, before Wide Grid. */
  readonly range: number;
}

export interface WeaponRows {
  readonly bolt: readonly BoltRow[];
  readonly pulse: readonly PulseRow[];
  readonly satellites: readonly SatellitesRow[];
  readonly hopwire: readonly HopwireRow[];
  readonly stamper: readonly StamperRow[];
  readonly skimmer: readonly SkimmerRow[];
  readonly swath: readonly SwathRow[];
  readonly emberstep: readonly EmberstepRow[];
  readonly tagalong: readonly TagalongRow[];
}

/**
 * Absolute stats of each weapon at levels 1 to 8 (index 0 is level 1). Level 1 is the weapon as a
 * run starts with it; Bolt's level 8 equals spec 008's fully upgraded Bolt. Tuned with the balance
 * lab (specs/009-build-slots T048): levels 2 to 7 stay modest so a hero standing still dies (spec 001
 * SC-003) and level 8 meets FR-008's bench targets; Satellites keep research.md R6's re-hit steps
 * in step with count and speed steps.
 */
export const WEAPON_LEVELS: WeaponRows = Object.freeze({
  bolt: Object.freeze([
    { damage: 1, ticks: 45, count: 1 },
    { damage: 1.3, ticks: 45, count: 2 },
    { damage: 1.5, ticks: 42, count: 2 },
    { damage: 1.5, ticks: 39, count: 3 },
    { damage: 1.7, ticks: 39, count: 4 },
    { damage: 2.5, ticks: 33, count: 4 },
    { damage: 2.5, ticks: 27, count: 5 },
    { damage: 6, ticks: 15, count: 6 },
  ]),
  pulse: Object.freeze([
    { half: 60, damage: 0.2025, ticks: 15 },
    { half: 60, damage: 0.2075, ticks: 15 },
    { half: 62, damage: 0.2075, ticks: 15 },
    { half: 62, damage: 0.215, ticks: 15 },
    { half: 64, damage: 0.2275, ticks: 15 },
    { half: 64, damage: 0.24, ticks: 15 },
    { half: 66, damage: 0.26, ticks: 15 },
    { half: 66, damage: 1.25, ticks: 15 },
  ]),
  satellites: Object.freeze([
    { count: 2, damage: 0.48, speed: 72, rehit: 20 },
    { count: 3, damage: 0.48, speed: 72, rehit: 20 },
    { count: 3, damage: 0.49, speed: 72, rehit: 20 },
    { count: 4, damage: 0.49, speed: 82, rehit: 20 },
    { count: 4, damage: 0.5, speed: 82, rehit: 17 },
    { count: 5, damage: 0.5, speed: 92, rehit: 17 },
    { count: 5, damage: 0.55, speed: 92, rehit: 14 },
    { count: 6, damage: 1, speed: 92, rehit: 14 },
  ]),
  // Starting values of specs/011-new-weapons-1 "Weapon level tables", tuned in its balance slice.
  hopwire: Object.freeze([
    { hits: 3, damage: 2, ticks: 60, jump: 80 },
    { hits: 4, damage: 2, ticks: 60, jump: 80 },
    { hits: 4, damage: 2.5, ticks: 60, jump: 80 },
    { hits: 5, damage: 2.5, ticks: 54, jump: 80 },
    { hits: 5, damage: 3, ticks: 54, jump: 96 },
    { hits: 6, damage: 3, ticks: 48, jump: 96 },
    { hits: 7, damage: 3.5, ticks: 48, jump: 96 },
    { hits: 12, damage: 6, ticks: 30, jump: 96 },
  ]),
  // specs/011-new-weapons-1 "Weapon level tables", tuned on the damage bench with smaller impact
  // squares and a shorter level-8 step, each level raising the same stats (research.md R11).
  stamper: Object.freeze([
    { blocks: 1, half: 26, damage: 2, ticks: 75 },
    { blocks: 2, half: 26, damage: 2, ticks: 75 },
    { blocks: 2, half: 26, damage: 2.5, ticks: 75 },
    { blocks: 2, half: 28, damage: 2.5, ticks: 69 },
    { blocks: 3, half: 28, damage: 2.5, ticks: 69 },
    { blocks: 3, half: 30, damage: 3, ticks: 69 },
    { blocks: 4, half: 30, damage: 3, ticks: 63 },
    { blocks: 5, half: 30, damage: 4, ticks: 54 },
  ]),
  // specs/011-new-weapons-1 "Weapon level tables".
  skimmer: Object.freeze([
    { tiles: 1, damage: 2, ticks: 90, speed: 7 },
    { tiles: 2, damage: 2, ticks: 90, speed: 7 },
    { tiles: 2, damage: 3, ticks: 90, speed: 7 },
    { tiles: 2, damage: 3, ticks: 80, speed: 8 },
    { tiles: 3, damage: 3, ticks: 80, speed: 8 },
    { tiles: 3, damage: 3.5, ticks: 80, speed: 9 },
    { tiles: 3, damage: 3.5, ticks: 78, speed: 9 },
    { tiles: 4, damage: 4.5, ticks: 70, speed: 9 },
  ]),
  // specs/012-new-weapons-2 "Weapon level tables", tuned with the bench (research.md R12): width
  // steps of +40 at levels 3, 5 and 7 so each crosses a ring of packed dummies, level 8 damage 4.5.
  swath: Object.freeze([
    { damage: 2, ticks: 60, width: 90 },
    { damage: 2.5, ticks: 60, width: 90 },
    { damage: 2.5, ticks: 60, width: 130 },
    { damage: 3, ticks: 54, width: 130 },
    { damage: 3, ticks: 54, width: 170 },
    { damage: 3.5, ticks: 48, width: 170 },
    { damage: 3.5, ticks: 42, width: 210 },
    { damage: 4.5, ticks: 30, width: 210 },
  ]),
  // specs/012-new-weapons-2 "Weapon level tables", tuned with the bench (research.md R12): a +8
  // half-side step at level 5 (28 → 36, then 40 at level 7) so level 5 crosses a ring of packed
  // dummies, level 8 damage 3. Burns every EMBERSTEP_BURN_TICKS at every level.
  emberstep: Object.freeze([
    { damage: 0.5, half: 24, life: 120 },
    { damage: 0.75, half: 24, life: 120 },
    { damage: 0.75, half: 28, life: 180 },
    { damage: 1, half: 28, life: 180 },
    { damage: 1, half: 36, life: 240 },
    { damage: 1.5, half: 36, life: 240 },
    { damage: 1.5, half: 40, life: 300 },
    { damage: 3, half: 40, life: 300 },
  ]),
  // specs/012-new-weapons-2 "Weapon level tables" (research.md R12: kept unless the bench needs it).
  tagalong: Object.freeze([
    { drones: 1, damage: 2, ticks: 40, range: 200 },
    { drones: 1, damage: 3, ticks: 40, range: 200 },
    { drones: 1, damage: 3, ticks: 34, range: 200 },
    { drones: 2, damage: 3, ticks: 34, range: 200 },
    { drones: 2, damage: 4, ticks: 34, range: 240 },
    { drones: 2, damage: 4, ticks: 28, range: 240 },
    { drones: 2, damage: 6, ticks: 28, range: 240 },
    { drones: 2, damage: 12, ticks: 10, range: 240 },
  ]),
});

export interface RivetstormRow extends BoltRow {
  /** Enemies each rivet hits before it stops. */
  readonly pierce: number;
  /** Damage share of a rivet's hits after its first. */
  readonly pierceShare: number;
}

export interface PlateshockRow extends PulseRow {
  /** Every this many pulses one is heavy. */
  readonly heavyEvery: number;
  /** Damage factor of a heavy pulse. */
  readonly heavyFactor: number;
}

export interface LodestarRow extends SatellitesRow {
  /** How much farther out the second ring sits, before Wide Grid. */
  readonly outerGap: number;
}

export interface ForkwireRow extends HopwireRow {
  /** Enemies each hit passes the spark on to (`hits` is the per-strike hit limit). */
  readonly forks: number;
}

export interface QuakeblockRow extends StamperRow {
  /** Half side of the wide square around each impact, before Wide Grid. */
  readonly wideHalf: number;
  /** Damage share of a hit in the wide square only. */
  readonly shock: number;
}

export interface ScatterskimRow extends SkimmerRow {
  /** Shards each tile splits into at its reach. */
  readonly shards: number;
  /** Turn units between two shards of the fan (`TURN` = 5040). */
  readonly spread: number;
}

export interface CrosscutRow extends SwathRow {
  /** Bars per swipe before Spare Parts. */
  readonly bars: number;
}

export interface CinderpathRow extends EmberstepRow {
  /** Ticks between two burns, before passives. */
  readonly burnTicks: number;
}

export interface EntourageRow extends TagalongRow {
  /** Half side of the splash square around each shot's target, before Wide Grid. */
  readonly splashHalf: number;
  /** Damage share of a splash hit. */
  readonly splash: number;
}

export interface FusedRows {
  readonly rivetstorm: RivetstormRow;
  readonly plateshock: PlateshockRow;
  readonly lodestar: LodestarRow;
  readonly forkwire: ForkwireRow;
  readonly quakeblock: QuakeblockRow;
  readonly scatterskim: ScatterskimRow;
  readonly crosscut: CrosscutRow;
  readonly cinderpath: CinderpathRow;
  readonly entourage: EntourageRow;
}

/**
 * Stats of each fused form (specs/018-fusions data-model.md "Fused rows"): its base weapon's level 8
 * row plus its new behaviour's numbers, starting at the spec's "Fusion table" values. Tuning edits
 * only these rows (FR-007), in the feature's balance slice.
 */
export const FUSED_STATS: FusedRows = Object.freeze({
  rivetstorm: { damage: 6, ticks: 15, count: 9, pierce: 3, pierceShare: 0.2 },
  plateshock: { half: 66, damage: 1.3, ticks: 15, heavyEvery: 3, heavyFactor: 3 },
  lodestar: { count: 6, damage: 1.1, speed: 92, rehit: 10, outerGap: 48 },
  forkwire: { hits: 16, damage: 7.5, ticks: 30, jump: 96, forks: 2 },
  quakeblock: { blocks: 5, half: 30, damage: 4, ticks: 54, wideHalf: 60, shock: 0.45 },
  scatterskim: { tiles: 4, damage: 4.5, ticks: 70, speed: 9, shards: 3, spread: 336 },
  crosscut: { damage: 4.5, ticks: 30, width: 210, bars: 4 },
  cinderpath: { damage: 3.25, half: 40, life: 416, burnTicks: 13 },
  entourage: { drones: 3, damage: 12, ticks: 10, range: 240, splashHalf: 24, splash: 0.08 },
});

/** A passive's top level and what each level adds (levels add; spec "Passive items"). */
export interface PassiveStats {
  readonly top: number;
  readonly step: number;
}

/**
 * Hard Edge: damage share of every weapon; Tight Spring: weapon timer share cut (a whole percent per
 * level, so timers stay integer maths); Wide Grid: area share (Bolt's hit square, Pulse's area,
 * the satellite ring); Spare Parts: one more Bolt per shot and satellite (and `SPARE_PARTS_PULSE_ECHO`
 * for Pulse); Quick Step: hero speed per tick; Sturdy Frame: maximum health (and health healed when
 * taken); Gem Pull: pickup radius; Thick Plating: contact damage share cut; Self Repair: health
 * regained per tick; Fast Learner: experience share per gem.
 */
export const PASSIVE_STATS: Readonly<Record<PassiveKind, PassiveStats>> = Object.freeze({
  hardEdge: { top: 5, step: 0.17 },
  tightSpring: { top: 5, step: 0.08 },
  wideGrid: { top: 5, step: 0.08 },
  spareParts: { top: 2, step: 1 },
  quickStep: { top: 5, step: 0.2 },
  sturdyFrame: { top: 5, step: 20 },
  gemPull: { top: 5, step: 24 },
  thickPlating: { top: 5, step: 0.02 },
  selfRepair: { top: 5, step: 0.002 },
  fastLearner: { top: 5, step: 0.08 },
});

/** Spare Parts on Pulse: each level folds an echo of this share into every pulse's damage. */
export const SPARE_PARTS_PULSE_ECHO = 0.2;

/** Whether `item` is a base weapon (not a fused form). */
export function isWeapon(item: ItemKind): item is WeaponKind {
  return (WEAPON_KINDS as readonly string[]).includes(item);
}

/** Whether `item` is a fused form. */
export function isFused(item: ItemKind): item is FusedKind {
  return (FUSED_KINDS as readonly string[]).includes(item);
}

/** Whether `item` goes into a weapon slot: a base weapon or a fused form. */
export function isSlotWeapon(item: ItemKind): item is SlotWeapon {
  return isWeapon(item) || isFused(item);
}

/** The base weapon of a slot's item: itself for a base weapon, the weapon it fused from otherwise. */
export function baseWeapon(item: SlotWeapon): WeaponKind {
  return isFused(item) ? WEAPON_KINDS[FUSED_KINDS.indexOf(item)]! : item;
}

/** The fused form of `weapon`. */
export function fusedForm(weapon: WeaponKind): FusedKind {
  return FUSED_KINDS[WEAPON_KINDS.indexOf(weapon)]!;
}

/** Highest level of `item`: a fused form has one level. */
export function topLevel(item: ItemKind): number {
  if (isFused(item)) return 1;
  return isWeapon(item) ? WEAPON_TOP_LEVEL : PASSIVE_STATS[item].top;
}

/** A stat a level can change, for the card text (`src/ui/text.ts` words each one). */
export type StatKey =
  | 'boltDamage'
  | 'boltCount'
  | 'boltTicks'
  | 'pulseDamage'
  | 'pulseHalf'
  | 'pulseTicks'
  | 'satelliteCount'
  | 'satelliteDamage'
  | 'satelliteSpeed'
  | 'satelliteRehit'
  | 'hopwireHits'
  | 'hopwireDamage'
  | 'hopwireTicks'
  | 'hopwireJump'
  | 'stamperBlocks'
  | 'stamperHalf'
  | 'stamperDamage'
  | 'stamperTicks'
  | 'skimmerTiles'
  | 'skimmerDamage'
  | 'skimmerTicks'
  | 'skimmerSpeed'
  | 'swathDamage'
  | 'swathTicks'
  | 'swathWidth'
  | 'emberstepDamage'
  | 'emberstepHalf'
  | 'emberstepLife'
  | 'tagalongDrones'
  | 'tagalongDamage'
  | 'tagalongTicks'
  | 'tagalongRange'
  | 'damageShare'
  | 'timerShare'
  | 'areaShare'
  | 'amount'
  | 'moveSpeed'
  | 'maxHealth'
  | 'pickupRadius'
  | 'contactShare'
  | 'regen'
  | 'xpShare';

export interface StatChange {
  readonly stat: StatKey;
  /** New value minus old value (negative for shorter timers), rounded to 3 decimals. */
  readonly amount: number;
}

/** Each weapon's stats in the order a card lists them, with the row field each one reads. */
const WEAPON_STAT_ORDER: {
  readonly [W in WeaponKind]: readonly (readonly [StatKey, keyof WeaponRows[W][number]])[];
} = {
  bolt: [
    ['boltDamage', 'damage'],
    ['boltCount', 'count'],
    ['boltTicks', 'ticks'],
  ],
  pulse: [
    ['pulseDamage', 'damage'],
    ['pulseHalf', 'half'],
    ['pulseTicks', 'ticks'],
  ],
  satellites: [
    ['satelliteCount', 'count'],
    ['satelliteDamage', 'damage'],
    ['satelliteSpeed', 'speed'],
    ['satelliteRehit', 'rehit'],
  ],
  hopwire: [
    ['hopwireHits', 'hits'],
    ['hopwireDamage', 'damage'],
    ['hopwireTicks', 'ticks'],
    ['hopwireJump', 'jump'],
  ],
  stamper: [
    ['stamperBlocks', 'blocks'],
    ['stamperHalf', 'half'],
    ['stamperDamage', 'damage'],
    ['stamperTicks', 'ticks'],
  ],
  skimmer: [
    ['skimmerTiles', 'tiles'],
    ['skimmerDamage', 'damage'],
    ['skimmerTicks', 'ticks'],
    ['skimmerSpeed', 'speed'],
  ],
  swath: [
    ['swathDamage', 'damage'],
    ['swathTicks', 'ticks'],
    ['swathWidth', 'width'],
  ],
  emberstep: [
    ['emberstepDamage', 'damage'],
    ['emberstepHalf', 'half'],
    ['emberstepLife', 'life'],
  ],
  tagalong: [
    ['tagalongDrones', 'drones'],
    ['tagalongDamage', 'damage'],
    ['tagalongTicks', 'ticks'],
    ['tagalongRange', 'range'],
  ],
};

const PASSIVE_STAT: Readonly<Record<PassiveKind, StatKey>> = {
  hardEdge: 'damageShare',
  tightSpring: 'timerShare',
  wideGrid: 'areaShare',
  spareParts: 'amount',
  quickStep: 'moveSpeed',
  sturdyFrame: 'maxHealth',
  gemPull: 'pickupRadius',
  thickPlating: 'contactShare',
  selfRepair: 'regen',
  fastLearner: 'xpShare',
};

function rounded(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * What going from `level − 1` to `level` (2..top) changes, read from the tables so the card text
 * always matches the tuned numbers (research.md R2). A passive's level adds its step.
 */
export function levelAdditions(item: ItemKind, level: number): StatChange[] {
  if (isFused(item)) return [];
  if (!isWeapon(item)) return [{ stat: PASSIVE_STAT[item], amount: PASSIVE_STATS[item].step }];
  const rows = WEAPON_LEVELS[item] as unknown as readonly Record<string, number>[];
  const before = rows[level - 2];
  const after = rows[level - 1];
  if (before === undefined || after === undefined) return [];
  const changes: StatChange[] = [];
  for (const [stat, field] of WEAPON_STAT_ORDER[item] as readonly (readonly [StatKey, string])[]) {
    const amount = rounded(after[field]! - before[field]!);
    if (amount !== 0) changes.push({ stat, amount });
  }
  return changes;
}
