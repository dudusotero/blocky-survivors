import { describe, expect, it } from 'vitest';
import { type SpriteVisual, VISUALS } from '../../src/assets/manifest';
import characters from '../../src/assets/sprites/characters.json';
import icons from '../../src/assets/sprites/icons.json';

type Atlas = { frames: Record<string, { frame: { w: number; h: number } }> };
const ATLASES: Record<SpriteVisual['texture'], Atlas> = { characters, icons };

const sprites = Object.entries(VISUALS).filter(
  (entry): entry is [string, SpriteVisual] => entry[1].kind === 'sprite',
);

describe('manifest sprites against the atlases (specs/013-pixel-art data-model.md)', () => {
  it('draws the six characters as sprites of the characters atlas', () => {
    expect(
      sprites
        .filter(([, v]) => v.texture === 'characters')
        .map(([key]) => key)
        .sort(),
    ).toEqual(
      ['enemy.chip', 'enemy.cube', 'enemy.slab', 'hero.brick', 'hero.dash', 'hero.orbit'].sort(),
    );
  });

  it('names only frames that exist, each frameSize square, with the anchor inside', () => {
    for (const [key, visual] of sprites) {
      const atlas = ATLASES[visual.texture];
      const names = [visual.still, ...(visual.walk?.frames ?? []), ...(visual.idle?.frames ?? [])];
      for (const name of names) {
        const frame = atlas.frames[name]?.frame;
        expect(frame, `${key} ${name}`).toBeDefined();
        expect(frame!.w, `${key} ${name}`).toBe(visual.frameSize);
        expect(frame!.h, `${key} ${name}`).toBe(visual.frameSize);
      }
      if (visual.texture === 'characters') {
        expect(visual.walk?.frames.length, key).toBe(6);
        expect(visual.idle?.frames.length, key).toBe(4);
        const anchor = visual.anchor!;
        expect(anchor.x, key).toBeGreaterThan(0);
        expect(anchor.x, key).toBeLessThan(visual.frameSize);
        expect(anchor.y, key).toBeGreaterThan(0);
        expect(anchor.y, key).toBeLessThanOrEqual(visual.frameSize);
        expect(visual.shadow, key).toBeGreaterThan(0);
      }
    }
  });
});
