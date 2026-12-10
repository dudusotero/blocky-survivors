import { describe, expect, it } from 'vitest';
import { offerCards } from '../../src/ui/offerLayout';
import {
  MENU_BUTTON_HEIGHT,
  MENU_MARGIN,
  optionsLayout,
  pauseButtons,
  selectOptionsButton,
  selectTitleSpan,
  type ButtonRect,
} from '../../src/ui/optionsLayout';

const SIZES = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [640, 280],
] as const;

/** Height of one line of a 16 px hint, and how many lines the pause and select hints take. */
const HINT_LINE = 20;
const hintLines = (width: number): number => (width < 600 ? 2 : 1);

function inside(box: ButtonRect, width: number, height: number): void {
  expect(box.x).toBeGreaterThanOrEqual(MENU_MARGIN);
  expect(box.y).toBeGreaterThanOrEqual(MENU_MARGIN);
  expect(box.x + box.width).toBeLessThanOrEqual(width - MENU_MARGIN);
  expect(box.y + box.height).toBeLessThanOrEqual(height - MENU_MARGIN);
}

function apart(boxes: readonly ButtonRect[]): void {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const separate =
        a.x + a.width <= b.x ||
        b.x + b.width <= a.x ||
        a.y + a.height <= b.y ||
        b.y + b.height <= a.y;
      expect(separate, `boxes ${i} and ${j} overlap`).toBe(true);
    }
  }
}

describe('optionsLayout (research.md R10, SC-003; specs/017-power-glow research.md R14)', () => {
  it.each([...SIZES, [375, 548]] as const)(
    'fits the title and every row inside a %i×%i screen',
    (width, height) => {
      const layout = optionsLayout(width, height);
      const titleBox: ButtonRect = {
        x: MENU_MARGIN,
        y: layout.title.y - layout.title.size / 2 - 4,
        width: width - 2 * MENU_MARGIN,
        height: layout.title.size + 8,
      };
      const { label, minus, bar, plus } = layout.volume;
      const boxes = [
        titleBox,
        label,
        minus,
        bar,
        plus,
        layout.mute,
        layout.reduceEffects,
        layout.back,
      ];
      for (const box of boxes) inside(box, width, height);
      apart(boxes);
      for (const button of [minus, plus, layout.mute, layout.reduceEffects, layout.back]) {
        expect(button.height).toBe(MENU_BUTTON_HEIGHT);
        expect(button.width).toBeGreaterThanOrEqual(MENU_BUTTON_HEIGHT);
      }
      expect(bar.width).toBeGreaterThanOrEqual(60);
    },
  );

  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
    [375, 548],
  ] as const)('stacks Mute, Reduce effects and Back in that order at %i×%i', (width, height) => {
    const { mute, reduceEffects, back } = optionsLayout(width, height);
    expect(reduceEffects.x).toBe(mute.x);
    expect(reduceEffects.width).toBe(mute.width);
    expect(reduceEffects.y).toBeGreaterThan(mute.y);
    expect(back.y).toBeGreaterThan(reduceEffects.y);
  });

  it('pairs Mute and Reduce effects in one row at 640×280, wide enough for their labels', () => {
    const { mute, reduceEffects, back } = optionsLayout(640, 280);
    expect(reduceEffects.y).toBe(mute.y);
    expect(mute.x).toBeLessThan(reduceEffects.x);
    expect(reduceEffects.width).toBe(mute.width);
    // "Reduce effects: Off" in 20 px bold is about 200 px wide.
    expect(mute.width).toBeGreaterThanOrEqual(240);
    expect(back.y).toBeGreaterThan(mute.y);
  });
});

describe('pauseButtons (research.md R11; specs/010-give-up research.md R5)', () => {
  it.each(SIZES)(
    'puts Options, the quick mute and Give up under the pause hint at %i×%i',
    (width, height) => {
      // GameScene: the "Paused" label at max(104, 25 % of the height), the hint 28 px below it.
      const pausedY = Math.max(MENU_MARGIN + 56 + 32, height * 0.25);
      const hintBottom = pausedY + 28 + hintLines(width) * HINT_LINE;
      const { options, mute, giveUp } = pauseButtons(width, height, hintBottom);
      for (const box of [options, mute, giveUp]) {
        inside(box, width, height);
        expect(box.y).toBeGreaterThanOrEqual(hintBottom);
        expect(box.height).toBeGreaterThanOrEqual(MENU_BUTTON_HEIGHT);
        expect(box.width).toBeGreaterThanOrEqual(MENU_BUTTON_HEIGHT);
      }
      // Clear of the game's pause button in the top-right corner.
      const corner: ButtonRect = {
        x: width - MENU_MARGIN - 56,
        y: MENU_MARGIN,
        width: 56,
        height: 56,
      };
      apart([options, mute, giveUp, corner]);
    },
  );

  it.each([
    [1280, 720],
    [844, 390],
  ] as const)('puts the three buttons in one row, Give up last, at %i×%i', (width, height) => {
    const { options, mute, giveUp } = pauseButtons(width, height, 152);
    expect(mute.y).toBe(options.y);
    expect(giveUp.y).toBe(options.y);
    expect(options.x).toBeLessThan(mute.x);
    expect(mute.x).toBeLessThan(giveUp.x);
  });

  it('puts Give up centred on a second row at 390×844', () => {
    const { options, mute, giveUp } = pauseButtons(390, 844, 299);
    expect(mute.y).toBe(options.y);
    expect(giveUp.y).toBe(options.y + MENU_BUTTON_HEIGHT + 16);
    expect(giveUp.x + giveUp.width / 2).toBe(195);
  });
});

describe('selectOptionsButton (research.md R11)', () => {
  it.each(SIZES)(
    'keeps the Options button clear of the hero cards and the hint at %i×%i',
    (width, height) => {
      const cards = offerCards(width, height, 3);
      const last = cards[cards.length - 1]!;
      const hint: ButtonRect = {
        x: MENU_MARGIN,
        y: last.y + last.height + 16,
        width: width - 2 * MENU_MARGIN,
        height: hintLines(width) * HINT_LINE,
      };
      const button = selectOptionsButton(width, height, hint.y + hint.height);
      inside(button, width, height);
      expect(button.height).toBeGreaterThanOrEqual(MENU_BUTTON_HEIGHT);
      apart([...cards, hint, button]);
    },
  );

  it.each([...SIZES, [375, 548]] as const)(
    'keeps the title clear of the Options button at %i×%i',
    (width, height) => {
      const cards = offerCards(width, height, 3);
      const first = cards[0]!;
      const last = cards[cards.length - 1]!;
      const hintBottom = last.y + last.height + 16 + hintLines(width) * HINT_LINE;
      const button = selectOptionsButton(width, height, hintBottom);
      const span = selectTitleSpan(width, button);
      // TitleScene: the title's bottom 16 px above the first card, at most 48 px tall, centred in
      // the span and shrunk to its width.
      const titleBottom = first.y - 16;
      const title: ButtonRect = {
        x: span.left,
        y: Math.max(MENU_MARGIN, titleBottom - 48),
        width: span.right - span.left,
        height: titleBottom - Math.max(MENU_MARGIN, titleBottom - 48),
      };
      inside(title, width, height);
      apart([title, button]);
      // Room for "Blocky Survivors" at about 20 px bold or more.
      expect(span.right - span.left).toBeGreaterThanOrEqual(160);
    },
  );

  it('sits under the hint when there is room', () => {
    const button = selectOptionsButton(1280, 720, 466);
    expect(button.y).toBe(482);
    expect(button.x + button.width / 2).toBe(640);
  });
});
