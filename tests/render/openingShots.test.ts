import { describe, expect, it } from 'vitest';
import {
  ACCENT_BRACE,
  BEAT,
  BEAT_ORIGIN,
  OPENING_LENGTH,
  SHOTS,
  shotAt,
} from '../../src/render/opening/shots';

/** The beat index of `time`, or null when it is more than 1 ms off the grid. */
function beatIndex(time: number): number | null {
  const k = Math.round((time - BEAT_ORIGIN) / BEAT);
  return Math.abs(BEAT_ORIGIN + BEAT * k - time) <= 0.001 ? k : null;
}

describe('opening shots (specs/025-title-opening US1 AS1, SC-001)', () => {
  it('lists the ten shots in FR-003 order, contiguous from 0 to 29.124', () => {
    expect(SHOTS.map((s) => s.name)).toEqual([
      'horde',
      'burst',
      'dash',
      'brick',
      'orbit',
      'trio',
      'chase',
      'clear',
      'bosses',
      'logo',
    ]);
    expect(SHOTS[0]!.start).toBe(0);
    SHOTS.slice(1).forEach((s, i) => expect(s.start).toBe(SHOTS[i]!.end));
    expect(SHOTS[SHOTS.length - 1]!.end).toBe(29.124);
    expect(OPENING_LENGTH).toBe(29.124);
  });

  it('cuts between shots on bar downbeats', () => {
    const cuts = SHOTS.slice(0, -1).map((s) => s.end);
    expect(cuts).toHaveLength(9);
    for (const cut of cuts) {
      const k = beatIndex(cut);
      expect(k).not.toBeNull();
      expect(k! % 4).toBe(0);
    }
  });

  it('puts every hit on a beat (the brace on 17.3), inside its shot and in time order', () => {
    for (const s of SHOTS) {
      s.hits.forEach((h, i) => {
        if (h.kind === 'brace') expect(Math.abs(h.at - ACCENT_BRACE)).toBeLessThanOrEqual(0.001);
        else expect(beatIndex(h.at)).not.toBeNull();
        expect(h.at).toBeGreaterThanOrEqual(s.start);
        expect(h.at).toBeLessThanOrEqual(s.end);
        if (i > 0) expect(h.at).toBeGreaterThanOrEqual(s.hits[i - 1]!.at);
      });
    }
  });

  it('strikes 12 lightnings from 24.3 to 28.7 and eight bolts from 13.1 to 15.9', () => {
    const all = SHOTS.flatMap((s) => s.hits);
    const lightning = all.filter((h) => h.kind === 'lightning').map((h) => h.at);
    expect(lightning).toHaveLength(12);
    expect(lightning[0]).toBeCloseTo(24.3, 3);
    expect(lightning[11]).toBeCloseTo(28.7, 3);
    const bolts = all.filter((h) => h.kind === 'bolt').map((h) => h.at);
    expect(bolts).toHaveLength(8);
    expect(bolts[0]).toBeCloseTo(13.1, 3);
    expect(bolts[7]).toBeCloseTo(15.9, 3);
  });

  it('finds the shot playing at each cut and none from the end on', () => {
    for (const s of SHOTS) expect(shotAt(s.start)?.name).toBe(s.name);
    expect(shotAt(SHOTS[1]!.start - 0.001)?.name).toBe('horde');
    expect(shotAt(29.1)?.name).toBe('logo');
    expect(shotAt(29.124)).toBeNull();
  });

  it('pins the hit times FR-003 names', () => {
    const at = (shot: string, kind: string): number[] =>
      SHOTS.find((s) => s.name === shot)!
        .hits.filter((h) => h.kind === kind)
        .map((h) => h.at);
    const named: [string, string, number[]][] = [
      ['horde', 'rush', [0.3]],
      ['burst', 'flash', [6.7]],
      ['dash', 'panel', [6.7]],
      ['dash', 'card', [7.5]],
      ['brick', 'panel', [8.3]],
      ['brick', 'card', [9.1]],
      ['orbit', 'panel', [9.9]],
      ['orbit', 'card', [10.7]],
      ['trio', 'panel', [11.5, 11.9, 12.3]],
      ['clear', 'brace', [17.3]],
      ['clear', 'wave', [17.9]],
      ['bosses', 'reveal', [19.5, 21.5, 22.7]],
      ['logo', 'slam', [24.3]],
      ['logo', 'prompt', [25.9]],
    ];
    for (const [shot, kind, times] of named) {
      const got = at(shot, kind);
      expect(got, `${shot} ${kind}`).toHaveLength(times.length);
      got.forEach((t, i) =>
        expect(Math.abs(t - times[i]!), `${shot} ${kind}`).toBeLessThanOrEqual(0.001),
      );
    }
    const reveals = SHOTS.find((s) => s.name === 'bosses')!.hits.map((h) => h.who);
    expect(reveals).toEqual(['anvil', 'streak', 'glyph']);
  });
});
