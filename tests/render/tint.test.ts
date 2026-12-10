import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { TINTS } from '../../src/assets/manifest';
import { applyTint, hitFlashColor, hurtFadeColor } from '../../src/render/visuals';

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
    setLighting(on: boolean) {
      calls.push(`setLighting ${on}`);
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

describe('hitFlashColor (specs/017-power-glow research.md R8)', () => {
  it('scales the hit white to the strength', () => {
    expect(hitFlashColor(1)).toBe(TINTS.hit);
    expect(hitFlashColor(0)).toBe(0x000000);
    expect(hitFlashColor(0.5)).toBe(0x808080);
  });
});

describe('applyTint (specs/013-pixel-art R5, specs/017-power-glow R8)', () => {
  it('adds white for hit, fills red for full hurt, multiplies the fade, unlit while tinted', () => {
    const cases = [
      [{ kind: 'hit', strength: 0.5 }, ['setLighting false', 'setTint 808080', 'setTintMode 2']],
      [{ kind: 'hurt', strength: 1 }, ['setLighting false', 'setTint ff3030', 'setTintMode 1']],
      [{ kind: 'hurt', strength: 0.5 }, ['setLighting false', 'setTint ff9898', 'setTintMode 0']],
      [null, ['setLighting true', 'clearTint', 'setTintMode 0']],
    ] as const;
    for (const [tint, expected] of cases) {
      const { image, calls } = fakeImage();
      applyTint(image, tint as Parameters<typeof applyTint>[1]);
      expect(calls, JSON.stringify(tint)).toEqual(expected);
    }
  });
});
