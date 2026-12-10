import { ENEMY_KINDS } from './enemies';
import { nextInt, type Rng } from './rng';
import type { RegularKind } from './types';

/** Length of one wave entry in ticks: one minute of run time. */
export const WAVE_TICKS = 3600;

export interface Wave {
  /** Ticks between spawns. */
  readonly interval: number;
  /** Enemies added per spawn (fewer when the cap is reached). */
  readonly group: number;
  /** Integer weights of each kind for the kind draw; a kind with weight 0 never spawns. */
  readonly weights: Readonly<Record<RegularKind, number>>;
}

function wave(interval: number, group: number, cube: number, chip: number, slab: number): Wave {
  return Object.freeze({ interval, group, weights: Object.freeze({ cube, chip, slab }) });
}

/**
 * The wave schedule, one entry per minute of run time (research.md R3). Chips from 1:00, Slabs from
 * 2:00; enemies per minute (60 × group / interval): 48, 72, 200, 240, 300, 360, 450, 540, 600, 720.
 * specs/011-new-weapons-1 slice 4 doubled every Chip weight (same minutes, kinds and rates) to
 * restore spec 008's band with the six-weapon offer pool.
 */
export const WAVES: readonly Wave[] = Object.freeze([
  wave(75, 1, 1, 0, 0),
  wave(50, 1, 3, 2, 0),
  wave(36, 2, 4, 4, 1),
  wave(30, 2, 4, 4, 1),
  wave(24, 2, 3, 4, 1),
  wave(30, 3, 3, 4, 1),
  wave(24, 3, 3, 4, 2),
  wave(20, 3, 3, 4, 2),
  wave(24, 4, 2, 4, 2),
  wave(20, 4, 2, 4, 2),
]);

/** The wave entry in force at `tick`; after the last minute the last entry keeps applying. */
export function waveAt(tick: number): Wave {
  const index = Math.min(Math.floor(tick / WAVE_TICKS), WAVES.length - 1);
  return WAVES[index] ?? WAVES[WAVES.length - 1]!;
}

/**
 * Draws an enemy kind: one `nextInt` over the sum of the weights, walked over the kinds in
 * `ENEMY_KINDS` order. Integer weights only, so every browser draws the same kind.
 */
export function drawKind(rng: Rng, weights: Readonly<Record<RegularKind, number>>): RegularKind {
  let total = 0;
  for (const kind of ENEMY_KINDS) total += weights[kind];
  let roll = nextInt(rng, total);
  for (const kind of ENEMY_KINDS) {
    if (roll < weights[kind]) return kind;
    roll -= weights[kind];
  }
  return ENEMY_KINDS[0] ?? 'cube';
}
