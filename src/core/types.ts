import type { Rng } from './rng';

/** Plain, serializable run data. No classes or engine objects, so the state can be hashed and shared. */

export interface RunConfig {
  /** Unsigned 32-bit seed of the run's random numbers. */
  readonly seed: number;
  /** Number of players; ids are 0..playerCount-1. */
  readonly playerCount: number;
  /** Test mode only: heroes take no contact damage and collect no gems. */
  readonly invulnerable: boolean;
}

export type RunPhase = 'running' | 'over';

export type HeroKind = 'dash';

/** Upgrade kinds; `UPGRADE_KINDS` in `upgrades.ts` fixes their order. */
export type UpgradeKind = 'damage' | 'cooldown' | 'multishot' | 'speed' | 'vitality' | 'reach';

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
  /** 0 means not living: the player neither moves nor fires. */
  health: number;
  /** Ticks until Bolt may fire; stays at 0 while there is no target. */
  cooldown: number;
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

export interface Cube {
  readonly id: number;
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

export interface RunState {
  tick: number;
  phase: RunPhase;
  readonly seed: number;
  readonly invulnerable: boolean;
  readonly rng: Rng;
  /** Next entity id; every Cube, Bolt and gem takes one. */
  nextId: number;
  /** Tick of the next spawn attempt. */
  nextSpawnTick: number;
  /** Ordered by id. */
  readonly players: Player[];
  /** Ordered by id; never longer than `CUBE_CAP`. */
  cubes: Cube[];
  /** Ordered by id. */
  bolts: Bolt[];
  /** Ordered by id; never longer than `GEM_CAP`. */
  gems: Gem[];
  kills: number;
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
