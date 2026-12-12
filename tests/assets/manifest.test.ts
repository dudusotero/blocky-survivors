import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_COLOR,
  BOSS_MAGENTA,
  DANGER_RED,
  BEAM_STYLE,
  EFFECT_STYLE,
  GLOW_TEXTURE,
  GLYPH_VIOLET,
  LIGHTING,
  type PolygonVisual,
  SHATTER_COLORS,
  SOUNDS,
  type SpriteVisual,
  STREAK_ORANGE,
  TINTS,
  VISUALS,
} from '../../src/assets/manifest';
import bosses from '../../src/assets/sprites/bosses.json';
import characters from '../../src/assets/sprites/characters.json';
import icons from '../../src/assets/sprites/icons.json';
import { baseWeapon, FUSED_KINDS, isFused } from '../../src/core/items';
import type { ItemKind } from '../../src/core/types';

type Atlas = { frames: Record<string, { frame: { w: number; h: number } }> };
const ATLASES: Record<SpriteVisual['texture'], Atlas> = { characters, icons, bosses };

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

  it('draws every item icon and Breather as a 32 px sprite of the icons atlas, one per frame', () => {
    const iconKeys = sprites.filter(([, v]) => v.texture === 'icons').map(([key]) => key);
    expect(iconKeys).toEqual(Object.keys(VISUALS).filter((key) => key.startsWith('icon.')));
    // Fused forms reuse their base weapon's frame (specs/018-fusions research.md R14).
    const ownKeys = iconKeys.filter((key) => !isFused(key.slice('icon.'.length) as ItemKind));
    expect(ownKeys.map((key) => `icon/${key.slice('icon.'.length)}`).sort()).toEqual(
      Object.keys(icons.frames).sort(),
    );
    for (const key of ownKeys) {
      const visual = VISUALS[key as keyof typeof VISUALS] as SpriteVisual;
      expect(visual.still, key).toBe(`icon/${key.slice('icon.'.length)}`);
      expect(visual.frameSize, key).toBe(32);
      expect(visual.fused, key).toBeUndefined();
    }
  });

  it("maps every fused form's icon key to its base weapon's frame, marked fused (specs/018-fusions)", () => {
    for (const fused of FUSED_KINDS) {
      const visual = VISUALS[`icon.${fused}`] as SpriteVisual;
      expect(visual, fused).toMatchObject({
        kind: 'sprite',
        texture: 'icons',
        still: `icon/${baseWeapon(fused)}`,
        frameSize: 32,
        fused: true,
      });
    }
  });

  it('names only frames that exist, frameSize wide and frameHeight (or frameSize) tall, with the anchor inside', () => {
    for (const [key, visual] of sprites) {
      const atlas = ATLASES[visual.texture];
      const names = [visual.still, ...(visual.walk?.frames ?? []), ...(visual.idle?.frames ?? [])];
      for (const name of names) {
        const frame = atlas.frames[name]?.frame;
        expect(frame, `${key} ${name}`).toBeDefined();
        expect(frame!.w, `${key} ${name}`).toBe(visual.frameSize);
        expect(frame!.h, `${key} ${name}`).toBe(visual.frameHeight ?? visual.frameSize);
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

describe('boss sprites (specs/019-bosses-anvil research.md R17)', () => {
  it('draws Anvil from the bosses atlas: 88 px frames, 6 walk and 4 idle, anchor (43, 80), shadow 52', () => {
    expect(sprites.filter(([, v]) => v.texture === 'bosses').map(([key]) => key)).toContain(
      'boss.anvil',
    );
    const visual = VISUALS['boss.anvil'];
    expect(visual).toMatchObject({
      still: 'anvil/south-east',
      frameSize: 88,
      anchor: { x: 43, y: 80 },
      shadow: 52,
    });
    expect(visual.walk?.frames).toEqual(Array.from({ length: 6 }, (_, i) => `anvil/walk/${i}`));
    expect(visual.idle?.frames).toEqual(Array.from({ length: 4 }, (_, i) => `anvil/idle/${i}`));
    for (const name of [visual.still, ...visual.walk!.frames, ...visual.idle!.frames]) {
      expect(bosses.frames[name as keyof typeof bosses.frames], name).toBeDefined();
    }
  });
});

describe('Streak sprite (specs/024-bosses-streak-glyph research.md R12)', () => {
  it('draws Streak from the bosses atlas: still `streak`, 96×64, anchor (48, 32), rotated, no shadow, no walk or idle', () => {
    const visual = VISUALS['boss.streak'];
    expect(visual).toMatchObject({
      kind: 'sprite',
      texture: 'bosses',
      still: 'streak',
      frameSize: 96,
      frameHeight: 64,
      anchor: { x: 48, y: 32 },
      rotate: true,
    });
    if (visual.kind !== 'sprite') throw new Error('boss.streak is a sprite');
    expect([visual.shadow, visual.walk, visual.idle]).toEqual([undefined, undefined, undefined]);
    const frame = bosses.frames['streak' as keyof typeof bosses.frames].frame;
    expect([frame.w, frame.h]).toEqual([96, 64]);
  });
});

describe('Glyph sprites (specs/024-bosses-streak-glyph research.md R12)', () => {
  it('draws Glyph from still `glyph` 72×96, anchor (37.5, 91), shadow 40, floating, and its rune from `glyph-rune` 21×21', () => {
    expect(VISUALS['boss.glyph']).toMatchObject({
      kind: 'sprite',
      texture: 'bosses',
      still: 'glyph',
      frameSize: 72,
      frameHeight: 96,
      anchor: { x: 37.5, y: 91 },
      shadow: 40,
      float: true,
    });
    expect(VISUALS['boss.glyphRune']).toMatchObject({
      kind: 'sprite',
      texture: 'bosses',
      still: 'glyph-rune',
      frameSize: 21,
      frameHeight: 21,
    });
    const frames = bosses.frames as Atlas['frames'];
    expect([frames['glyph']!.frame.w, frames['glyph']!.frame.h]).toEqual([72, 96]);
    expect([frames['glyph-rune']!.frame.w, frames['glyph-rune']!.frame.h]).toEqual([21, 21]);
  });
});

describe('gem sizes (specs/015-merging-gems R7)', () => {
  const luminance = (color: number) =>
    0.2126 * ((color >> 16) & 0xff) + 0.7152 * ((color >> 8) & 0xff) + 0.0722 * (color & 0xff);

  it('draws the three gems as rects growing in size and luminance, apart from weapon colours', () => {
    const gems = [VISUALS['pickup.xp'], VISUALS['pickup.xpMedium'], VISUALS['pickup.xpLarge']];
    for (const gem of gems) expect(gem.kind).toBe('rect');
    for (let i = 1; i < gems.length; i++) {
      expect(gems[i]!.size).toBeGreaterThan(gems[i - 1]!.size);
      expect(luminance(gems[i]!.color)).toBeGreaterThan(luminance(gems[i - 1]!.color));
    }
    const weaponColors = Object.entries(VISUALS)
      .filter(([key, visual]) => key.startsWith('weapon.') && visual.kind !== 'sprite')
      .map(([, visual]) => (visual as { color: number }).color);
    for (const gem of gems) expect(weaponColors).not.toContain(gem.color);
  });
});

describe('lighting and effect styles (specs/017-power-glow research.md R1, R16)', () => {
  const channels = (color: number) => [(color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff];

  it("gives each hero a light of its colour and dims the floor below today's background", () => {
    expect(LIGHTING.heroes).toEqual({ dash: 0x4fe3ff, brick: 0xff6a3a, orbit: 0xffc83a });
    expect(LIGHTING.heroIntensity).toBeGreaterThan(0);
    expect(LIGHTING.heroRadius).toBeGreaterThan(0);
    const floor = channels(LIGHTING.floorFill);
    const background = channels(Number.parseInt(BACKGROUND_COLOR.slice(1), 16));
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(sum(floor)).toBeLessThan(sum(background));
  });

  it('styles every effect kind with a core, a halo and positive sizes', () => {
    for (const [kind, style] of Object.entries(EFFECT_STYLE)) {
      expect(style.haloSize, kind).toBeGreaterThan(0);
      expect(style.size, kind).toBeGreaterThanOrEqual(0);
    }
    expect(GLOW_TEXTURE.key).toBe('effect.glowSoft');
  });
});

describe('hero skills (specs/029-hero-skills research.md R10, FR-006)', () => {
  const SKILLS = { zip: 'dash', bulwark: 'brick', overclock: 'orbit' } as const;

  it("draws each skill's icon as flat polygons in a unit box, in its hero's colour like its effect", () => {
    for (const [skill, hero] of Object.entries(SKILLS)) {
      const icon: PolygonVisual = VISUALS[`skill.${skill as keyof typeof SKILLS}`];
      expect(icon.color, skill).toBe(LIGHTING.heroes[hero]);
      expect(EFFECT_STYLE[skill as keyof typeof SKILLS].halo, skill).toBe(LIGHTING.heroes[hero]);
      expect(icon.polygons.length, skill).toBeGreaterThan(0);
      for (const polygon of icon.polygons) {
        expect(polygon.length, skill).toBeGreaterThanOrEqual(3);
        for (const coordinate of polygon.flat()) {
          expect(coordinate, skill).toBeGreaterThanOrEqual(0);
          expect(coordinate, skill).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('gives each skill its own sound, under 0.5 s', () => {
    for (const skill of ['zip', 'bulwark', 'overclock'] as const) {
      expect(SOUNDS[`sound.${skill}`].duration, skill).toBeLessThan(0.5);
    }
  });
});

describe('the red band is reserved for danger (specs/019-bosses-anvil FR-004, SC-002)', () => {
  /** Hue in degrees and HSV saturation in 0..1 of 0xRRGGBB. */
  function hueSat(color: number): { hue: number; sat: number } {
    const r = ((color >> 16) & 0xff) / 255;
    const g = ((color >> 8) & 0xff) / 255;
    const b = (color & 0xff) / 255;
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (d === 0) return { hue: 0, sat: 0 };
    let hue: number;
    if (max === r) hue = 60 * (((g - b) / d + 6) % 6);
    else if (max === g) hue = 60 * ((b - r) / d + 2);
    else hue = 60 * ((r - g) / d + 4);
    return { hue, sat: d / max };
  }
  const inBand = (color: number) => {
    const { hue, sat } = hueSat(color);
    return sat >= 0.5 && (hue <= 12 || hue >= 348);
  };

  it('puts the danger red at hue 0 and the boss magenta outside the band', () => {
    expect(hueSat(DANGER_RED).hue).toBe(0);
    expect(inBand(DANGER_RED)).toBe(true);
    expect(inBand(TINTS.hurt)).toBe(true);
    expect(inBand(BOSS_MAGENTA)).toBe(false);
  });

  it('keeps every weapon, projectile, gem, pickup, effect, hero and light colour out of the band', () => {
    const colors: [string, number][] = [];
    for (const [key, visual] of Object.entries(VISUALS)) {
      if (visual.kind === 'sprite') continue;
      if (/^(weapon|projectile|pickup|effect|boss|skill)\./.test(key))
        colors.push([key, visual.color]);
    }
    for (const [kind, style] of Object.entries(EFFECT_STYLE)) {
      colors.push([`${kind}.core`, style.core], [`${kind}.halo`, style.halo]);
    }
    for (const [hero, color] of Object.entries(LIGHTING.heroes))
      colors.push([`light.${hero}`, color]);
    for (const [name, light] of Object.entries(LIGHTING.steady))
      colors.push([`light.${name}`, light.color]);
    for (const [kind, pair] of Object.entries(SHATTER_COLORS)) {
      pair.forEach((color, i) => colors.push([`shatter.${kind}.${i}`, color]));
    }
    colors.push(
      ['STREAK_ORANGE', STREAK_ORANGE],
      ['GLYPH_VIOLET', GLYPH_VIOLET],
      ['BEAM_STYLE.core', BEAM_STYLE.core],
      ['BEAM_STYLE.eyeGlow.core', BEAM_STYLE.eyeGlow.core],
    );
    const allowed = new Set<number>([DANGER_RED, TINTS.hurt]);
    const offenders = colors
      .filter(([, color]) => !allowed.has(color) && inBand(color))
      .map(([key, color]) => `${key} 0x${color.toString(16)}`);
    expect(offenders).toEqual([]);
  });
});
