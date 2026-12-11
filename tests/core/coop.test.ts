import { describe, expect, it } from 'vitest';
import { MOVE_AXIS_MAX } from '../../src/core/balance';
import { hashState } from '../../src/core/hash';
import { giveItem } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { xpPerGem } from '../../src/core/stats';
import type { InputCommand, RunState } from '../../src/core/types';

// The two co-op core rules (specs/021-online-coop research.md R8, SC-001): shared experience and
// the partial give-up. Both are inert with one player, so tests/core/bench.test.ts PINNED holds.

const STILL: InputCommand = { moveX: 0, moveY: 0 };
const GIVE_UP: InputCommand = { moveX: 0, moveY: 0, giveUp: true };

function twoPlayers(seed = 7): RunState {
  return createRun({ seed, heroes: ['orbit', 'dash'], invulnerable: false });
}

/** Puts a waiting gem of `value` on player `id`, so the next tick collects it. */
function gemOn(state: RunState, id: number, value = 1): void {
  const { x, y } = state.players[id]!;
  state.gems.push({ id: state.nextId, x, y, px: x, py: y, target: -1, value, waited: 0 });
  state.nextId += 1;
}

/** Player `id`'s command: choose card 0 of a pending offer, else walk to the nearest gem. */
function walker(state: RunState, id: number): InputCommand {
  const player = state.players[id]!;
  if (player.offer !== null) return { moveX: 0, moveY: 0, choice: 0 };
  let best: { dx: number; dy: number; d: number } | undefined;
  for (const gem of state.gems) {
    const dx = gem.x - player.x;
    const dy = gem.y - player.y;
    const d = dx * dx + dy * dy;
    if (best === undefined || d < best.d) best = { dx, dy, d };
  }
  if (best === undefined || best.d === 0) return STILL;
  const length = Math.sqrt(best.d);
  return {
    moveX: Math.round((best.dx / length) * MOVE_AXIS_MAX),
    moveY: Math.round((best.dy / length) * MOVE_AXIS_MAX),
  };
}

describe('shared experience (specs/021-online-coop FR-004)', () => {
  it('gives every living hero the gem, each at its own rate', () => {
    const state = twoPlayers();
    gemOn(state, 1, 2);
    stepRun(state, [STILL, STILL]);
    const [orbit, dash] = state.players;
    expect(orbit!.xp).toBe(2 * xpPerGem(orbit!));
    expect(dash!.xp).toBe(2 * xpPerGem(dash!));
    expect(orbit!.xp).toBeGreaterThan(dash!.xp);
    expect(state.events.filter((event) => event.kind === 'gem')).toHaveLength(1);
  });

  it('counts Fast Learner only for its holder', () => {
    const state = twoPlayers();
    giveItem(state.players[1]!, 'fastLearner', 5);
    gemOn(state, 0);
    stepRun(state, [STILL, STILL]);
    const [orbit, dash] = state.players;
    expect(dash!.xp).toBe(xpPerGem(dash!));
    expect(dash!.xp).toBeGreaterThan(1);
    expect(orbit!.xp).toBe(xpPerGem(orbit!));
  });

  it('gives a down hero nothing', () => {
    const state = twoPlayers();
    state.players[1]!.health = 0;
    gemOn(state, 0);
    stepRun(state, [STILL, STILL]);
    expect(state.players[0]!.xp).toBe(xpPerGem(state.players[0]!));
    expect(state.players[1]!.xp).toBe(0);
  });
});

describe('partial give-up (specs/021-online-coop FR-006)', () => {
  it('downs one of two living players, drops its offers, and the tick runs', () => {
    const state = twoPlayers();
    const asker = state.players[1]!;
    asker.offersOwed = 2;
    asker.chestsOwed = 1;
    const tick = state.tick;
    expect(stepRun(state, [STILL, GIVE_UP])).toBe(true);
    expect(asker.health).toBe(0);
    expect(asker.offer).toBeNull();
    expect(asker.offerSource).toBeNull();
    expect(asker.offersOwed).toBe(0);
    expect(asker.chestsOwed).toBe(0);
    expect(state.phase).toBe('running');
    expect(state.endReason).toBeNull();
    expect(state.tick).toBe(tick + 1);
    expect(state.players[0]!.health).toBeGreaterThan(0);
  });

  it('drops a pending offer of the asker and still applies the friend choice in that step', () => {
    const state = twoPlayers();
    gemOn(state, 0, 50);
    stepRun(state, [STILL, STILL]);
    expect(state.players[0]!.offer).not.toBeNull();
    expect(state.players[1]!.offer).not.toBeNull();
    const tick = state.tick;
    expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }, GIVE_UP])).toBe(true);
    expect(state.tick).toBe(tick);
    expect(state.players[1]!.offer).toBeNull();
    expect(state.players[1]!.health).toBe(0);
    expect(state.events.filter((event) => event.kind === 'upgrade')).toEqual([
      expect.objectContaining({ kind: 'upgrade', player: 0 }),
    ]);
  });

  it('ends the run when every living player asks', () => {
    const state = twoPlayers();
    stepRun(state, [GIVE_UP, GIVE_UP]);
    expect(state.phase).toBe('over');
    expect(state.endReason).toBe('gaveUp');
    expect(state.events.map((event) => event.kind)).toEqual(['gameOver']);
  });

  it('ends the run when the last living player asks after the friend is down', () => {
    const state = twoPlayers();
    stepRun(state, [STILL, GIVE_UP]);
    stepRun(state, [GIVE_UP, STILL]);
    expect(state.phase).toBe('over');
    expect(state.endReason).toBe('gaveUp');
  });

  it('ignores a give-up from a down player', () => {
    const state = twoPlayers();
    stepRun(state, [STILL, GIVE_UP]);
    const health = state.players[0]!.health;
    const tick = state.tick;
    stepRun(state, [STILL, GIVE_UP]);
    expect(state.phase).toBe('running');
    expect(state.tick).toBe(tick + 1);
    expect(state.players[0]!.health).toBe(health);
  });
});

describe('two-player determinism (specs/021-online-coop SC-001)', () => {
  /**
   * Two walkers, a boss at tick 600 and player 1 leaving at tick 900: from then on its commands are
   * give-ups, as the lockstep session substitutes for a player who left (specs/022-coop-revive-four).
   */
  function play(): { hash: number; offers: number; bosses: boolean; state: RunState } {
    const state = createRun({
      seed: 4242,
      heroes: ['brick', 'dash'],
      invulnerable: false,
      firstBoss: { due: 600, kind: 'anvil', round: 1 },
    });
    let offers = 0;
    let bosses = false;
    let steps = 0;
    let left = false;
    while (state.tick < 1200 && state.phase === 'running' && steps < 5000) {
      if (state.players.some((player) => player.offer !== null)) offers += 1;
      if (state.bosses.length > 0) bosses = true;
      left ||= state.tick === 900;
      stepRun(state, [walker(state, 0), left ? GIVE_UP : walker(state, 1)]);
      steps += 1;
    }
    return { hash: hashState(state), offers, bosses, state };
  }

  it('gives the same hash for the same seed, heroes and commands', () => {
    const first = play();
    const second = play();
    expect(first.offers).toBeGreaterThan(0);
    expect(first.bosses).toBe(true);
    expect(first.state.players[1]!.health).toBe(0);
    expect(second.hash).toBe(first.hash);
  });
});
