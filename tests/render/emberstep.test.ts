import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { EMBER_GLOW_TICKS, emberGlow } from '../../src/render/visuals';

describe('Emberstep tiles (specs/012-new-weapons-2 FR-002)', () => {
  it('glows for 4 ticks from each burn, when the timer was just reset to the interval', () => {
    expect(EMBER_GLOW_TICKS).toBe(4);
    expect([20, 19, 18, 17].map((cooldown) => emberGlow(cooldown, 20))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect([16, 10, 1, 0].map((cooldown) => emberGlow(cooldown, 20))).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it('has its own visual keys, at least 3 px, translucent, in a color of their own', () => {
    expect(VISUALS['weapon.emberTile'].size).toBeGreaterThanOrEqual(3);
    expect(VISUALS['weapon.emberTile'].alpha).toBeLessThan(1);
    // Its icon is 32 px pixel art (specs/013-pixel-art FR-005).
    expect(VISUALS['icon.emberstep']).toMatchObject({
      texture: 'icons',
      still: 'icon/emberstep',
      frameSize: 32,
    });
    const others = Object.entries(VISUALS)
      .filter(([key]) => !key.includes('ember'))
      .flatMap(([, visual]) => ('color' in visual ? [visual.color] : []));
    expect(others).not.toContain(VISUALS['weapon.emberTile'].color);
  });
});
