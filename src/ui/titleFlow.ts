import type { ThemeReadiness } from '../audio/sound';
import { TEXT } from './text';

/**
 * The sequence of the title screen and the opening as pure rules (specs/032-opening-sound research.md
 * R1, data-model.md `Title phase`, `Start`). Unit-tested in tests/ui/titleFlow.test.ts.
 */

/**
 * - `toStart`: the title screen of a page load, before any opening;
 * - `starting`: the same screen while the start waits for the sound or the music;
 * - `playing`: the opening;
 * - `toPlay`: the title screen after an opening;
 * - `left`: the select takes over, for good.
 */
export type TitlePhase = 'toStart' | 'starting' | 'playing' | 'toPlay' | 'left';

/**
 * What can change the phase. `accepted` is the browser's report that the player has interacted with
 * the page (`pageActivated`).
 */
export type TitleEvent =
  /** A key went down (never its auto-repeat). */
  | { readonly kind: 'key'; readonly accepted: boolean }
  /** A finger or button went down outside the links, where they are shown. */
  | { readonly kind: 'press' }
  /** The release, not cancelled, of a press recorded in `toStart`. */
  | { readonly kind: 'release'; readonly accepted: boolean }
  /** The waiting start may go on (`startsNow`). */
  | { readonly kind: 'start' }
  /** The opening reached its end. */
  | { readonly kind: 'end' }
  /** The page became hidden. */
  | { readonly kind: 'hidden' }
  /** 15 s without input, when the opening may replay (`Sound.mayReplay`). */
  | { readonly kind: 'replay' };

/** Milliseconds after the starting input at which the opening starts without its music. */
export const START_LIMIT_MS = 5000;
/** Milliseconds a start waits before the prompt says so. */
export const LOADING_AFTER_MS = 500;

/** The phase after `event`; an event that means nothing in `phase` leaves it as it is. */
export function nextPhase(phase: TitlePhase, event: TitleEvent): TitlePhase {
  switch (phase) {
    case 'toStart':
      // A press waits for its release, because phone browsers allow sound only then.
      return (event.kind === 'key' || event.kind === 'release') && event.accepted
        ? 'starting'
        : phase;
    case 'starting':
      if (event.kind === 'key' || event.kind === 'press') return 'left';
      if (event.kind === 'start') return 'playing';
      return event.kind === 'hidden' ? 'toStart' : phase;
    case 'playing':
      if (event.kind === 'key' || event.kind === 'press') return 'left';
      return event.kind === 'end' || event.kind === 'hidden' ? 'toPlay' : phase;
    case 'toPlay':
      if (event.kind === 'key' || event.kind === 'press') return 'left';
      return event.kind === 'replay' ? 'playing' : phase;
    case 'left':
      return phase;
  }
}

/** Whether a start that has waited `waitedMs` since its input goes on now (FR-003). */
export function startsNow(readiness: ThemeReadiness, waitedMs: number): boolean {
  return readiness !== 'waiting' || waitedMs >= START_LIMIT_MS;
}

/** The title screen's prompt in `phase`, `waitedMs` after the starting input (FR-007). */
export function promptFor(phase: TitlePhase, waitedMs: number): string {
  if (phase === 'toPlay') return TEXT.openingPrompt;
  if (phase === 'starting' && waitedMs >= LOADING_AFTER_MS) return TEXT.loadingPrompt;
  return TEXT.startPrompt;
}
