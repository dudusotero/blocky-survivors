import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { TINTS } from '../../src/assets/manifest';
import { applyTint, hurtFadeColor } from '../../src/render/visuals';

/** A stand-in for a Phaser image that records the tint calls (Phaser is never loaded in tests). */
function fakeImage() {
  const calls: string[] = [];
  const image = {
    setTint(color: number) {
      calls.push(`setTint ${color.toString(16)}`);
      return image;
    },
    setTintMode(mode: number) {
      calls.push(`setTintMode ${mode}`);
      return image;
    },
    clearTint() {
      calls.push('clearTint');
      return image;
    },
  };
  return { image: image as unknown as Phaser.GameObjects.Image, calls };
}

describe('hurtFadeColor (specs/013-pixel-art research.md R5)', () => {
  it('goes from the hurt red at full strength to white at none', () => {
    expect(hurtFadeColor(1)).toBe(TINTS.hurt);
    expect(hurtFadeColor(0)).toBe(0xffffff);
    // 0xff3030 halfway to white: red stays 0xff, green and blue 0x30 → 0x98.
    expect(hurtFadeColor(0.5)).toBe(0xff9898);
  });
});

describe('applyTint (specs/013-pixel-art research.md R5)', () => {
  it('fills white for hit and red for full hurt, multiplies the fade, and clears for null', () => {
    const cases = [
      [{ kind: 'hit' }, ['setTint ffffff', 'setTintMode 1']],
      [{ kind: 'hurt', strength: 1 }, ['setTint ff3030', 'setTintMode 1']],
      [{ kind: 'hurt', strength: 0.5 }, ['setTint ff9898', 'setTintMode 0']],
      [null, ['clearTint', 'setTintMode 0']],
    ] as const;
    for (const [tint, expected] of cases) {
      const { image, calls } = fakeImage();
      applyTint(image, tint as Parameters<typeof applyTint>[1]);
      expect(calls, JSON.stringify(tint)).toEqual(expected);
    }
  });
});
