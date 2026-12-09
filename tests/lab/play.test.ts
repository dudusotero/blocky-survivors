import { describe, expect, it } from 'vitest';
import { createRun, stepRun } from '../../src/core/run';
import { EMPTY_COMMAND, type Enemy } from '../../src/core/types';
import { damageDealt, runOne } from '../../lab/play';
import { renderReport, type LabOptions } from '../../lab/report';

function enemy(id: number, kind: Enemy['kind'], x: number, y: number, health: number): Enemy {
  return { id, kind, x, y, px: x, py: y, health };
}

describe('runOne (specs/008-balance-lab, SC-006)', () => {
  it('gives identical rows for the same hero, seed, cap and pick', () => {
    const a = runOne('dash', 3, 5, 'random');
    const b = runOne('dash', 3, 5, 'random');
    expect(b).toEqual(a);
    expect(a.ticks5).toBe(Math.min(a.ticks, 18000));
  }, 60_000);

  it('gives the same report twice for seeds 1-2 to minute 5', () => {
    const options: LabOptions = {
      seeds: [1, 2],
      capMinutes: 5,
      heroes: ['dash', 'brick'],
      pick: 'random',
      threads: 1,
      bench: false,
    };
    const report = () =>
      renderReport(
        options,
        options.heroes.flatMap((hero) =>
          options.seeds.map((seed) => runOne(hero, seed, 5, 'random')),
        ),
        null,
      );
    expect(report()).toBe(report());
  }, 120_000);
});

describe('damageDealt (data-model.md Lab, damage dealt)', () => {
  it('counts health lost by survivors and all health of removed enemies, never new enemies', () => {
    const before = [
      { id: 1, health: 2 },
      { id: 2, health: 1 },
      { id: 3, health: 6 },
    ];
    const after = [
      { id: 1, health: 1.5 },
      { id: 3, health: 6 },
      { id: 9, health: 2 },
    ];
    expect(damageDealt(before, after)).toBe(1.5);
  });

  it('equals the health a pulse removes on a hand-built step', () => {
    const state = createRun({ seed: 1, heroes: ['brick'], invulnerable: true });
    // Three Cubes (health 2) and a weakened Chip (health 0.2) inside the pulse square; the pulse fires this step.
    state.enemies.push(
      enemy(1, 'cube', 50, 0, 2),
      enemy(2, 'cube', 0, 50, 2),
      enemy(3, 'cube', -50, 0, 2),
      enemy(4, 'chip', 0, -50, 0.2),
    );
    state.nextId = 5;
    state.players[0]!.cooldown = 1;
    const before = state.enemies.map(({ id, health }) => ({ id, health }));
    stepRun(state, [EMPTY_COMMAND]);
    expect(state.kills).toBe(1);
    expect(damageDealt(before, state.enemies)).toBeCloseTo(3 * 0.21 + 0.2, 9);
  });
});
