import { describe, expect, it } from 'vitest';
import { STRIKE_TICKS } from '../../src/core/balance';
import { SLAM_DROP, SLAM_RISE, bossPose } from '../../src/render/bossPose';

describe('bossPose', () => {
  const warning = { start: 100, land: 160 };

  it('rises over a Slam warning', () => {
    expect(bossPose({ attack: 'slam', phase: 'warn', phaseEnd: 160 }, 130, warning).dy).toBe(
      -SLAM_RISE / 2,
    );
  });

  it("keeps the rest pose over a path warning and Glyph's Runes and Beam warnings", () => {
    for (const attack of ['path', 'runes', 'beam'] as const) {
      expect(bossPose({ attack, phase: 'warn', phaseEnd: 160 }, 130, warning)).toEqual({
        dx: 0,
        dy: 0,
        eyes: false,
      });
    }
  });

  it('shakes with glowing eyes while it rises over a Charge+Slam warning, and drops at its impact', () => {
    const pose = bossPose({ attack: 'charge+slam', phase: 'warn', phaseEnd: 160 }, 130, warning);
    expect(Math.abs(pose.dx)).toBe(1);
    expect(pose).toMatchObject({ dy: -SLAM_RISE / 2, eyes: true });
    expect(
      bossPose({ attack: 'charge+slam', phase: 'strike', phaseEnd: 160 + STRIKE_TICKS }, 161, null)
        .dy,
    ).toBe(SLAM_DROP);
  });
});
