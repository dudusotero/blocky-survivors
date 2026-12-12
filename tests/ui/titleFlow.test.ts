import { describe, expect, it } from 'vitest';
import {
  nextPhase,
  promptFor,
  startsNow,
  type TitleEvent,
  type TitlePhase,
} from '../../src/ui/titleFlow';

const PHASES = ['toStart', 'starting', 'playing', 'toPlay', 'left'] as const;

/** The table of data-model.md `Title phase`: the phase after each event, per phase of `PHASES`. */
const TABLE: readonly (readonly [TitleEvent, readonly TitlePhase[]])[] = [
  [{ kind: 'key', accepted: true }, ['starting', 'left', 'left', 'left', 'left']],
  [{ kind: 'key', accepted: false }, ['toStart', 'left', 'left', 'left', 'left']],
  [{ kind: 'press' }, ['toStart', 'left', 'left', 'left', 'left']],
  [{ kind: 'release', accepted: true }, ['starting', 'starting', 'playing', 'toPlay', 'left']],
  [{ kind: 'release', accepted: false }, ['toStart', 'starting', 'playing', 'toPlay', 'left']],
  [{ kind: 'start' }, ['toStart', 'playing', 'playing', 'toPlay', 'left']],
  [{ kind: 'end' }, ['toStart', 'starting', 'toPlay', 'toPlay', 'left']],
  [{ kind: 'hidden' }, ['toStart', 'toStart', 'toPlay', 'toPlay', 'left']],
  [{ kind: 'replay' }, ['toStart', 'starting', 'playing', 'playing', 'left']],
];

describe('title flow (specs/032-opening-sound FR-002 to FR-005, FR-007)', () => {
  it.each(TABLE)('takes %o through every phase', (event, expected) => {
    expect(PHASES.map((phase) => nextPhase(phase, event))).toEqual(expected);
  });

  it('starts at once unless it waits, and after 5 s at the latest', () => {
    expect(startsNow('ready', 0)).toBe(true);
    expect(startsNow('silent', 0)).toBe(true);
    expect(startsNow('waiting', 4999)).toBe(false);
    expect(startsNow('waiting', 5000)).toBe(true);
  });

  it('picks the prompt by phase, with the loading one from 0.5 s of waiting', () => {
    expect(promptFor('toStart', 0)).toBe('Tap or press a key to start');
    expect(promptFor('starting', 499)).toBe('Tap or press a key to start');
    expect(promptFor('starting', 500)).toBe('Loading the music…');
    expect(promptFor('toPlay', 0)).toBe('Tap or press a key to play');
  });

  it('keeps the loading prompt to the starting phase, however old the last start is', () => {
    expect(promptFor('toStart', 5000)).toBe('Tap or press a key to start');
    expect(promptFor('toPlay', 5000)).toBe('Tap or press a key to play');
  });
});
