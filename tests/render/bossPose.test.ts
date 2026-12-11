import { describe, expect, it } from 'vitest';
import { SLAM_RISE, bossPose } from '../../src/render/bossPose';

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
});
