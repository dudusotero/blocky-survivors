import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { HERO_KINDS } from '../../src/core/heroes';
import { MENU_MARGIN, selectTitleSpan } from '../../src/ui/optionsLayout';
import {
  HERO_BOX,
  HERO_SWEEP,
  selectFits,
  selectLayout,
  type Measure,
  type Rect,
  type SelectLayout,
} from '../../src/ui/selectLayout';

/**
 * A word-wrapping text model with a fixed width per character (in em) and line height (research.md
 * R5): words go on a line while they fit the wrap width; the width is the widest line.
 */
function textModel(em: number, boldEm: number, lineHeight: number): Measure {
  return (text, size, bold, wrapWidth) => {
    const char = (bold ? boldEm : em) * size;
    const lines: string[] = [];
    for (const word of text.split(' ')) {
      const last = lines[lines.length - 1];
      if (last !== undefined && wrapWidth !== undefined) {
        const joined = `${last} ${word}`;
        if (joined.length * char <= wrapWidth) {
          lines[lines.length - 1] = joined;
          continue;
        }
      } else if (last !== undefined) {
        lines[lines.length - 1] = `${last} ${word}`;
        continue;
      }
      lines.push(word);
    }
    return {
      width: Math.max(...lines.map((l) => l.length * char)),
      height: lines.length * lineHeight * size,
    };
  };
}

/** Slightly wider than Segoe UI, as Web QA's Chromium draws it. */
const CALIBRATED = textModel(0.5, 0.55, 1.25);
/** About 25 % wider than Segoe UI, covering wider device fonts (SF, Roboto). */
const WIDE = textModel(0.6, 0.66, 1.3);

function texts(layout: SelectLayout): number[] {
  return [
    layout.title.size,
    layout.hint.size,
    layout.options.labelSize,
    ...layout.cards.flatMap((c) => [c.name.size, c.skill.size, c.weapon.size, c.passive.size]),
  ];
}

/** Every text of a card inside it: the skill line under the name, then the weapon and passive lines. */
function textsInsideCards(layout: SelectLayout, at: string): void {
  for (const c of layout.cards) {
    const where = `${c.hero} at ${at}`;
    for (const { rect } of [c.name, c.skill, c.weapon, c.passive]) {
      expect(rect.x, where).toBeGreaterThanOrEqual(c.rect.x);
      expect(rect.y, where).toBeGreaterThanOrEqual(c.rect.y);
      expect(rect.x + rect.width, where).toBeLessThanOrEqual(c.rect.x + c.rect.width);
      expect(rect.y + rect.height, where).toBeLessThanOrEqual(c.rect.y + c.rect.height);
    }
    expect(c.skill.rect.x, where).toBe(c.name.rect.x);
    expect(c.skill.rect.x, where).toBeGreaterThan(c.heroX + HERO_BOX / 2);
    expect(c.skill.rect.y, where).toBeGreaterThanOrEqual(c.name.rect.y + c.name.rect.height);
    expect(c.weapon.rect.y, where).toBeGreaterThanOrEqual(c.skill.rect.y + c.skill.rect.height);
    expect(c.passive.rect.y, where).toBeGreaterThan(c.weapon.rect.y + c.weapon.rect.height);
  }
}

function rounded(rect: Rect): Rect {
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

/** The Options button in the top-right corner with the title wholly left of it. */
function cornerOptions(layout: SelectLayout, width: number): void {
  const options = layout.options.rect;
  expect(options.y).toBe(MENU_MARGIN);
  expect(options.x + options.width).toBe(width - MENU_MARGIN);
  expect(layout.title.rect.x + layout.title.rect.width).toBeLessThanOrEqual(options.x);
}

describe('selectLayout fits short landscape screens (SC-001, SC-004)', () => {
  it.each([
    ['calibrated', CALIBRATED],
    ['wide', WIDE],
  ] as const)(
    'fits every landscape height from 250 px at widths 568, 640, 844 and 1280 (%s text)',
    (_name, measure) => {
      for (const width of [568, 640, 844, 1280]) {
        for (let height = 250; height <= Math.min(720, width - 1); height++) {
          const at = `${width}×${height}`;
          const layout = selectLayout(width, height, measure);
          expect(selectFits(layout, width, height), at).toBe(true);
          textsInsideCards(layout, at);
          for (const size of texts(layout)) expect(size, at).toBeGreaterThanOrEqual(12);
          for (const rect of [layout.options.rect, ...layout.cards.map((c) => c.rect)]) {
            expect(rect.width, at).toBeGreaterThanOrEqual(44);
            expect(rect.height, at).toBeGreaterThanOrEqual(44);
          }
          expect(layout.cards.map((c) => c.hero)).toEqual(['dash', 'brick', 'orbit']);
          const [dash, brick, orbit] = layout.cards.map((c) => c.rect);
          expect(dash!.x + dash!.width, at).toBeLessThanOrEqual(brick!.x);
          expect(brick!.x + brick!.width, at).toBeLessThanOrEqual(orbit!.x);
          expect(new Set(layout.cards.map((c) => c.rect.y)).size, at).toBe(1);
          for (const c of layout.cards) {
            expect(c.sweep.width, at).toBe(HERO_SWEEP);
            expect(c.content.width, at).toBeGreaterThanOrEqual(HERO_SWEEP);
          }
        }
      }
    },
  );

  it.each([
    [640, 250],
    [568, 320],
    [640, 280],
  ] as const)(
    'puts Options in the top-right corner with the title left of it at %i×%i',
    (width, height) => {
      for (const measure of [CALIBRATED, WIDE]) {
        const layout = selectLayout(width, height, measure);
        expect(layout.mode).toBe('compact');
        cornerOptions(layout, width);
      }
    },
  );
});

describe('selectLayout keeps the v0.6.0 select (SC-003)', () => {
  it('lays out 1280×720 as v0.6.0', () => {
    const layout = selectLayout(1280, 720, CALIBRATED);
    expect(layout.mode).toBe('regular');
    expect(layout.cards.map((c) => c.rect)).toEqual([
      { x: 204, y: 290, width: 280, height: 140 },
      { x: 500, y: 290, width: 280, height: 140 },
      { x: 796, y: 290, width: 280, height: 140 },
    ]);
    const hint = layout.hint.rect;
    expect(hint.y).toBe(446);
    expect(hint.x + hint.width / 2).toBe(640);
    expect(layout.options.rect).toEqual({
      x: 570,
      y: hint.y + hint.height + 16,
      width: 140,
      height: 56,
    });
    const title = layout.title.rect;
    expect(title.y + title.height).toBe(274);
    expect(title.x + title.width / 2).toBe(640);
    expect(layout.title.size).toBe(48);
  });

  it.each([
    [1280, 720],
    [390, 844],
  ] as const)(
    'keeps the card rectangles at %i×%i with a wide device font (spec 029 review note 1)',
    (width, height) => {
      const layout = selectLayout(width, height, WIDE);
      expect(layout.mode).toBe('regular');
      expect(selectFits(layout, width, height)).toBe(true);
      expect(layout.cards.map((c) => c.rect)).toEqual(
        selectLayout(width, height, CALIBRATED).cards.map((c) => c.rect),
      );
      for (const measure of [CALIBRATED, WIDE]) {
        textsInsideCards(selectLayout(width, height, measure), `${width}×${height}`);
      }
    },
  );

  it('lays out 390×844 as v0.6.0', () => {
    const layout = selectLayout(390, 844, CALIBRATED);
    expect(layout.mode).toBe('regular');
    expect(layout.cards.map((c) => c.rect)).toEqual([
      { x: 16, y: 226, width: 358, height: 120 },
      { x: 16, y: 362, width: 358, height: 120 },
      { x: 16, y: 498, width: 358, height: 120 },
    ]);
    const hint = layout.hint.rect;
    expect(hint.y).toBe(634);
    expect(hint.x + hint.width / 2).toBe(195);
    expect(layout.options.rect).toEqual({
      x: 125,
      y: hint.y + hint.height + 16,
      width: 140,
      height: 56,
    });
    const title = layout.title.rect;
    expect(title.y + title.height).toBe(210);
    expect(title.x + title.width / 2).toBe(195);
    expect(layout.title.size).toBe(28);
    // Today's card insides: 14 px padding, the hero centred in a 40 px box, the name 12 px right.
    const dash = layout.cards[0]!;
    expect([dash.heroX, dash.heroY]).toEqual([50, 260]);
    expect(rounded(dash.name.rect).x).toBe(82);
    expect(dash.weapon.rect).toMatchObject({ x: 30, y: 286 });
  });
});

describe('selectLayout on a short portrait screen (feature #14)', () => {
  it('keeps the regular layout at 375×548 with the title beside the corner Options button', () => {
    for (const measure of [CALIBRATED, WIDE]) {
      const layout = selectLayout(375, 548, measure);
      expect(layout.mode).toBe('regular');
      expect(selectFits(layout, 375, 548)).toBe(true);
      textsInsideCards(layout, '375×548');
      cornerOptions(layout, 375);
      const span = selectTitleSpan(375, layout.options.rect);
      const title = layout.title.rect;
      expect(title.x).toBeGreaterThanOrEqual(span.left);
      expect(title.x + title.width).toBeLessThanOrEqual(span.right);
      expect(title.x + title.width / 2).toBe((span.left + span.right) / 2);
    }
  });
});

describe('hero box (specs/013-pixel-art research.md R8)', () => {
  it("keeps spec 007's box and sweep, and every hero frame fits in the sweep", () => {
    expect(HERO_BOX).toBe(40);
    expect(HERO_SWEEP).toBe(57);
    for (const hero of HERO_KINDS) {
      expect(VISUALS[`hero.${hero}`].frameSize, hero).toBeLessThanOrEqual(HERO_SWEEP);
    }
  });
});

describe('selectLayout with Play with a friend (specs/021-online-coop T024)', () => {
  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
    [640, 280],
  ] as const)('fits the friend button at %i×%i', (width, height) => {
    for (const measure of [CALIBRATED, WIDE]) {
      const layout = selectLayout(width, height, measure, true);
      const friend = layout.friend!;
      textsInsideCards(layout, `${width}×${height}`);
      expect(selectFits(layout, width, height)).toBe(true);
      expect(friend.rect.width).toBeGreaterThanOrEqual(44);
      expect(friend.rect.height).toBeGreaterThanOrEqual(44);
      expect(friend.labelSize).toBeGreaterThanOrEqual(12);
      expect(measure('Play with a friend', friend.labelSize, true).width).toBeLessThanOrEqual(
        friend.rect.width,
      );
      for (const size of texts(layout)) expect(size).toBeGreaterThanOrEqual(12);
    }
  });

  it('keeps the select unchanged without a relay address', () => {
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [640, 280],
    ] as const) {
      const plain = selectLayout(width, height, CALIBRATED);
      expect(plain.friend).toBeNull();
      expect(selectLayout(width, height, CALIBRATED, false)).toEqual(plain);
    }
  });
});
