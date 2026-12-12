import { describe, expect, it } from 'vitest';
import { SOUND_KEYS, SOUNDS } from '../../src/assets/manifest';
import {
  clearVoices,
  createVoices,
  EVENT_SOUNDS,
  minGap,
  selectSounds,
  VOICE_LIMIT,
  voiceLimit,
} from '../../src/audio/select';
import type { GameEvent } from '../../src/core/types';

const defeats = (count: number): GameEvent => ({ kind: 'defeat', player: 0, enemy: 'cube', count });

describe('voice limit (research.md R6, FR-003)', () => {
  it('starts at most 4 defeat sounds for 50 defeats in one tick (US3-1, SC-004)', () => {
    const started = selectSounds([defeats(50)], createVoices(), 0);
    expect(VOICE_LIMIT).toBe(4);
    expect(started).toEqual(Array(4).fill('sound.defeat'));
  });

  it('never has more than 4 defeat sounds alive over 120 ticks, and starts new ones as old ones end', () => {
    const voices = createVoices();
    const duration = SOUNDS['sound.defeat'].duration;
    const alive: number[] = [];
    let total = 0;
    for (let tick = 0; tick < 120; tick++) {
      const now = tick / 60;
      for (let i = alive.length - 1; i >= 0; i--) if (alive[i]! <= now) alive.splice(i, 1);
      const started = selectSounds([defeats(50)], voices, now);
      for (let i = 0; i < started.length; i++) alive.push(now + duration);
      total += started.length;
      expect(alive.length).toBeLessThanOrEqual(VOICE_LIMIT);
    }
    expect(total).toBeGreaterThan(VOICE_LIMIT * 10);
  });

  it('limits each key on its own', () => {
    const started = selectSounds(
      [defeats(4), { kind: 'hit', player: 0, enemy: 'slab', count: 4 }],
      createVoices(),
      0,
    );
    expect(started.filter((key) => key === 'sound.defeat')).toHaveLength(4);
    // The hit sound is also held to one start per 0.1 s (specs/008-balance-lab research.md R7).
    expect(started.filter((key) => key === 'sound.hit')).toHaveLength(1);
  });

  it('frees every key when the voices are cleared', () => {
    const voices = createVoices();
    selectSounds([defeats(4), { kind: 'gem', player: 0, enemy: null, count: 4 }], voices, 0);
    expect(selectSounds([defeats(1)], voices, 0)).toEqual([]);
    clearVoices(voices);
    expect(
      selectSounds([defeats(4), { kind: 'gem', player: 0, enemy: null, count: 4 }], voices, 0),
    ).toHaveLength(8);
  });

  it('plays the hurt sound one at a time for a hero hurt every tick', () => {
    const voices = createVoices();
    const hurt: GameEvent = { kind: 'hurt', player: 0, enemy: null, count: 1 };
    let total = 0;
    for (let tick = 0; tick < 60; tick++) {
      total += selectSounds([hurt], voices, tick / 60).length;
      expect(voices.endTimes['sound.hurt'].length).toBeLessThanOrEqual(1);
    }
    expect(voiceLimit('sound.hurt')).toBe(1);
    // One second of hurt ticks: about one sound per hurt-sound length, not 32.
    expect(total).toBeLessThanOrEqual(Math.ceil(1 / SOUNDS['sound.hurt'].duration));
    expect(total).toBeGreaterThan(1);
  });
});

describe('sound keys (specs/008-balance-lab, US5)', () => {
  it('has 21 keys, every sounding game event kind with its sound (specs/029-hero-skills)', () => {
    expect(SOUND_KEYS).toHaveLength(21);
    expect(SOUND_KEYS).toContain('sound.pulse');
    expect(EVENT_SOUNDS.pulse).toBe('sound.pulse');
    for (const key of Object.values(EVENT_SOUNDS))
      if (key !== null) expect(SOUND_KEYS).toContain(key);
    expect(SOUNDS['sound.pulse'].duration).toBeCloseTo(0.08);
  });

  it("plays each skill's own sound once per use, for any player (specs/029-hero-skills FR-006)", () => {
    for (const kind of ['zip', 'bulwark', 'overclock'] as const) {
      for (const player of [0, 3]) {
        const use: GameEvent = { kind, player, enemy: null, count: 1 };
        expect(selectSounds([use], createVoices(), 0)).toEqual([`sound.${kind}`]);
      }
    }
  });
});

describe('hit-sound gap (specs/008-balance-lab research.md R7, US5, SC-005)', () => {
  it('starts at most 10 hit sounds in any 60 ticks, at least 0.1 s apart, for 50 hits every tick', () => {
    const voices = createVoices();
    const hits: GameEvent = { kind: 'hit', player: 0, enemy: 'cube', count: 50 };
    const starts: number[] = [];
    for (let tick = 0; tick < 300; tick++) {
      const started = selectSounds([hits], voices, tick / 60);
      for (const key of started) if (key === 'sound.hit') starts.push(tick);
    }
    expect(minGap('sound.hit')).toBe(0.1);
    for (let i = 1; i < starts.length; i++) {
      expect((starts[i]! - starts[i - 1]!) / 60).toBeGreaterThanOrEqual(0.1 - 1e-9);
    }
    for (let from = 0; from + 60 <= 300; from++) {
      expect(starts.filter((t) => t >= from && t < from + 60).length).toBeLessThanOrEqual(10);
    }
    expect(starts.length).toBeGreaterThan(40);
  });

  it('starts one pulse sound and no hit sound for a pulse that hit 30 enemies', () => {
    const started = selectSounds(
      [{ kind: 'pulse', player: 0, enemy: null, count: 1 }],
      createVoices(),
      0,
    );
    expect(started).toEqual(['sound.pulse']);
  });

  it('forgets the last starts when the voices are cleared', () => {
    const voices = createVoices();
    const hit: GameEvent = { kind: 'hit', player: 0, enemy: 'cube', count: 1 };
    expect(selectSounds([hit], voices, 1)).toEqual(['sound.hit']);
    expect(selectSounds([hit], voices, 1.05)).toEqual([]);
    clearVoices(voices);
    expect(selectSounds([hit], voices, 1.05)).toEqual(['sound.hit']);
  });
});

describe('fire-sound gap (specs/011-new-weapons-1 research.md R7, FR-007, SC-006)', () => {
  it('starts at most 10 fire and 10 hit sounds in any 60 ticks for fire and hit events every tick for 5 s', () => {
    const voices = createVoices();
    const events: GameEvent[] = [
      { kind: 'fire', player: 0, enemy: null, count: 6 },
      { kind: 'hit', player: 0, enemy: 'cube', count: 30 },
    ];
    const starts: Record<'sound.fire' | 'sound.hit', number[]> = {
      'sound.fire': [],
      'sound.hit': [],
    };
    for (let tick = 0; tick < 300; tick++) {
      for (const key of selectSounds(events, voices, tick / 60)) {
        if (key === 'sound.fire' || key === 'sound.hit') starts[key].push(tick);
      }
    }
    expect(minGap('sound.fire')).toBe(0.1);
    for (const key of ['sound.fire', 'sound.hit'] as const) {
      const ticks = starts[key];
      for (let from = 0; from + 60 <= 300; from++) {
        expect(ticks.filter((t) => t >= from && t < from + 60).length, key).toBeLessThanOrEqual(10);
      }
      expect(ticks.length, key).toBeGreaterThan(40);
    }
  });
});

describe('pulse-sound gap (specs/012-new-weapons-2 research.md R7, FR-007, SC-006)', () => {
  it('starts at most 10 pulse, fire and hit sounds in any 60 ticks for those events every tick for 5 s', () => {
    const voices = createVoices();
    const events: GameEvent[] = [
      { kind: 'pulse', player: 0, enemy: null, count: 3 },
      { kind: 'fire', player: 0, enemy: null, count: 6 },
      { kind: 'hit', player: 0, enemy: 'cube', count: 30 },
    ];
    const keys = ['sound.pulse', 'sound.fire', 'sound.hit'] as const;
    const starts: Record<(typeof keys)[number], number[]> = {
      'sound.pulse': [],
      'sound.fire': [],
      'sound.hit': [],
    };
    for (let tick = 0; tick < 300; tick++) {
      for (const key of selectSounds(events, voices, tick / 60)) {
        if (key === 'sound.pulse' || key === 'sound.fire' || key === 'sound.hit') {
          starts[key].push(tick);
        }
      }
    }
    expect(minGap('sound.pulse')).toBe(0.1);
    for (const key of keys) {
      const ticks = starts[key];
      for (let from = 0; from + 60 <= 300; from++) {
        expect(ticks.filter((t) => t >= from && t < from + 60).length, key).toBeLessThanOrEqual(10);
      }
      expect(ticks.length, key).toBeGreaterThan(40);
    }
  });
});

describe('boss sounds (specs/019-bosses-anvil research.md R17, FR-004)', () => {
  it('starts its sound for each of the six boss events', () => {
    const expected = {
      bossAlarm: 'sound.bossAlarm',
      attackWarn: 'sound.attackWarn',
      attackImpact: 'sound.attackImpact',
      attackHit: 'sound.hurt',
      bossDefeat: 'sound.defeat',
      chest: 'sound.levelUp',
    } as const;
    for (const [kind, key] of Object.entries(expected)) {
      const event: GameEvent = {
        kind: kind as GameEvent['kind'],
        player: 0,
        enemy: null,
        count: 1,
      };
      expect(selectSounds([event], createVoices(), 0), kind).toEqual([key]);
    }
  });

  it('lets the attack warning sound last the whole 1.1 s warning', () => {
    expect(SOUNDS['sound.attackWarn'].duration).toBeCloseTo(66 / 60);
  });
});

describe('revive sound (specs/022-coop-revive-four FR-001)', () => {
  it('starts the level-up sound for a revive', () => {
    const event: GameEvent = { kind: 'revive', player: 1, enemy: null, count: 1 };
    expect(selectSounds([event], createVoices(), 0)).toEqual(['sound.levelUp']);
  });
});

describe('boss sounds by kind (specs/024-bosses-streak-glyph research.md R13, FR-006)', () => {
  const event = (kind: 'attackWarn' | 'attackImpact', enemy: GameEvent['enemy']): GameEvent => ({
    kind,
    player: -1,
    enemy,
    count: 1,
  });

  it("starts each kind's own warning and impact; Anvil keeps its two", () => {
    const expected = {
      anvil: ['sound.attackWarn', 'sound.attackImpact'],
      streak: ['sound.streakWarn', 'sound.streakImpact'],
      glyph: ['sound.glyphWarn', 'sound.glyphImpact'],
    } as const;
    for (const [kind, keys] of Object.entries(expected)) {
      const started = selectSounds(
        [
          event('attackWarn', kind as GameEvent['enemy']),
          event('attackImpact', kind as GameEvent['enemy']),
        ],
        createVoices(),
        0,
      );
      expect(started, kind).toEqual(keys);
    }
  });

  it('plays one warning and one impact for a pair, as the core records one of each', () => {
    // A pair's move records one attackWarn and its landing one attackImpact (tests/core/attacks.test.ts).
    const voices = createVoices();
    expect(selectSounds([event('attackWarn', 'glyph')], voices, 0)).toEqual(['sound.glyphWarn']);
    expect(selectSounds([event('attackImpact', 'glyph')], voices, 1.1)).toEqual([
      'sound.glyphImpact',
    ]);
  });

  it('keeps a burning path silent, its hurt sound playing instead', () => {
    const burn: GameEvent = { kind: 'burnHit', player: 0, enemy: 'streak', count: 1 };
    const hurt: GameEvent = { kind: 'hurt', player: 0, enemy: null, count: 1 };
    expect(selectSounds([burn, hurt], createVoices(), 0)).toEqual(['sound.hurt']);
    expect(selectSounds([burn], createVoices(), 0)).toEqual([]);
  });
});
