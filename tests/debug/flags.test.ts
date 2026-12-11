import { describe, expect, it } from 'vitest';
import { readUrlFlags } from '../../src/debug/flags';

describe('url flags', () => {
  it('are off without parameters', () => {
    expect(readUrlFlags('')).toEqual({
      debug: false,
      seed: undefined,
      invulnerable: false,
      build: [],
      firstBoss: undefined,
      down: [],
      opening: false,
    });
  });

  it('read debug mode and a fixed seed', () => {
    expect(readUrlFlags('?debug=1&seed=42')).toEqual({
      debug: true,
      seed: 42,
      invulnerable: false,
      build: [],
      firstBoss: undefined,
      down: [],
      opening: false,
    });
  });

  it('accept a seed without debug mode', () => {
    expect(readUrlFlags('?seed=4294967295')).toEqual({
      debug: false,
      seed: 4294967295,
      invulnerable: false,
      build: [],
      firstBoss: undefined,
      down: [],
      opening: false,
    });
  });

  it('ignore seeds that are not unsigned 32-bit integers', () => {
    for (const bad of ['abc', '-1', '1.5', '4294967296', '']) {
      expect(readUrlFlags(`?seed=${bad}`).seed).toBeUndefined();
    }
  });

  it('turn debug mode on only with debug=1', () => {
    expect(readUrlFlags('?debug=0').debug).toBe(false);
    expect(readUrlFlags('?debug=true').debug).toBe(false);
  });

  it('read invulnerable only together with debug mode', () => {
    expect(readUrlFlags('?debug=1&invulnerable=1').invulnerable).toBe(true);
    expect(readUrlFlags('?invulnerable=1').invulnerable).toBe(false);
    expect(readUrlFlags('?debug=1&invulnerable=true').invulnerable).toBe(false);
  });

  it('read the start build only together with debug mode', () => {
    expect(readUrlFlags('?debug=1&build=bolt:8,pulse:3,spareParts:2').build).toEqual([
      { item: 'bolt', level: 8 },
      { item: 'pulse', level: 3 },
      { item: 'spareParts', level: 2 },
    ]);
    expect(readUrlFlags('?build=bolt:8').build).toEqual([]);
    expect(readUrlFlags('?debug=1&build=hopwire:3').build).toEqual([{ item: 'hopwire', level: 3 }]);
    expect(readUrlFlags('?debug=1&build=swath:3').build).toEqual([{ item: 'swath', level: 3 }]);
    expect(readUrlFlags('?debug=1&build=emberstep:3').build).toEqual([
      { item: 'emberstep', level: 3 },
    ]);
    expect(readUrlFlags('?debug=1&build=tagalong:3').build).toEqual([
      { item: 'tagalong', level: 3 },
    ]);
    expect(readUrlFlags('?debug=1&build=hopwire:9').build).toEqual([]);
    expect(readUrlFlags('?debug=1').build).toEqual([]);
  });

  it('accept the fused forms at level 1 only, counted with their base weapon (specs/018-fusions)', () => {
    expect(readUrlFlags('?debug=1&build=bolt:8,rivetstorm:1').build).toEqual([
      { item: 'bolt', level: 8 },
      { item: 'rivetstorm', level: 1 },
    ]);
    expect(readUrlFlags('?debug=1&build=lodestar:2,plateshock:1').build).toEqual([
      { item: 'plateshock', level: 1 },
    ]);
    const six = 'pulse:1,satellites:1,hopwire:1,stamper:1,skimmer:1,swath:1';
    expect(readUrlFlags(`?debug=1&build=${six},plateshock:1,tagalong:1`).build.at(-1)).toEqual({
      item: 'plateshock',
      level: 1,
    });
  });

  it('drop invalid build entries', () => {
    const flags = readUrlFlags(
      '?debug=1&build=laser:3,bolt:0,bolt:9,pulse:x,spareParts:3,hardEdge:5,hardEdge:2,,wideGrid',
    );
    expect(flags.build).toEqual([{ item: 'hardEdge', level: 5 }]);
  });

  it('keep at most six passives', () => {
    const flags = readUrlFlags(
      '?debug=1&build=hardEdge:1,tightSpring:1,wideGrid:1,spareParts:1,quickStep:1,sturdyFrame:1,gemPull:1',
    );
    expect(flags.build.map((entry) => entry.item)).toEqual([
      'hardEdge',
      'tightSpring',
      'wideGrid',
      'spareParts',
      'quickStep',
      'sturdyFrame',
    ]);
  });

  it('read ?boss=<kind>[:<round>] only together with debug mode, ignoring other values (specs/024-bosses-streak-glyph)', () => {
    const boss = (search: string) => readUrlFlags(search).firstBoss;
    expect(boss('?debug=1&boss=anvil')).toEqual({ due: 600, kind: 'anvil', round: 1 });
    expect(boss('?debug=1&boss=streak')).toEqual({ due: 600, kind: 'streak', round: 1 });
    expect(boss('?debug=1&boss=glyph:2')).toEqual({ due: 600, kind: 'glyph', round: 2 });
    expect(boss('?debug=1&boss=anvil:9')).toEqual({ due: 600, kind: 'anvil', round: 9 });
    for (const bad of ['glyph:0', 'glyph:10', 'boss:2', 'Anvil', 'streak:', 'streak:1.5', '']) {
      expect(boss(`?debug=1&boss=${bad}`)).toBeUndefined();
    }
    expect(boss('?boss=anvil')).toBeUndefined();
    expect(boss('?boss=streak:2')).toBeUndefined();
  });

  it('read ?room=<code> with or without debug mode, upper-cased, ignoring invalid codes (specs/021-online-coop)', () => {
    expect(readUrlFlags('?room=ABCD').room).toBe('ABCD');
    expect(readUrlFlags('?debug=1&seed=7&room=wxyz').room).toBe('WXYZ');
    for (const bad of ['ABC', 'ABCDE', 'ABIO', 'AB1D', '']) {
      expect(readUrlFlags(`?room=${bad}`).room).toBeUndefined();
    }
    expect(readUrlFlags('').room).toBeUndefined();
  });

  it('read ?down only together with debug mode (specs/022-coop-revive-four)', () => {
    expect(readUrlFlags('?debug=1&down=1').down).toEqual([1]);
    expect(readUrlFlags('?debug=1&down=2,1,2,7,x,0').down).toEqual([2, 1, 0]);
    expect(readUrlFlags('?down=1').down).toEqual([]);
  });

  it('read the opening flag only in debug mode (spec 025)', () => {
    expect(readUrlFlags('?debug=1&opening=1').opening).toBe(true);
    expect(readUrlFlags('?opening=1').opening).toBe(false);
    expect(readUrlFlags('?debug=1&opening=true').opening).toBe(false);
    expect(readUrlFlags('?debug=1').opening).toBe(false);
  });
});
