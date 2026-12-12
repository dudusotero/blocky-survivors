import { describe, expect, it } from 'vitest';
import { type CharacterKey } from '../../src/assets/manifest';
import { MAX_CHARACTERS, poseShot } from '../../src/render/opening/poses';
import { BEAT, BEAT_ORIGIN, SHOTS } from '../../src/render/opening/shots';
import {
  BOSS_WARNING_REACH,
  frameOf,
  openingLayout,
  wholeScale,
  type OpeningLayout,
} from '../../src/ui/openingLayout';
import type { Rect } from '../../src/ui/selectLayout';
import { TEXT } from '../../src/ui/text';

const SIZES: readonly (readonly [number, number])[] = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [360, 640],
  [375, 667],
  [768, 1024],
];

/** The title screen's sizes: those above and the ones where its footer is tightest. */
const TITLE_SIZES: typeof SIZES = [...SIZES, [375, 548], [640, 280], [1024, 768], [320, 568]];

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inside(rect: Rect, width: number, height: number): void {
  expect(rect.x).toBeGreaterThanOrEqual(0);
  expect(rect.y).toBeGreaterThanOrEqual(0);
  expect(rect.x + rect.width).toBeLessThanOrEqual(width);
  expect(rect.y + rect.height).toBeLessThanOrEqual(height);
}

/** Every rectangle the layout places. */
function rects(layout: OpeningLayout): Rect[] {
  return [
    ...Object.values(layout.panels).flatMap((p) => [p.heroRect, p.card]),
    ...layout.trio.flatMap((p) => [p.heroRect, p.card]),
    ...layout.bosses.flatMap((b) => [b.rect, b.banner]),
    layout.logo.rect,
    layout.prompt.rect,
  ];
}

/** The drawn size of `key` at `scale` keeps the frame's proportions on both axes. */
function wholeOnBothAxes(key: CharacterKey, rect: Rect): void {
  const frame = frameOf(key);
  const sx = rect.width / frame.width;
  const sy = rect.height / frame.height;
  expect(Number.isInteger(sx)).toBe(true);
  expect(sx).toBe(sy);
  expect(sx).toBeGreaterThanOrEqual(1);
}

describe('opening layout (specs/025-title-opening SC-001)', () => {
  it('picks the largest whole scale, never under 1', () => {
    expect(wholeScale(32, 32, 100, 100)).toBe(3);
    expect(wholeScale(96, 64, 300, 1000)).toBe(3);
    expect(wholeScale(72, 96, 1000, 200)).toBe(2);
    expect(wholeScale(88, 88, 40, 40)).toBe(1);
  });

  it('caps the portrait boss scale by the height (PR #187 review)', () => {
    expect(openingLayout(390, 844).scales.boss).toBe(3);
    expect(openingLayout(375, 667).scales.boss).toBe(2);
    expect(openingLayout(360, 640).scales.boss).toBe(2);
    expect(openingLayout(768, 1024).scales.boss).toBe(4);
  });

  for (const [width, height] of SIZES) {
    describe(`at ${width}×${height}`, () => {
      const layout = openingLayout(width, height);

      it('keeps every rectangle inside the screen', () => {
        for (const rect of rects(layout)) inside(rect, width, height);
        for (const panel of [...Object.values(layout.panels), ...layout.trio]) {
          for (const pt of panel.quad) {
            expect(pt.x).toBeGreaterThanOrEqual(0);
            expect(pt.x).toBeLessThanOrEqual(width);
            expect(pt.y).toBeGreaterThanOrEqual(0);
            expect(pt.y).toBeLessThanOrEqual(height);
          }
        }
      });

      it('draws every character at one whole scale on both axes', () => {
        for (const scale of Object.values(layout.scales)) {
          expect(Number.isInteger(scale)).toBe(true);
          expect(scale).toBeGreaterThanOrEqual(1);
        }
        for (const panel of [...Object.values(layout.panels), ...layout.trio]) {
          wholeOnBothAxes(`hero.${panel.hero}`, panel.heroRect);
        }
        // Streak (96×64) and Glyph (72×96) included.
        for (const boss of layout.bosses) wholeOnBothAxes(`boss.${boss.kind}`, boss.rect);
        for (const boss of layout.bosses) {
          expect(boss.rect.width / frameOf(`boss.${boss.kind}`).width).toBe(layout.scales.boss);
        }
      });

      it('keeps each boss warning contour inside the screen', () => {
        for (const boss of layout.bosses) {
          const cx = boss.rect.x + boss.rect.width / 2;
          const reach = boss.rect.width * BOSS_WARNING_REACH;
          expect(cx - reach).toBeGreaterThanOrEqual(0);
          expect(cx + reach).toBeLessThanOrEqual(width);
        }
      });

      it('keeps text readable on a phone', () => {
        const sizes = [
          ...Object.values(layout.panels).flatMap((p) => [p.nameSize, p.weaponSize]),
          ...layout.trio.map((p) => p.nameSize),
          ...layout.bosses.map((b) => b.bannerSize),
          layout.logo.size,
          layout.prompt.size,
        ];
        for (const size of sizes) expect(size).toBeGreaterThanOrEqual(14);
      });

      it('poses at most 40 characters on every beat of every shot (FR-007)', () => {
        for (const shot of SHOTS) {
          const k0 = Math.ceil((shot.start - BEAT_ORIGIN) / BEAT - 1e-9);
          const times = [shot.start];
          for (let k = Math.max(0, k0); BEAT_ORIGIN + BEAT * k < shot.end; k++) {
            times.push(BEAT_ORIGIN + BEAT * k);
          }
          const counts = new Set<number>();
          for (const time of times) {
            const pose = poseShot(shot, time, layout);
            expect(pose.characters.length).toBeLessThanOrEqual(MAX_CHARACTERS);
            counts.add(pose.characters.length);
            for (const c of pose.characters) {
              expect(Number.isInteger(c.scale)).toBe(true);
              expect(Number.isInteger(c.x)).toBe(true);
              expect(Number.isInteger(c.y)).toBe(true);
            }
          }
          // A shot's set of characters is fixed from its cut to its end.
          expect(counts.size).toBe(1);
        }
      });
    });
  }
});

describe('title screen layout (specs/028-opening-first SC-002, FR-003, FR-004)', () => {
  it.each(TITLE_SIZES)('fits the version and the links at %d×%d', (width, height) => {
    const { logo, prompt, footer, logoHeroes } = openingLayout(width, height);
    const placed = [logo.rect, prompt.rect, footer.version, ...footer.links];
    placed.forEach((rect, i) => {
      inside(rect, width, height);
      for (const other of placed.slice(i + 1)) expect(overlap(rect, other)).toBe(false);
    });
    for (const link of footer.links) {
      expect(link.width).toBeGreaterThanOrEqual(44);
      expect(link.height).toBeGreaterThanOrEqual(44);
    }
    expect(prompt.size).toBeGreaterThanOrEqual(16);
    expect(footer.size).toBeGreaterThanOrEqual(12);
    expect(footer.size).toBeLessThan(prompt.size);
    for (const feet of logoHeroes) expect(feet.y).toBeLessThanOrEqual(footer.version.y);
  });

  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
  ])('has room for each prompt at %d×%d (specs/032-opening-sound FR-007)', (width, height) => {
    const { rect, size } = openingLayout(width, height).prompt;
    for (const prompt of [TEXT.startPrompt, TEXT.loadingPrompt, TEXT.openingPrompt]) {
      expect(prompt.length * 0.5 * size).toBeLessThanOrEqual(rect.width);
    }
  });

  it('raises the prompt only where the footer does not fit beside it', () => {
    const bottom = (width: number, height: number): number => {
      const { rect } = openingLayout(width, height).prompt;
      return rect.y + rect.height;
    };
    // Beside the prompt, which keeps its place (research.md R8).
    expect(bottom(1280, 720)).toBe(677);
    expect(bottom(640, 280)).toBe(263);
    // Below a raised prompt.
    expect(bottom(360, 640)).toBe(592);
    expect(bottom(375, 548)).toBe(500);
  });
});
