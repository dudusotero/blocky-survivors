import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import type { RunState } from '../../src/core/types';
import { createDebugApi } from '../../src/debug/api';
import type { GameSession } from '../../src/scenes/GameScene';

/** A session like GameScene's in test mode: the run starts paused at tick 0. */
function fakeSession(seed: number): GameSession & { state: RunState; paused: boolean } {
  const session = {
    state: createRun({ seed, playerCount: 1, invulnerable: false }),
    paused: true,
    pause() {
      if (session.state.phase !== 'over') session.paused = true;
    },
    resume() {
      if (session.state.phase !== 'over') session.paused = false;
    },
    step(ticks: number) {
      for (let i = 0; i < ticks && session.state.phase === 'running'; i++) {
        stepRun(session.state, []);
      }
    },
  };
  return session;
}

describe('debug API (contracts/debug-api.md)', () => {
  it('reports no run before a run exists, with the page seed', () => {
    const api = createDebugApi(
      () => 'title',
      () => null,
      7,
    );
    expect(api.snapshot()).toEqual({ scene: 'title', seed: 7, run: null });
    expect(Object.isFrozen(api) && Object.isFrozen(api.snapshot())).toBe(true);
    expect(() => api.step(1)).toThrow();
  });

  it('steps a paused run exactly and reports its seed, phase and hash', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
    );
    expect(api.snapshot().run).toMatchObject({ tick: 0, phase: 'paused', enemies: 0, kills: 0 });
    const after = api.step(600);
    expect(after.seed).toBe(12345);
    expect(after.run?.tick).toBe(600);
    expect(after.run?.phase).toBe('paused');
    expect(after.run?.hash).toBe(hashState(session.state));
    expect(Object.isFrozen(after.run) && Object.isFrozen(after.run?.players)).toBe(true);
  });

  it('refuses to step a running run or a non-positive-integer count', () => {
    const session = fakeSession(1);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
    );
    for (const bad of [0, -1, 1.5, Number.NaN]) expect(() => api.step(bad)).toThrow();
    api.resume();
    expect(api.snapshot().run?.phase).toBe('running');
    expect(() => api.step(1)).toThrow();
  });

  it('stops stepping at game over and reports over', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
    );
    const end = api.step(10800);
    expect(end.run?.phase).toBe('over');
    expect(end.run?.tick).toBeLessThan(10800);
    expect(api.step(1)).toEqual(end);
  });

  it('returns the snapshot without advancing when the run ended in real time', () => {
    const session = fakeSession(12345);
    const api = createDebugApi(
      () => 'game',
      () => session,
      1,
    );
    api.resume();
    while (session.state.phase === 'running') stepRun(session.state, []);
    expect(session.paused).toBe(false);
    const before = api.snapshot();
    expect(before.run?.phase).toBe('over');
    expect(api.step(5)).toEqual(before);
  });
});
