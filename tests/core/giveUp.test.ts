import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import type { InputCommand, RunState } from '../../src/core/types';
import { walkToGems } from './scripts';

const GIVE_UP: InputCommand = { moveX: 0, moveY: 0, giveUp: true };

/** A running one-player run with enemies on the field, reached by the gem-walking script. */
function runningRun(): RunState {
  const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
  while (state.tick < 600 || state.players[0]!.offer !== null) stepRun(state, walkToGems(state));
  return state;
}

/** A one-player run held by a pending level-up offer, reached by the gem-walking script. */
function runWithOffer(): RunState {
  const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
  while (state.players[0]!.offer === null) {
    stepRun(state, walkToGems(state));
    if (state.tick > 3600) throw new Error('no offer within 3600 ticks');
  }
  return state;
}

/** Everything a give-up step must leave as it was (all but phase, endReason, events and offers). */
function unchangedPart(state: RunState): string {
  const copy = JSON.parse(JSON.stringify(state)) as Record<string, unknown> & {
    players: Record<string, unknown>[];
  };
  delete copy.phase;
  delete copy.endReason;
  delete copy.events;
  for (const player of copy.players) {
    // The offer's source goes with the offer (specs/019-bosses-anvil data-model.md).
    delete player.offer;
    delete player.offerSource;
  }
  return JSON.stringify(copy);
}

describe('give up (specs/010-give-up SC-005)', () => {
  it('ends a running run in that step with everything else unchanged', () => {
    const state = runningRun();
    expect(state.enemies.length).toBeGreaterThan(0);
    const before = unchangedPart(state);
    const tick = state.tick;
    const player = state.players[0]!;
    const { x, y, health, level } = player;
    const enemies = state.enemies.map((e) => [e.id, e.x, e.y]);
    const kills = state.kills;

    expect(stepRun(state, [GIVE_UP])).toBe(true);

    expect(state.phase).toBe('over');
    expect(state.endReason).toBe('gaveUp');
    expect(state.events).toEqual([{ kind: 'gameOver', player: -1, enemy: null, count: 1 }]);
    expect(state.tick).toBe(tick);
    expect([player.x, player.y, player.health, player.level]).toEqual([x, y, health, level]);
    expect(state.enemies.map((e) => [e.id, e.x, e.y])).toEqual(enemies);
    expect(state.kills).toBe(kills);
    expect(player.offer).toBeNull();
    expect(unchangedPart(state)).toBe(before);
  });

  it('ends a run held by a level-up offer, clears the offer and ignores a later choice', () => {
    const state = runWithOffer();
    const player = state.players[0]!;
    expect(player.offer).not.toBeNull();
    const before = unchangedPart(state);
    const build = JSON.stringify(player.build);

    expect(stepRun(state, [GIVE_UP])).toBe(true);

    expect(state.phase).toBe('over');
    expect(state.endReason).toBe('gaveUp');
    expect(player.offer).toBeNull();
    expect(state.events.map((e) => e.kind)).toEqual(['gameOver']);
    expect(unchangedPart(state)).toBe(before);

    const hash = hashState(state);
    expect(stepRun(state, [{ moveX: 0, moveY: 0, choice: 0 }])).toBe(false);
    expect(hashState(state)).toBe(hash);
    expect(JSON.stringify(player.build)).toBe(build);
  });

  it('does nothing on a run that is already over, a second give-up included', () => {
    const state = runningRun();
    stepRun(state, [GIVE_UP]);
    const hash = hashState(state);
    const frozen = JSON.stringify(state);
    expect(stepRun(state, [GIVE_UP])).toBe(false);
    expect(stepRun(state, [{ moveX: 127, moveY: 0 }])).toBe(false);
    expect(hashState(state)).toBe(hash);
    expect(JSON.stringify(state)).toBe(frozen);
    expect(state.endReason).toBe('gaveUp');
  });

  it('keeps a died run as died when a give-up comes after the death', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false });
    state.enemies.push({ id: 99, kind: 'cube', x: 0, y: 0, px: 0, py: 0, health: 2 });
    state.players[0]!.health = 1;
    stepRun(state, []);
    expect([state.phase, state.endReason]).toEqual(['over', 'died']);
    expect(stepRun(state, [GIVE_UP])).toBe(false);
    expect(state.endReason).toBe('died');
  });

  it('has no end reason on a fresh run or a running run', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false });
    expect(state.endReason).toBeNull();
    for (let i = 0; i < 120; i++) stepRun(state, walkToGems(state));
    expect(state.phase).toBe('running');
    expect(state.endReason).toBeNull();
  });

  it('ends the run only when every player gives up in the same step', () => {
    const state = createRun({ seed: 1, heroes: ['dash', 'brick'], invulnerable: false });
    stepRun(state, [GIVE_UP, { moveX: 0, moveY: 0 }]);
    expect([state.phase, state.endReason, state.tick]).toEqual(['running', null, 1]);
    stepRun(state, [GIVE_UP]);
    expect([state.phase, state.endReason, state.tick]).toEqual(['running', null, 2]);
    stepRun(state, [GIVE_UP, GIVE_UP]);
    expect([state.phase, state.endReason, state.tick]).toEqual(['over', 'gaveUp', 2]);
  });
});
