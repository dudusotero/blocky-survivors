import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { createRng, nextInt } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand, RunState, UpgradeKind } from '../../src/core/types';
import { walkToGems } from './scripts';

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

  it('gives different Cube positions for a different seed', () => {
    // The seed field is part of the hash, so compare what the seed reaches only through the RNG.
    const cubePositions = (seed: number) => {
      const state = createRun({ seed, playerCount: 1, invulnerable: true });
      for (const command of commands.slice(0, 600)) stepRun(state, [command]);
      return state.cubes.map((c) => [c.id, c.x, c.y]);
    };
    const a = cubePositions(12345);
    const b = cubePositions(12346);
    expect(a.length).toBeGreaterThan(0);
    expect(b.map(([id]) => id)).toEqual(a.map(([id]) => id));
    expect(b).not.toEqual(a);
  });

  it('hashes to an unsigned 32-bit integer that survives a JSON round trip', () => {
    const state = createRun({ seed: 1, playerCount: 1, invulnerable: false });
    for (let i = 0; i < 300; i++) stepRun(state, []);
    const hash = hashState(state);
    expect(Number.isInteger(hash) && hash >= 0 && hash <= 0xffffffff).toBe(true);
    expect(hashState(JSON.parse(JSON.stringify(state)))).toBe(hash);
  });

  it('changes the hash when a Cube position or the RNG state changes', () => {
    const state = createRun({ seed: 1, playerCount: 1, invulnerable: false });
    for (let i = 0; i < 300; i++) stepRun(state, []);
    const hash = hashState(state);
    const copy = (): RunState => JSON.parse(JSON.stringify(state)) as RunState;

    const moved = copy();
    moved.cubes[0]!.x += 1;
    expect(hashState(moved)).not.toBe(hash);

    const reseeded = copy();
    reseeded.rng.state = (reseeded.rng.state + 1) >>> 0;
    expect(hashState(reseeded)).not.toBe(hash);
  });
});

describe('determinism with choices (US3 scenario 1, SC-004)', () => {
  /** Runs 3600 ticks of the gem-walking script; records the hash after every call and each offer. */
  function scriptedRun(pick: (offerLength: number) => number) {
    const state = createRun({ seed: 12345, playerCount: 1, invulnerable: false });
    const hashes: number[] = [];
    const offers: UpgradeKind[][] = [];
    while (state.tick < 3600 && state.phase === 'running') {
      const offer = state.players[0]!.offer;
      if (offer !== null && offers.at(-1) !== offer) offers.push(offer);
      stepRun(state, walkToGems(state, pick));
      hashes.push(hashState(state));
    }
    return { hashes, offers };
  }

  it('gives equal offers and equal hashes after every call for the same seed and choices', () => {
    const a = scriptedRun(() => 0);
    const b = scriptedRun(() => 0);
    expect(a.offers.length).toBeGreaterThanOrEqual(2);
    expect(b.offers).toEqual(a.offers);
    expect(b.hashes).toEqual(a.hashes);
  });

  it('gives a different hash for a different choice sequence', () => {
    const a = scriptedRun(() => 0);
    const b = scriptedRun((length) => length - 1);
    expect(b.hashes.at(-1)).not.toBe(a.hashes.at(-1));
  });
});
