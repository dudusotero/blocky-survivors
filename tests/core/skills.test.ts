import { describe, expect, it } from 'vitest';
import { hashState } from '../../src/core/hash';
import { createRun, stepRun } from '../../src/core/run';
import type { GameEventKind, HeroKind } from '../../src/core/types';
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
