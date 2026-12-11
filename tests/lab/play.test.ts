import { describe, expect, it } from 'vitest';
import { createRun, stepRun } from '../../src/core/run';
import { type Card, EMPTY_COMMAND, type Enemy } from '../../src/core/types';
import { createBot, type PickPolicy } from '../../lab/bot';
import { pathPoints } from '../../src/core/areas';
import { damageDealt, runOne } from '../../lab/play';
import { parseOptions } from '../../lab/main';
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

describe('pick policies (specs/009-build-slots/contracts/lab-cli.md)', () => {
  const offer: Card[] = [
    { item: 'bolt', card: 'level', level: 2 },
    { item: 'pulse', card: 'new', level: 1 },
    { item: 'quickStep', card: 'new', level: 1 },
  ];
  const choiceOf = (pick: PickPolicy): number | undefined => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: true });
    state.players[0]!.offer = offer.map((card) => ({ ...card }));
    return createBot('dash', 1, pick).next(state).choice;
  };

  it("takes the named item's card, NEW or level, else card 0", () => {
    expect(choiceOf('pulse')).toBe(1);
    expect(choiceOf('quickStep')).toBe(2);
    expect(choiceOf('bolt')).toBe(0);
    expect(choiceOf('gemPull')).toBe(0);
  });

  it('takes the new weapons by name (specs/011-new-weapons-1/contracts/lab-cli.md)', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: true });
    state.players[0]!.offer = [
      { item: 'hopwire', card: 'new', level: 1 },
      { item: 'stamper', card: 'new', level: 1 },
      { item: 'skimmer', card: 'new', level: 1 },
    ];
    const pickOf = (pick: PickPolicy) => createBot('dash', 1, pick).next(state).choice;
    expect(pickOf('hopwire')).toBe(0);
    expect(pickOf('stamper')).toBe(1);
    expect(pickOf('skimmer')).toBe(2);
    for (const item of ['hopwire', 'stamper', 'skimmer'] as const) {
      const options = parseOptions(['--pick', item], 8);
      expect(typeof options === 'string' ? options : options.pick).toBe(item);
    }
  });

  it('takes the weapons of spec 012 by name (specs/012-new-weapons-2/contracts/lab-cli.md)', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: true });
    state.players[0]!.offer = [
      { item: 'swath', card: 'new', level: 1 },
      { item: 'emberstep', card: 'new', level: 1 },
      { item: 'tagalong', card: 'new', level: 1 },
    ];
    const pickOf = (pick: PickPolicy) => createBot('dash', 1, pick).next(state).choice;
    expect(pickOf('swath')).toBe(0);
    expect(pickOf('emberstep')).toBe(1);
    expect(pickOf('tagalong')).toBe(2);
    for (const item of ['swath', 'emberstep', 'tagalong'] as const) {
      const options = parseOptions(['--pick', item], 8);
      expect(typeof options === 'string' ? options : options.pick).toBe(item);
    }
  });

  it('takes card 0 with first and a card of the offer with random', () => {
    expect(choiceOf('first')).toBe(0);
    expect([0, 1, 2]).toContain(choiceOf('random'));
  });

  it('gives identical rows for the same hero, seed, cap and an item pick', () => {
    expect(runOne('brick', 2, 2, 'satellites')).toEqual(runOne('brick', 2, 2, 'satellites'));
  }, 60_000);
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
    state.players[0]!.build.weapons[0]!.timer = 1;
    const before = state.enemies.map(({ id, health }) => ({ id, health }));
    stepRun(state, [EMPTY_COMMAND]);
    expect(state.kills).toBe(1);
    expect(damageDealt(before, state.enemies)).toBeCloseTo(3 * 0.2025 + 0.2, 9);
  });
});

describe('the bot leaves boss warnings first (specs/019-bosses-anvil research.md R14)', () => {
  const base = {
    boss: 1,
    radius: null,
    angle: null,
    length: null,
    halfWidth: null,
    side: null,
    points: null,
    start: 0,
    land: 66,
  } as const;

  it('walks away from a Slam centre over its hero, even with a gem behind it', () => {
    const state = createRun({ seed: 1, heroes: ['brick'], invulnerable: false });
    state.players[0]!.x = 10;
    state.players[0]!.y = 0;
    state.gems.push({ id: 50, x: -40, y: 0, px: -40, py: 0, target: -1, value: 1, waited: 0 });
    state.warnings.push({ ...base, attack: 'slam', shape: 'circle', x: 0, y: 0, radius: 64 });
    const command = createBot('brick', 1, 'first').next(state);
    expect(command.moveX).toBe(127);
    expect(command.moveY).toBe(0);
  });

  it('steps sideways out of a Charge lane', () => {
    const state = createRun({ seed: 1, heroes: ['brick'], invulnerable: false });
    state.players[0]!.x = 100;
    state.players[0]!.y = -5;
    state.warnings.push({
      ...base,
      attack: 'charge',
      shape: 'lane',
      x: 0,
      y: 0,
      angle: 0,
      length: 240,
      halfWidth: 30,
    });
    const command = createBot('brick', 1, 'first').next(state);
    expect(command.moveX).toBe(0);
    expect(command.moveY).toBe(-127);
  });
});

describe('the bot leaves Streak paths and burns (specs/024-bosses-streak-glyph research.md R14)', () => {
  // A path from (0, 0) at angle 0: lane 1 to (200, 0), lane 2 down to (200, 160), lane 3 to (360, 160).
  const points = pathPoints(0, 0, 0, 200, 1);

  it('steps sideways out of the nearest overlapped lane of a path warning, even with a gem ahead', () => {
    const state = createRun({ seed: 1, heroes: ['brick'], invulnerable: false });
    state.players[0]!.x = 205;
    state.players[0]!.y = 100;
    state.gems.push({ id: 50, x: 100, y: 100, px: 100, py: 100, target: -1, value: 1, waited: 0 });
    state.warnings.push({
      boss: 1,
      radius: null,
      start: 0,
      land: 60,
      attack: 'path',
      shape: 'path',
      x: 0,
      y: 0,
      angle: 0,
      length: 200,
      halfWidth: 24,
      side: 1,
      points,
    });
    const command = createBot('brick', 1, 'first').next(state);
    // Lane 2 runs down along +y at x = 200; Brick is right of its centre line, so out to +x.
    expect([command.moveX, Math.abs(command.moveY)]).toEqual([127, 0]);
  });

  it('steps sideways out of a burning path it stands on', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false });
    state.players[0]!.x = 100;
    state.players[0]!.y = -5;
    state.burns.push({ boss: 1, angle: 0, side: 1, length: 200, halfWidth: 24, points, end: 150 });
    const command = createBot('dash', 1, 'first').next(state);
    expect([Math.abs(command.moveX), command.moveY]).toEqual([0, -127]);
  });
});

describe('the bot walks to a boss chest before gems (specs/019-bosses-anvil research.md R14)', () => {
  it('heads for the nearest chest even with a gem closer, while no enemy is near', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false });
    state.gems.push({ id: 50, x: 30, y: 0, px: 30, py: 0, target: -1, value: 1, waited: 0 });
    state.chests.push({ id: 51, x: 0, y: 400 }, { id: 52, x: 0, y: -200 });
    const command = createBot('dash', 1, 'first').next(state);
    expect(command).toEqual({ moveX: 0, moveY: -127 });
  });

  it('still flees an enemy that is near before walking to the chest', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false });
    state.chests.push({ id: 51, x: 0, y: -200 });
    state.enemies.push(enemy(60, 'cube', 0, -20, 10));
    const command = createBot('dash', 1, 'first').next(state);
    expect([Math.abs(command.moveX), command.moveY]).toEqual([0, 127]);
  });
});
