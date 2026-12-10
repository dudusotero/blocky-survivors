import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { HOPWIRE_LINK_TICKS, hopwireLinks } from '../../src/render/visuals';

describe('Hopwire links (specs/011-new-weapons-1 FR-002)', () => {
  const lastStrike = {
    tick: 100,
    points: [
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 50, y: 40 },
    ],
    from: [0, 1],
  };

  it('links the hero to the first hit and each hit to the next for 12 ticks after the strike', () => {
    expect(HOPWIRE_LINK_TICKS).toBe(12);
    const links = [
      { fromX: 0, fromY: 0, toX: 50, toY: 0 },
      { fromX: 50, fromY: 0, toX: 50, toY: 40 },
    ];
    expect(hopwireLinks({ lastStrike }, 101)).toEqual(links);
    expect(hopwireLinks({ lastStrike }, 112)).toEqual(links);
    expect(hopwireLinks({ lastStrike }, 113)).toEqual([]);
    expect(hopwireLinks({ lastStrike }, 100)).toEqual([]);
    expect(hopwireLinks({ lastStrike: null }, 5)).toEqual([]);
  });

  it('draws links at least 3 px in a color of their own and the icon as art', () => {
    expect(VISUALS['weapon.hopwireLink'].size).toBeGreaterThanOrEqual(3);
    // Its icon is 32 px pixel art (specs/013-pixel-art FR-005).
    expect(VISUALS['icon.hopwire']).toMatchObject({
      texture: 'icons',
      still: 'icon/hopwire',
      frameSize: 32,
    });
    const own = VISUALS['weapon.hopwireLink'].color;
    // Heroes and enemies are pixel art (specs/013-pixel-art), so only the shapes are compared.
    for (const key of [
      'projectile.bolt',
      'pickup.xp',
      'weapon.satellite',
      'effect.pulse',
    ] as const) {
      expect(VISUALS[key].color, key).not.toBe(own);
    }
  });
});
