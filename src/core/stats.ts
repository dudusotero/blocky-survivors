import {
  BOLT_HALF,
  BRICK_DAMAGE_TAKEN,
  BRICK_REGEN,
  GEM_XP,
  MAX_BOLTS_PER_SHOT,
  MAX_RIVETS_PER_SHOT,
  MAX_FORKWIRE_HITS,
  MAX_CROSSCUT_BARS,
  MAX_ENTOURAGE_DRONES,
  MAX_HOPWIRE_HITS,
  MAX_SKIMMER_TILES,
  MAX_STAMPER_BLOCKS,
  MAX_SATELLITES,
  ORBIT_TIMER_PERCENT,
  ORBIT_XP_MULTIPLIER,
  PICKUP_RADIUS,
  PULSE_MIN_TICKS,
  SATELLITE_RING_PAST_BODY,
  XP_BASE,
  XP_STEP,
  SKIMMER_HALF,
  MAX_SWATH_SWIPES,
  SWATH_REACH,
  EMBERSTEP_BURN_TICKS,
  MAX_TAGALONG_DRONES,
  TAGALONG_DRONE_RADIUS,
} from './balance';
import { HERO_STATS } from './heroes';
import { overclockOn } from './skills';
import {
  baseWeapon,
  FUSED_STATS,
  PASSIVE_STATS,
  SPARE_PARTS_PULSE_ECHO,
  WEAPON_LEVELS,
  type BoltRow,
  type EmberstepRow,
  type HopwireRow,
  type PulseRow,
  type SatellitesRow,
  type SkimmerRow,
  type StamperRow,
  type SwathRow,
  type TagalongRow,
} from './items';
import { TURN, turnCosSin } from './trig';
import type {
  Build,
  HeroKind,
  ItemKind,
  PassiveKind,
  SkillUse,
  WeaponKind,
  WeaponSlot,
} from './types';

/**
 * Every number derived from a player's hero and build (specs/009-build-slots data-model.md,
 * research.md R3): a passive's own levels add, different sources multiply, and weapon timers are
 * computed in integer maths and floored once.
 */

/** What the stats read of a player. */
export interface Holder {
  readonly hero: HeroKind;
  readonly build: Build;
  /** Its skill's countdowns, when it has used it: Overclock changes the weapon intervals. */
  readonly skill?: SkillUse;
}

/** Experience needed to go from `level` to `level + 1`. */
export function xpToNext(level: number): number {
  return XP_BASE + XP_STEP * (level - 1);
}

export function heroHalf(p: { readonly hero: HeroKind }): number {
  return HERO_STATS[p.hero].half;
}

/** Level of `item` in `p`'s build, 0 when it is not there. */
export function itemLevel(p: Holder, item: ItemKind): number {
  for (const slot of p.build.weapons) if (slot.item === item) return slot.level;
  for (const slot of p.build.passives) if (slot.item === item) return slot.level;
  return 0;
}

/** `p`'s slot of `weapon` or of its fused form, if it holds either (specs/018-fusions research.md R1). */
export function weaponSlot(p: Holder, weapon: WeaponKind): WeaponSlot | undefined {
  return p.build.weapons.find((slot) => baseWeapon(slot.item) === weapon);
}

/** What the row accessors read of a weapon slot: its item (base or fused) and level. */
export type SlotRef = Pick<WeaponSlot, 'item' | 'level'>;

function passiveTotal(p: Holder, passive: PassiveKind): number {
  return itemLevel(p, passive) * PASSIVE_STATS[passive].step;
}

/** Whole percent a percentage passive changes its stat by at `p`'s level of it (levels add, R3). */
function passivePercent(p: Holder, passive: PassiveKind): number {
  return itemLevel(p, passive) * Math.round(PASSIVE_STATS[passive].step * 100);
}

/** Hard Edge: every weapon's damage is multiplied by this. */
export function damageFactor(p: Holder): number {
  return (100 + passivePercent(p, 'hardEdge')) / 100;
}

/** Tight Spring: weapon timers in percent (100 without it). */
export function timerPercent(p: Holder): number {
  return 100 - passivePercent(p, 'tightSpring');
}

/**
 * Wide Grid: Bolt's hit square, Pulse's area, the satellite ring, Hopwire's jump, Stamper's
 * impact square and Skimmer's tile are multiplied by this.
 */
export function areaFactor(p: Holder): number {
  return (100 + passivePercent(p, 'wideGrid')) / 100;
}

/** The hero's weapon timers in percent: Orbit's passive shortens every weapon it holds. */
function heroTimerPercent(p: Holder): number {
  return p.hero === 'orbit' ? ORBIT_TIMER_PERCENT : 100;
}

/**
 * A weapon timer of `base` ticks for `p`, every factor applied in integers and floored once; under
 * Overclock halved and floored again (specs/029-hero-skills research.md R6).
 */
export function weaponTicks(p: Holder, base: number): number {
  const ticks = Math.floor((base * timerPercent(p) * heroTimerPercent(p)) / 10000);
  return overclockOn(p) ? Math.floor(ticks / 2) : ticks;
}

function boltRow(slot: SlotRef): BoltRow {
  return slot.item === 'rivetstorm' ? FUSED_STATS.rivetstorm : WEAPON_LEVELS.bolt[slot.level - 1]!;
}

function pulseRow(slot: SlotRef): PulseRow {
  return slot.item === 'plateshock' ? FUSED_STATS.plateshock : WEAPON_LEVELS.pulse[slot.level - 1]!;
}

function satellitesRow(slot: SlotRef): SatellitesRow {
  return slot.item === 'lodestar'
    ? FUSED_STATS.lodestar
    : WEAPON_LEVELS.satellites[slot.level - 1]!;
}

/** Damage per Bolt of `p`; 0 without Bolt in the build. */
export function boltDamage(p: Holder): number {
  const slot = weaponSlot(p, 'bolt');
  return slot === undefined ? 0 : boltRow(slot).damage * damageFactor(p);
}

export function boltTicks(p: Holder, slot: SlotRef): number {
  return weaponTicks(p, boltRow(slot).ticks);
}

/** Spare Parts: one more Bolt per shot, satellite, Hopwire hit, Stamper block and Skimmer tile per level. */
function spareParts(p: Holder): number {
  return passiveTotal(p, 'spareParts');
}

export function boltsPerShot(p: Holder, slot: SlotRef): number {
  return Math.min(MAX_BOLTS_PER_SHOT, boltRow(slot).count + spareParts(p));
}

/** Rivets per Rivetstorm shot: the row's count plus Spare Parts, capped (specs/018-fusions R6). */
export function rivetsPerShot(p: Holder, slot: SlotRef): number {
  return Math.min(MAX_RIVETS_PER_SHOT, boltRow(slot).count + spareParts(p));
}

/** Enemies each projectile of `slot` may hit: Rivetstorm's `pierce` for a rivet, 1 for a Bolt. */
export function rivetPierce(slot: SlotRef): number {
  return slot.item === 'rivetstorm' ? FUSED_STATS.rivetstorm.pierce : 1;
}

/** Damage share of a rivet's hits after its first (specs/018-fusions research.md R6). */
export function rivetPierceShare(): number {
  return FUSED_STATS.rivetstorm.pierceShare;
}

/** Half side of `p`'s Bolts' hit square. */
export function boltHalf(p: Holder): number {
  return BOLT_HALF * areaFactor(p);
}

export function pulseHalf(p: Holder, slot: SlotRef): number {
  return pulseRow(slot).half * areaFactor(p);
}

/** Damage per pulse: Hard Edge and Spare Parts' echo multiply the row's damage. */
export function pulseDamage(p: Holder, slot: SlotRef): number {
  const echo = 1 + itemLevel(p, 'spareParts') * SPARE_PARTS_PULSE_ECHO;
  return pulseRow(slot).damage * damageFactor(p) * echo;
}

/** Ticks between pulses, never below `PULSE_MIN_TICKS`. */
export function pulseTicks(p: Holder, slot: SlotRef): number {
  return Math.max(PULSE_MIN_TICKS, weaponTicks(p, pulseRow(slot).ticks));
}

/**
 * Plateshock's heavy pulse (specs/018-fusions R7): every `every`-th pulse deals `factor` times the
 * damage; null for Pulse.
 */
export function plateshockHeavy(slot: SlotRef): { every: number; factor: number } | null {
  if (slot.item !== 'plateshock') return null;
  const row = FUSED_STATS.plateshock;
  return { every: row.heavyEvery, factor: row.heavyFactor };
}

export function satelliteCount(p: Holder, slot: SlotRef): number {
  return Math.min(MAX_SATELLITES, satellitesRow(slot).count + spareParts(p));
}

export function satelliteDamage(p: Holder, slot: SlotRef): number {
  return satellitesRow(slot).damage * damageFactor(p);
}

/** Turn units the satellites advance per tick, twice as many under Overclock. */
export function satelliteSpeed(p: Holder, slot: SlotRef): number {
  const { speed } = satellitesRow(slot);
  return overclockOn(p) ? speed * 2 : speed;
}

/** Ticks before the Satellites may hit the same enemy again. */
export function rehitTicks(p: Holder, slot: SlotRef): number {
  return weaponTicks(p, satellitesRow(slot).rehit);
}

/** Distance of the satellites from the holder's centre: 45 past its body half, grown by Wide Grid. */
export function satelliteRing(p: Holder): number {
  return (SATELLITE_RING_PAST_BODY + heroHalf(p)) * areaFactor(p);
}

/**
 * Radius of Lodestar's second ring (specs/018-fusions R8): `outerGap` (grown by Wide Grid) past the
 * first; null for the Satellites.
 */
export function lodestarOuterRing(p: Holder, slot: SlotRef): number | null {
  if (slot.item !== 'lodestar') return null;
  return satelliteRing(p) + FUSED_STATS.lodestar.outerGap * areaFactor(p);
}

function hopwireRow(slot: SlotRef): HopwireRow {
  return slot.item === 'forkwire' ? FUSED_STATS.forkwire : WEAPON_LEVELS.hopwire[slot.level - 1]!;
}

/**
 * Enemies one Hopwire strike hits at most: the row's hits plus Spare Parts, capped (Forkwire's own
 * cap, specs/018-fusions research.md R9).
 */
export function hopwireHits(p: Holder, slot: SlotRef): number {
  const cap = slot.item === 'forkwire' ? MAX_FORKWIRE_HITS : MAX_HOPWIRE_HITS;
  return Math.min(cap, hopwireRow(slot).hits + spareParts(p));
}

/**
 * Enemies each Forkwire hit passes the spark on to (specs/018-fusions research.md R9); null for
 * Hopwire, whose spark jumps from the last hit only.
 */
export function forkwireForks(slot: SlotRef): number | null {
  return slot.item === 'forkwire' ? FUSED_STATS.forkwire.forks : null;
}

/** Damage per Hopwire hit (Hard Edge). */
export function hopwireDamage(p: Holder, slot: SlotRef): number {
  return hopwireRow(slot).damage * damageFactor(p);
}

/** Ticks between Hopwire strikes (Tight Spring and Orbit, floored once). */
export function hopwireTicks(p: Holder, slot: SlotRef): number {
  return weaponTicks(p, hopwireRow(slot).ticks);
}

/** Hopwire's jump range (Wide Grid). */
export function hopwireJump(p: Holder, slot: SlotRef): number {
  return hopwireRow(slot).jump * areaFactor(p);
}

function stamperRow(slot: SlotRef): StamperRow {
  return slot.item === 'quakeblock'
    ? FUSED_STATS.quakeblock
    : WEAPON_LEVELS.stamper[slot.level - 1]!;
}

/** Blocks per Stamper drop: the row's blocks plus Spare Parts, capped. */
export function stamperBlocks(p: Holder, slot: SlotRef): number {
  return Math.min(MAX_STAMPER_BLOCKS, stamperRow(slot).blocks + spareParts(p));
}

/** Half side of a Stamper block's impact square (Wide Grid). */
export function stamperHalf(p: Holder, slot: SlotRef): number {
  return stamperRow(slot).half * areaFactor(p);
}

/** Damage per Stamper block hit (Hard Edge). */
export function stamperDamage(p: Holder, slot: SlotRef): number {
  return stamperRow(slot).damage * damageFactor(p);
}

/**
 * Half side of Quakeblock's wide square around each impact (specs/018-fusions research.md R10), grown
 * by Wide Grid; null for Stamper.
 */
export function quakeWideHalf(p: Holder, slot: SlotRef): number | null {
  return slot.item === 'quakeblock' ? FUSED_STATS.quakeblock.wideHalf * areaFactor(p) : null;
}

/** Damage share of a Quakeblock hit in the wide square only; null for Stamper. */
export function quakeShock(slot: SlotRef): number | null {
  return slot.item === 'quakeblock' ? FUSED_STATS.quakeblock.shock : null;
}

/** Ticks between Stamper drops (Tight Spring and Orbit, floored once); the fall is never shortened. */
export function stamperTicks(p: Holder, slot: SlotRef): number {
  return weaponTicks(p, stamperRow(slot).ticks);
}

function skimmerRow(slot: SlotRef): SkimmerRow {
  return slot.item === 'scatterskim'
    ? FUSED_STATS.scatterskim
    : WEAPON_LEVELS.skimmer[slot.level - 1]!;
}

/** Tiles per Skimmer throw: the row's tiles plus Spare Parts, capped. */
export function skimmerTiles(p: Holder, slot: SlotRef): number {
  return Math.min(MAX_SKIMMER_TILES, skimmerRow(slot).tiles + spareParts(p));
}

/** Half side of a Skimmer tile's hit square (Wide Grid). */
export function skimmerHalf(p: Holder): number {
  return SKIMMER_HALF * areaFactor(p);
}

/** Damage per Skimmer tile hit (Hard Edge). */
export function skimmerDamage(p: Holder, slot: SlotRef): number {
  return skimmerRow(slot).damage * damageFactor(p);
}

/** Ticks between Skimmer throws (Tight Spring and Orbit, floored once). */
export function skimmerTicks(p: Holder, slot: SlotRef): number {
  return weaponTicks(p, skimmerRow(slot).ticks);
}

/** Units a Skimmer tile flies per tick, out and back. */
export function skimmerSpeed(slot: SlotRef): number {
  return skimmerRow(slot).speed;
}

/**
 * Scatterskim's split (specs/018-fusions research.md R10): shards per tile at its reach and the turn
 * units between two shards of the fan; null for Skimmer.
 */
export function scatterShards(slot: SlotRef): { shards: number; spread: number } | null {
  if (slot.item !== 'scatterskim') return null;
  const row = FUSED_STATS.scatterskim;
  return { shards: row.shards, spread: row.spread };
}

function swathRow(slot: SlotRef): SwathRow {
  return slot.item === 'crosscut' ? FUSED_STATS.crosscut : WEAPON_LEVELS.swath[slot.level - 1]!;
}

/**
 * Bars per Swath swipe: one plus Spare Parts, capped (specs/012-new-weapons-2 FR-004); Crosscut's
 * row bars plus Spare Parts under its own cap (specs/018-fusions research.md R11).
 */
export function swathSwipes(p: Holder, slot: SlotRef): number {
  if (slot.item === 'crosscut') {
    return Math.min(MAX_CROSSCUT_BARS, FUSED_STATS.crosscut.bars + spareParts(p));
  }
  return Math.min(MAX_SWATH_SWIPES, 1 + spareParts(p));
}

/** Damage per enemy per Swath swipe (Hard Edge). */
export function swathDamage(p: Holder, slot: SlotRef): number {
  return swathRow(slot).damage * damageFactor(p);
}

/** Ticks between Swath swipes (Tight Spring and Orbit, floored once). */
export function swathTicks(p: Holder, slot: SlotRef): number {
  return weaponTicks(p, swathRow(slot).ticks);
}

/** Reach of a Swath swipe along the facing (Wide Grid). */
export function swathReach(p: Holder): number {
  return SWATH_REACH * areaFactor(p);
}

/** Width of a Swath swipe across the facing (Wide Grid). */
export function swathWidth(p: Holder, slot: SlotRef): number {
  return swathRow(slot).width * areaFactor(p);
}

function emberstepRow(slot: SlotRef): EmberstepRow {
  return slot.item === 'cinderpath'
    ? FUSED_STATS.cinderpath
    : WEAPON_LEVELS.emberstep[slot.level - 1]!;
}

/** Damage per enemy per Emberstep burn (Hard Edge). */
export function emberstepDamage(p: Holder, slot: SlotRef): number {
  return emberstepRow(slot).damage * damageFactor(p);
}

/**
 * Ticks between Emberstep burns (Tight Spring and Orbit, floored once); Cinderpath burns at its
 * row's `burnTicks` (specs/018-fusions research.md R11).
 */
export function emberstepTicks(p: Holder, slot: SlotRef): number {
  const ticks =
    slot.item === 'cinderpath' ? FUSED_STATS.cinderpath.burnTicks : EMBERSTEP_BURN_TICKS;
  return weaponTicks(p, ticks);
}

/** Half side of a new Emberstep tile (Wide Grid). */
export function emberstepHalf(p: Holder, slot: SlotRef): number {
  return emberstepRow(slot).half * areaFactor(p);
}

/**
 * Lifetime in ticks of a new Emberstep tile: each Spare Parts level adds half the level's lifetime,
 * floored so lifetimes stay whole ticks (specs/012-new-weapons-2 research.md R6).
 */
export function emberstepLife(p: Holder, slot: SlotRef): number {
  return Math.floor((emberstepRow(slot).life * (2 + spareParts(p))) / 2);
}

function tagalongRow(slot: SlotRef): TagalongRow {
  return slot.item === 'entourage'
    ? FUSED_STATS.entourage
    : WEAPON_LEVELS.tagalong[slot.level - 1]!;
}

/**
 * Tagalong's drones: the level's drones plus Spare Parts, capped (specs/012-new-weapons-2 FR-004;
 * Entourage's own cap, specs/018-fusions research.md R11).
 */
export function tagalongDrones(p: Holder, slot: SlotRef): number {
  const cap = slot.item === 'entourage' ? MAX_ENTOURAGE_DRONES : MAX_TAGALONG_DRONES;
  return Math.min(cap, tagalongRow(slot).drones + spareParts(p));
}

/**
 * Entourage's splash (specs/018-fusions research.md R11): half side of the square around each shot's
 * target (Wide Grid) and the damage share of a splash hit; null for Tagalong.
 */
export function entourageSplash(p: Holder, slot: SlotRef): { half: number; share: number } | null {
  if (slot.item !== 'entourage') return null;
  const row = FUSED_STATS.entourage;
  return { half: row.splashHalf * areaFactor(p), share: row.splash };
}

/** Damage per Tagalong shot (Hard Edge). */
export function tagalongDamage(p: Holder, slot: SlotRef): number {
  return tagalongRow(slot).damage * damageFactor(p);
}

/** Ticks between Tagalong volleys (Tight Spring and Orbit, floored once). */
export function tagalongTicks(p: Holder, slot: SlotRef): number {
  return weaponTicks(p, tagalongRow(slot).ticks);
}

/**
 * The ticks `slot`'s timer restarts from when its weapon acts, by its base weapon
 * (specs/029-hero-skills research.md R6); 0 for the Satellites, which have no timer.
 */
export function slotInterval(p: Holder, slot: SlotRef): number {
  const weapon = baseWeapon(slot.item);
  switch (weapon) {
    case 'bolt':
      return boltTicks(p, slot);
    case 'pulse':
      return pulseTicks(p, slot);
    case 'satellites':
      return 0;
    case 'hopwire':
      return hopwireTicks(p, slot);
    case 'stamper':
      return stamperTicks(p, slot);
    case 'skimmer':
      return skimmerTicks(p, slot);
    case 'swath':
      return swathTicks(p, slot);
    case 'emberstep':
      return emberstepTicks(p, slot);
    case 'tagalong':
      return tagalongTicks(p, slot);
    default: {
      const unknown: never = weapon;
      return unknown;
    }
  }
}

/** Range of each Tagalong drone from its own centre (Wide Grid). */
export function tagalongRange(p: Holder, slot: SlotRef): number {
  return tagalongRow(slot).range * areaFactor(p);
}

/**
 * Centres of Tagalong's drones: `TAGALONG_DRONE_RADIUS` from the holder's centre, drone `i` of `n`
 * at straight up `(0, −1)` turned by `i × TURN / n` (specs/012-new-weapons-2 research.md R5).
 */
export function tagalongSpots(
  p: Holder & { readonly x: number; readonly y: number },
  slot: SlotRef,
): { x: number; y: number }[] {
  const n = tagalongDrones(p, slot);
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i += 1) {
    const { cos, sin } = turnCosSin((i * TURN) / n);
    // (0, −1) turned by (cos, sin) is (sin, −cos).
    spots.push({ x: p.x + TAGALONG_DRONE_RADIUS * sin, y: p.y - TAGALONG_DRONE_RADIUS * cos });
  }
  return spots;
}

export function heroSpeed(p: Holder): number {
  return HERO_STATS[p.hero].speed + passiveTotal(p, 'quickStep');
}

export function maxHealth(p: Holder): number {
  return HERO_STATS[p.hero].maxHealth + passiveTotal(p, 'sturdyFrame');
}

export function pickupRadius(p: Holder): number {
  return PICKUP_RADIUS + HERO_STATS[p.hero].pickupBonus + passiveTotal(p, 'gemPull');
}

/** Share of contact damage `p` takes: Brick's armor times Thick Plating. */
export function contactFactor(p: Holder): number {
  const hero = p.hero === 'brick' ? BRICK_DAMAGE_TAKEN : 1;
  return (hero * (100 - passivePercent(p, 'thickPlating'))) / 100;
}

/** Health `p` regains per tick: Brick's passive plus Self Repair. */
export function regenPerTick(p: Holder): number {
  return (p.hero === 'brick' ? BRICK_REGEN : 0) + passiveTotal(p, 'selfRepair');
}

/** Experience `p` gains per gem: Orbit's passive (1.5, exact in binary) times Fast Learner. */
export function xpPerGem(p: Holder): number {
  const hero = p.hero === 'orbit' ? GEM_XP * ORBIT_XP_MULTIPLIER : GEM_XP;
  return (hero * (100 + passivePercent(p, 'fastLearner'))) / 100;
}
