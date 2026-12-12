import { describe, expect, it } from 'vitest';
import { HERO_KINDS, HERO_STATS } from '../../src/core/heroes';
import { VISUALS } from '../../src/assets/manifest';
import { heroArtRect, heroScreenRect } from '../../src/render/view';
import { hudLayout } from '../../src/ui/hudLayout';
import { pauseButtons, type ButtonRect } from '../../src/ui/optionsLayout';
import {
  giveUpLayout,
  headingHeight,
  PAUSE_LABEL_SIZE,
  pauseLayout,
  pauseRows,
  type GiveUpMeasure,
} from '../../src/ui/pauseLayout';
import { buildRow, COOP_LINES, COOP_TEXT } from '../../src/ui/text';
import type { PassiveKind, SlotWeapon } from '../../src/core/types';

/**
 * Sizes that hold a full build without a "+n more" row with Brick's art at the centre, common
 * landscape and small portrait phones among them: the passive column keeps spec 009's width
 * (specs/018-fusions slice 2 review) and the buttons step around the art (slice 4).
 */
const SIZES = [
  [1280, 720, 'oneColumn'],
  [390, 844, 'oneColumn'],
  [844, 390, 'twoColumns'],
  [667, 375, 'twoColumns'],
  [740, 360, 'twoColumns'],
  [812, 375, 'twoColumns'],
  [375, 667, 'twoColumns'],
  [360, 640, 'twoColumns'],
  [375, 548, 'twoColumns'],
] as const;

/**
 * Sizes where a full build, with the partner on each weapon row (specs/018-fusions R15), ends in a
 * "+n more" row in the smallest list size (spec 009's rule, FR-006).
 */
const CUT_SIZES = [
  [640, 280, 'sideBySide'],
  [600, 300, 'sideBySide'],
  [568, 320, 'twoColumns'],
] as const;

/** Small phones the side-by-side fallback used to push off screen (PR #61 review). */
const SMALL_SIZES = [
  [320, 460],
  [480, 320],
] as const;

/** The pause hint naming Q in 16 px is about 610 px long; each wrapped line is 20 px high. */
const hintHeight = (wrapWidth: number): number => Math.ceil(610 / wrapWidth) * 20;
/** Brick, the largest hero square, at a screen size. */
const brick = (width: number, height: number): ButtonRect =>
  heroScreenRect(width, height, HERO_STATS.brick.half);
/** Brick's art, the largest, at a screen size: the pause screen keeps clear of it as the game does. */
const brickArt = (width: number, height: number): ButtonRect =>
  heroArtRect(width, height, HERO_STATS.brick.half, VISUALS['hero.brick']);

function overlaps(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function inside(box: ButtonRect, width: number, height: number): boolean {
  return box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height;
}

describe('pause layout with a full build of 6 weapons and 6 passives', () => {
  for (const [width, height, arrangement] of SIZES) {
    describe(`at ${width}×${height}`, () => {
      const layout = pauseLayout(
        width,
        height,
        hintHeight,
        6,
        6,
        brick(width, height),
        brickArt(width, height),
      );
      const label: ButtonRect = {
        x: layout.label.x - PAUSE_LABEL_SIZE.width / 2,
        y: layout.label.y - PAUSE_LABEL_SIZE.height / 2,
        ...PAUSE_LABEL_SIZE,
      };
      const hint: ButtonRect = {
        x: layout.hint.x - layout.hint.wrapWidth / 2,
        y: layout.hint.y,
        width: layout.hint.wrapWidth,
        height: hintHeight(layout.hint.wrapWidth),
      };
      const hud = hudLayout(width, height);
      const fixed = [
        label,
        hint,
        layout.buttons.options,
        layout.buttons.mute,
        layout.buttons.giveUp,
      ];

      it(`uses the ${arrangement} arrangement`, () => {
        expect(layout.arrangement).toBe(arrangement);
        expect(layout.rows).toHaveLength(12);
        expect(layout.fontSize).toBeGreaterThanOrEqual(12);
        expect(layout.more).toEqual([]);
      });

      it('keeps every row on screen and clear of the label, hint, buttons, pause button and timer', () => {
        for (const row of layout.rows) {
          if (row === null) throw new Error('a full build fits at this size');
          expect(inside(row, width, height)).toBe(true);
          for (const other of [...fixed, hud.pause, hud.timer]) {
            expect(overlaps(row, other)).toBe(false);
          }
        }
      });

      it('keeps rows apart', () => {
        for (let i = 0; i < layout.rows.length; i++) {
          for (let j = i + 1; j < layout.rows.length; j++) {
            expect(overlaps(layout.rows[i]!, layout.rows[j]!)).toBe(false);
          }
        }
      });

      it('keeps the label, hint and buttons on screen, apart and clear of the HUD', () => {
        for (let i = 0; i < fixed.length; i++) {
          expect(inside(fixed[i]!, width, height)).toBe(true);
          for (const other of [hud.pause, hud.timer, hud.level, hud.health, hud.xp]) {
            expect(overlaps(fixed[i]!, other)).toBe(false);
          }
          for (let j = i + 1; j < fixed.length; j++) {
            expect(overlaps(fixed[i]!, fixed[j]!)).toBe(false);
          }
        }
      });
    });
  }
});

describe("a full build lists every row around each hero's art on common phones (slice 4)", () => {
  for (const [width, height] of SIZES.slice(3)) {
    it(`lists all 12 rows at ${width}×${height} for every hero`, () => {
      for (const hero of HERO_KINDS) {
        const half = HERO_STATS[hero].half;
        const art = heroArtRect(width, height, half, VISUALS[`hero.${hero}`]);
        const layout = pauseLayout(
          width,
          height,
          hintHeight,
          6,
          6,
          heroScreenRect(width, height, half),
          art,
        );
        expect(layout.more, hero).toEqual([]);
        expect(
          layout.rows.every((row) => row !== null && !overlaps(row, art)),
          hero,
        ).toBe(true);
        for (const button of Object.values(layout.buttons))
          expect(overlaps(button, art), hero).toBe(false);
      }
    });
  }
});

describe('pause layout where a full build does not fit whole', () => {
  for (const [width, height, arrangement] of CUT_SIZES) {
    it(`uses the ${arrangement} arrangement at ${width}×${height} with a "+n more" row`, () => {
      const layout = pauseLayout(
        width,
        height,
        hintHeight,
        6,
        6,
        brick(width, height),
        brickArt(width, height),
      );
      expect(layout.arrangement).toBe(arrangement);
      expect(layout.fontSize).toBe(12);
      expect(layout.more.length).toBeGreaterThan(0);
    });
  }
});

describe('pause layout on every checked size with a full build', () => {
  const sizes = [
    ...[...SIZES, ...CUT_SIZES].map(([width, height]) => [width, height] as const),
    ...SMALL_SIZES,
  ];
  for (const [width, height] of sizes) {
    describe(`at ${width}×${height}`, () => {
      const layout = pauseLayout(
        width,
        height,
        hintHeight,
        6,
        6,
        brick(width, height),
        brickArt(width, height),
      );
      const shown = layout.rows.filter((row): row is ButtonRect => row !== null);
      const boxes = [...shown, ...layout.more.map((row) => row.rect)];
      const hud = hudLayout(width, height);
      const label: ButtonRect = {
        x: layout.label.x - PAUSE_LABEL_SIZE.width / 2,
        y: layout.label.y - PAUSE_LABEL_SIZE.height / 2,
        ...PAUSE_LABEL_SIZE,
      };
      const hint: ButtonRect = {
        x: layout.hint.x - layout.hint.wrapWidth / 2,
        y: layout.hint.y,
        width: layout.hint.wrapWidth,
        height: hintHeight(layout.hint.wrapWidth),
      };
      const fixed = [
        label,
        hint,
        layout.buttons.options,
        layout.buttons.mute,
        layout.buttons.giveUp,
      ];

      it('lists every item, as a row or counted in a "+n more" row', () => {
        expect(layout.rows).toHaveLength(12);
        expect(shown.length + layout.more.reduce((sum, row) => sum + row.count, 0)).toBe(12);
        expect(boxes.length).toBeGreaterThan(0);
        expect(layout.fontSize).toBeGreaterThanOrEqual(12);
      });

      it('keeps every row on screen, apart and clear of the label, hint, buttons and HUD', () => {
        for (let i = 0; i < boxes.length; i++) {
          expect(inside(boxes[i]!, width, height)).toBe(true);
          for (const other of [...fixed, hud.pause, hud.timer]) {
            expect(overlaps(boxes[i]!, other)).toBe(false);
          }
          for (let j = i + 1; j < boxes.length; j++) {
            expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
          }
        }
      });

      it('keeps the label, hint and buttons on screen and apart', () => {
        for (let i = 0; i < fixed.length; i++) {
          expect(inside(fixed[i]!, width, height)).toBe(true);
          for (let j = i + 1; j < fixed.length; j++) {
            expect(overlaps(fixed[i]!, fixed[j]!)).toBe(false);
          }
        }
      });

      it("keeps the buttons clear of the hero art, wide enough for their labels, in main's order", () => {
        const { options, mute, giveUp } = layout.buttons;
        for (const button of [options, mute, giveUp]) {
          expect(overlaps(button, brickArt(width, height))).toBe(false);
          expect(button.width).toBeGreaterThanOrEqual(112);
        }
        if (layout.arrangement === 'sideBySide') {
          expect(width).toBeGreaterThan(height);
          expect(giveUp.x).toBeGreaterThanOrEqual(width / 2);
        } else {
          const hintBottom = layout.hint.y + hintHeight(layout.hint.wrapWidth);
          const main = pauseButtons(width, height, hintBottom);
          // Main's rows, or the row crossing the art split around it (Options first).
          expect(options.y).toBeGreaterThanOrEqual(main.options.y);
          expect(options.x).toBeLessThan(mute.x + (mute.y > options.y ? width : 0));
        }
      });
    });
  }
});

/** The four Web QA sizes of spec 010 (FR-006, SC-004). */
const QA_SIZES = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [640, 280],
] as const;
/** Builds from the hero's own weapon alone to 6 weapons and 6 passives. */
const BUILDS = [
  [1, 0],
  [6, 6],
] as const;

/** The confirmation's texts: the heading about 290 px wide in 32 px bold, the hint about 250 px. */
const measure: GiveUpMeasure = {
  headingWidth: (fontSize) => Math.ceil((290 * fontSize) / 32),
  hintHeight: (wrapWidth) => Math.ceil(250 / wrapWidth) * 20,
};

/** No two boxes share area. */
function expectApart(boxes: readonly ButtonRect[]): void {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      expect(overlaps(boxes[i]!, boxes[j]!), `boxes ${i} and ${j} overlap`).toBe(false);
    }
  }
}

describe('pause screen and confirmation at the Web QA sizes (spec 010 FR-006, research.md R12)', () => {
  for (const [width, height] of QA_SIZES) {
    const hud = hudLayout(width, height);
    const hudBoxes = [hud.pause, hud.timer, hud.level, hud.health, hud.xp];
    for (const hero of HERO_KINDS) {
      const heroRect = heroScreenRect(width, height, HERO_STATS[hero].half);
      for (const [weapons, passives] of BUILDS) {
        it(`lays the pause screen out at ${width}×${height} for ${hero} with ${weapons} + ${passives}`, () => {
          const art = heroArtRect(width, height, HERO_STATS[hero].half, VISUALS[`hero.${hero}`]);
          const layout = pauseLayout(width, height, hintHeight, weapons, passives, heroRect, art);
          const label: ButtonRect = {
            x: layout.label.x - PAUSE_LABEL_SIZE.width / 2,
            y: layout.label.y - PAUSE_LABEL_SIZE.height / 2,
            ...PAUSE_LABEL_SIZE,
          };
          const hint: ButtonRect = {
            x: layout.hint.x - layout.hint.wrapWidth / 2,
            y: layout.hint.y,
            width: layout.hint.wrapWidth,
            height: hintHeight(layout.hint.wrapWidth),
          };
          const { options, mute, giveUp } = layout.buttons;
          const rows = [
            ...layout.rows.filter((row): row is ButtonRect => row !== null),
            ...layout.more.map((row) => row.rect),
          ];
          const boxes = [label, hint, options, mute, giveUp, ...rows];
          expect(rows.length).toBeGreaterThan(0);
          expect(layout.fontSize).toBeGreaterThanOrEqual(12);
          for (const box of boxes) {
            expect(inside(box, width, height)).toBe(true);
            for (const other of hudBoxes) expect(overlaps(box, other)).toBe(false);
          }
          expectApart(boxes);
          for (const button of [options, mute, giveUp]) {
            expect(button.width).toBeGreaterThanOrEqual(44);
            expect(button.height).toBeGreaterThanOrEqual(44);
          }
          expect(overlaps(hint, heroRect)).toBe(false);
        });

        it(`lays the confirmation out at ${width}×${height} for ${hero}`, () => {
          const layout = giveUpLayout(width, height, measure, heroRect);
          const headingWidth = measure.headingWidth(layout.heading.fontSize);
          const heading: ButtonRect = {
            x: layout.heading.x - headingWidth / 2,
            y: layout.heading.y - headingHeight(layout.heading.fontSize) / 2,
            width: headingWidth,
            height: headingHeight(layout.heading.fontSize),
          };
          const hint: ButtonRect = {
            x: layout.hint.x - layout.hint.wrapWidth / 2,
            y: layout.hint.y,
            width: layout.hint.wrapWidth,
            height: measure.hintHeight(layout.hint.wrapWidth),
          };
          const { giveUp, back } = layout.buttons;
          const boxes = [heading, hint, giveUp, back];
          for (const box of boxes) {
            expect(inside(box, width, height)).toBe(true);
            for (const other of hudBoxes) expect(overlaps(box, other)).toBe(false);
          }
          expectApart(boxes);
          for (const button of [giveUp, back]) {
            expect(button.width).toBeGreaterThanOrEqual(44);
            expect(button.height).toBeGreaterThanOrEqual(44);
          }
          expect(giveUp.x).toBeLessThan(back.x);
          expect(overlaps(heading, heroRect)).toBe(false);
          expect(overlaps(hint, heroRect)).toBe(false);
        });
      }
    }
  }

  it('moves the hint off the hero square at 640×280 with the starting build (#50)', () => {
    const layout = pauseLayout(640, 280, hintHeight, 1, 0, brick(640, 280), brickArt(640, 280));
    expect(layout.arrangement).toBe('sideBySide');
    expect(layout.hint.x + layout.hint.wrapWidth / 2).toBeLessThanOrEqual(320);
    expect(layout.buttons.giveUp).toEqual({ x: 392, y: 16, width: 160, height: 56 });
    // The lone weapon row is centred in the right half, at the largest size.
    expect(layout.fontSize).toBe(16);
    expect(layout.rows[0]).toEqual({ x: 344, y: 112, width: 256, height: 20 });
  });

  it('uses the left half for the confirmation at 640×280 and the centred frame elsewhere', () => {
    expect(giveUpLayout(640, 280, measure, brick(640, 280)).frame).toBe('side');
    for (const [width, height] of QA_SIZES.slice(0, 3)) {
      expect(giveUpLayout(width, height, measure, brick(width, height)).frame).toBe('centred');
    }
  });
});

describe('pause screen around the hero art (specs/013-pixel-art FR-005)', () => {
  for (const [width, height] of [...QA_SIZES]) {
    const hud = hudLayout(width, height);
    for (const hero of HERO_KINDS) {
      const half = HERO_STATS[hero].half;
      const heroRect = heroScreenRect(width, height, half);
      const art = heroArtRect(width, height, half, VISUALS[`hero.${hero}`]);
      for (const [weapons, passives] of BUILDS) {
        it(`keeps the ${hero} art clear at ${width}×${height} with ${weapons} + ${passives}`, () => {
          const layout = pauseLayout(width, height, hintHeight, weapons, passives, heroRect, art);
          const label: ButtonRect = {
            x: layout.label.x - PAUSE_LABEL_SIZE.width / 2,
            y: layout.label.y - PAUSE_LABEL_SIZE.height / 2,
            ...PAUSE_LABEL_SIZE,
          };
          const hint: ButtonRect = {
            x: layout.hint.x - layout.hint.wrapWidth / 2,
            y: layout.hint.y,
            width: layout.hint.wrapWidth,
            height: hintHeight(layout.hint.wrapWidth),
          };
          const { options, mute, giveUp } = layout.buttons;
          const rows = [
            ...layout.rows.filter((row): row is ButtonRect => row !== null),
            ...layout.more.map((row) => row.rect),
          ];
          const boxes = [label, hint, options, mute, giveUp, ...rows];
          expect(rows.length).toBeGreaterThan(0);
          expect(layout.fontSize).toBeGreaterThanOrEqual(12);
          for (const box of boxes) {
            expect(inside(box, width, height)).toBe(true);
            for (const other of [hud.pause, hud.timer, hud.level, hud.health, hud.xp]) {
              expect(overlaps(box, other)).toBe(false);
            }
          }
          expectApart(boxes);
          for (const box of boxes) expect(overlaps(box, art), JSON.stringify(box)).toBe(false);
        });
      }
    }
  }

  for (const [width, height] of [...QA_SIZES]) {
    it(`keeps the confirmation clear of every hero's art at ${width}×${height}`, () => {
      for (const hero of HERO_KINDS) {
        const half = HERO_STATS[hero].half;
        const art = heroArtRect(width, height, half, VISUALS[`hero.${hero}`]);
        const square = heroScreenRect(width, height, half);
        const layout = giveUpLayout(width, height, measure, square, art);
        for (const button of [layout.buttons.giveUp, layout.buttons.back]) {
          expect(overlaps(button, art), `${hero} ${JSON.stringify(button)}`).toBe(false);
        }
      }
    });
  }

  it('leaves the layout as spec 010 sets it when no art is given', () => {
    const layout = pauseLayout(1280, 720, hintHeight, 6, 6, brick(1280, 720));
    expect(layout).toEqual(pauseLayout(1280, 720, hintHeight, 6, 6, brick(1280, 720), null));
  });
});

describe("pause rows name each weapon's partner (specs/018-fusions US2, SC-005)", () => {
  const build = (
    weapons: { item: SlotWeapon; level: number }[],
    passives: { item: PassiveKind; level: number }[],
  ) => ({ weapons, passives });

  it("highlights Bolt's Tight Spring when held and not Pulse's Thick Plating", () => {
    const rows = pauseRows(
      build(
        [
          { item: 'bolt', level: 6 },
          { item: 'pulse', level: 2 },
        ],
        [{ item: 'tightSpring', level: 1 }],
      ),
    );
    expect(rows).toEqual([
      { item: 'bolt', partner: 'tightSpring', partnerHeld: true },
      { item: 'pulse', partner: 'thickPlating', partnerHeld: false },
      { item: 'tightSpring', partner: null, partnerHeld: false },
    ]);
  });

  it("gives a fused form its base weapon's partner and shows MAX on its row", () => {
    const rows = pauseRows(
      build([{ item: 'rivetstorm', level: 1 }], [{ item: 'tightSpring', level: 5 }]),
    );
    expect(rows[0]).toEqual({ item: 'rivetstorm', partner: 'tightSpring', partnerHeld: true });
    expect(buildRow(rows[0]!.item, 1, rows[0]!.partner)).toEqual({
      item: 'Rivetstorm  MAX',
      partner: ' · Tight Spring',
    });
  });

  it('fits a build of 6 weapons and 6 passives at the Web QA sizes, "+n more" allowed', () => {
    for (const [width, height] of QA_SIZES) {
      const layout = pauseLayout(
        width,
        height,
        hintHeight,
        6,
        6,
        brick(width, height),
        brickArt(width, height),
      );
      const shown = layout.rows.filter((row): row is ButtonRect => row !== null);
      const boxes = [...shown, ...layout.more.map((row) => row.rect)];
      expect(shown.length + layout.more.reduce((sum, row) => sum + row.count, 0)).toBe(12);
      expect(layout.fontSize).toBeGreaterThanOrEqual(12);
      for (const box of boxes) expect(inside(box, width, height)).toBe(true);
      expectApart(boxes);
    }
  });
});

describe.each([
  ['rejoining screen', 'specs/022-coop-revive-four T039', COOP_LINES.rejoining(60)],
  [
    'waiting screen',
    'specs/031-coop-wait-reconnect FR-005',
    COOP_LINES.waitingForGone({ players: 4, open: false }, [1, 2, 3], 60),
  ],
])('%s at the Web QA sizes (%s)', (_screen, _spec, heading) => {
  /** About 0.6 of the font size per character of the longest heading, as the game font draws it. */
  const panelMeasure: GiveUpMeasure = {
    headingWidth: (fontSize) => Math.ceil(heading.length * 0.6 * fontSize),
    hintHeight: (wrapWidth) => Math.ceil((COOP_TEXT.rejoiningHint.length * 9) / wrapWidth) * 20,
  };
  for (const [width, height] of QA_SIZES) {
    it(`fits "${heading}" and Leave at ${width}×${height}`, () => {
      const heroRect = heroScreenRect(width, height, HERO_STATS.brick.half);
      const layout = giveUpLayout(width, height, panelMeasure, heroRect);
      const headingWidth = panelMeasure.headingWidth(layout.heading.fontSize);
      const box: ButtonRect = {
        x: layout.heading.x - headingWidth / 2,
        y: layout.heading.y - headingHeight(layout.heading.fontSize) / 2,
        width: headingWidth,
        height: headingHeight(layout.heading.fontSize),
      };
      expect(inside(box, width, height)).toBe(true);
      expect(overlaps(box, heroRect)).toBe(false);
      expect(inside(layout.buttons.giveUp, width, height)).toBe(true);
      expect(overlaps(box, layout.buttons.giveUp)).toBe(false);
    });
  }
});
