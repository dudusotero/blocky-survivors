/** A button or area of a menu, in CSS pixels with a top-left origin. */
export interface ButtonRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Space kept free around menus, in CSS pixels. */
export const MENU_MARGIN = 16;
/** Height of every menu button: large enough for a thumb. */
export const MENU_BUTTON_HEIGHT = 56;
/** Widest the Options column gets. */
const COLUMN_MAX_WIDTH = 420;
/** Widest the Options column gets when Mute and Reduce effects share a row (short landscape). */
const PAIRED_COLUMN_MAX_WIDTH = 560;
/** Width of the Volume label at the left of its row. */
const VOLUME_LABEL_WIDTH = 96;
/** Gap between the parts of the volume row. */
const ROW_INNER_GAP = 8;
/** Title size and the height of its line, gap under it and between rows; tighter on short screens. */
const REGULAR = { titleSize: 32, titleHeight: 48, titleGap: 24, rowGap: 16 } as const;
const COMPACT = { titleSize: 24, titleHeight: 32, titleGap: 8, rowGap: 8 } as const;
/** Width of a pause-screen button and of the select's Options button. */
const PAUSE_BUTTON_WIDTH = 160;
const SELECT_BUTTON_WIDTH = 140;
/** Narrowest pause-screen button that still holds "Sound: Off" in 20 px bold. */
const PAUSE_BUTTON_MIN_WIDTH = 112;
/** Gap between the hint above and the buttons, and between two buttons. */
const BUTTON_GAP = 16;

/** Where each part of the Options screen goes. */
export interface OptionsLayout {
  /** Centre of the title and its font size. */
  readonly title: { readonly x: number; readonly y: number; readonly size: number };
  readonly volume: {
    readonly label: ButtonRect;
    readonly minus: ButtonRect;
    readonly bar: ButtonRect;
    readonly plus: ButtonRect;
  };
  readonly mute: ButtonRect;
  readonly reduceEffects: ButtonRect;
  readonly back: ButtonRect;
}

/**
 * Lays out the Options screen on a `width` × `height` screen: the title, then four rows (Volume
 * with its − button, bar and + button; Mute; Reduce effects; Back), each `MENU_BUTTON_HEIGHT` tall,
 * in a centred column `min(420, width − 32)` wide and centred vertically. When the regular spacing
 * does not fit, the title gets smaller and the gaps tighter; when even that does not fit (a 280 px
 * tall screen), Mute and Reduce effects share one row in a column up to `min(560, width − 32)` wide
 * (specs/017-power-glow research.md R14). The keyboard order stays Volume, Mute, Reduce effects,
 * Back.
 */
export function optionsLayout(width: number, height: number): OptionsLayout {
  const free = height - 2 * MENU_MARGIN;
  const totalOf = (s: typeof REGULAR | typeof COMPACT, rows: number): number =>
    s.titleHeight + s.titleGap + rows * MENU_BUTTON_HEIGHT + (rows - 1) * s.rowGap;
  const paired = totalOf(COMPACT, 4) > free;
  const rows = paired ? 3 : 4;
  const spacing = !paired && totalOf(REGULAR, 4) <= free ? REGULAR : COMPACT;
  const columnWidth = Math.min(
    paired ? PAIRED_COLUMN_MAX_WIDTH : COLUMN_MAX_WIDTH,
    width - 2 * MENU_MARGIN,
  );
  const left = Math.round((width - columnWidth) / 2);
  const top = Math.max(MENU_MARGIN, Math.round((height - totalOf(spacing, rows)) / 2));
  const rowY = (i: number): number =>
    top + spacing.titleHeight + spacing.titleGap + i * (MENU_BUTTON_HEIGHT + spacing.rowGap);
  const row = (i: number): ButtonRect => ({
    x: left,
    y: rowY(i),
    width: columnWidth,
    height: MENU_BUTTON_HEIGHT,
  });
  const half = Math.floor((columnWidth - ROW_INNER_GAP) / 2);

  const y = rowY(0);
  const square = (x: number): ButtonRect => ({
    x,
    y,
    width: MENU_BUTTON_HEIGHT,
    height: MENU_BUTTON_HEIGHT,
  });
  const minusX = left + VOLUME_LABEL_WIDTH + ROW_INNER_GAP;
  const plusX = left + columnWidth - MENU_BUTTON_HEIGHT;
  const barX = minusX + MENU_BUTTON_HEIGHT + ROW_INNER_GAP;
  return {
    title: {
      x: Math.round(width / 2),
      y: top + spacing.titleHeight / 2,
      size: spacing.titleSize,
    },
    volume: {
      label: { x: left, y, width: VOLUME_LABEL_WIDTH, height: MENU_BUTTON_HEIGHT },
      minus: square(minusX),
      bar: { x: barX, y, width: plusX - ROW_INNER_GAP - barX, height: MENU_BUTTON_HEIGHT },
      plus: square(plusX),
    },
    mute: paired ? { ...row(1), width: half } : row(1),
    reduceEffects: paired ? { ...row(1), x: left + columnWidth - half, width: half } : row(2),
    back: row(paired ? 2 : 3),
  };
}

/** The pause screen's three buttons (specs/010-give-up research.md R5). */
export interface PauseButtons {
  readonly options: ButtonRect;
  readonly mute: ButtonRect;
  readonly giveUp: ButtonRect;
}

/**
 * The pause screen's Options, quick-mute and Give up buttons, `BUTTON_GAP` under `top` (the bottom
 * of the pause hint): the three side by side and centred when they fit across the screen (160 px
 * wide, narrower down to 112 px); else Options and Mute side by side (or stacked when even two do
 * not fit) with Give up centred on the next row, last and away from Options. Kept above the bottom
 * margin when the screen is short.
 */
export function pauseButtons(width: number, height: number, top: number): PauseButtons {
  const free = width - 2 * MENU_MARGIN;
  const row = (count: number, each: number) => count * each + (count - 1) * BUTTON_GAP;
  // As many across as fit at the narrowest width that still holds "Sound: Off".
  const across =
    row(3, PAUSE_BUTTON_MIN_WIDTH) <= free ? 3 : row(2, PAUSE_BUTTON_MIN_WIDTH) <= free ? 2 : 1;
  const buttonWidth = Math.min(
    PAUSE_BUTTON_WIDTH,
    Math.floor((free - (across - 1) * BUTTON_GAP) / across),
  );
  const rows = Math.ceil(3 / across);
  const total = rows * MENU_BUTTON_HEIGHT + (rows - 1) * BUTTON_GAP;
  const y = Math.max(MENU_MARGIN, Math.min(top + BUTTON_GAP, height - MENU_MARGIN - total));
  const at = (x: number, line: number): ButtonRect => ({
    x,
    y: y + line * (MENU_BUTTON_HEIGHT + BUTTON_GAP),
    width: buttonWidth,
    height: MENU_BUTTON_HEIGHT,
  });
  const centred = Math.round((width - buttonWidth) / 2);
  if (across === 3) {
    const x = Math.round((width - row(3, buttonWidth)) / 2);
    return {
      options: at(x, 0),
      mute: at(x + buttonWidth + BUTTON_GAP, 0),
      giveUp: at(x + 2 * (buttonWidth + BUTTON_GAP), 0),
    };
  }
  if (across === 2) {
    const x = Math.round((width - row(2, buttonWidth)) / 2);
    return { options: at(x, 0), mute: at(x + buttonWidth + BUTTON_GAP, 0), giveUp: at(centred, 1) };
  }
  return { options: at(centred, 0), mute: at(centred, 1), giveUp: at(centred, 2) };
}

/**
 * The character select's Options button: centred `BUTTON_GAP` under `top` (the bottom of the select
 * hint) when it fits above the bottom margin, else in the top-right corner, where the game keeps
 * its pause button (a phone in landscape has no room under the hero cards).
 */
export function selectOptionsButton(width: number, height: number, top: number): ButtonRect {
  const buttonWidth = Math.min(SELECT_BUTTON_WIDTH, width - 2 * MENU_MARGIN);
  const y = top + BUTTON_GAP;
  if (y + MENU_BUTTON_HEIGHT <= height - MENU_MARGIN) {
    return {
      x: Math.round((width - buttonWidth) / 2),
      y,
      width: buttonWidth,
      height: MENU_BUTTON_HEIGHT,
    };
  }
  return {
    x: width - MENU_MARGIN - buttonWidth,
    y: MENU_MARGIN,
    width: buttonWidth,
    height: MENU_BUTTON_HEIGHT,
  };
}

/**
 * The horizontal span the select's title may use, given its Options button: the whole width inside
 * the margins, or, when the button sits in the top-right corner, the width left of it, so the
 * title is centred there and never runs under the button (a short phone in portrait).
 */
export function selectTitleSpan(
  width: number,
  button: ButtonRect,
): { readonly left: number; readonly right: number } {
  if (button.y > MENU_MARGIN) return { left: MENU_MARGIN, right: width - MENU_MARGIN };
  return { left: MENU_MARGIN, right: button.x - MENU_MARGIN };
}

/** Whether (x, y) lies inside `rect`. */
export function rectContains(rect: ButtonRect, x: number, y: number): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}
