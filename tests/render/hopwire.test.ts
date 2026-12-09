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

  it('draws links and the icon at least 3 px in a color of their own', () => {
    expect(VISUALS['weapon.hopwireLink'].size).toBeGreaterThanOrEqual(3);
    expect(VISUALS['icon.hopwire'].size).toBe(24);
    const own = VISUALS['weapon.hopwireLink'].color;
    expect(VISUALS['icon.hopwire'].color).toBe(own);
    for (const key of [
      'hero.brick',
      'hero.dash',
      'hero.orbit',
      'enemy.cube',
      'enemy.chip',
      'enemy.slab',
      'projectile.bolt',
      'pickup.xp',
      'weapon.satellite',
      'effect.pulse',
    ] as const) {
      expect(VISUALS[key].color, key).not.toBe(own);
    }
  });
});
