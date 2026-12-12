import { SOUND_KEYS, SOUNDS, type SoundKey } from '../assets/manifest';
import type { EnemyKind, GameEvent, GameEventKind } from '../core/types';

/** Sounds of one key that may play at once; more occurrences are dropped, never delayed (FR-003). */
export const VOICE_LIMIT = 4;

/**
 * Keys with a lower limit than `VOICE_LIMIT`: a surrounded hero is hurt every tick, so the hurt
 * sound plays one at a time instead of a steady buzz of overlapping voices (PR #36 review).
 */
const KEY_VOICE_LIMITS: Partial<Record<SoundKey, number>> = { 'sound.hurt': 1 };

/** Sounds of `key` that may play at once. */
export function voiceLimit(key: SoundKey): number {
  return KEY_VOICE_LIMITS[key] ?? VOICE_LIMIT;
}

/**
 * The sound of each game event kind (research.md R3; specs/019-bosses-anvil research.md R17), null
 * for a silent one; `eventSound` picks Streak's and Glyph's own warning and impact.
 */
export const EVENT_SOUNDS: Readonly<Record<GameEventKind, SoundKey | null>> = Object.freeze({
  fire: 'sound.fire',
  hit: 'sound.hit',
  defeat: 'sound.defeat',
  hurt: 'sound.hurt',
  gem: 'sound.gem',
  levelUp: 'sound.levelUp',
  upgrade: 'sound.upgrade',
  gameOver: 'sound.gameOver',
  pulse: 'sound.pulse',
  bossAlarm: 'sound.bossAlarm',
  attackWarn: 'sound.attackWarn',
  attackImpact: 'sound.attackImpact',
  attackHit: 'sound.hurt',
  // A burning path's hit comes with `hurt`, which already plays its sound (specs/024 research.md R13).
  burnHit: null,
  bossDefeat: 'sound.defeat',
  chest: 'sound.levelUp',
  // A revived hero is back with the level-up sound (specs/022-coop-revive-four FR-001).
  revive: 'sound.levelUp',
  // The skills have no sound yet (specs/029-hero-skills research.md R1).
  zip: null,
  bulwark: null,
  overclock: null,
});

/** Streak's and Glyph's warning and impact sounds; Anvil keeps the spec 019 pair (024 R13). */
const BOSS_SOUNDS: Readonly<
  Partial<Record<EnemyKind, { readonly attackWarn: SoundKey; readonly attackImpact: SoundKey }>>
> = Object.freeze({
  streak: { attackWarn: 'sound.streakWarn', attackImpact: 'sound.streakImpact' },
  glyph: { attackWarn: 'sound.glyphWarn', attackImpact: 'sound.glyphImpact' },
});

/** The sound key of `event`, by its kind and, for a boss's warning and impact, the boss's kind. */
export function eventSound(event: GameEvent): SoundKey | null {
  if ((event.kind === 'attackWarn' || event.kind === 'attackImpact') && event.enemy !== null) {
    const own = BOSS_SOUNDS[event.enemy];
    if (own !== undefined) return own[event.kind];
  }
  return EVENT_SOUNDS[event.kind];
}

/**
 * Smallest gap in seconds between two starts of a key: a hit sound starts at most ten times a
 * second however many enemies are hit (specs/008-balance-lab research.md R7), and a fire sound too
 * however many weapons act (specs/011-new-weapons-1 research.md R7).
 */
export const KEY_MIN_GAPS: Readonly<Partial<Record<SoundKey, number>>> = Object.freeze({
  'sound.hit': 0.1,
  'sound.fire': 0.1,
  // Emberstep's burns record `pulse` every 20 ticks or less (specs/012-new-weapons-2 research.md R7).
  'sound.pulse': 0.1,
});

/** Smallest gap in seconds between two starts of `key`; 0 when it has none. */
export function minGap(key: SoundKey): number {
  return KEY_MIN_GAPS[key] ?? 0;
}

/**
 * Sounds started per key, as the end times (seconds, audio clock) of those that may still play,
 * and the audio time of each key's last start.
 */
export interface Voices {
  readonly endTimes: Record<SoundKey, number[]>;
  readonly lastStart: Record<SoundKey, number>;
}

export function createVoices(): Voices {
  const endTimes = {} as Record<SoundKey, number[]>;
  const lastStart = {} as Record<SoundKey, number>;
  for (const key of SOUND_KEYS) {
    endTimes[key] = [];
    lastStart[key] = -Infinity;
  }
  return { endTimes, lastStart };
}

/** Forgets every voice, for when all sounds were stopped. */
export function clearVoices(voices: Voices): void {
  for (const key of SOUND_KEYS) {
    voices.endTimes[key].length = 0;
    voices.lastStart[key] = -Infinity;
  }
}

/**
 * The sound keys to start for `events` at audio time `now`, in event order: each occurrence starts
 * its key only while fewer than `voiceLimit(key)` sounds of that key still play and at least
 * `minGap(key)` seconds have passed since the key's last start; a started one is recorded in
 * `voices` until `now + duration`. Others are dropped. Each key keeps at most its limit of end
 * times.
 */
export function selectSounds(
  events: readonly GameEvent[],
  voices: Voices,
  now: number,
): SoundKey[] {
  const started: SoundKey[] = [];
  for (const event of events) {
    const key = eventSound(event);
    if (key === null) continue;
    const ends = voices.endTimes[key];
    for (let i = ends.length - 1; i >= 0; i--) {
      if (ends[i]! <= now) ends.splice(i, 1);
    }
    const limit = voiceLimit(key);
    const gap = minGap(key);
    for (let n = 0; n < event.count && ends.length < limit; n++) {
      if (now - voices.lastStart[key] < gap - 1e-9) break;
      ends.push(now + SOUNDS[key].duration);
      voices.lastStart[key] = now;
      started.push(key);
    }
  }
  return started;
}
