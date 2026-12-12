import type { EffectsSettingsStore } from '../../save/effectsSettings';
import { type Caps, capsFor, type Counts } from './budget';

/** Effect kinds counted in `snapshot().effects.started` (specs/017-power-glow/contracts/debug-api.md). */
export const STARTED_KEYS = [
  'boltSparks',
  'pulseWave',
  'hopwireArc',
  'stamperImpact',
  'swathSweep',
  'tagalongTracer',
  'shatter',
  'gemStreak',
  'levelUpBeam',
  // Boss attacks (specs/019-bosses-anvil research.md R17).
  'attackWarn',
  'attackImpact',
  // Pulse's growth moment (specs/020-pulse-growth FR-005).
  'pulseGrowth',
  // Streak's afterimage trail, one per dash (specs/024-bosses-streak-glyph research.md R12).
  'streakDash',
  // A use of each hero's skill (specs/029-hero-skills FR-006).
  'zip',
  'bulwark',
  'overclock',
  'flash',
  'shake',
] as const;

export type StartedKey = (typeof STARTED_KEYS)[number];

type MutableCounts = { -readonly [K in keyof Counts]: Counts[K] };

/**
 * The page's effects (research.md R9): the Reduce effects setting, the limits in force, and the
 * live, peak and started counts the debug API reports. Created once in `src/main.ts`; `started` and
 * `peak` last for the page load, across runs and scene restarts.
 */
export interface Effects {
  reduce(): boolean;
  /** Switches the setting and the limits; the peak starts again from what is live now. */
  setReduce(on: boolean): void;
  toggle(): void;
  caps(): Caps;
  /** Counts live now. */
  readonly live: Counts;
  /** Highest live counts since the page loaded or the setting last changed. */
  readonly peak: Counts;
  /** Effects started since the page loaded, per kind. */
  readonly started: Readonly<Record<StartedKey, number>>;
  /** Records one start of `key`. */
  count(key: StartedKey): void;
  /** Sets the live counts and raises the peak to them. */
  setLive(counts: Counts): void;
}

/**
 * The page's effects; with a `store`, the setting is read from it at start and written to it on
 * every change (FR-005).
 */
export function createEffects(store?: EffectsSettingsStore): Effects {
  let reduce = store?.read().reduce ?? false;
  const live: MutableCounts = { particles: 0, trails: 0, lights: 0 };
  const peak: MutableCounts = { particles: 0, trails: 0, lights: 0 };
  const started = Object.fromEntries(STARTED_KEYS.map((key) => [key, 0])) as Record<
    StartedKey,
    number
  >;
  const setReduce = (on: boolean): void => {
    if (on === reduce) return;
    reduce = on;
    Object.assign(peak, live);
    store?.write({ reduce });
  };
  return {
    reduce: () => reduce,
    setReduce,
    toggle: () => setReduce(!reduce),
    caps: () => capsFor(reduce),
    live,
    peak,
    started,
    count(key) {
      started[key] += 1;
    },
    setLive(counts) {
      live.particles = counts.particles;
      live.trails = counts.trails;
      live.lights = counts.lights;
      peak.particles = Math.max(peak.particles, live.particles);
      peak.trails = Math.max(peak.trails, live.trails);
      peak.lights = Math.max(peak.lights, live.lights);
    },
  };
}
