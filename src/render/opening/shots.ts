import type { BossKind, HeroKind } from '../../core/types';

/**
 * The opening's shots and hits as plain data (specs/025-title-opening research.md R5, data-model.md
 * `Shot`), on the beat grid of the theme: 150 BPM, a beat every 0.4 s from 0.3 s. View only: nothing
 * here enters a run.
 */

/** Time of the theme's first beat, in seconds. */
export const BEAT_ORIGIN = 0.3;
/** Length of one beat at 150 BPM, in seconds. */
export const BEAT = 0.4;
/** Length of the whole opening, the theme's length, in seconds. */
export const OPENING_LENGTH = 29.124;
/** Brick's brace, the one accent off the beat grid, in seconds. */
export const ACCENT_BRACE = 17.3;

/** Time of beat `k`, in seconds rounded to 1 ms. */
export function beat(k: number): number {
  return Math.round((BEAT_ORIGIN + BEAT * k) * 1000) / 1000;
}

export type ShotName =
  'horde' | 'burst' | 'dash' | 'brick' | 'orbit' | 'trio' | 'chase' | 'clear' | 'bosses' | 'logo';

export type HitKind =
  | 'rush'
  | 'flash'
  | 'panel'
  | 'card'
  | 'bolt'
  | 'brace'
  | 'wave'
  | 'reveal'
  | 'slam'
  | 'lightning'
  | 'prompt';

/** One moment of a shot: on a beat, or on `ACCENT_BRACE` for `brace`. */
export interface Hit {
  readonly kind: HitKind;
  /** Seconds since the opening started. */
  readonly at: number;
  /** The hero of a `panel` or `card`, the boss of a `reveal`. */
  readonly who?: HeroKind | BossKind;
}

export interface Shot {
  readonly name: ShotName;
  /** Seconds since the opening started; the previous shot's `end`. */
  readonly start: number;
  /** A bar downbeat, or `OPENING_LENGTH` for the last shot. */
  readonly end: number;
  /** In time order, each within `start` to `end`. */
  readonly hits: readonly Hit[];
}

function hit(kind: HitKind, at: number, who?: HeroKind | BossKind): Hit {
  return Object.freeze(who === undefined ? { kind, at } : { kind, at, who });
}

/** Hits on every beat from `first` to `last`, both included. */
function everyBeat(kind: HitKind, first: number, last: number): Hit[] {
  const hits: Hit[] = [];
  for (let k = first; k <= last; k++) hits.push(hit(kind, beat(k)));
  return hits;
}

function shot(name: ShotName, start: number, end: number, hits: readonly Hit[]): Shot {
  const ordered = [...hits].sort((a, b) => a.at - b.at);
  return Object.freeze({ name, start, end, hits: Object.freeze(ordered) });
}

/** The ten shots in FR-003's order; the nine cuts between them fall on bar downbeats. */
export const SHOTS: readonly Shot[] = Object.freeze([
  shot('horde', 0, beat(12), [hit('rush', beat(0))]),
  shot('burst', beat(12), beat(16), [hit('flash', beat(16))]),
  shot('dash', beat(16), beat(20), [hit('panel', beat(16), 'dash'), hit('card', beat(18), 'dash')]),
  shot('brick', beat(20), beat(24), [
    hit('panel', beat(20), 'brick'),
    hit('card', beat(22), 'brick'),
  ]),
  shot('orbit', beat(24), beat(28), [
    hit('panel', beat(24), 'orbit'),
    hit('card', beat(26), 'orbit'),
  ]),
  shot('trio', beat(28), beat(32), [
    hit('panel', beat(28), 'dash'),
    hit('panel', beat(29), 'brick'),
    hit('panel', beat(30), 'orbit'),
  ]),
  shot('chase', beat(32), beat(40), everyBeat('bolt', 32, 39)),
  shot('clear', beat(40), beat(48), [hit('brace', ACCENT_BRACE), hit('wave', beat(44))]),
  shot('bosses', beat(48), beat(60), [
    hit('reveal', beat(48), 'anvil'),
    hit('reveal', beat(53), 'streak'),
    hit('reveal', beat(56), 'glyph'),
  ]),
  shot('logo', beat(60), OPENING_LENGTH, [
    hit('slam', beat(60)),
    ...everyBeat('lightning', 60, 71),
    hit('prompt', beat(64)),
  ]),
]);

/** The shot playing at `time` seconds: the first one before 0, null from `OPENING_LENGTH` on. */
export function shotAt(time: number): Shot | null {
  if (time >= OPENING_LENGTH) return null;
  return SHOTS.find((s) => time < s.end) ?? null;
}
