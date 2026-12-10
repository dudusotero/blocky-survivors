import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { SWATH_BAR_TICKS, swathBars } from '../../src/render/visuals';

describe('Swath bars (specs/012-new-weapons-2 FR-002)', () => {
  const summary = {
    reach: 80,
    width: 90,
    lastSwipe: {
      tick: 100,
      directions: [
        { x: 1, y: 0 },
        { x: 0, y: -1 },
      ],
    },
  };

  it('draws one bar per direction from the holder, reach long and width wide, for 10 ticks after the swipe', () => {
    expect(SWATH_BAR_TICKS).toBe(10);
    const bars = swathBars(summary, { x: 10, y: 20 }, 101);
    expect(bars).toHaveLength(2);
    expect(bars[0]).toEqual({ x: 50, y: 20, length: 80, width: 90, rotation: 0 });
    expect(bars[1]!.x).toBe(10);
    expect(bars[1]!.y).toBe(-20);
    expect(bars[1]!.rotation).toBeCloseTo(-Math.PI / 2, 12);
    expect(swathBars(summary, { x: 0, y: 0 }, 110)).toHaveLength(2);
  });

  it('draws nothing before the first swipe, on the swipe’s own tick or after 10 ticks', () => {
    expect(swathBars({ ...summary, lastSwipe: null }, { x: 0, y: 0 }, 5)).toEqual([]);
    expect(swathBars(summary, { x: 0, y: 0 }, 100)).toEqual([]);
    expect(swathBars(summary, { x: 0, y: 0 }, 111)).toEqual([]);
  });

  it('has its own visual keys, at least 3 px, in a color of their own', () => {
    expect(VISUALS['weapon.swathBar'].size).toBeGreaterThanOrEqual(3);
    // Its icon is 32 px pixel art (specs/013-pixel-art FR-005).
    expect(VISUALS['icon.swath']).toMatchObject({
      texture: 'icons',
      still: 'icon/swath',
      frameSize: 32,
    });
    const others = Object.entries(VISUALS)
      .filter(([key]) => !key.includes('swath'))
      .flatMap(([, visual]) => ('color' in visual ? [visual.color] : []));
    expect(others).not.toContain(VISUALS['weapon.swathBar'].color);
  });
});
