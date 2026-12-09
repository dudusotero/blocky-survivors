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
  readonly back: ButtonRect;
}

/**
 * Lays out the Options screen on a `width` × `height` screen: the title, then three rows (Volume
 * with its − button, bar and + button; Mute; Back), each `MENU_BUTTON_HEIGHT` tall, in a centred
 * column `min(420, width − 32)` wide and centred vertically. When the regular spacing does not fit,
 * the title gets smaller and the gaps tighter, so a 280 px tall screen still shows everything.
 */
export function optionsLayout(width: number, height: number): OptionsLayout {
  const columnWidth = Math.min(COLUMN_MAX_WIDTH, width - 2 * MENU_MARGIN);
  const left = Math.round((width - columnWidth) / 2);
  const totalOf = (s: typeof REGULAR | typeof COMPACT): number =>
    s.titleHeight + s.titleGap + 3 * MENU_BUTTON_HEIGHT + 2 * s.rowGap;
  const spacing = totalOf(REGULAR) <= height - 2 * MENU_MARGIN ? REGULAR : COMPACT;
  const top = Math.max(MENU_MARGIN, Math.round((height - totalOf(spacing)) / 2));
  const rowY = (i: number): number =>
    top + spacing.titleHeight + spacing.titleGap + i * (MENU_BUTTON_HEIGHT + spacing.rowGap);
  const row = (i: number): ButtonRect => ({
    x: left,
    y: rowY(i),
    width: columnWidth,
    height: MENU_BUTTON_HEIGHT,
  });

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
    mute: row(1),
    back: row(2),
  };
}

/**
 * The pause screen's Options and quick-mute buttons, `BUTTON_GAP` under `top` (the bottom of the
 * pause hint): side by side and centred when both fit across the screen, else stacked. Kept above
 * the bottom margin when the screen is short.
 */
export function pauseButtons(
  width: number,
  height: number,
  top: number,
): { options: ButtonRect; mute: ButtonRect } {
  const free = width - 2 * MENU_MARGIN;
  const sideBySide = 2 * PAUSE_BUTTON_WIDTH + BUTTON_GAP <= free;
  const total = sideBySide ? MENU_BUTTON_HEIGHT : 2 * MENU_BUTTON_HEIGHT + BUTTON_GAP;
  const y = Math.max(MENU_MARGIN, Math.min(top + BUTTON_GAP, height - MENU_MARGIN - total));
  const buttonWidth = Math.min(PAUSE_BUTTON_WIDTH, free);
  if (sideBySide) {
    const x = Math.round((width - (2 * buttonWidth + BUTTON_GAP)) / 2);
    return {
      options: { x, y, width: buttonWidth, height: MENU_BUTTON_HEIGHT },
      mute: { x: x + buttonWidth + BUTTON_GAP, y, width: buttonWidth, height: MENU_BUTTON_HEIGHT },
    };
  }
  const x = Math.round((width - buttonWidth) / 2);
  return {
    options: { x, y, width: buttonWidth, height: MENU_BUTTON_HEIGHT },
    mute: {
      x,
      y: y + MENU_BUTTON_HEIGHT + BUTTON_GAP,
      width: buttonWidth,
      height: MENU_BUTTON_HEIGHT,
    },
  };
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
