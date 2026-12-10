import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { STAMPER_FALL_TICKS } from '../../src/core/balance';
import {
  impactFlashes,
  STAMPER_DROP_SCALE,
  STAMPER_FLASH_TICKS,
  stamperBlockSide,
  trackLandings,
} from '../../src/render/visuals';

describe('Stamper looks (specs/011-new-weapons-1 FR-002)', () => {
  it('has its own icon, shadow, block and impact flash, the shadow and flash fainter than the block', () => {
    // Its icon is 32 px pixel art (specs/013-pixel-art FR-005).
    expect(VISUALS['icon.stamper']).toMatchObject({
      texture: 'icons',
      still: 'icon/stamper',
      frameSize: 32,
    });
    for (const key of [
      'weapon.stamperShadow',
      'weapon.stamperBlock',
      'effect.stamperImpact',
    ] as const) {
      for (const other of [0xeef6ff, 0xe5484d, 0xff7a7e, 0xfff1a8, 0x8cf05a, 0xb04ce6, 0xf2994a]) {
        expect(VISUALS[key].color, key).not.toBe(other);
      }
    }
    expect(VISUALS['weapon.stamperShadow'].alpha).toBeLessThan(1);
    expect(VISUALS['effect.stamperImpact'].alpha).toBeLessThan(1);
    expect('alpha' in VISUALS['weapon.stamperBlock']).toBe(false);
  });

  it('draws the block larger when dropped, shrinking evenly to the impact side as it lands', () => {
    expect(stamperBlockSide(STAMPER_FALL_TICKS, 60)).toBe(60 * STAMPER_DROP_SCALE);
    expect(stamperBlockSide(STAMPER_FALL_TICKS / 2, 60)).toBe(60 * (1 + STAMPER_DROP_SCALE) * 0.5);
    expect(stamperBlockSide(0, 60)).toBe(60);
    // Between two ticks the view may ask past either end: it stays within the two sizes.
    expect(stamperBlockSide(STAMPER_FALL_TICKS + 0.5, 60)).toBe(60 * STAMPER_DROP_SCALE);
    expect(stamperBlockSide(-1, 60)).toBe(60);
    let last = Infinity;
    for (let left = STAMPER_FALL_TICKS; left >= 0; left--) {
      const side = stamperBlockSide(left, 60);
      expect(side).toBeLessThan(last);
      last = side;
    }
  });

  it('remembers each falling block’s landing once and flashes it for a moment after it lands', () => {
    const blocks = [
      { x: 10, y: 20, landsIn: 24 },
      { x: -40, y: 5, landsIn: 3 },
    ];
    let landings = trackLandings([], blocks, 100);
    expect(landings).toEqual([
      { x: 10, y: 20, tick: 124 },
      { x: -40, y: 5, tick: 103 },
    ]);
    // Seen again a tick later (both one tick closer): no duplicates.
    landings = trackLandings(
      landings,
      blocks.map((b) => ({ ...b, landsIn: b.landsIn - 1 })),
      101,
    );
    expect(landings).toHaveLength(2);
    expect(impactFlashes(landings, 102)).toEqual([]);
    expect(impactFlashes(landings, 103)).toEqual([{ x: -40, y: 5, tick: 103 }]);
    expect(impactFlashes(landings, 103 + STAMPER_FLASH_TICKS - 1)).toHaveLength(1);
    expect(impactFlashes(landings, 103 + STAMPER_FLASH_TICKS)).toEqual([]);
    // Once its flash is over a landing is forgotten.
    expect(trackLandings(landings, [], 103 + STAMPER_FLASH_TICKS)).toEqual([
      { x: 10, y: 20, tick: 124 },
    ]);
  });

  it('keeps the flash shorter than the fall, so a spot flashes once per landing', () => {
    expect(STAMPER_FLASH_TICKS).toBeGreaterThan(0);
    expect(STAMPER_FLASH_TICKS).toBeLessThan(STAMPER_FALL_TICKS);
  });
});
