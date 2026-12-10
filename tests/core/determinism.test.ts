import { describe, expect, it } from 'vitest';
import { dropGem } from '../../src/core/gems';
import { hashState } from '../../src/core/hash';
import { createRng, nextInt } from '../../src/core/rng';
import { createRun, stepRun } from '../../src/core/run';
import { HERO_KINDS } from '../../src/core/heroes';
import { xpToNext } from '../../src/core/stats';
import type { Card, HeroKind, InputCommand, RunState } from '../../src/core/types';
import { stepUntil } from '../bounded';
import { walkToGems } from './scripts';

/** Upper bound for the first game event of a run (about 520 ticks today). */
const MAX_TICKS_TO_FIRST_EVENT = 6000;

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

function hashesPerTick(
  seed: number,
  commands: readonly InputCommand[],
  hero: HeroKind = 'dash',
): number[] {
  const state = createRun({ seed, heroes: [hero], invulnerable: false });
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

  it('gives the same state hash after every tick for each hero (spec 003 SC-006)', () => {
    for (const hero of HERO_KINDS) {
      expect(hashesPerTick(4242, commands, hero)).toEqual(hashesPerTick(4242, commands, hero));
    }
  });

  it('gives the same state hash after every tick over 3 minutes of the wave schedule (SC-006)', () => {
    // Invulnerable: no contact damage and no gems, so no level-up offer holds the run and every
    // wave of the first three minutes (Chips, Slabs, group spawns) is hashed.
    const long = commandSequence(10800);
    const run = () => {
      const state = createRun({ seed: 2468, heroes: ['dash'], invulnerable: true });
      const kinds = new Set<string>();
      const hashes = long.map((command) => {
        stepRun(state, [command]);
        for (const enemy of state.enemies) kinds.add(enemy.kind);
        return hashState(state);
      });
      return { hashes, tick: state.tick, kinds };
    };
    const a = run();
    const b = run();
    expect(a.tick).toBe(10800);
    expect([...a.kinds].sort()).toEqual(['chip', 'cube', 'slab']);
    expect(b.hashes).toEqual(a.hashes);
  }, 60_000);

  it.each<HeroKind>(['brick', 'orbit'])(
    'gives the same state hash for a %s run stepped 3 minutes (specs/008-balance-lab SC-006)',
    (hero) => {
      const long = commandSequence(10800);
      const run = () => {
        const state = createRun({ seed: 2468, heroes: [hero], invulnerable: true });
        for (const command of long) stepRun(state, [command]);
        return { tick: state.tick, hash: hashState(state) };
      };
      const a = run();
      expect(a.tick).toBe(10800);
      expect(run()).toEqual(a);
    },
    60_000,
  );

  it('gives different Cube positions for a different seed', () => {
    // The seed field is part of the hash, so compare what the seed reaches only through the RNG.
    // Spawn points of the first Cubes: the hero walks the same path under both seeds (no contact
    // damage), so only the RNG can move them. Later ids differ, since Bolt timing follows the Cubes.
    const spawnPoints = (seed: number) => {
      const state = createRun({ seed, heroes: ['dash'], invulnerable: true });
      const seen = new Set<number>();
      const points: number[][] = [];
      for (const command of commands.slice(0, 600)) {
        stepRun(state, [command]);
        for (const cube of state.enemies) {
          if (seen.has(cube.id)) continue;
          seen.add(cube.id);
          points.push([cube.x, cube.y]);
        }
      }
      return points.slice(0, 3);
    };
    const a = spawnPoints(12345);
    const b = spawnPoints(12346);
    expect(a).toHaveLength(3);
    expect(b).toHaveLength(3);
    expect(b).not.toEqual(a);
  });

  it('hashes to an unsigned 32-bit integer that survives a JSON round trip', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false });
    for (let i = 0; i < 300; i++) stepRun(state, []);
    const hash = hashState(state);
    expect(Number.isInteger(hash) && hash >= 0 && hash <= 0xffffffff).toBe(true);
    expect(hashState(JSON.parse(JSON.stringify(state)))).toBe(hash);
  });

  it('changes the hash when an enemy position or kind or the RNG state changes', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: false });
    for (let i = 0; i < 300; i++) stepRun(state, []);
    const hash = hashState(state);
    const copy = (): RunState => JSON.parse(JSON.stringify(state)) as RunState;

    const moved = copy();
    moved.enemies[0]!.x += 1;
    expect(hashState(moved)).not.toBe(hash);

    // Each enemy's kind is in the state (review note c).
    const rekinded = copy();
    (rekinded.enemies[0] as { kind: string }).kind = 'slab';
    expect(hashState(rekinded)).not.toBe(hash);

    const reseeded = copy();
    reseeded.rng.state = (reseeded.rng.state + 1) >>> 0;
    expect(hashState(reseeded)).not.toBe(hash);
  });
});

describe('determinism of game events (spec 005, FR-008)', () => {
  /** 3600 ticks of the gem-walking script: events and hash after every call that replaced them. */
  function eventRun() {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
    const steps: { events: string; hash: number }[] = [];
    const kinds = new Set<string>();
    while (state.tick < 3600 && state.phase === 'running') {
      if (stepRun(state, walkToGems(state))) {
        steps.push({ events: JSON.stringify(state.events), hash: hashState(state) });
        for (const event of state.events) kinds.add(event.kind);
      }
    }
    return { steps, tick: state.tick, kinds };
  }

  it('gives equal events after every tick for the same seed and commands', () => {
    const a = eventRun();
    const b = eventRun();
    expect(a.tick).toBe(3600);
    expect([...a.kinds].sort()).toEqual(['defeat', 'fire', 'gem', 'hit', 'levelUp', 'upgrade']);
    expect(b.steps).toEqual(a.steps);
  });

  it('changes the hash when an event count changes', () => {
    const state = createRun({ seed: 1, heroes: ['dash'], invulnerable: true });
    stepUntil(
      () => state.events.length > 0,
      () => stepRun(state, []),
      MAX_TICKS_TO_FIRST_EVENT,
      'first game event',
    );
    const hash = hashState(state);
    const changed = JSON.parse(JSON.stringify(state)) as RunState;
    changed.events[0]!.count += 1;
    expect(hashState(changed)).not.toBe(hash);
  });
});

describe('determinism with choices (US3 scenario 1, SC-004)', () => {
  /** Runs 3600 ticks of the gem-walking script; records the hash after every call and each offer. */
  function scriptedRun(pick: (offerLength: number) => number) {
    const state = createRun({ seed: 12345, heroes: ['dash'], invulnerable: false });
    const hashes: number[] = [];
    const offers: Card[][] = [];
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

  it('plays a run with scripted level-up choices identically twice (specs/009-build-slots T011)', () => {
    // Choices, sent as input commands, cycle through card 2, 0, 1 (clamped to the offer), so the build
    // gains NEW items and levels; each run records every offer, the final build and the hash after
    // every call.
    const script = [2, 0, 1];
    const run = (hero: HeroKind) => {
      const state = createRun({ seed: 9009, heroes: [hero], invulnerable: false });
      // A gem on the hero worth five levels starts the run, so five offers come at once.
      let xp = -1;
      for (let level = 1; level <= 5; level++) xp += xpToNext(level);
      state.players[0]!.xp = xp;
      dropGem(state, 0, 0);
      let choices = 0;
      const pick = (length: number) => Math.min(script[choices++ % script.length]!, length - 1);
      const hashes: number[] = [];
      const offers: Card[][] = [];
      while (state.tick < 3600 && state.phase === 'running') {
        const offer = state.players[0]!.offer;
        if (offer !== null && offers.at(-1) !== offer) offers.push(offer);
        stepRun(state, walkToGems(state, pick));
        hashes.push(hashState(state));
      }
      return { hashes, offers, choices, build: JSON.stringify(state.players[0]!.build) };
    };
    for (const hero of HERO_KINDS) {
      const a = run(hero);
      const b = run(hero);
      expect(a.choices, hero).toBeGreaterThanOrEqual(5);
      expect(a.offers, hero).toHaveLength(a.choices);
      const build = JSON.parse(a.build) as { weapons: unknown[]; passives: unknown[] };
      expect(build.weapons.length + build.passives.length, hero).toBeGreaterThan(1);
      expect(b.offers, hero).toEqual(a.offers);
      expect(b.build, hero).toBe(a.build);
      expect(b.hashes, hero).toEqual(a.hashes);
    }
  }, 60_000);

  it('gives a different hash for a different choice sequence', () => {
    const a = scriptedRun(() => 0);
    const b = scriptedRun((length) => length - 1);
    expect(b.hashes.at(-1)).not.toBe(a.hashes.at(-1));
  });
});

describe('determinism of merging gems (specs/015-merging-gems US3 scenario 1)', () => {
  it('gives equal gems, merges and hashes at every tick over 6 minutes for the same seed and commands', () => {
    // Both runs step in lockstep on the commands the gem-walking script gives for the first one.
    const a = createRun({ seed: 1515, heroes: ['dash'], invulnerable: false });
    const b = createRun({ seed: 1515, heroes: ['dash'], invulnerable: false });
    let differing = 0;
    let merges = 0;
    while (a.tick < 21600 && a.phase === 'running') {
      const commands = walkToGems(a);
      stepRun(a, commands);
      stepRun(b, commands);
      merges += a.merges.length;
      const same =
        hashState(a) === hashState(b) &&
        JSON.stringify(a.merges) === JSON.stringify(b.merges) &&
        JSON.stringify(a.gems) === JSON.stringify(b.gems);
      if (!same) differing += 1;
    }
    expect(differing).toBe(0);
    expect(merges).toBeGreaterThan(0);
    expect(b.tick).toBe(a.tick);
  }, 60_000);
});

describe('determinism with a give-up (specs/010-give-up SC-005)', () => {
  /** The gem-walking script with its choices, then a give-up request at tick 900; hash per call. */
  function giveUpRun() {
    const state = createRun({ seed: 1010, heroes: ['dash'], invulnerable: false });
    const hashes: number[] = [];
    while (state.phase === 'running') {
      const commands: InputCommand[] =
        state.tick === 900 ? [{ moveX: 0, moveY: 0, giveUp: true }] : walkToGems(state);
      stepRun(state, commands);
      hashes.push(hashState(state));
    }
    return { hashes, tick: state.tick, endReason: state.endReason };
  }

  it('gives the same hash after every call, the give-up step included, when played twice', () => {
    const a = giveUpRun();
    const b = giveUpRun();
    expect([a.tick, a.endReason]).toEqual([900, 'gaveUp']);
    expect(b.hashes).toEqual(a.hashes);
  });
});

describe('determinism of a hero walking into a crowd (spec 006 SC-006)', () => {
  /** Dash walks right, then down-left, through 60 placed Cubes and Slabs; hash and factor per tick. */
  function crowdRun() {
    const state = createRun({ seed: 606, heroes: ['dash'], invulnerable: true });
    state.nextSpawnTick = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < 60; i++) {
      const kind = i % 4 === 0 ? 'slab' : 'cube';
      const x = 60 + (i % 10) * 20;
      const y = Math.floor(i / 10) * 20 - 50;
      state.enemies.push({ id: state.nextId, kind, x, y, px: x, py: y, health: 1e9 });
      state.nextId += 1;
    }
    const hashes: number[] = [];
    const factors: number[] = [];
    for (let tick = 0; tick < 600; tick++) {
      const command = tick < 300 ? { moveX: 127, moveY: 0 } : { moveX: -90, moveY: 90 };
      stepRun(state, [command]);
      hashes.push(hashState(state));
      factors.push(state.players[0]!.crowd);
    }
    return { state, hashes, factors };
  }

  it('gives the same hash after every tick, and the crowd factor is part of the hash', () => {
    const a = crowdRun();
    const b = crowdRun();
    expect(Math.min(...a.factors)).toBeLessThan(1);
    expect(b.factors).toEqual(a.factors);
    expect(b.hashes).toEqual(a.hashes);
    const changed = JSON.parse(JSON.stringify(a.state)) as RunState;
    changed.players[0]!.crowd = changed.players[0]!.crowd === 1 ? 0.85 : 1;
    expect(hashState(changed)).not.toBe(hashState(a.state));
  });
});

describe('determinism with Hopwire (specs/011-new-weapons-1 SC-006)', () => {
  function hopwireHashes(): number[] {
    const state = createRun({
      seed: 7,
      heroes: ['dash'],
      invulnerable: true,
      startItems: [{ item: 'hopwire', level: 8 }],
    });
    const hashes: number[] = [];
    for (const command of commandSequence(3600)) {
      stepRun(state, [state.players[0]!.offer === null ? command : { ...command, choice: 0 }]);
      hashes.push(hashState(state));
    }
    const slot = state.players[0]!.build.weapons.find((s) => s.item === 'hopwire')!;
    expect(slot.strike).not.toBeNull();
    return hashes;
  }

  it('plays a seeded run with Hopwire to the same hash after every tick twice', () => {
    expect(hopwireHashes()).toEqual(hopwireHashes());
  });
});

describe('determinism with Stamper (specs/011-new-weapons-1 SC-006)', () => {
  function stamperHashes(): number[] {
    const state = createRun({
      seed: 7,
      heroes: ['dash'],
      invulnerable: true,
      startItems: [{ item: 'stamper', level: 8 }],
    });
    const hashes: number[] = [];
    let dropped = false;
    for (const command of commandSequence(3600)) {
      stepRun(state, [state.players[0]!.offer === null ? command : { ...command, choice: 0 }]);
      hashes.push(hashState(state));
      const slot = state.players[0]!.build.weapons.find((s) => s.item === 'stamper')!;
      if (slot.blocks.length > 0) dropped = true;
    }
    expect(dropped).toBe(true);
    return hashes;
  }

  it('plays a seeded run with Stamper to the same hash after every tick twice', () => {
    expect(stamperHashes()).toEqual(stamperHashes());
  });

  it('draws from the run generator, so Stamper changes the run of the same seed', () => {
    const run = (items: { item: 'stamper'; level: number }[]) => {
      const state = createRun({ seed: 7, heroes: ['dash'], invulnerable: true, startItems: items });
      for (const command of commandSequence(1800)) {
        stepRun(state, [state.players[0]!.offer === null ? command : { ...command, choice: 0 }]);
      }
      return state.rng.state;
    };
    expect(run([{ item: 'stamper', level: 8 }])).not.toBe(run([]));
  });
});

describe('determinism with Skimmer and movement (specs/011-new-weapons-1 SC-006)', () => {
  function skimmerHashes(): number[] {
    const state = createRun({
      seed: 7,
      heroes: ['dash'],
      invulnerable: true,
      startItems: [{ item: 'skimmer', level: 8 }],
    });
    const hashes: number[] = [];
    const facings = new Set<string>();
    let thrown = false;
    for (const command of commandSequence(3600)) {
      stepRun(state, [state.players[0]!.offer === null ? command : { ...command, choice: 0 }]);
      hashes.push(hashState(state));
      const player = state.players[0]!;
      facings.add(`${player.facing.x},${player.facing.y}`);
      const slot = player.build.weapons.find((s) => s.item === 'skimmer')!;
      if (slot.tiles.length > 0) thrown = true;
    }
    expect(thrown).toBe(true);
    expect(facings.size).toBeGreaterThan(1);
    return hashes;
  }

  it('plays a seeded run with Skimmer and moves to the same hash after every tick twice', () => {
    expect(skimmerHashes()).toEqual(skimmerHashes());
  });

  it('puts the facing in the state hash', () => {
    const state = createRun({ seed: 7, heroes: ['dash'], invulnerable: true });
    const before = hashState(state);
    state.players[0]!.facing = { x: 0, y: 127 };
    expect(hashState(state)).not.toBe(before);
  });
});

describe('determinism with Swath and movement (specs/012-new-weapons-2 SC-006)', () => {
  function swathHashes(): number[] {
    const state = createRun({
      seed: 7,
      heroes: ['dash'],
      invulnerable: true,
      startItems: [{ item: 'swath', level: 8 }],
    });
    const hashes: number[] = [];
    const hits = new Set<number>();
    for (const command of commandSequence(3600)) {
      stepRun(state, [state.players[0]!.offer === null ? command : { ...command, choice: 0 }]);
      hashes.push(hashState(state));
      const slot = state.players[0]!.build.weapons.find((s) => s.item === 'swath')!;
      for (const id of slot.swipe?.hits ?? []) hits.add(id);
    }
    expect(hits.size).toBeGreaterThan(0);
    return hashes;
  }

  it('plays a seeded run with Swath and moves to the same hash after every tick twice', () => {
    expect(swathHashes()).toEqual(swathHashes());
  });
});

describe('determinism with Emberstep and movement (specs/012-new-weapons-2 SC-006)', () => {
  function emberstepHashes(): number[] {
    const state = createRun({
      seed: 7,
      heroes: ['dash'],
      invulnerable: true,
      startItems: [{ item: 'emberstep', level: 8 }],
    });
    const hashes: number[] = [];
    let burns = 0;
    for (const command of commandSequence(3600)) {
      stepRun(state, [state.players[0]!.offer === null ? command : { ...command, choice: 0 }]);
      hashes.push(hashState(state));
      burns += state.events.filter((e) => e.kind === 'pulse').length;
    }
    expect(burns).toBeGreaterThan(0);
    return hashes;
  }

  it('plays a seeded run with Emberstep and moves to the same hash after every tick twice', () => {
    expect(emberstepHashes()).toEqual(emberstepHashes());
  });
});

describe('determinism with Tagalong and movement (specs/012-new-weapons-2 SC-006)', () => {
  function tagalongHashes(): number[] {
    const state = createRun({
      seed: 7,
      heroes: ['dash'],
      invulnerable: true,
      startItems: [{ item: 'tagalong', level: 8 }],
    });
    const hashes: number[] = [];
    let volleys = 0;
    for (const command of commandSequence(3600)) {
      stepRun(state, [state.players[0]!.offer === null ? command : { ...command, choice: 0 }]);
      hashes.push(hashState(state));
      if (state.players[0]!.build.weapons.some((slot) => slot.volley?.tick === state.tick - 1)) {
        volleys += 1;
      }
    }
    expect(volleys).toBeGreaterThan(0);
    return hashes;
  }

  it('plays a seeded run with Tagalong and moves to the same hash after every tick twice', () => {
    expect(tagalongHashes()).toEqual(tagalongHashes());
  });
});
