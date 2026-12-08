import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { createRng, nextInt } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand } from '../../src/core/types';

/** A fixed, varied command sequence: a new random direction every half second. */
function commandSequence(length: number): InputCommand[] {
  const rng = createRng(777);
  const commands: InputCommand[] = [];
  let current: InputCommand = { moveX: 0, moveY: 0 };
  for (let i = 0; i < length; i++) {
    if (i % 30 === 0) current = { moveX: nextInt(rng, 255) - 127, moveY: nextInt(rng, 255) - 127 };
    commands.push(current);
  }
  return commands;
}

function hashesPerTick(seed: number, commands: readonly InputCommand[]): number[] {
  const state = createRun({ seed, playerCount: 1, invulnerable: false });
  return commands.map((command) => {
    stepRun(state, [command]);
    return hashState(state);
  });
}

describe('determinism (US5 scenario 1)', () => {
  const commands = commandSequence(3600);

  it('gives the same state hash after every tick for the same seed and commands', () => {
    expect(hashesPerTick(12345, commands)).toEqual(hashesPerTick(12345, commands));
  });

  it('gives a different hash for a different seed', () => {
    expect(hashesPerTick(12346, commands).at(-1)).not.toBe(hashesPerTick(12345, commands).at(-1));
  });

  it('hashes to an unsigned 32-bit integer that survives a JSON round trip', () => {
    const state = createRun({ seed: 1, playerCount: 1, invulnerable: false });
    for (let i = 0; i < 300; i++) stepRun(state, []);
    const hash = hashState(state);
    expect(Number.isInteger(hash) && hash >= 0 && hash <= 0xffffffff).toBe(true);
    expect(hashState(JSON.parse(JSON.stringify(state)))).toBe(hash);
  });
});
