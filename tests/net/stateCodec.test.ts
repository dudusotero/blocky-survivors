import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand, RunState } from '../../src/core/types';
import { decodeState, encodeState } from '../../src/net/stateCodec';

// The run state codec of a rejoin (specs/022-coop-revive-four research.md R9, task T029).

/** Every leaf of `a` and `b` is the same value (`Object.is`, so -0 differs from 0). */
function sameLeaves(a: unknown, b: unknown, path = '$'): void {
  if (typeof a !== 'object' || a === null) {
    if (!Object.is(a, b)) throw new Error(`${path}: ${String(a)} vs ${String(b)}`);
    return;
  }
  expect(typeof b, path).toBe('object');
  expect(Array.isArray(b), path).toBe(Array.isArray(a));
  const keys = Object.keys(a);
  expect(Object.keys(b as object), path).toEqual(keys);
  for (const key of keys) {
    sameLeaves(
      (a as Record<string, unknown>)[key],
      (b as Record<string, unknown>)[key],
      `${path}.${key}`,
    );
  }
}

function moves(tick: number): InputCommand[] {
  return [0, 1, 2, 3].map((id) => ({
    moveX: ((tick >> 5) + id) % 3 === 0 ? 127 : -64,
    moveY: ((tick >> 6) + id) % 2 === 0 ? 90 : -127,
    ...(tick % 37 === 0 ? { choice: 0 } : {}),
  }));
}

function fourPlayerRun(): RunState {
  const state = createRun({
    seed: 77,
    heroes: ['dash', 'orbit', 'brick', 'dash'],
    invulnerable: false,
    down: [2],
  });
  for (let tick = 0; tick < 900; tick += 1) stepRun(state, moves(tick));
  return state;
}

describe('stateCodec (research.md R9)', () => {
  it('round-trips a four-player state with a planted -0, leaf for leaf, with the same hash', () => {
    const state = fourPlayerRun();
    state.players[1]!.x = -0;
    const copy = decodeState(encodeState(state), 4);
    expect(copy).not.toBeNull();
    sameLeaves(state, copy);
    expect(Object.is(copy!.players[1]!.x, -0)).toBe(true);
    expect(hashState(copy!)).toBe(hashState(state));
    // Both copies carry on the same way.
    for (let tick = 900; tick < 1200; tick += 1) {
      stepRun(state, moves(tick));
      stepRun(copy!, moves(tick));
      expect(hashState(copy!)).toBe(hashState(state));
    }
  });

  it('keeps the hash with and without skill entries (specs/029-hero-skills research.md R3)', () => {
    const state = fourPlayerRun();
    const copy = decodeState(encodeState(state), 4)!;
    expect(copy.players.some((player) => 'skill' in player)).toBe(false);
    expect(hashState(copy)).toBe(hashState(state));

    // The first living player uses its skill; the others keep having no entry.
    const user = state.players.find((player) => player.health > 0)!.id;
    for (const player of state.players) {
      player.offer = null;
      player.offerSource = null;
    }
    const press = { moveX: 0, moveY: 0, skill: true } as const;
    stepRun(
      state,
      state.players.map(({ id }) => (id === user ? press : { moveX: 0, moveY: 0 })),
    );
    expect(state.players[user]!.skill!.recharge).toBeGreaterThan(0);
    const used = decodeState(encodeState(state), 4)!;
    sameLeaves(state, used);
    expect(used.players.filter((player) => 'skill' in player).map(({ id }) => id)).toEqual([user]);
    expect(hashState(used)).toBe(hashState(state));
  });

  it('keeps burning paths (specs/024-bosses-streak-glyph research.md R11)', () => {
    const state = fourPlayerRun();
    state.burns.push({
      boss: 9,
      angle: 1260,
      side: -1,
      length: 260,
      halfWidth: 24,
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 260 },
        { x: 160, y: 260 },
        { x: 160, y: 420 },
      ],
      end: 1050,
    });
    const decoded = decodeState(encodeState(state), 4);
    expect(decoded).not.toBeNull();
    sameLeaves(state, decoded);
    expect(hashState(decoded!)).toBe(hashState(state));
    const broken = JSON.parse(encodeState(state)) as { burns: unknown };
    broken.burns = {};
    expect(decodeState(JSON.stringify(broken))).toBeNull();
  });

  it('keeps NaN and ±Infinity', () => {
    const state = fourPlayerRun();
    const planted = state as unknown as { kills: number; nextId: number; tick: number };
    planted.kills = NaN;
    planted.nextId = Infinity;
    state.players[0]!.y = -Infinity;
    const copy = decodeState(encodeState(state))!;
    expect(Number.isNaN(copy.kills)).toBe(true);
    expect(copy.nextId).toBe(Infinity);
    expect(copy.players[0]!.y).toBe(-Infinity);
  });

  it('decodes a broken, truncated or misshaped text as null', () => {
    const text = encodeState(fourPlayerRun());
    expect(decodeState(text.slice(0, text.length - 10))).toBeNull();
    expect(decodeState('not json')).toBeNull();
    expect(decodeState('[]')).toBeNull();
    expect(decodeState(text, 3)).toBeNull();
    expect(decodeState(text.replace('"tick":900', '"tick":"\\u0000xx"'))).toBeNull();
    const wrong = JSON.parse(text) as { players: { id: number }[] };
    wrong.players[1]!.id = 5;
    expect(decodeState(JSON.stringify(wrong))).toBeNull();
  });
});
