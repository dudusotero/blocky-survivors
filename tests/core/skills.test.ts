import { describe, expect, it } from 'vitest';
import {
  BULWARK_PUSH,
  BULWARK_TICKS,
  MOVE_AXIS_MAX,
  OVERCLOCK_TICKS,
  SLAM_RADIUS,
  ZIP_DISTANCE,
} from '../../src/core/balance';
import { hashState } from '../../src/core/hash';
import { newWeaponSlot, startWeapon } from '../../src/core/offers';
import { createRun, stepRun } from '../../src/core/run';
import { SKILL_STATS } from '../../src/core/skills';
import { TURN } from '../../src/core/trig';
import type {
  Boss,
  Enemy,
  GameEventKind,
  HeroKind,
  InputCommand,
  RegularKind,
  RunState,
  SlotWeapon,
} from '../../src/core/types';
import { runWithBoss } from './bossFixtures';
import { walkToGems } from './scripts';

/** Ticks of a recorded run: a minute, with Anvil due at 0:30. */
const RECORDED_TICKS = 3600;

/**
 * Plays `heroes` without a skill press: every player walks to the gems and takes a card that depends
 * on the tick. Returns the state hash of every 60th tick and of the end, and the events seen.
 */
function playRecorded(heroes: HeroKind[]) {
  const state = createRun({
    seed: 5,
    heroes,
    invulnerable: false,
    firstBoss: { due: 1800, kind: 'anvil', round: 1 },
  });
  const hashes: number[] = [];
  const seen = new Set<GameEventKind>();
  while (state.phase === 'running' && state.tick < RECORDED_TICKS) {
    const before = state.tick;
    const commands = state.players.map(
      (player) => walkToGems({ ...state, players: [player] }, (cards) => state.tick % cards)[0]!,
    );
    stepRun(state, commands);
    for (const event of state.events) seen.add(event.kind);
    if (state.tick !== before && state.tick % 60 === 0) hashes.push(hashState(state));
  }
  hashes.push(hashState(state));
  return { state, hashes, seen };
}

/**
 * State hashes of `playRecorded`, recorded on main at da6a235, before skills existed
 * (specs/029-hero-skills FR-001, SC-001). Never record them again to make the test pass: a run
 * without a skill press must not change.
 */
const RECORDED: readonly { heroes: HeroKind[]; hashes: number[] }[] = [
  {
    heroes: ['dash'],
    hashes: [
      408932576, 3873262109, 1694816596, 595771205, 4053477733, 387160630, 291361544, 2883869814,
      4225318721, 3186522095, 1656762232, 2162175605, 4154612195, 3236671085, 3236619121,
      2083526995, 1998361125, 3558280733, 2116243079, 2875344279, 719516276, 249607642, 1307100385,
      3827533774, 419247826, 2647259514, 1494992879, 3270244193, 1842593300, 1106670489, 3355141838,
      3003810794, 666865986, 1984937521, 3116634794, 3729112960, 113586487, 381516103, 158427412,
      2594175256, 3310767121, 1783957525, 3621702003, 1855051855, 2258568805, 2974359283,
      1363213085, 1306825595, 871817875, 854944787, 4130014105, 34396874, 1676980134, 3666227160,
      2316186921, 3199129456, 294828506, 3039113302, 2765166483, 1741459233, 1741459233,
    ],
  },
  {
    heroes: ['brick'],
    hashes: [
      2362855096, 3278841803, 4146804402, 3261198109, 3739411507, 1721401516, 1482595120, 728167694,
      1526861060, 3331010678, 2526747084, 3931299048, 61453285, 2683593999, 3078888186, 973252847,
      493288089, 1669960762, 1711645781, 3013094405, 4008581679, 1786256317, 122766713, 463959576,
      3688256388, 2036608397, 4179438152, 4014065246, 3722800898, 3870198451, 1647599059,
      3669992269, 4022233596, 2876065342, 2025151993, 2991327814, 532580897, 725155410, 856001038,
      53220392, 126709852, 2310648786, 330644314, 1389133436, 3885682915, 2063135999, 966155887,
      2507772007, 1213779132, 2366616961, 423780820, 2114119903, 1131092922, 555085672, 1501764694,
      1018887442, 758532757, 1447548044,
    ],
  },
  {
    heroes: ['orbit'],
    hashes: [
      597624855, 1238653756, 3658441698, 1922939100, 238622672, 1017405815, 1537292176, 1596357711,
      2794762549, 2004627142, 1805957507, 4177869472, 93654561, 177757750, 1737657441, 1458390733,
      1070415202, 1746217681, 1885938881, 1772236101, 2410007845, 2930230251, 3385642950,
      3503293209, 3839829452, 462348079, 3754602434, 3290946501, 1118850968, 2623374563, 3141127430,
      334868798, 2497193670, 3096017074, 395723970, 3586826419, 1225135406, 1817677641, 3717831524,
      805629071, 1989719717, 165269638, 3842420867, 746440381,
    ],
  },
  {
    heroes: ['brick', 'orbit'],
    hashes: [
      3984525452, 133614282, 1513161016, 4122724623, 4268855945, 1290326559, 4202256210, 578979389,
      2907476371, 3701588801, 2719308063, 2857436129, 2065002032, 2999847834, 2891891412,
      1368282299, 2693159632, 1797550708, 1108914830, 69470192, 408152994, 1801682535, 2235456181,
      3262454461, 3031569686, 470447065, 992100891, 1215733199, 3966985731, 4231019285, 2575531771,
      3852062925, 102172828, 3192587889, 1856426459, 2006035670, 996912935, 4041261513, 2648750721,
      2272435085, 3369036567, 3886418349, 1258294405, 1152021898, 2700819025, 1489431429,
      3928325831, 1833794789, 2177652189, 1133280358, 3834128890, 3332124174, 1331619858, 745492236,
      3440204287, 803205485, 2874992146, 1242085104, 1462511713, 1246173671, 1246173671,
    ],
  },
];

describe('runs without a skill press (US5, FR-001)', () => {
  it.each(RECORDED)('$heroes keep the hashes recorded before skills', ({ heroes, hashes }) => {
    const run = playRecorded(heroes);
    expect(run.hashes).toEqual(hashes);
    for (const kind of ['hurt', 'attackHit', 'levelUp'] as const) {
      expect(run.seen.has(kind), kind).toBe(true);
    }
    if (heroes.includes('brick')) expect(run.seen.has('pulse')).toBe(true);
    expect(run.state.players.every((player) => !('skill' in player))).toBe(true);
  });
});

const STILL: InputCommand = { moveX: 0, moveY: 0 };
const PRESS: InputCommand = { moveX: 0, moveY: 0, skill: true };

/** A run of `heroes` without enemies, spawns or bosses, so only the skill acts. */
function quietRun(...heroes: HeroKind[]): RunState {
  const state = createRun({ seed: 1, heroes, invulnerable: false });
  state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
  state.bossNext = { ...state.bossNext, due: Number.MAX_SAFE_INTEGER };
  return state;
}

function addEnemy(state: RunState, kind: RegularKind, x: number, y: number, health = 1e9): Enemy {
  const enemy: Enemy = { id: state.nextId, kind, x, y, px: x, py: y, health };
  state.nextId += 1;
  state.enemies.push(enemy);
  return enemy;
}

/** A path that burns around (x, 0) in the next step only. */
function burnAt(state: RunState, x: number): void {
  state.burns.push({
    boss: -1,
    angle: 0,
    side: 1,
    length: 100,
    halfWidth: 24,
    points: [
      { x: x - 50, y: 0 },
      { x: x + 50, y: 0 },
    ],
    end: state.tick,
  });
}

function count(state: RunState, kind: GameEventKind, player = 0): number {
  return state.events
    .filter((event) => event.kind === kind && event.player === player)
    .reduce((sum, event) => sum + event.count, 0);
}

describe('using a skill (FR-001)', () => {
  it.each(['dash', 'brick', 'orbit'] as const)(
    '%s: one event and full countdowns from the use, ready again one recharge later',
    (hero) => {
      const state = quietRun(hero);
      const player = state.players[0]!;
      const { name, effectTicks, rechargeTicks } = SKILL_STATS[hero];
      stepRun(state, [STILL]);
      expect('skill' in player).toBe(false);
      stepRun(state, [PRESS]);
      expect(state.events).toEqual([{ kind: name, player: 0, enemy: null, count: 1 }]);
      expect(Object.keys(player).at(-1)).toBe('skill');
      expect(player.skill).toEqual({
        effect: Math.max(0, effectTicks - 1),
        recharge: rechargeTicks - 1,
      });
      // Presses during the whole recharge do nothing; the next tick uses the skill again.
      for (let tick = 1; tick < rechargeTicks; tick++) {
        stepRun(state, [PRESS]);
        if (count(state, name) > 0) throw new Error(`used again after ${tick} ticks`);
      }
      expect(player.skill).toEqual({ effect: 0, recharge: 0 });
      stepRun(state, [PRESS]);
      expect(count(state, name)).toBe(1);
      expect(player.skill!.recharge).toBe(rechargeTicks - 1);
    },
  );

  it('does nothing in the step of an offer, whose countdowns wait too', () => {
    const state = quietRun('brick');
    const player = state.players[0]!;
    player.offer = [{ item: 'breather', card: 'fallback', level: null }];
    player.offerSource = 'level';
    const before = hashState(state);
    stepRun(state, [PRESS]);
    expect(hashState(state)).toBe(before);
    stepRun(state, [{ ...PRESS, choice: 0 }]);
    expect(player.offer).toBeNull();
    expect('skill' in player).toBe(false);

    stepRun(state, [PRESS]);
    const used = { ...player.skill };
    player.offer = [{ item: 'breather', card: 'fallback', level: null }];
    player.offerSource = 'level';
    stepRun(state, [{ ...STILL, choice: 0 }]);
    expect(player.skill).toEqual(used);
  });

  it('does nothing with a give-up, alone or in a room', () => {
    const alone = quietRun('brick');
    stepRun(alone, [{ ...PRESS, giveUp: true }]);
    expect(alone.endReason).toBe('gaveUp');
    expect('skill' in alone.players[0]!).toBe(false);

    const room = quietRun('brick', 'orbit');
    stepRun(room, [STILL, { ...PRESS, giveUp: true }]);
    expect(room.players[1]!.health).toBe(0);
    expect('skill' in room.players[1]!).toBe(false);
  });

  it('does nothing while the hero is down (US5 AS2)', () => {
    const state = quietRun('brick', 'orbit');
    state.players[1]!.health = 0;
    stepRun(state, [STILL, PRESS]);
    expect(state.events).toEqual([]);
    expect('skill' in state.players[1]!).toBe(false);
  });

  it('a fall ends the effect and not the recharge', () => {
    const ways: Record<string, (state: RunState, boss: Boss) => InputCommand> = {
      contact: (state) => {
        addEnemy(state, 'cube', 1000, 0);
        return STILL;
      },
      'give-up': () => ({ ...STILL, giveUp: true }),
      'boss attack': (state, boss) => {
        // A Slam that lands on Orbit in this tick.
        boss.phase = 'warn';
        boss.phaseEnd = state.tick;
        state.warnings.push({
          boss: boss.id,
          attack: 'slam',
          shape: 'circle',
          x: 1000,
          y: 0,
          radius: SLAM_RADIUS,
          angle: null,
          length: null,
          halfWidth: null,
          side: null,
          points: null,
          start: 0,
          land: state.tick,
        });
        return STILL;
      },
      'burning path': (state) => {
        burnAt(state, 1000);
        return STILL;
      },
    };
    for (const [way, fall] of Object.entries(ways)) {
      // The boss stands far away: only its attack matters, in one of the ways.
      const { state, boss } = runWithBoss({ heroes: ['brick', 'orbit'], x: 5000, attack: 'slam' });
      const orbit = state.players[1]!;
      orbit.x = 1000;
      stepRun(state, [STILL, PRESS]);
      const { recharge } = orbit.skill!;
      orbit.health = 0.001;
      stepRun(state, [STILL, fall(state, boss)]);
      expect(orbit.health, way).toBe(0);
      expect(count(state, 'attackHit', 1), way).toBe(way === 'boss attack' ? 1 : 0);
      expect(count(state, 'burnHit', 1), way).toBe(way === 'burning path' ? 1 : 0);
      expect(orbit.skill, way).toEqual({ effect: 0, recharge: recharge - 1 });
      stepRun(state, [STILL, STILL]);
      expect(orbit.skill, way).toEqual({ effect: 0, recharge: recharge - 2 });
    }
  });
});

const DIRECTIONS = [-1, 0, 1]
  .flatMap((x) => [-1, 0, 1].map((y) => ({ x, y })))
  .filter(({ x, y }) => x !== 0 || y !== 0);

describe('Zip (US1, FR-002)', () => {
  /** Steps Dash once with `command` and expects it `ZIP_DISTANCE` further along (x, y). */
  function expectJump(state: RunState, command: InputCommand, x: number, y: number): void {
    const dash = state.players[0]!;
    const from = { x: dash.x, y: dash.y };
    stepRun(state, [command]);
    const length = Math.sqrt(x * x + y * y);
    expect(dash.x - from.x).toBeCloseTo((x / length) * ZIP_DISTANCE, 9);
    expect(dash.y - from.y).toBeCloseTo((y / length) * ZIP_DISTANCE, 9);
    expect({ x: dash.px, y: dash.py }).toEqual(from);
    expect(dash.crowd).toBe(1);
  }

  it.each(DIRECTIONS)('jumps its distance in one tick along ($x, $y) (AS1)', ({ x, y }) => {
    // Fully tilted, then half tilted, with enemies in the way.
    for (const tilt of [MOVE_AXIS_MAX, 63]) {
      const state = quietRun('dash');
      for (let i = 1; i <= 4; i++) addEnemy(state, 'slab', x * 30 * i, y * 30 * i);
      expectJump(state, { moveX: x * tilt, moveY: y * tilt, skill: true }, x, y);
      expect(state.players[0]!.facing).toEqual({ x: x * tilt, y: y * tilt });
    }
  });

  it('without a move jumps along the last one, and right at the start', () => {
    const state = quietRun('dash');
    expectJump(state, PRESS, 1, 0);
    const moved = quietRun('dash');
    stepRun(moved, [{ moveX: -40, moveY: 90 }]);
    stepRun(moved, [STILL]);
    expectJump(moved, PRESS, -40, 90);
    // While it recharges a press walks on as usual.
    const { x } = moved.players[0]!;
    stepRun(moved, [{ moveX: MOVE_AXIS_MAX, moveY: 0, skill: true }]);
    expect(moved.players[0]!.x - x).toBeCloseTo(3, 9);
  });

  it.each(DIRECTIONS)(
    'leaves a Slam from its centre in its land tick along ($x, $y) (AS2)',
    (d) => {
      for (const skill of [true, false]) {
        const { state } = runWithBoss({ heroes: ['dash'], attack: 'slam' });
        const dash = state.players[0]!;
        dash.x = 100;
        stepRun(state, [STILL]);
        const warning = state.warnings[0]!;
        expect(warning.radius).toBe(SLAM_RADIUS);
        while (state.tick < warning.land) {
          dash.x = warning.x;
          dash.y = warning.y;
          dash.health = 100;
          stepRun(state, [STILL]);
        }
        dash.x = warning.x;
        dash.y = warning.y;
        const move = { moveX: d.x * MOVE_AXIS_MAX, moveY: d.y * MOVE_AXIS_MAX };
        stepRun(state, [skill ? { ...move, skill } : move]);
        expect(count(state, 'attackImpact', -1)).toBe(1);
        expect(count(state, 'attackHit')).toBe(skill ? 0 : 1);
      }
    },
  );
});

describe('Bulwark (US2 AS1, FR-002)', () => {
  /** Puts the harm of one tick on a hero standing at (x, 0), just before the step. */
  const harms: Record<string, (state: RunState, x: number) => void> = {
    contact: (state, x) => {
      state.enemies = state.enemies.filter((enemy) => Math.abs(enemy.x - x) > 200);
      addEnemy(state, 'cube', x + 20, 0);
    },
    burn: burnAt,
  };

  it.each(Object.keys(harms))(
    '%s takes nothing for 180 ticks and does from the 181st; another player is not protected',
    (harm) => {
      const state = quietRun('brick', 'orbit');
      const [brick, orbit] = [state.players[0]!, state.players[1]!];
      brick.build.weapons = [];
      orbit.build.weapons = [];
      orbit.x = 1000;
      for (let tick = 1; tick <= BULWARK_TICKS + 1; tick++) {
        brick.health = 100;
        orbit.health = 100;
        harms[harm]!(state, 0);
        harms[harm]!(state, 1000);
        stepRun(state, [tick === 1 ? PRESS : STILL, STILL]);
        const guarded = tick <= BULWARK_TICKS;
        expect(brick.health < 100, `tick ${tick}`).toBe(!guarded);
        expect(count(state, 'hurt', 0), `tick ${tick}`).toBe(guarded ? 0 : 1);
        expect(orbit.health).toBeLessThan(100);
        expect(count(state, 'hurt', 1)).toBe(1);
      }
    },
  );

  it('a Slam landing in the 180th tick takes nothing, in the 181st it hits', () => {
    const landings = [113, 114].map((pause) => {
      const { state, boss } = runWithBoss({ heroes: ['brick'], attack: 'slam' });
      const brick = state.players[0]!;
      const start = state.tick;
      boss.phaseEnd = start + pause;
      stepRun(state, [PRESS]);
      while (state.warnings.length === 0) stepRun(state, [STILL]);
      const { land } = state.warnings[0]!;
      while (state.tick < land) stepRun(state, [STILL]);
      const { health } = brick;
      stepRun(state, [STILL]);
      return {
        tick: land - start + 1,
        impact: count(state, 'attackImpact', -1),
        hit: count(state, 'attackHit'),
        hurt: brick.health < health,
      };
    });
    expect(landings).toEqual([
      { tick: BULWARK_TICKS, impact: 1, hit: 0, hurt: false },
      { tick: BULWARK_TICKS + 1, impact: 1, hit: 1, hurt: true },
    ]);
  });

  it('pushes a lone touching enemy its distance straight away from the centre, not a boss', () => {
    const state = quietRun('brick');
    state.players[0]!.build.weapons = [];
    // The same tick without a press tells where the push starts from.
    const cube = addEnemy(state, 'cube', 31, 12);
    const distance = (enemy: Enemy) => Math.sqrt(enemy.x * enemy.x + enemy.y * enemy.y);
    const unpushed = quietRun('brick');
    unpushed.players[0]!.build.weapons = [];
    const same = addEnemy(unpushed, 'cube', 31, 12);
    stepRun(unpushed, [STILL]);
    stepRun(state, [PRESS]);
    expect(distance(cube) - distance(same)).toBeCloseTo(BULWARK_PUSH, 9);
    expect(cube.y / cube.x).toBeCloseTo(same.y / same.x, 9);
    expect(cube.health).toBe(1e9);

    const positions = [PRESS, STILL].map((command) => {
      const fight = runWithBoss({ heroes: ['brick'], x: 50, attack: 'slam' });
      stepRun(fight.state, [command]);
      return { x: fight.body.x, y: fight.body.y };
    });
    expect(positions[0]).toEqual(positions[1]);
  });

  it('never pushes a Cube through the one behind it', () => {
    const state = quietRun('brick');
    state.players[0]!.build.weapons = [];
    const near = addEnemy(state, 'cube', 32, 0);
    const far = addEnemy(state, 'cube', 55, 0);
    stepRun(state, [PRESS]);
    expect(near.x).toBeGreaterThan(40);
    expect(far.x).toBeGreaterThan(near.x);
  });
});

describe('Overclock (US3 AS1, FR-002)', () => {
  /** An Orbit holding only `item` at level 1, with an enemy it can neither defeat nor be hurt by. */
  function orbitWith(item: SlotWeapon) {
    const state = { ...quietRun('orbit'), invulnerable: true };
    const orbit = state.players[0]!;
    const slot = newWeaponSlot(item, 1);
    orbit.build.weapons = [slot];
    startWeapon(orbit, slot);
    addEnemy(state, 'cube', 60, 0);
    return { state, orbit, slot };
  }

  // Interval at level 1 in Orbit's build (75% of the row's ticks) and under Overclock.
  it.each<[SlotWeapon, number, number]>([
    ['bolt', 33, 16],
    ['pulse', 11, 7],
    ['hopwire', 45, 22],
    ['stamper', 56, 28],
    ['skimmer', 67, 33],
    ['swath', 45, 22],
    ['emberstep', 15, 7],
    ['tagalong', 30, 15],
    ['rivetstorm', 11, 5],
    ['plateshock', 11, 7],
    ['forkwire', 22, 11],
    ['quakeblock', 40, 20],
    ['scatterskim', 52, 26],
    ['crosscut', 22, 11],
    ['cinderpath', 9, 4],
    ['entourage', 7, 3],
  ])(
    '%s acts every %i ticks, every %i during the 300 ticks, then as before',
    (item, normal, fast) => {
      const { state, slot } = orbitWith(item);
      /** Steps once; whether the weapon acted, which restarts its timer. */
      const acts = (command: InputCommand): boolean => {
        const { timer } = slot;
        stepRun(state, [command]);
        return slot.timer >= timer;
      };
      const restarts: number[] = [];
      while (restarts.length < 2) if (acts(STILL)) restarts.push(slot.timer);
      expect(restarts).toEqual([normal, normal]);

      // The use comes right after a restart: the timer is cut, so the next action is `fast` away.
      let left = fast;
      let restart = fast;
      for (let tick = 1; tick <= OVERCLOCK_TICKS + 3 * normal; tick++) {
        if (tick > OVERCLOCK_TICKS) restart = normal;
        const acted = acts(tick === 1 ? PRESS : STILL);
        left -= 1;
        expect(acted, `tick ${tick}`).toBe(left === 0);
        if (acted) left = restart;
        // Also in the tick after the end: the running timer is left alone.
        expect(slot.timer, `tick ${tick}`).toBe(left);
      }
    },
  );

  it('leaves a timer alone that is shorter than the new interval', () => {
    const { state, slot } = orbitWith('skimmer');
    slot.timer = 5;
    stepRun(state, [PRESS]);
    expect(slot.timer).toBe(4);
  });

  it.each<[SlotWeapon, number, number]>([
    ['satellites', 15, 7],
    ['lodestar', 7, 3],
  ])('%s turns twice as fast and hits again after %i, then %i ticks', (item, normal, fast) => {
    const { state, slot } = orbitWith(item);
    const turns: number[] = [];
    const waits: number[] = [];
    for (let tick = 0; tick <= OVERCLOCK_TICKS + 1; tick++) {
      const angle = slot.angle;
      const before = slot.rehits[0]?.until;
      const at = state.tick;
      // A hit in this tick leaves a wait; a wait already running at the use or the end stays.
      stepRun(state, [tick === 1 ? PRESS : STILL]);
      turns.push((slot.angle - angle + TURN) % TURN);
      const after = slot.rehits[0]?.until;
      if (before !== undefined && before > at) expect(after).toBe(before);
      else if (after !== undefined) {
        waits.push(after - at);
        expect(after - at, `tick ${tick}`).toBe(
          tick === 0 || tick > OVERCLOCK_TICKS ? normal : fast,
        );
      }
    }
    const speed = turns[0]!;
    expect(turns).toEqual([speed, ...Array<number>(OVERCLOCK_TICKS).fill(speed * 2), speed]);
    expect(waits).toContain(fast);
  });
});
