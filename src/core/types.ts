import type { Rng } from './rng';

/** Plain, serializable run data. No classes or engine objects, so the state can be hashed and shared. */

export interface RunConfig {
  /** Unsigned 32-bit seed of the run's random numbers. */
  readonly seed: number;
  /** One hero per player; player ids are 0..heroes.length-1. */
  readonly heroes: readonly HeroKind[];
  /** Test mode only: heroes take no contact damage and collect no gems. */
  readonly invulnerable: boolean;
}

export type RunPhase = 'running' | 'over';

/** Hero kinds; `HERO_KINDS` in `heroes.ts` fixes their order (the order of the select cards). */
export type HeroKind = 'dash' | 'brick' | 'orbit';

/** Each hero's one weapon; it follows from the hero (`HERO_STATS[hero].weapon`), so it is not stored. */
export type WeaponKind = 'bolt' | 'pulse' | 'satellites';

/** Upgrade kinds; `UPGRADE_KINDS` in `upgrades.ts` fixes their order. */
export type UpgradeKind =
  | 'damage'
  | 'cooldown'
  | 'multishot'
  | 'speed'
  | 'vitality'
  | 'reach'
  | 'pulseSize'
  | 'pulseDamage'
  | 'satelliteCount'
  | 'satelliteSpeed';

/** Level of each upgrade, 0..UPGRADE_MAX_LEVEL; keys in `UPGRADE_KINDS` order. */
export type UpgradeLevels = Record<UpgradeKind, number>;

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
  /** 0 means not living: the player neither moves nor fires. */
  health: number;
  /** Ticks until the hero's timed weapon (Bolt or Pulse) fires; Bolt waits at 0 without a target. */
  cooldown: number;
  /** Satellites: angle of satellite 0 in turn units, in [0, TURN); stays 0 for other heroes. */
  orbitAngle: number;
  /** Satellites' re-hit memory in insertion order, at most one entry per live enemy; empty otherwise. */
  rehits: Rehit[];
  /** Starts at 1. */
  level: number;
  /** Experience toward the next level. */
  xp: number;
  upgrades: UpgradeLevels;
  /** Levels gained whose offer has not been drawn yet. */
  offersOwed: number;
  /** The pending offer (1-3 different kinds), or null when none is shown. */
  offer: UpgradeKind[] | null;
}

/** An enemy the Satellites hit, which they cannot hit again before tick `until`. */
export interface Rehit {
  readonly enemy: number;
  readonly until: number;
}

/** Enemy kinds; `ENEMY_KINDS` in `enemies.ts` fixes their order. */
export type EnemyKind = 'cube' | 'chip' | 'slab';

/** An enemy of any kind; its size, speed and contact damage follow from `ENEMY_STATS[kind]`. */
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
}

export interface Gem {
  readonly id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  /** Id of the player it flies to, or -1 while it waits. */
  target: number;
}

/** Moments of a step the view reacts to (sound); `EVENT_SOUNDS` maps each to a sound key. */
export type GameEventKind =
  'fire' | 'hit' | 'defeat' | 'hurt' | 'gem' | 'levelUp' | 'upgrade' | 'gameOver' | 'pulse';

/** One kind of moment in a step: one entry per distinct (kind, player, enemy), with its count. */
export interface GameEvent {
  readonly kind: GameEventKind;
  /** Player id the event concerns; -1 for gameOver (the whole run). */
  readonly player: number;
  /** Enemy kind for hit and defeat; null otherwise. */
  readonly enemy: EnemyKind | null;
  /** Occurrences in this step, at least 1. */
  count: number;
}

export interface RunState {
  tick: number;
  phase: RunPhase;
  readonly seed: number;
  readonly invulnerable: boolean;
  readonly rng: Rng;
  /** Next entity id; every enemy, Bolt and gem takes one. */
  nextId: number;
  /** Tick of the next spawn attempt. */
  nextSpawnTick: number;
  /** Ordered by id. */
  readonly players: Player[];
  /** Ordered by id; never longer than `ENEMY_CAP` (all kinds together). */
  enemies: Enemy[];
  /** Ordered by id. */
  bolts: Bolt[];
  /** Ordered by id; never longer than `GEM_CAP`. */
  gems: Gem[];
  kills: number;
  /** Game events of the last step that changed the run, in order of first occurrence. No rule reads them. */
  events: GameEvent[];
}

/**
 * One player's input for one tick: movement axes as integers in [-127, 127], and while the player
 * has a pending offer, optionally the index of the chosen upgrade in it.
 */
export interface InputCommand {
  readonly moveX: number;
  readonly moveY: number;
  readonly choice?: number;
}

export const EMPTY_COMMAND: InputCommand = Object.freeze({ moveX: 0, moveY: 0 });
