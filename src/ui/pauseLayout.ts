import { partnerOf } from '../core/fusions';
import type { Build, ItemKind, PassiveKind } from '../core/types';
import { HUD_MARGIN, LEVEL_BOTTOM, THUMB } from './hudLayout';
import {
  MENU_BUTTON_HEIGHT,
  pauseButtons,
  type ButtonRect,
  type PauseButtons,
} from './optionsLayout';

/** The Paused label (32 px bold) is drawn centred on its point; this is the room it takes. */
export const PAUSE_LABEL_SIZE = { width: 120, height: 40 } as const;
/** Gap from the label's centre to the top of the hint. */
const HINT_OFFSET = 28;
/** Gap between the buttons and the list, and between the list's two columns. */
const LIST_GAP = 16;
const BUTTON_GAP = 16;
/** Bottom of the run timer under the pause button (`hudLayout`). */
const TIMER_BOTTOM = HUD_MARGIN + THUMB + 8 + 24;

/**
 * List text sizes, largest first: font size, row pitch and the column width that holds the longest
 * weapon row with its partner (specs/018-fusions research.md R15). Measured with canvas
 * `measureText` in Chromium on Windows in the game's bold system font (Segoe UI): the longest of
 * every weapon at "Lv 7" with its partner, "Stamper  Lv 7 · Sturdy Frame", is 216, 189 and 162 px
 * at 16, 14 and 12 px; the widths keep the same headroom over it (about 15%, for wider phone
 * fonts) as spec 009's widths kept over "Thick Plating  MAX" (144, 126 and 108 px), and also hold
 * the longest fused row, "Quakeblock  MAX · Sturdy Frame" (249, 218 and 187 px). A row drawn wider
 * than its column shrinks to fit it (GameScene). Passive rows carry no partner, so the passive
 * column of the two-column arrangements keeps spec 009's widths (`passiveWidth`), and a 6 + 6 build
 * still lists every row on common landscape and small portrait phones (slice 2 review).
 */
const LIST_SIZES = [
  { fontSize: 16, rowHeight: 20, columnWidth: 256, passiveWidth: 170 },
  { fontSize: 14, rowHeight: 18, columnWidth: 220, passiveWidth: 144 },
  { fontSize: 12, rowHeight: 15, columnWidth: 188, passiveWidth: 124 },
] as const;
/** Narrowest Options or Mute button that still holds "Sound: Off" in 20 px bold (side by side). */
const SIDE_BUTTON_MIN_WIDTH = 112;
/** Width of the Give up button top right in the side-by-side frame, and of the confirmation's buttons. */
const GIVE_UP_BUTTON_WIDTH = 160;
/**
 * The confirmation's heading: 32 px bold, or 24 px when 32 px is wider than its frame; the longer
 * rejoining heading ("Connection lost. Rejoining… 60", specs/022-coop-revive-four) steps down to
 * 20, 18 or 16 px on a narrow frame.
 */
const HEADING_SIZES = [32, 24, 20, 18, 16] as const;

/**
 * One row of the build list (specs/018-fusions data-model.md "Pause rows"): the item, its fusion
 * partner (null for a passive) and whether that partner is in the build.
 */
export interface PauseRow {
  readonly item: ItemKind;
  readonly partner: PassiveKind | null;
  readonly partnerHeld: boolean;
}

/** The build list's rows in drawing order, weapons then passives, each with its partner. */
export function pauseRows(build: {
  readonly weapons: readonly Pick<Build['weapons'][number], 'item'>[];
  readonly passives: readonly Pick<Build['passives'][number], 'item'>[];
}): PauseRow[] {
  return [...build.weapons, ...build.passives].map(({ item }) => {
    const partner = partnerOf(item);
    const partnerHeld = partner !== null && build.passives.some((entry) => entry.item === partner);
    return { item, partner, partnerHeld };
  });
}

/** Whether two rectangles share any area. */
export function rectsOverlap(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Which of research.md R12's arrangements the pause screen uses. */
export type PauseArrangement = 'oneColumn' | 'twoColumns' | 'sideBySide';

/** A final "+n more" row standing in for the `count` items of a column that do not fit. */
export interface PauseMoreRow {
  readonly rect: ButtonRect;
  readonly count: number;
}

export interface PauseLayout {
  readonly arrangement: PauseArrangement;
  /** Centre of the Paused label. */
  readonly label: { readonly x: number; readonly y: number };
  /** Top centre of the hint and the width it wraps to. */
  readonly hint: { readonly x: number; readonly y: number; readonly wrapWidth: number };
  readonly buttons: PauseButtons;
  readonly fontSize: number;
  /**
   * One entry per build item, weapons first then passives, in the order given: the row's box (text
   * starts top left), or null when the item does not fit and a "+n more" row counts it instead.
   */
  readonly rows: readonly (ButtonRect | null)[];
  /** At most one "+n more" row per column, empty when the whole build fits. */
  readonly more: readonly PauseMoreRow[];
}

/**
 * The paused screen (research.md R12): the Paused label, the hint, the Options and Mute buttons and
 * the build list ("Name  Lv n" or "Name  MAX"). For each list size, largest first, it takes the
 * first arrangement that fits the whole build: one column under the buttons; two columns under
 * them, weapons left and passives right; or, on a landscape screen, side by side, label, hint and
 * buttons in the left half and the two columns in the right half under the run timer. When none
 * fits, the buttons stay where `pauseButtons` puts them and the list, in the smallest size, keeps
 * the rows that fit under them and ends each overflowing column with a "+n more" row. Every box it
 * returns is on screen. `hintHeight(wrapWidth)` is the hint's height when wrapped to that width.
 *
 * The centred arrangements are taken only when the hint is clear of `hero`, the hero square on
 * screen; otherwise the side-by-side frame is used, also when the list has to be cut, so the hint
 * never covers the hero (specs/010-give-up research.md R5, #50). In the side-by-side frame the
 * Give up button sits top right, left of the pause button.
 *
 * `art`, when given, is the box the hero's art takes on screen (taller than its square): the
 * buttons and the list keep clear of it, going under it in the centred frame and leaving it room
 * in the side-by-side frame, so the hero idling at the centre stays in sight (specs/013-pixel-art
 * FR-005). Where that costs what the layout without the art (`art = null`) keeps, the hint off the
 * hero square or list rows, the art yields one step at a time (specs/037-pause-small-screens
 * research.md R1): first the left half reaches into it, then the centred buttons stay over it; the
 * list rows always keep clear of it.
 */
export function pauseLayout(
  width: number,
  height: number,
  hintHeight: (wrapWidth: number) => number,
  weapons: number,
  passives: number,
  hero: ButtonRect,
  art: ButtonRect | null = null,
): PauseLayout {
  const arrange = (mode: ArtMode, box: ButtonRect | null = art): PauseLayout =>
    arrangePause(width, height, hintHeight, weapons, passives, hero, box, mode);
  const main = arrange('clear');
  if (art === null) return main;
  // The layout without the art (specs/037-pause-small-screens): what each fallback must keep.
  const free = arrange('clear', null);
  const hintClear = (layout: PauseLayout): boolean =>
    !rectsOverlap(
      {
        x: layout.hint.x - layout.hint.wrapWidth / 2,
        y: layout.hint.y,
        width: layout.hint.wrapWidth,
        height: hintHeight(layout.hint.wrapWidth),
      },
      hero,
    );
  const shown = (layout: PauseLayout): number => layout.rows.filter((row) => row !== null).length;
  const listBoxes = (layout: PauseLayout): ButtonRect[] => [
    ...layout.rows.filter((row): row is ButtonRect => row !== null),
    ...layout.more.map((row) => row.rect),
  ];
  const freeClear = [...Object.values(free.buttons), ...listBoxes(free)].every(
    (box) => !rectsOverlap(box, art),
  );
  const keeps = (layout: PauseLayout): boolean =>
    (hintClear(layout) || !hintClear(free)) &&
    shown(layout) >= (freeClear || shown(free) === weapons + passives ? shown(free) : 0) &&
    listBoxes(layout).every((box) => !rectsOverlap(box, art));
  if (keeps(main)) return main;
  const reach = arrange('reach');
  if (keeps(reach)) return reach;
  const cross = arrange('cross');
  return keeps(cross) ? cross : reach;
}

/**
 * How a layout treats the hero's art (specs/037-pause-small-screens data-model.md): `clear` keeps
 * the left half of the side-by-side frame, the buttons and the list clear of it (specs/013-pixel-art
 * FR-005, main's layout); `reach` lets the left half reach into it as far as its buttons need and
 * sets the list under the art only where the rows actually drawn would cross it; `cross` also leaves
 * the centred buttons where the layout without the art puts them, over the art.
 */
type ArtMode = 'clear' | 'reach' | 'cross';

function arrangePause(
  width: number,
  height: number,
  hintHeight: (wrapWidth: number) => number,
  weapons: number,
  passives: number,
  hero: ButtonRect,
  art: ButtonRect | null,
  mode: ArtMode,
): PauseLayout {
  const bottom = height - HUD_MARGIN;
  const labelY = Math.max(HUD_MARGIN + THUMB + 32, height * 0.25);
  const hintY = labelY + HINT_OFFSET;
  const wrapWidth = Math.max(1, width - 2 * HUD_MARGIN);
  const centredHint = hintY + hintHeight(wrapWidth);
  const overArt = (box: ButtonRect): boolean => art !== null && rectsOverlap(box, art);
  let buttons = pauseButtons(width, height, centredHint);
  if (mode !== 'cross' && art !== null && Object.values(buttons).some(overArt)) {
    buttons =
      flankArt(buttons, art, width) ?? pauseButtons(width, height, Math.ceil(art.y + art.height));
  }
  const listTop =
    Math.max(...Object.values(buttons).map((b: ButtonRect) => b.y + b.height)) + LIST_GAP;
  /** Top of a list block `x`, `blockWidth` × `blockHeight` from `top`: moved under the art if it would cross it. */
  const clearTop = (x: number, top: number, blockWidth: number, blockHeight: number): number =>
    overArt({ x, y: top, width: blockWidth, height: blockHeight })
      ? Math.max(top, Math.ceil(art!.y + art!.height) + LIST_GAP)
      : top;
  const hintBox = {
    x: (width - wrapWidth) / 2,
    y: hintY,
    width: wrapWidth,
    height: centredHint - hintY,
  };
  const centredClear =
    !rectsOverlap(hintBox, hero) && (mode === 'cross' || !Object.values(buttons).some(overArt));
  const centred = {
    label: { x: width / 2, y: labelY },
    hint: { x: width / 2, y: hintY, wrapWidth },
    buttons,
  };
  const side = sideBySide(width, height, hintHeight, art, mode !== 'clear');

  for (const size of LIST_SIZES) {
    const oneColumn = (weapons + passives) * size.rowHeight;
    if (centredClear && size.columnWidth <= wrapWidth) {
      const x = Math.round((width - size.columnWidth) / 2);
      const top = clearTop(x, listTop, size.columnWidth, oneColumn);
      if (top + oneColumn <= bottom) {
        return {
          arrangement: 'oneColumn',
          ...centred,
          fontSize: size.fontSize,
          rows: column(x, top, size, weapons + passives),
          more: [],
        };
      }
    }
    const twoColumns = Math.max(weapons, passives) * size.rowHeight;
    const pairWidth = pairOf(size);
    if (centredClear && pairWidth <= wrapWidth) {
      const x = Math.round((width - pairWidth) / 2);
      const top = clearTop(x, listTop, pairWidth, twoColumns);
      if (top + twoColumns <= bottom) {
        return {
          arrangement: 'twoColumns',
          ...centred,
          fontSize: size.fontSize,
          rows: pair(x, top, size, weapons, passives),
          more: [],
        };
      }
    }
    // With no passive yet the right half holds one column, centred there.
    const sideWidth = passives === 0 ? size.columnWidth : pairWidth;
    if (side !== null && sideWidth <= side.rightWidth) {
      const listX = side.half + Math.floor((side.rightWidth - sideWidth) / 2);
      const top = clearTop(listX, side.listTop, sideWidth, twoColumns);
      if (top + twoColumns <= bottom) {
        return {
          arrangement: 'sideBySide',
          label: side.label,
          hint: side.hint,
          buttons: side.buttons,
          fontSize: size.fontSize,
          rows: pair(listX, top, size, weapons, passives),
          more: [],
        };
      }
    }
  }

  // Nothing holds the whole build: keep the buttons where they are and cut the list to the rows
  // that fit, in the smallest size, two columns when they fit across; in the side-by-side frame
  // when the centred hint would cover the hero.
  const size = LIST_SIZES[LIST_SIZES.length - 1]!;
  if (!centredClear && side !== null) {
    const pairWidth = pairOf(size);
    const sideX = side.half + Math.floor((side.rightWidth - pairWidth) / 2);
    const columnWidth = Math.min(size.columnWidth, side.rightWidth);
    const x = side.half + Math.floor((side.rightWidth - columnWidth) / 2);
    // Main moved the list under the art when the pair of columns would cross it, also when one
    // column is drawn; the other modes test the block drawn (specs/037-pause-small-screens R2).
    const [blockX, blockWidth] =
      mode === 'clear' || pairWidth <= side.rightWidth ? [sideX, pairWidth] : [x, columnWidth];
    const sideTop = clearTop(blockX, side.listTop, blockWidth, bottom - side.listTop);
    const fit = Math.max(0, Math.floor((bottom - sideTop) / size.rowHeight));
    const frame = {
      arrangement: 'sideBySide' as const,
      label: side.label,
      hint: side.hint,
      buttons: side.buttons,
      fontSize: size.fontSize,
    };
    if (pairWidth <= side.rightWidth) {
      const left = cut(sideX, sideTop, size, weapons, fit);
      const right = cut(
        sideX + size.columnWidth + LIST_GAP,
        sideTop,
        size,
        passives,
        fit,
        size.passiveWidth,
      );
      return { ...frame, rows: [...left.rows, ...right.rows], more: [...left.more, ...right.more] };
    }
    const all = cut(x, sideTop, size, weapons + passives, fit);
    return {
      ...frame,
      rows: all.rows.map((rect) => (rect === null ? null : { ...rect, width: columnWidth })),
      more: all.more.map((row) => ({ ...row, rect: { ...row.rect, width: columnWidth } })),
    };
  }
  const pairWidth = pairOf(size);
  const across = Math.min(pairWidth, wrapWidth);
  const top = clearTop(Math.round((width - across) / 2), listTop, across, bottom - listTop);
  const fit = Math.max(0, Math.floor((bottom - top) / size.rowHeight));
  if (pairWidth <= wrapWidth) {
    const x = Math.round((width - pairWidth) / 2);
    const left = cut(x, top, size, weapons, fit);
    const right = cut(x + size.columnWidth + LIST_GAP, top, size, passives, fit, size.passiveWidth);
    return {
      arrangement: 'twoColumns',
      ...centred,
      fontSize: size.fontSize,
      rows: [...left.rows, ...right.rows],
      more: [...left.more, ...right.more],
    };
  }
  const columnWidth = Math.min(size.columnWidth, wrapWidth);
  const all = cut(Math.round((width - columnWidth) / 2), top, size, weapons + passives, fit);
  return {
    arrangement: 'oneColumn',
    ...centred,
    fontSize: size.fontSize,
    rows: all.rows.map((rect) => (rect === null ? null : { ...rect, width: columnWidth })),
    more: all.more.map((row) => ({ ...row, rect: { ...row.rect, width: columnWidth } })),
  };
}

/**
 * The centred buttons moved aside so they keep clear of the hero's `art` on their own rows: each
 * row of buttons that crosses the art is split around it, its first half (Options, and Mute when
 * three share the row) ending `BUTTON_GAP` left of the art and the rest starting `BUTTON_GAP` right
 * of it, all buttons of the split rows one width (at most 160 px). Rows clear of the art stay. Null
 * when a split row's buttons would be narrower than their labels or a row holds one button, so the
 * caller moves the buttons under the art instead (specs/018-fusions slice 4: a full build keeps
 * every row on short phones).
 */
function flankArt(buttons: PauseButtons, art: ButtonRect, width: number): PauseButtons | null {
  const order = ['options', 'mute', 'giveUp'] as const;
  const rows = new Map<number, (typeof order)[number][]>();
  for (const name of order) rows.set(buttons[name].y, [...(rows.get(buttons[name].y) ?? []), name]);
  const leftRoom = Math.floor(art.x) - BUTTON_GAP - HUD_MARGIN;
  const rightStart = Math.ceil(art.x + art.width) + BUTTON_GAP;
  const rightRoom = width - HUD_MARGIN - rightStart;
  const split = [...rows.values()].filter((names) =>
    names.some((name) => rectsOverlap(buttons[name], art)),
  );
  if (split.some((names) => names.length < 2)) return null;
  const each = (room: number, count: number): number =>
    Math.floor((room - (count - 1) * BUTTON_GAP) / count);
  const buttonWidth = Math.min(
    GIVE_UP_BUTTON_WIDTH,
    ...split.flatMap((names) => {
      const left = Math.ceil(names.length / 2);
      return [each(leftRoom, left), each(rightRoom, names.length - left)];
    }),
  );
  if (buttonWidth < SIDE_BUTTON_MIN_WIDTH) return null;
  const moved: Record<(typeof order)[number], ButtonRect> = { ...buttons };
  for (const names of split) {
    const left = Math.ceil(names.length / 2);
    names.forEach((name, i) => {
      const x =
        i < left
          ? Math.floor(art.x) - BUTTON_GAP - (left - i) * buttonWidth - (left - 1 - i) * BUTTON_GAP
          : rightStart + (i - left) * (buttonWidth + BUTTON_GAP);
      moved[name] = { ...buttons[name], x, width: buttonWidth };
    });
  }
  return moved;
}

type ListSize = (typeof LIST_SIZES)[number];

/** Narrowest left half of the side-by-side frame that holds two buttons as wide as their labels. */
const LEFT_MIN_WIDTH = 2 * SIDE_BUTTON_MIN_WIDTH + BUTTON_GAP;

/**
 * Right end of the left half of the side-by-side frame, `HUD_MARGIN` before the hero's `art` or the
 * middle of the screen. With `reach` it goes into the art as far as two buttons as wide as their
 * labels need, so the frame still keeps the hint off the hero square (specs/037-pause-small-screens
 * FR-001, FR-002).
 */
function leftHalfEnd(half: number, art: ButtonRect | null, reach: boolean): number {
  const artStart = art === null ? half : Math.floor(art.x);
  const end = reach ? Math.max(artStart, 2 * HUD_MARGIN + LEFT_MIN_WIDTH) : artStart;
  return Math.min(half, end) - HUD_MARGIN;
}

/** Width of the two columns side by side: weapons left, passives right. */
function pairOf(size: ListSize): number {
  return size.columnWidth + LIST_GAP + size.passiveWidth;
}

/**
 * The side-by-side frame on a landscape screen: label, hint and the Options and Mute buttons next
 * to each other in the left half under the level label, Give up at the top of the right half left
 * of the pause button, the list's room in the right half under the run timer. Null when the screen
 * is portrait, the buttons would be narrower than their labels, Give up would cross into the left
 * half or the hint and buttons do not fit the left half's height. The left half ends before the
 * hero's `art` when it reaches into it.
 */
function sideBySide(
  width: number,
  height: number,
  hintHeight: (wrapWidth: number) => number,
  art: ButtonRect | null,
  reach: boolean,
): {
  half: number;
  rightWidth: number;
  listTop: number;
  label: PauseLayout['label'];
  hint: PauseLayout['hint'];
  buttons: PauseLayout['buttons'];
} | null {
  if (width <= height) return null;
  const half = Math.floor(width / 2);
  const leftWidth = leftHalfEnd(half, art, reach) - HUD_MARGIN;
  const leftCentre = HUD_MARGIN + leftWidth / 2;
  const buttonWidth = Math.floor((leftWidth - BUTTON_GAP) / 2);
  if (buttonWidth < SIDE_BUTTON_MIN_WIDTH) return null;
  const sideLabelY = LEVEL_BOTTOM + 4 + PAUSE_LABEL_SIZE.height / 2;
  const sideHintY = sideLabelY + HINT_OFFSET;
  const buttonY = sideHintY + hintHeight(leftWidth) + BUTTON_GAP;
  if (buttonY + MENU_BUTTON_HEIGHT > height - HUD_MARGIN) return null;
  const giveUpX = width - 2 * HUD_MARGIN - THUMB - GIVE_UP_BUTTON_WIDTH;
  if (giveUpX < half + HUD_MARGIN) return null;
  return {
    half,
    rightWidth: width - half - HUD_MARGIN,
    listTop: TIMER_BOTTOM + 8,
    label: { x: leftCentre, y: sideLabelY },
    hint: { x: leftCentre, y: sideHintY, wrapWidth: leftWidth },
    buttons: {
      options: { x: HUD_MARGIN, y: buttonY, width: buttonWidth, height: MENU_BUTTON_HEIGHT },
      mute: {
        x: HUD_MARGIN + buttonWidth + BUTTON_GAP,
        y: buttonY,
        width: buttonWidth,
        height: MENU_BUTTON_HEIGHT,
      },
      giveUp: {
        x: giveUpX,
        y: HUD_MARGIN,
        width: GIVE_UP_BUTTON_WIDTH,
        height: MENU_BUTTON_HEIGHT,
      },
    },
  };
}

function column(
  x: number,
  top: number,
  size: ListSize,
  count: number,
  width: number = size.columnWidth,
): ButtonRect[] {
  return Array.from({ length: count }, (_, i) => ({
    x,
    y: top + i * size.rowHeight,
    width,
    height: size.rowHeight,
  }));
}

function pair(
  x: number,
  top: number,
  size: ListSize,
  weapons: number,
  passives: number,
): ButtonRect[] {
  return [
    ...column(x, top, size, weapons),
    ...column(x + size.columnWidth + LIST_GAP, top, size, passives, size.passiveWidth),
  ];
}

/** A column of `count` items in `fit` row slots: the last slot becomes "+n more" when they overflow. */
function cut(
  x: number,
  top: number,
  size: ListSize,
  count: number,
  fit: number,
  width: number = size.columnWidth,
): { rows: (ButtonRect | null)[]; more: PauseMoreRow[] } {
  const slots = column(x, top, size, Math.min(count, fit), width);
  if (count <= fit) return { rows: slots, more: [] };
  const shown = Math.max(0, fit - 1);
  const rows = Array.from({ length: count }, (_, i) => (i < shown ? slots[i]! : null));
  const last = slots[fit - 1];
  return { rows, more: last === undefined ? [] : [{ rect: last, count: count - shown }] };
}

/** Text sizes the confirmation needs from the renderer. */
export interface GiveUpMeasure {
  /** Drawn width of the heading "Give up this run?" in bold at `fontSize`. */
  headingWidth(fontSize: number): number;
  /** Height of the confirmation's hint when wrapped to `wrapWidth`. */
  hintHeight(wrapWidth: number): number;
}

/** Where the give-up confirmation's parts go (specs/010-give-up data-model.md "Pause layout"). */
export interface GiveUpLayout {
  /** The pause screen's centred frame, or the left half of the side-by-side frame. */
  readonly frame: 'centred' | 'side';
  /** Centre of the heading and its font size. */
  readonly heading: { readonly x: number; readonly y: number; readonly fontSize: number };
  /** Top centre of the hint and the width it wraps to. */
  readonly hint: { readonly x: number; readonly y: number; readonly wrapWidth: number };
  /** Give up left, Back right. */
  readonly buttons: { readonly giveUp: ButtonRect; readonly back: ButtonRect };
}

/** Height of the box the heading takes at a font size (32 px → 40, as the Paused label). */
export function headingHeight(fontSize: number): number {
  return fontSize + 8;
}

/**
 * The give-up confirmation (specs/010-give-up research.md R7): the heading "Give up this run?",
 * the hint and Give up and Back side by side under it. It uses the pause screen's centred frame
 * when the heading and hint are clear of `hero`, the hero square on screen; otherwise, on a
 * landscape screen where it fits, the left half of the side-by-side frame. No build list. With
 * `art`, the box of the hero's art, its buttons must also keep clear of the art, and the left
 * half ends before it (specs/013-pixel-art FR-005).
 */
export function giveUpLayout(
  width: number,
  height: number,
  measure: GiveUpMeasure,
  hero: ButtonRect,
  art: ButtonRect | null = null,
): GiveUpLayout {
  const main = arrangeGiveUp(width, height, measure, hero, art, false);
  if (art === null || !coversHero(main, measure, hero)) return main;
  // Where the layout without the art keeps the heading and hint off the hero square, the left half
  // reaches into the art as far as its buttons need (specs/037-pause-small-screens FR-002).
  if (coversHero(arrangeGiveUp(width, height, measure, hero, null, false), measure, hero))
    return main;
  return arrangeGiveUp(width, height, measure, hero, art, true);
}

function arrangeGiveUp(
  width: number,
  height: number,
  measure: GiveUpMeasure,
  hero: ButtonRect,
  art: ButtonRect | null,
  reach: boolean,
): GiveUpLayout {
  const labelY = Math.max(HUD_MARGIN + THUMB + 32, height * 0.25);
  const wrapWidth = Math.max(1, width - 2 * HUD_MARGIN);
  const centred = confirmation(width / 2, labelY, wrapWidth, measure, 'centred', height, false);
  const overArt = (button: ButtonRect): boolean => art !== null && rectsOverlap(button, art);
  const centredCovers =
    coversHero(centred, measure, hero) || Object.values(centred.buttons).some(overArt);
  if (!centredCovers || width <= height) return centred;
  const leftWidth = leftHalfEnd(Math.floor(width / 2), art, reach) - HUD_MARGIN;
  const side = confirmation(
    HUD_MARGIN + leftWidth / 2,
    LEVEL_BOTTOM + 4 + PAUSE_LABEL_SIZE.height / 2,
    leftWidth,
    measure,
    'side',
    height,
    reach,
  );
  const button = side.buttons.giveUp;
  const fits =
    button.width >= SIDE_BUTTON_MIN_WIDTH && button.y + button.height <= height - HUD_MARGIN;
  return fits ? side : centred;
}

/**
 * The confirmation centred on `x` with the heading at `y`, in a frame `frameWidth` wide. With
 * `tight` the hint starts 8 px under the heading's box at every heading size (as under the 32 px
 * one), so on the shortest screens it keeps clear of the buttons (specs/037-pause-small-screens R3).
 */
function confirmation(
  x: number,
  y: number,
  frameWidth: number,
  measure: GiveUpMeasure,
  frame: GiveUpLayout['frame'],
  height: number,
  tight: boolean,
): GiveUpLayout {
  const fontSize = HEADING_SIZES.find((size) => measure.headingWidth(size) <= frameWidth) ?? 16;
  const hintY = tight ? y + headingHeight(fontSize) / 2 + 8 : y + HINT_OFFSET;
  const buttonWidth = Math.min(GIVE_UP_BUTTON_WIDTH, Math.floor((frameWidth - BUTTON_GAP) / 2));
  const buttonY = Math.min(
    hintY + measure.hintHeight(frameWidth) + BUTTON_GAP,
    height - HUD_MARGIN - MENU_BUTTON_HEIGHT,
  );
  const left = Math.round(x - buttonWidth - BUTTON_GAP / 2);
  return {
    frame,
    heading: { x, y, fontSize },
    hint: { x, y: hintY, wrapWidth: frameWidth },
    buttons: {
      giveUp: { x: left, y: buttonY, width: buttonWidth, height: MENU_BUTTON_HEIGHT },
      back: {
        x: left + buttonWidth + BUTTON_GAP,
        y: buttonY,
        width: buttonWidth,
        height: MENU_BUTTON_HEIGHT,
      },
    },
  };
}

/** Whether the confirmation's heading or hint box crosses the hero square. */
function coversHero(layout: GiveUpLayout, measure: GiveUpMeasure, hero: ButtonRect): boolean {
  const { heading, hint } = layout;
  const headingBox = {
    x: heading.x - measure.headingWidth(heading.fontSize) / 2,
    y: heading.y - headingHeight(heading.fontSize) / 2,
    width: measure.headingWidth(heading.fontSize),
    height: headingHeight(heading.fontSize),
  };
  const hintBox = {
    x: hint.x - hint.wrapWidth / 2,
    y: hint.y,
    width: hint.wrapWidth,
    height: measure.hintHeight(hint.wrapWidth),
  };
  return rectsOverlap(headingBox, hero) || rectsOverlap(hintBox, hero);
}
