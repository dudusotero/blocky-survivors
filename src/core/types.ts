import type { Rng } from './rng';

/** Plain, serializable run data. No classes or engine objects, so the state can be hashed and shared. */

export interface RunConfig {
  /** Unsigned 32-bit seed of the run's random numbers. */
  readonly seed: number;
  /** One hero per player; player ids are 0..heroes.length-1. */
  readonly heroes: readonly HeroKind[];
  /** Test mode only: heroes take no contact damage and collect no gems. */
  readonly invulnerable: boolean;
  /**
   * Test mode and the damage bench only: items every player gets at the start, after the hero's own
   * weapon (an item already held gets the given level). None when left out.
   */
  readonly startItems?: readonly StartItem[];
  /**
   * Test mode only (`?boss=<kind>[:<round>]`, specs/024-bosses-streak-glyph research.md R1): the
   * first boss (n = 1) is due at `due` instead of `BOSS_INTERVAL_TICKS`, of `kind` in `round`.
   * Later bosses keep the schedule.
   */
  readonly firstBoss?: FirstBoss;
  /**
   * Test mode only (`?down=`, specs/022-coop-revive-four research.md R12): players whose hero starts
   * down (health 0, not away). Ids outside the run are dropped; ignored when it lists every player.
   */
  readonly down?: readonly number[];
}

/** The test-mode first boss of `RunConfig.firstBoss`. */
export interface FirstBoss {
  readonly due: number;
  readonly kind: BossKind;
  readonly round: number;
}

/** One item of `RunConfig.startItems`. */
export interface StartItem {
  readonly item: ItemKind;
  readonly level: number;
}

export type RunPhase = 'running' | 'over';

/** Why a run ended: every hero's health reached zero, or every player gave up. */
export type EndReason = 'died' | 'gaveUp';

/** Hero kinds; `HERO_KINDS` in `heroes.ts` fixes their order (the order of the select cards). */
export type HeroKind = 'dash' | 'brick' | 'orbit';

/** Weapon kinds; `WEAPON_KINDS` in `items.ts` fixes their order. Each hero starts with one of them. */
export type WeaponKind =
  | 'bolt'
  | 'pulse'
  | 'satellites'
  | 'hopwire'
  | 'stamper'
  | 'skimmer'
  | 'swath'
  | 'emberstep'
  | 'tagalong';

/** The skill of each hero: Dash's, Brick's and Orbit's (specs/029-hero-skills FR-001). */
export type SkillKind = 'zip' | 'bulwark' | 'overclock';

/** Passive item kinds; `PASSIVE_KINDS` in `items.ts` fixes their order. */
export type PassiveKind =
  | 'hardEdge'
  | 'tightSpring'
  | 'wideGrid'
  | 'spareParts'
  | 'quickStep'
  | 'sturdyFrame'
  | 'gemPull'
  | 'thickPlating'
  | 'selfRepair'
  | 'fastLearner';

/**
 * Fused forms (specs/018-fusions data-model.md): a weapon at level 8 fused with its partner passive.
 * `FUSED_KINDS` in `items.ts` fixes their order (their base weapons' order).
 */
export type FusedKind =
  | 'rivetstorm'
  | 'plateshock'
  | 'lodestar'
  | 'forkwire'
  | 'quakeblock'
  | 'scatterskim'
  | 'crosscut'
  | 'cinderpath'
  | 'entourage';

/** What a weapon slot holds: a base weapon or a fused form. */
export type SlotWeapon = WeaponKind | FusedKind;

/** Every item a build can hold. */
export type ItemKind = WeaponKind | FusedKind | PassiveKind;

/** A filled weapon slot: the weapon, its level and its own state (specs/009-build-slots data-model.md). */
export interface WeaponSlot {
  readonly item: SlotWeapon;
  /** 1..8 for a base weapon; 1 for a fused form. */
  level: number;
  /**
   * Bolt, Hopwire and Stamper: ticks until it may act (waits at 0 without a target). Pulse and
   * Skimmer: ticks until the next pulse or throw.
   */
  timer: number;
  /** Satellites: angle of satellite 0 in turn units, in [0, TURN); 0 for the other weapons. */
  angle: number;
  /** Satellites' re-hit memory in insertion order, at most one entry per live enemy; empty otherwise. */
  rehits: Rehit[];
  /** Hopwire's last strike, kept until the next one; null for other weapons and before the first. */
  strike: HopwireStrike | null;
  /** Stamper's falling blocks in drop order; empty for other weapons. */
  blocks: FallingBlock[];
  /** Skimmer's tiles in flight in throw order; empty for other weapons. */
  tiles: Tile[];
  /** Swath's last swipe, kept until the next one; null for other weapons and before the first. */
  swipe: SwathSwipe | null;
  /** Emberstep's live floor tiles, oldest first (at most `MAX_EMBER_TILES`); empty for other weapons. */
  embers: EmberTile[];
  /** Tagalong's last volley, kept until the next one; null for other weapons and before the first. */
  volley: TagalongVolley | null;
  /** Plateshock's pulses modulo its `heavyEvery` (specs/018-fusions research.md R7); 0 otherwise. */
  beats: number;
}

/** A point of the run's plane. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** One Hopwire strike (specs/011-new-weapons-1 data-model.md). */
export interface HopwireStrike {
  /** Run tick of the strike. */
  readonly tick: number;
  /** The holder's centre, then each hit enemy's centre in hit order. */
  readonly points: readonly Point[];
  /**
   * For each hit (points 1..n), the index in `points` of the point the spark came from: `i − 1` for
   * Hopwire (each hit from the point before), any earlier hit for Forkwire's forks.
   */
  readonly from: readonly number[];
}

/** One Stamper block falling on its mark. */
export interface FallingBlock {
  readonly x: number;
  readonly y: number;
  /** Ticks left before it lands. */
  landsIn: number;
}

/** One Skimmer tile in flight. */
export interface Tile {
  x: number;
  y: number;
  /** Unit direction of the outward flight. */
  readonly dx: number;
  readonly dy: number;
  /** Distance flown outward. */
  travelled: number;
  /** Whether it is flying back to its holder. */
  back: boolean;
  /** Ticks alive. */
  age: number;
  /** Ids of the enemies hit on the current way. */
  hit: number[];
  /** Scatterskim shard (specs/018-fusions research.md R10): flies straight, never comes back. */
  readonly shard: boolean;
}

/** One Swath swipe (specs/012-new-weapons-2 data-model.md). */
export interface SwathSwipe {
  /** Run tick of the swipe. */
  readonly tick: number;
  /** One unit vector per bar (1 to 3), the first along the facing. */
  readonly directions: readonly Point[];
  /** Ids of the enemies it hit, in id order, each once. */
  readonly hits: readonly number[];
}

/** One Emberstep floor tile. */
export interface EmberTile {
  /** Centre: the holder's centre when laid. */
  readonly x: number;
  readonly y: number;
  /** Half side at laying. */
  readonly half: number;
  /** Ticks it still lives; removed at 0. */
  left: number;
}

/** One Tagalong volley: one shot per drone that had a candidate, in drone order. */
export interface TagalongVolley {
  /** Run tick of the volley. */
  readonly tick: number;
  readonly shots: readonly {
    /** Index of the drone that shot. */
    readonly drone: number;
    /** The target: its health just before the shot and its centre at the shot. */
    readonly target: {
      readonly id: number;
      readonly kind: EnemyKind;
      readonly health: number;
      readonly x: number;
      readonly y: number;
    };
    /** Entourage: ids of the other enemies its splash hit, in id order; empty for Tagalong. */
    readonly splash: readonly number[];
  }[];
}

/** A filled passive slot. */
export interface PassiveSlot {
  readonly item: PassiveKind;
  /** 1..its top level. */
  level: number;
}

/** A player's build: filled slots only, in slot order (at most `WEAPON_SLOTS` and `PASSIVE_SLOTS`). */
export interface Build {
  weapons: WeaponSlot[];
  passives: PassiveSlot[];
}

/**
 * One card of a level-up offer: a NEW item (level 1), the next level of an item in the build (the
 * level it leads to), or the Breather fallback.
 */
export type Card =
  | {
      readonly item: WeaponKind | PassiveKind;
      readonly card: 'new' | 'level';
      readonly level: number;
    }
  | { readonly item: FusedKind; readonly card: 'fusion'; readonly level: 1 }
  | { readonly item: 'breather'; readonly card: 'fallback'; readonly level: null };

export interface Player {
  readonly id: number;
  readonly hero: HeroKind;
  x: number;
  y: number;
  /** Position at the previous tick, for drawing between ticks. */
  px: number;
  py: number;
  /**
   * Crowd speed factor of the player's last move, 0.4..1: 1 at the start, while standing still and
   * once fallen (specs/006-collisions/research.md R5). Part of the hash.
   */
  crowd: number;
  /**
   * Integer movement axes of the player's last command with a non-zero move, never (0, 0); right,
   * `{ x: 1, y: 0 }`, at the start (specs/011-new-weapons-1 data-model.md). Skimmer throws along it.
   */
  facing: Point;
  /** 0 means not living: the player neither moves nor fires. */
  health: number;
  /** Starts at 1. */
  level: number;
  /** Experience toward the next level. */
  xp: number;
  /** Weapons and passives held, each weapon with its own timer and state. */
  build: Build;
  /** Levels gained whose offer has not been drawn yet. */
  offersOwed: number;
  /** The pending offer (1-3 different cards), or null when none is shown. */
  offer: Card[] | null;
  /**
   * Auto-pick Breather (specs/014-auto-pick-breather): false at the start of every run; turned on
   * by a decision step that takes Breather from a Breather-alone offer with the auto-pick request,
   * and never off during the run. While on, every Breather-alone offer is applied at once.
   */
  autoBreather: boolean;
  /** Chest offers owed and not drawn yet (specs/019-bosses-anvil data-model.md); 0 at start. */
  chestsOwed: number;
  /** Source of the pending `offer`: a level-up or a boss chest; null without an offer. */
  offerSource: OfferSource | null;
  /**
   * Revive progress in ticks, 0..`REVIVE_TICKS` (specs/022-coop-revive-four FR-001): gathered by a
   * down, not away hero while a living hero is near; 0 for a living or away hero. Part of the hash.
   */
  revive: number;
  /**
   * A give-up request came from this player in a run with more than one player and no command
   * without give-up since (specs/022-coop-revive-four Key Entities "Away"); an away hero cannot be
   * revived. Always false with one player. Part of the hash.
   */
  away: boolean;
  /**
   * Absent until the player first uses its skill in the run, then kept to its end as the last key
   * (specs/029-hero-skills research.md R3), so a run without a use keeps its state hash.
   */
  skill?: SkillUse;
}

/** A player's use of its hero's skill, in whole ticks left after the last step; part of the hash. */
export interface SkillUse {
  /** Ticks left of the running effect, 0 when none runs. */
  effect: number;
  /** Ticks left before the skill can be used again, 0 when it can. */
  recharge: number;
}

/** An enemy the Satellites hit, which they cannot hit again before tick `until`. */
export interface Rehit {
  readonly enemy: number;
  readonly until: number;
}

/** Regular (spawnable) enemy kinds; `ENEMY_KINDS` in `enemies.ts` fixes their order. */
export type RegularKind = 'cube' | 'chip' | 'slab';

/** Boss kinds; `BOSS_KINDS` in `enemies.ts` fixes their order (specs/024-bosses-streak-glyph research.md R1). */
export type BossKind = 'anvil' | 'streak' | 'glyph';

/** Every enemy kind: a boss lives in `RunState.enemies` too, with its boss record in `bosses`. */
export type EnemyKind = RegularKind | BossKind;

/** One boss attack, the attack of one warning area (specs/024-bosses-streak-glyph research.md R3). */
export type BossAttack = 'charge' | 'slam' | 'path' | 'runes' | 'beam';

/** A boss's move: one attack, or a pair of two warned and landing together (from round 2). */
export type BossMove = BossAttack | 'charge+slam' | 'runes+beam';

/** The shape of a warning area: a circle, a lane, or Streak's path of three lanes. */
export type WarningShape = 'circle' | 'lane' | 'path';

/** A boss's phase: walking, warning an attack, or striking. */
export type BossPhase = 'walk' | 'warn' | 'strike';

/** The edge of the spawn square a boss arrives from. */
export type BossSide = 'top' | 'right' | 'bottom' | 'left';

/** Where a pending offer comes from. */
export type OfferSource = 'level' | 'chest';

/** A living boss's own data (specs/019-bosses-anvil data-model.md); its body is the enemy of the same id. */
export interface Boss {
  /** The id of its `Enemy` in `RunState.enemies` (position and health live there). */
  readonly id: number;
  readonly kind: BossKind;
  /** n: the n-th boss of the run. */
  readonly cycle: number;
  /** ⌈n / 3⌉, or the test-mode round for n = 1; sets health growth, the pause and pairs. */
  readonly round: number;
  /** Health at arrival, for the health bar's share. */
  readonly maxHealth: number;
  /** Player id it walks toward or aimed at (re-chosen each `walk` tick). */
  target: number;
  /** Next move during `walk`, current one during `warn` and `strike`. */
  attack: BossMove;
  /** Moves started so far (0 at arrival): sets the move order and Streak's path side. */
  attacks: number;
  phase: BossPhase;
  /** `walk`: first tick it may attack; `warn`: the land tick; `strike`: the tick the strike ends. */
  phaseEnd: number;
  /** A Charge's far end during its `strike`; null otherwise. */
  rushTo: Point | null;
  /** Streak's four path points during its dash; null otherwise. */
  dash: Point[] | null;
}

/** One locked warning area of a boss attack (specs/019-bosses-anvil data-model.md); never changes. */
export interface Warning {
  /** The boss's id. */
  readonly boss: number;
  readonly attack: BossAttack;
  readonly shape: WarningShape;
  /** Circle centre, or the lane's or path's start (the boss's centre at the warning's start). */
  readonly x: number;
  readonly y: number;
  /** Circle only. */
  readonly radius: number | null;
  /** Lane, or a path's first lane: integer turn units (0..TURN − 1) from `turnAngle`. */
  readonly angle: number | null;
  /** Lane, or a path's first lane. */
  readonly length: number | null;
  /** Lane or path. */
  readonly halfWidth: number | null;
  /** Path only: its second lane turns `side × TURN / 4` from `angle`. */
  readonly side: 1 | -1 | null;
  /** Path only: [P0, P1, P2, P3], the ends of its three lanes from the boss's end. */
  readonly points: readonly Point[] | null;
  /** Ticks: the warning starts at `start` and lands at `land`. */
  readonly start: number;
  readonly land: number;
}

/**
 * A landed Streak path that burns (specs/024-bosses-streak-glyph data-model.md): it hurts heroes
 * and regular enemies on ticks `land + 1` to `end`.
 */
export interface Burn {
  /** Streak's id. */
  readonly boss: number;
  readonly angle: number;
  readonly side: 1 | -1;
  readonly length: number;
  readonly halfWidth: number;
  readonly points: readonly Point[];
  /** Last tick it burns. */
  readonly end: number;
}

/** The next boss of the run: due tick, and once its alarm started, arrival tick, side and point. */
export interface BossSchedule {
  readonly kind: BossKind;
  /** n of the next boss. */
  readonly cycle: number;
  /** Its round: ⌈n / 3⌉, or the test-mode round for n = 1. */
  readonly round: number;
  /** Arrival tick by the schedule. */
  readonly due: number;
  /** Tick the alarm started; null before. */
  alarm: number | null;
  /** `alarm + BOSS_ALARM_TICKS`; null before. */
  arrive: number | null;
  /** Drawn at the alarm; null before. */
  side: BossSide | null;
  /** The arrival point relative to the anchor hero, drawn at the alarm; null before. */
  offset: Point | null;
}

/** A chest a defeated boss dropped (half side `CHEST_HALF`); never moves. */
export interface Chest {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

/**
 * An enemy of any kind; its size and speed are those of `ENEMY_STATS[kind]`, and its contact damage
 * is that row's times the growth of the tick (`contactGrowth`).
 */
export interface Enemy {
  readonly id: number;
  /** Set at spawn, never changes (recycling keeps it). */
  readonly kind: EnemyKind;
  x: number;
  y: number;
  px: number;
  py: number;
  health: number;
}

export interface Bolt {
  readonly id: number;
  /** Id of the player that fired it; that player's target square bounds the Bolt. */
  readonly owner: number;
  x: number;
  y: number;
  px: number;
  py: number;
  /** Unit direction at fire time. */
  readonly dx: number;
  readonly dy: number;
  /** Distance flown so far. */
  travelled: number;
  /** Enemies it may still hit: 1 for a Bolt, Rivetstorm's `pierce` for a rivet (research.md R6). */
  pierce: number;
  /** Ids of the enemies it already hit, so a rivet hits each enemy once. */
  hit: number[];
  /** Whether it is a Rivetstorm rivet (for the look). */
  readonly rivet: boolean;
}

export interface Gem {
  readonly id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  /** Id of the player it flies to, or -1 while it waits. */
  target: number;
  /** Dropped gems it stands for: 1 at drop, grows only by merging. */
  value: number;
  /**
   * Ticks spent waiting since it dropped or last started flying (the drop tick counts); ripe at
   * `GEM_REST_TICKS`.
   */
  waited: number;
}

/** One gem absorbed in a step: plain data for the view, no rule reads it. */
export interface MergeRecord {
  /** The absorbed gem's id. */
  readonly id: number;
  /** The absorbed gem's position when absorbed. */
  readonly x: number;
  readonly y: number;
  /** The gem it joined at that moment; a later record of the same step may absorb that gem in turn. */
  readonly into: number;
}

/** Moments of a step the view reacts to (sound); `EVENT_SOUNDS` maps each to a sound key. */
export type GameEventKind =
  | 'fire'
  | 'hit'
  | 'defeat'
  | 'hurt'
  | 'gem'
  | 'levelUp'
  | 'upgrade'
  | 'gameOver'
  | 'pulse'
  | 'bossAlarm'
  | 'attackWarn'
  | 'attackImpact'
  | 'bossDefeat'
  | 'attackHit'
  | 'chest'
  | 'revive'
  | 'burnHit'
  | SkillKind;

/** One kind of moment in a step: one entry per distinct (kind, player, enemy), with its count. */
export interface GameEvent {
  readonly kind: GameEventKind;
  /**
   * Player id the event concerns; -1 for the whole run (gameOver, bossAlarm, attackWarn,
   * attackImpact, bossDefeat).
   */
  readonly player: number;
  /**
   * Enemy kind for hit and defeat; the boss's kind for attackWarn, attackImpact and burnHit; null
   * otherwise.
   */
  readonly enemy: EnemyKind | null;
  /** Occurrences in this step, at least 1. */
  count: number;
}

export interface RunState {
  tick: number;
  phase: RunPhase;
  /** Null while running; set once with `phase = 'over'` and never changed after. */
  endReason: EndReason | null;
  readonly seed: number;
  readonly invulnerable: boolean;
  readonly rng: Rng;
  /** Next entity id; every enemy, Bolt and gem takes one. */
  nextId: number;
  /** Tick of the next spawn attempt. */
  nextSpawnTick: number;
  /** Ordered by id. */
  readonly players: Player[];
  /** Ordered by id; at most `ENEMY_CAP` regular enemies plus the living bosses. */
  enemies: Enemy[];
  /** Ordered by id. */
  bolts: Bolt[];
  /** Ordered by id; never longer than `GEM_CAP` (a drop at the cap merges two gems first). */
  gems: Gem[];
  kills: number;
  /** Game events of the last step that changed the run, in order of first occurrence. No rule reads them. */
  events: GameEvent[];
  /**
   * Gem merges of the last step, in the order they happened (cap merges, then the merge pass);
   * replaced together with `events`. No rule reads them.
   */
  merges: MergeRecord[];
  /** Living bosses' records, ordered by id; at most one in this feature. */
  bosses: Boss[];
  /** Locked warning areas, in start order. */
  warnings: Warning[];
  /** Burning Streak paths, in land order. */
  burns: Burn[];
  /** The next boss of the schedule. */
  bossNext: BossSchedule;
  /** Chests on the ground, ordered by id. */
  chests: Chest[];
  /** Bosses defeated in this run. */
  bossesDefeated: number;
}

/**
 * One player's input for one tick: movement axes as integers in [-127, 127], and while the player
 * has a pending offer, optionally the index of the chosen card in it. `giveUp: true` asks to end
 * the run (sent once, when the player confirms); it is absent otherwise, never `false`.
 * `autoBreather: true` rides with the `choice` that takes Breather from a Breather-alone offer while
 * the auto-pick checkbox is ticked (specs/014-auto-pick-breather); absent otherwise, never `false`.
 * `skill: true` uses the hero's skill in this tick, if it is ready (specs/029-hero-skills); absent
 * otherwise, never `false`.
 */
export interface InputCommand {
  readonly moveX: number;
  readonly moveY: number;
  readonly choice?: number;
  readonly giveUp?: true;
  readonly autoBreather?: true;
  readonly skill?: true;
}

export const EMPTY_COMMAND: InputCommand = Object.freeze({ moveX: 0, moveY: 0 });
