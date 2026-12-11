import { type CharacterKey, type SpriteVisual, VISUALS } from '../assets/manifest';
import type { BossKind, HeroKind } from '../core/types';
import type { Rect } from './selectLayout';
import { TEXT } from './text';

/**
 * Where the opening's shots put their characters, panels, cards, banners, logo and prompt, as pure
 * helpers of the screen size in CSS px (specs/025-title-opening research.md R7, data-model.md
 * `Opening layout`). Every character is drawn at one whole-number scale of its art on both axes, so
 * the pixel art stays crisp; every rectangle lies inside the screen. No Phaser here: unit-tested in
 * tests/ui/openingLayout.test.ts.
 */

/** A point in CSS px. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

/** A panel's four corners, clockwise from the top left. */
export type PanelQuad = readonly [Spot, Spot, Spot, Spot];

/** One hero's diagonal panel: its corners, the hero's drawn rectangle and feet point, its card. */
export interface PanelPlace {
  readonly hero: HeroKind;
  readonly quad: PanelQuad;
  /** The hero as drawn at the group's scale. */
  readonly heroRect: Rect;
  readonly feet: Spot;
  /** The name card: the name on top, the weapon line (single panels only) under it. */
  readonly card: Rect;
  readonly nameSize: number;
  /** Font size of the weapon line; 0 on the trio's panels, which show the name only. */
  readonly weaponSize: number;
}

/** One boss resting low on the screen, as drawn at the bosses' scale, and its banner. */
export interface BossPlace {
  readonly kind: BossKind;
  readonly rect: Rect;
  /** The point the sprite is placed at: its feet, or its centre for Streak (manifest anchor). */
  readonly feet: Spot;
  readonly banner: Rect;
  readonly bannerSize: number;
}

/** A text box: its rectangle and font size. */
export interface TextPlace {
  readonly rect: Rect;
  readonly size: number;
  /** Lines of the logo; 1 for the prompt. */
  readonly lines: number;
}

/**
 * The title screen's row along the bottom edge (specs/028-opening-first research.md R8, data-model.md
 * `Footer`): the version and the two links, "Source on GitHub" first. A link's rectangle is its touch
 * area.
 */
export interface FooterPlace {
  readonly size: number;
  readonly version: Rect;
  readonly links: readonly [Rect, Rect];
}

/** One whole-number scale per group of characters (data-model.md `Opening layout.scales`). */
export interface OpeningScales {
  /** Enemies of the horde, the chase and the clear. */
  readonly hordeEnemy: number;
  /** Heroes on the field (chase, clear). */
  readonly hero: number;
  /** Heroes on the single panels of `dash`, `brick` and `orbit`. */
  readonly panelHero: number;
  /** Heroes on the trio's panels. */
  readonly trioHero: number;
  /** Heroes standing under the logo. */
  readonly logoHero: number;
  readonly boss: number;
}

export interface OpeningLayout {
  readonly width: number;
  readonly height: number;
  /** Portrait screens stack what landscape screens put side by side. */
  readonly portrait: boolean;
  readonly scales: OpeningScales;
  /** The single panels of the `dash`, `brick` and `orbit` shots. */
  readonly panels: Readonly<Record<HeroKind, PanelPlace>>;
  /** The trio's three panels, Dash, Brick, Orbit. */
  readonly trio: readonly PanelPlace[];
  /** Anvil, Streak, Glyph. */
  readonly bosses: readonly BossPlace[];
  readonly logo: TextPlace;
  /** The heroes' feet under the logo, Dash, Brick, Orbit. */
  readonly logoHeroes: readonly Spot[];
  readonly prompt: TextPlace;
  /** Drawn on the title screen only, never while the opening plays. */
  readonly footer: FooterPlace;
}

const HEROES: readonly HeroKind[] = ['dash', 'brick', 'orbit'];
const BOSSES: readonly BossKind[] = ['anvil', 'streak', 'glyph'];
/** Half the width of the warning contour under a boss, as a share of the boss's drawn width. */
export const BOSS_WARNING_REACH = 0.55;
const ENEMY_KEYS: readonly CharacterKey[] = ['enemy.cube', 'enemy.chip', 'enemy.slab'];

/** A visual's frame width and height in art pixels (`frameSize`, `frameHeight ?? frameSize`). */
export function frameOf(key: CharacterKey): { readonly width: number; readonly height: number } {
  const visual: SpriteVisual = VISUALS[key];
  return { width: visual.frameSize, height: visual.frameHeight ?? visual.frameSize };
}

/** The visual's feet point (or centre for Streak) in art pixels, from the manifest's anchor. */
export function anchorOf(key: CharacterKey): Spot {
  const visual: SpriteVisual = VISUALS[key];
  const frame = frameOf(key);
  return visual.anchor ?? { x: frame.width / 2, y: frame.height };
}

/** The largest whole scale ≥ 1 at which art of `artW` × `artH` fits a box of `boxW` × `boxH`. */
export function wholeScale(artW: number, artH: number, boxW: number, boxH: number): number {
  return Math.max(1, Math.floor(Math.min(boxW / artW, boxH / artH)));
}

/** One scale for a group: the largest at which every member fits the box. */
function groupScale(keys: readonly CharacterKey[], boxW: number, boxH: number): number {
  return Math.min(
    ...keys.map((key) => {
      const frame = frameOf(key);
      return wholeScale(frame.width, frame.height, boxW, boxH);
    }),
  );
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/**
 * The drawn rectangle and placement point of `key` at `scale`, centred on `cx` with its bottom on
 * `bottom`, moved inside the screen and onto whole pixels.
 */
export function placeCharacter(
  key: CharacterKey,
  scale: number,
  cx: number,
  bottom: number,
  width: number,
  height: number,
): { readonly rect: Rect; readonly feet: Spot } {
  const frame = frameOf(key);
  const w = frame.width * scale;
  const h = frame.height * scale;
  const x = Math.round(clamp(cx - w / 2, 0, Math.max(0, width - w)));
  const y = Math.round(clamp(bottom - h, 0, Math.max(0, height - h)));
  const anchor = anchorOf(key);
  return {
    rect: { x, y, width: w, height: h },
    feet: { x: x + anchor.x * scale, y: y + anchor.y * scale },
  };
}

function heroKey(hero: HeroKind): CharacterKey {
  return `hero.${hero}`;
}

/** A panel quad: the rectangle with its top and bottom edges tilted by `tilt` px. */
function tilted(r: Rect, tilt: number): PanelQuad {
  return [
    { x: r.x, y: r.y + tilt },
    { x: r.x + r.width, y: r.y },
    { x: r.x + r.width, y: r.y + r.height - tilt },
    { x: r.x, y: r.y + r.height },
  ];
}

function roundRect(r: Rect): Rect {
  const x = Math.round(r.x);
  const y = Math.round(r.y);
  return {
    x,
    y,
    width: Math.round(r.x + r.width) - x,
    height: Math.round(r.y + r.height) - y,
  };
}

/** Font size of the name cards: large, never under 18 px, so it reads on a phone. */
function nameSizeFor(width: number, height: number): number {
  return Math.round(clamp(Math.min(width, height) * 0.07, 22, 52));
}

function singlePanels(
  width: number,
  height: number,
  portrait: boolean,
): { readonly scale: number; readonly panels: Record<HeroKind, PanelPlace> } {
  const tilt = Math.round(height * 0.06);
  const band = roundRect({ x: 0, y: height * 0.12, width, height: height * 0.76 });
  const inner = { top: band.y + tilt, bottom: band.y + band.height - tilt };
  const nameSize = nameSizeFor(width, height);
  const weaponSize = Math.round(clamp(nameSize * 0.5, 14, 24));
  // The hero's box and the card's box: side by side on landscape, stacked on portrait.
  const heroBox = portrait
    ? {
        x: width * 0.1,
        y: inner.top,
        width: width * 0.8,
        height: (inner.bottom - inner.top) * 0.62,
      }
    : { x: width * 0.06, y: inner.top, width: width * 0.4, height: inner.bottom - inner.top };
  // Tall enough for the name and three lines of the weapon line, with a margin around them.
  const pad = Math.round(nameSize * 0.4);
  const cardH = Math.ceil(2 * pad + nameSize * 1.3 + weaponSize * 1.35 * 3);
  const card = roundRect(
    portrait
      ? {
          x: width * 0.08,
          y: Math.min(heroBox.y + heroBox.height + pad, inner.bottom - cardH),
          width: width * 0.84,
          height: cardH,
        }
      : {
          x: width * 0.5,
          y: (inner.top + inner.bottom - cardH) / 2,
          width: width * 0.44,
          height: cardH,
        },
  );
  const scale = groupScale(HEROES.map(heroKey), heroBox.width, heroBox.height);
  const panels = {} as Record<HeroKind, PanelPlace>;
  for (const hero of HEROES) {
    const placed = placeCharacter(
      heroKey(hero),
      scale,
      heroBox.x + heroBox.width / 2,
      heroBox.y + heroBox.height,
      width,
      height,
    );
    panels[hero] = {
      hero,
      quad: tilted(band, tilt),
      heroRect: placed.rect,
      feet: placed.feet,
      card,
      nameSize,
      weaponSize,
    };
  }
  return { scale, panels };
}

function trioPanels(
  width: number,
  height: number,
  portrait: boolean,
): { readonly scale: number; readonly panels: PanelPlace[] } {
  const nameSize = Math.round(clamp(Math.min(width, height) * 0.05, 18, 36));
  const gap = Math.round(Math.min(width, height) * 0.02);
  // Each panel's box: three columns on landscape, three rows on portrait.
  const boxes: Rect[] = HEROES.map((_, i) =>
    portrait
      ? roundRect({
          x: gap,
          y: height * 0.06 + (i * height * 0.88) / 3 + gap / 2,
          width: width - 2 * gap,
          height: (height * 0.88) / 3 - gap,
        })
      : roundRect({
          x: (i * width) / 3 + gap / 2,
          y: height * 0.08,
          width: width / 3 - gap,
          height: height * 0.84,
        }),
  );
  const heroBoxes = boxes.map((b) =>
    portrait
      ? {
          x: b.x + b.width * 0.05,
          y: b.y + b.height * 0.12,
          width: b.width * 0.5,
          height: b.height * 0.8,
        }
      : {
          x: b.x + b.width * 0.1,
          y: b.y + b.height * 0.12,
          width: b.width * 0.8,
          height: b.height * 0.62,
        },
  );
  const scale = Math.min(
    ...HEROES.map((hero, i) =>
      groupScale([heroKey(hero)], heroBoxes[i]!.width, heroBoxes[i]!.height),
    ),
  );
  const panels = HEROES.map((hero, i): PanelPlace => {
    const box = boxes[i]!;
    const heroBox = heroBoxes[i]!;
    const placed = placeCharacter(
      heroKey(hero),
      scale,
      heroBox.x + heroBox.width / 2,
      heroBox.y + heroBox.height,
      width,
      height,
    );
    const card = roundRect(
      portrait
        ? {
            x: box.x + box.width * 0.58,
            y: box.y + box.height / 2 - nameSize,
            width: box.width * 0.4,
            height: nameSize * 2,
          }
        : {
            x: box.x + box.width * 0.05,
            y: heroBox.y + heroBox.height + gap,
            width: box.width * 0.9,
            height: nameSize * 2,
          },
    );
    return {
      hero,
      quad: tilted(box, Math.round(Math.min(box.width, box.height) * 0.08)),
      heroRect: placed.rect,
      feet: placed.feet,
      card,
      nameSize,
      weaponSize: 0,
    };
  });
  return { scale, panels };
}

function bossPlaces(
  width: number,
  height: number,
  portrait: boolean,
): { readonly scale: number; readonly bosses: BossPlace[] } {
  const keys = BOSSES.map((kind): CharacterKey => `boss.${kind}`);
  // Each boss fills about 60 % of the height, low on the screen. On portrait the width limits them,
  // so each may take most of it (scale 3 at 390×844 instead of 2) and they overlap more; they rise
  // one after the other (PR #186 review note). The height caps the portrait box, so short phones
  // and tablets keep a scale at which Streak still shows between the other two (PR #187 review).
  const boxW = portrait ? Math.min(width * 0.8, height * 0.375) : width / 3;
  const boxH = height * 0.6;
  const scale = groupScale(keys, boxW, boxH);
  const centres = portrait ? [0.25, 0.5, 0.75] : [1 / 6, 0.5, 5 / 6];
  const margin = Math.round(height * 0.02);
  const bannerSize = Math.round(clamp(Math.min(width, height) * 0.045, 16, 30));
  const bannerTop = Math.round(height * 0.04);
  const bosses = BOSSES.map((kind, i): BossPlace => {
    // Streak flies: it rests higher than the other two.
    const lift = kind === 'streak' ? height * (portrait ? 0.24 : 0.14) : 0;
    // The warning contour under a boss is 1.1 times its width: keep it inside the screen.
    const reach = frameOf(keys[i]!).width * scale * BOSS_WARNING_REACH;
    const placed = placeCharacter(
      keys[i]!,
      scale,
      clamp(width * centres[i]!, Math.ceil(reach), Math.floor(width - reach)),
      height - margin - lift,
      width,
      height,
    );
    const bannerW = Math.min(width - 2 * margin, bannerSize * 10);
    return {
      kind,
      rect: placed.rect,
      feet: placed.feet,
      banner: roundRect({
        x: (width - bannerW) / 2,
        y: bannerTop + i * bannerSize * 1.5,
        width: bannerW,
        height: bannerSize * 1.3,
      }),
      bannerSize,
    };
  });
  return { scale, bosses };
}

/** Height of the footer's row, so each link's touch area is thumb-sized (constitution VII). */
const FOOTER_HEIGHT = 44;
/** The row's margin at the screen's sides, and the gap between its parts and to the prompt. */
const FOOTER_MARGIN = 16;
const FOOTER_GAP = 6;
/** Least space between the row and a prompt that stands above it. */
const FOOTER_CLEARANCE = 4;
/** Characters the version has room for, such as "v0.100.0". */
const VERSION_CHARS = 8;

/**
 * The row on the bottom edge (specs/028-opening-first research.md R8): the version and the project's
 * link at the left, the author's at the right; `besidePrompt` is the space it needs on each side of
 * a centred prompt to stand beside it.
 */
function footerPlace(
  width: number,
  height: number,
  promptSize: number,
): { readonly footer: FooterPlace; readonly besidePrompt: number } {
  const size = Math.round(clamp(promptSize * 0.6, 12, 16));
  const widthOf = (chars: number): number => Math.max(FOOTER_HEIGHT, Math.ceil(chars * 0.6 * size));
  const versionW = widthOf(VERSION_CHARS);
  const sourceW = widthOf(TEXT.sourceLink.length);
  const authorW = widthOf(TEXT.authorLink.length);
  // Narrow screens give up margin before the row's parts touch.
  const free = width - versionW - sourceW - authorW - 2 * FOOTER_GAP;
  const margin = Math.round(clamp(Math.floor(free / 2), 0, FOOTER_MARGIN));
  const place = (x: number, w: number): Rect => ({
    x,
    y: height - FOOTER_HEIGHT,
    width: w,
    height: FOOTER_HEIGHT,
  });
  return {
    footer: {
      size,
      version: place(margin, versionW),
      links: [
        place(margin + versionW + FOOTER_GAP, sourceW),
        place(width - margin - authorW, authorW),
      ],
    },
    besidePrompt: margin + Math.max(versionW + FOOTER_GAP + sourceW, authorW) + FOOTER_GAP,
  };
}

/** The logo, the heroes under it, the prompt and the title screen's footer. */
function logoPlaces(
  width: number,
  height: number,
  portrait: boolean,
): {
  readonly logo: TextPlace;
  readonly prompt: TextPlace;
  readonly footer: FooterPlace;
  readonly scale: number;
  readonly heroes: Spot[];
} {
  // "BLOCKY SURVIVORS" on one line (16 characters), or "BLOCKY" over "SURVIVORS" (9) on portrait;
  // a bold capital is at most about 0.75 of the font size wide.
  const lines = portrait ? 2 : 1;
  const chars = portrait ? 9 : 16;
  const size = Math.floor(
    Math.min((width * 0.9) / (chars * 0.75), (height * 0.3) / (lines * 1.25)),
  );
  const logoW = Math.min(width, Math.ceil(chars * 0.75 * size));
  const logoH = Math.ceil(lines * 1.25 * size);
  const logo: TextPlace = {
    rect: roundRect({ x: (width - logoW) / 2, y: height * 0.08, width: logoW, height: logoH }),
    size,
    lines,
  };
  const promptSize = Math.round(clamp(Math.min(width, height) * 0.045, 16, 28));
  const promptW = Math.min(width - 8, Math.ceil(promptSize * 0.55 * 26));
  const promptH = Math.ceil(promptSize * 1.3);
  // The prompt keeps its place where the footer fits beside it, and stands above the footer
  // otherwise; the same place in the opening, so it never jumps when the title screen shows.
  const { footer, besidePrompt } = footerPlace(width, height, promptSize);
  const promptBottom =
    (width - promptW) / 2 >= besidePrompt
      ? height * 0.94
      : Math.min(height * 0.94, height - FOOTER_HEIGHT - FOOTER_CLEARANCE);
  const prompt: TextPlace = {
    rect: roundRect({
      x: (width - promptW) / 2,
      y: promptBottom - promptH,
      width: promptW,
      height: promptH,
    }),
    size: promptSize,
    lines: 1,
  };
  // The heroes stand in a row between the logo and the prompt.
  const top = logo.rect.y + logo.rect.height;
  const space = Math.max(1, prompt.rect.y - Math.round(height * 0.03) - top);
  const scale = groupScale(HEROES.map(heroKey), width * 0.3, space * 0.7);
  // On a tall screen they stand in the middle of the space, not on the prompt.
  const bottom = top + Math.round(space * (portrait ? 0.7 : 0.92));
  const heroes = HEROES.map(
    (hero, i) =>
      placeCharacter(heroKey(hero), scale, (width * (i + 1)) / 4, bottom, width, height).feet,
  );
  return { logo, prompt, footer, scale, heroes };
}

/** The opening's layout on a screen of `width` × `height` CSS px. */
export function openingLayout(width: number, height: number): OpeningLayout {
  const portrait = width < height;
  const short = Math.min(width, height);
  const single = singlePanels(width, height, portrait);
  const trio = trioPanels(width, height, portrait);
  const bosses = bossPlaces(width, height, portrait);
  const logo = logoPlaces(width, height, portrait);
  return {
    width,
    height,
    portrait,
    scales: {
      hordeEnemy: groupScale(ENEMY_KEYS, short * 0.2, short * 0.2),
      hero: groupScale(HEROES.map(heroKey), short * 0.3, short * 0.3),
      panelHero: single.scale,
      trioHero: trio.scale,
      logoHero: logo.scale,
      boss: bosses.scale,
    },
    panels: single.panels,
    trio: trio.panels,
    bosses: bosses.bosses,
    logo: logo.logo,
    logoHeroes: logo.heroes,
    prompt: logo.prompt,
    footer: logo.footer,
  };
}
