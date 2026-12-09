import { SOUND_KEYS, SOUNDS, type SoundKey } from '../assets/manifest';
import type { GameEvent, GameEventKind } from '../core/types';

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

/** The sound of each game event kind (research.md R3). */
export const EVENT_SOUNDS: Readonly<Record<GameEventKind, SoundKey>> = Object.freeze({
  fire: 'sound.fire',
  hit: 'sound.hit',
  defeat: 'sound.defeat',
  hurt: 'sound.hurt',
  gem: 'sound.gem',
  levelUp: 'sound.levelUp',
  upgrade: 'sound.upgrade',
  gameOver: 'sound.gameOver',
});

/** Sounds started per key, as the end times (seconds, audio clock) of those that may still play. */
export interface Voices {
  readonly endTimes: Record<SoundKey, number[]>;
}

export function createVoices(): Voices {
  const endTimes = {} as Record<SoundKey, number[]>;
  for (const key of SOUND_KEYS) endTimes[key] = [];
  return { endTimes };
}

/** Forgets every voice, for when all sounds were stopped. */
export function clearVoices(voices: Voices): void {
  for (const key of SOUND_KEYS) voices.endTimes[key].length = 0;
}

/**
 * The sound keys to start for `events` at audio time `now`, in event order: each occurrence starts
 * its key only while fewer than `voiceLimit(key)` sounds of that key still play; a started one is
 * recorded in `voices` until `now + duration`. Each key keeps at most its limit of end times.
 */
export function selectSounds(
  events: readonly GameEvent[],
  voices: Voices,
  now: number,
): SoundKey[] {
  const started: SoundKey[] = [];
  for (const event of events) {
    const key = EVENT_SOUNDS[event.kind];
    const ends = voices.endTimes[key];
    for (let i = ends.length - 1; i >= 0; i--) {
      if (ends[i]! <= now) ends.splice(i, 1);
    }
    const limit = voiceLimit(key);
    for (let n = 0; n < event.count && ends.length < limit; n++) {
      ends.push(now + SOUNDS[key].duration);
      started.push(key);
    }
  }
  return started;
}
