import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS, VISUALS } from '../assets/manifest';
import { HERO_KINDS } from '../core/heroes';
import type { HeroKind } from '../core/types';
import type { SelectSnapshot } from '../debug/api';
import bossesJson from '../assets/sprites/bosses.json';
import bossesPng from '../assets/sprites/bosses.png?url';
import charactersJson from '../assets/sprites/characters.json';
import charactersPng from '../assets/sprites/characters.png?url';
import iconsJson from '../assets/sprites/icons.json';
import iconsPng from '../assets/sprites/icons.png?url';
import type { DrawnCharacterEntry, DrawnFrame } from '../debug/api';
import { IDLE_FPS, realTimeIdleFrame } from '../render/characterView';
import { addCharacter, heroVisual } from '../render/visuals';
import { cardAt, type CardRect } from '../ui/offerLayout';
import { advanceIdle, createIdle, IDLE_MS, restartIdle } from '../ui/openingIdle';
import { rectContains, type ButtonRect } from '../ui/optionsLayout';
import { selectLayout, unionRect, type Measure, type Rect } from '../ui/selectLayout';
import type { Coop } from '../net/coop';
import { COOP_TEXT, coopNoticeText, HERO_TEXT, TEXT } from '../ui/text';
import { GameScene, TOUCH_SEEN, type GameStartData } from './GameScene';
import { OpeningScene } from './OpeningScene';
import { openOptions, type OptionsClosedData } from './OptionsScene';
import { RoomScene } from './RoomScene';

/** Start data of the character select: the hero highlighted first (Dash without one). */
export interface TitleStartData {
  readonly highlight?: HeroKind;
}

/** The page's test-mode flags the select's opening follows (specs/025-title-opening R4, R12). */
export interface TitleOpeningFlags {
  /** `?debug=1`: test mode. */
  readonly debug: boolean;
  /** `?debug=1&opening=1`: the opening starts at once on the first select of the page load. */
  readonly opening: boolean;
}

/** Whether the select was already created in this page load (`?opening=1` acts on the first only). */
let openedAtLoad = false;

const HIGHLIGHT_WIDTH = 4;
const KEY = Phaser.Input.Keyboard.KeyCodes;

interface HeroCard {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly hero: Phaser.GameObjects.Image;
  readonly name: Phaser.GameObjects.Text;
  readonly weapon: Phaser.GameObjects.Text;
  readonly passive: Phaser.GameObjects.Text;
}

/** Drawn rectangle of a text object, from its position, origin and size. */
function textRect(text: Phaser.GameObjects.Text): Rect {
  return {
    x: text.x - text.width * text.originX,
    y: text.y - text.height * text.originY,
    width: text.width,
    height: text.height,
  };
}

function textStyle(
  size: number,
  color: string,
  bold: boolean,
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: TEXT_STYLE.fontFamily,
    fontStyle: bold ? 'bold' : 'normal',
    color,
    fontSize: `${size}px`,
  };
}

/**
 * Character select (the title screen): the game's name, one card per hero (its art, name, weapon
 * line and passive line), a hint and an Options button. The arrows or A/D move the highlight and
 * Enter or Space starts the run with it; a tap or click on a card starts the run with that hero; O
 * or the Options button opens Options over the select. Only input that starts in this scene counts
 * (review note c): auto-repeat and key events older than the scene or than the last Options close
 * are ignored, and a pointer must go down and up on the same card or button.
 */
export class TitleScene extends Phaser.Scene {
  static readonly KEY = 'title';

  private highlight = 0;
  /** Each card's hero art, in card order, while the select is shown. */
  private heroImages: Phaser.GameObjects.Image[] = [];
  /** The drawn layout for test mode (contracts/debug-api.md); null while the select is not shown. */
  private snapshot: SelectSnapshot | null = null;
  /** Online co-op, or null when no relay address is known (specs/021-online-coop FR-001). */
  private readonly coop: Coop | null;

  /** A room code from the page URL, joined once the atlases are loaded (`?room=<code>`). */
  private joinOnLoad: string | null;

  private readonly openingFlags: TitleOpeningFlags;
  /** Time without input on the shown select (specs/025-title-opening research.md R4). */
  private readonly idle = createIdle();
  /** Starts the opening when the select is shown and nothing else is starting; null otherwise. */
  private startOpening: (() => void) | null = null;
  /** Fetches the opening theme once the select is shown (specs/025-title-opening research.md R8). */
  private readonly loadTheme: () => void;

  constructor(
    coop: Coop | null = null,
    joinOnLoad?: string,
    openingFlags: TitleOpeningFlags = { debug: false, opening: false },
    loadTheme: () => void = () => undefined,
  ) {
    super(TitleScene.KEY);
    this.coop = coop;
    this.joinOnLoad = joinOnLoad ?? null;
    this.openingFlags = openingFlags;
    this.loadTheme = loadTheme;
  }

  /**
   * Whether the idle count may start the opening (specs/025-title-opening FR-001, FR-008): always in
   * normal play; in test mode (`?debug=1`) only with `?opening=1`.
   */
  private idleStartsOpening(): boolean {
    return !this.openingFlags.debug || this.openingFlags.opening;
  }

  init(data: TitleStartData): void {
    this.highlight = Math.max(0, HERO_KINDS.indexOf(data.highlight ?? 'dash'));
  }

  /**
   * Loads the atlases once for the page (specs/013-pixel-art research.md R12; the bosses' atlas of
   * specs/019-bosses-anvil with the characters): the select is the
   * first scene and shows the heroes; the game and its offers use the same textures. Characters are
   * drawn at non-integer zooms, so their texture smooths only the edges of art pixels; icons are
   * drawn at whole sizes and stay nearest (research.md R7).
   */
  preload(): void {
    if (!this.textures.exists('characters')) {
      this.load.atlas('characters', charactersPng, charactersJson);
    }
    if (!this.textures.exists('icons')) this.load.atlas('icons', iconsPng, iconsJson);
    if (!this.textures.exists('bosses')) this.load.atlas('bosses', bossesPng, bossesJson);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.textures.get('characters').setSmoothPixelArt(true);
      this.textures.get('bosses').setSmoothPixelArt(true);
      this.textures.get('icons').setFilter(Phaser.Textures.FilterMode.NEAREST);
    });
  }

  /**
   * What the select draws, for test mode (specs/013-pixel-art/contracts/debug-api.md): the three
   * heroes idling, in card order, with their feet point and frame size in CSS px (scale 1).
   */
  drawnFrame(): DrawnFrame {
    const characters: DrawnCharacterEntry[] = this.heroImages.map((image, i) => {
      const key = heroVisual(HERO_KINDS[i]!);
      const visual = VISUALS[key];
      const anchor = visual.anchor ?? { x: visual.frameSize / 2, y: visual.frameSize };
      return {
        key,
        id: null,
        texture: image.texture.key,
        frame: image.frame.name,
        flipX: image.flipX,
        angle: 0,
        animation: 'idle',
        frameRate: IDLE_FPS,
        tint: null,
        x: image.x - image.displayWidth * image.originX + anchor.x * image.scaleX,
        y: image.y - image.displayHeight * image.originY + anchor.y * image.scaleY,
        width: image.displayWidth,
        height: image.displayHeight,
      };
    });
    return {
      characters,
      icons: [],
      healthBarFlash: false,
      runes: 0,
      weaponKeys: [],
      pickups: {},
      reviveRings: [],
      tags: [],
    };
  }

  /**
   * Each hero plays its idle animation on the scene's clock (specs/013-pixel-art research.md R8);
   * the idle count advances by the frame's time and starts the opening when due. A paused select
   * gets no update, so time under Options or the opening never counts.
   */
  override update(time: number, delta: number): void {
    this.heroImages.forEach((image, i) => {
      image.setFrame(realTimeIdleFrame(VISUALS[heroVisual(HERO_KINDS[i]!)], time));
    });
    if (advanceIdle(this.idle, delta) && this.idleStartsOpening()) this.startOpening?.();
  }

  /** The select's drawn layout and highlight, read by the debug API in test mode. */
  selectSnapshot(): SelectSnapshot | null {
    return this.snapshot;
  }

  create(): void {
    // `?debug=1&opening=1` starts the opening at once on the first create of the page load only.
    const openAtOnce = this.openingFlags.debug && this.openingFlags.opening && !openedAtLoad;
    openedAtLoad = true;
    // A room link joins that room at once: the friend menu opens joining it (FR-001).
    const join = this.joinOnLoad;
    this.joinOnLoad = null;
    if (join !== null && this.coop !== null) {
      this.scene.start(RoomScene.KEY, { join });
      return;
    }
    // The clock of KeyboardEvent.timeStamp: a key pressed before this moment never acts here.
    // Raised when Options or the opening closes, so the input that closed it never acts here.
    let ignoreKeysBefore = performance.now();
    restartIdle(this.idle);
    const title = this.add.text(0, 0, TEXT.title, textStyle(32, TEXT_STYLE.color, true));
    title.setOrigin(0.5, 1);
    // Why the last room ended (Connection lost, The room was closed, Could not rejoin, The run has
    // ended), shown once in the hint's place
    // (specs/021-online-coop FR-001, FR-006).
    const coop = this.coop;
    const lastNotice = coop?.view().notice ?? null;
    const notice =
      lastNotice === 'closed' ||
      lastNotice === 'connectionLost' ||
      lastNotice === 'couldNotRejoin' ||
      lastNotice === 'ended'
        ? coopNoticeText(lastNotice)
        : null;
    coop?.clearNotice();
    const hint = this.add
      .text(0, 0, notice ?? TEXT.selectHint, {
        ...textStyle(16, TEXT_STYLE.mutedColor, false),
        align: 'center',
      })
      .setOrigin(0.5, 0);
    const cards: HeroCard[] = HERO_KINDS.map((kind) => {
      const card: HeroCard = {
        back: this.add.rectangle(0, 0, 1, 1, UI_COLORS.card).setOrigin(0, 0),
        hero: addCharacter(this, heroVisual(kind)).setOrigin(0.5),
        name: this.add.text(0, 0, HERO_TEXT[kind].name, textStyle(20, TEXT_STYLE.color, true)),
        weapon: this.add.text(0, 0, HERO_TEXT[kind].weapon, textStyle(14, TEXT_STYLE.color, false)),
        passive: this.add.text(
          0,
          0,
          HERO_TEXT[kind].passive,
          textStyle(14, TEXT_STYLE.mutedColor, false),
        ),
      };
      card.name.setOrigin(0, 0.5);
      return card;
    });
    this.heroImages = cards.map((card) => card.hero);
    const optionsBack = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button).setOrigin(0, 0);
    const optionsLabel = this.add
      .text(0, 0, TEXT.options, textStyle(20, TEXT_STYLE.color, true))
      .setOrigin(0.5);
    let optionsRect: ButtonRect = { x: 0, y: 0, width: 0, height: 0 };
    // Play with a friend, only when a relay address is known.
    const friendBack =
      coop === null ? null : this.add.rectangle(0, 0, 1, 1, UI_COLORS.button).setOrigin(0, 0);
    const friendLabel =
      coop === null
        ? null
        : this.add
            .text(0, 0, COOP_TEXT.playWithFriend, textStyle(20, TEXT_STYLE.color, true))
            .setOrigin(0.5);
    let friendRect: ButtonRect | null = null;
    /** A pointer pressed on Play with a friend: it opens the friend menu if lifted over it. */
    let friendPress: number | null = null;
    /** A pointer pressed on the Options button: it opens Options if lifted over the button. */
    let optionsPress: number | null = null;
    let rects: CardRect[] = [];
    /** A pointer pressed on a card: it starts that hero's run if it is lifted over the same card. */
    let press: { readonly pointerId: number; readonly index: number } | null = null;

    const showHighlight = (): void => {
      cards.forEach((card, i) => {
        if (i === this.highlight)
          card.back.setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
        else card.back.setStrokeStyle();
      });
      publish();
    };

    // A hidden text object measures text as the select draws it (research.md R5).
    const scratch = this.add
      .text(0, 0, '', textStyle(14, TEXT_STYLE.color, false))
      .setVisible(false);
    const measure: Measure = (text, size, bold, wrapWidth) => {
      scratch
        .setFontSize(size)
        .setFontStyle(bold ? 'bold' : 'normal')
        .setWordWrapWidth(wrapWidth ?? null)
        .setText(text);
      return { width: scratch.width, height: scratch.height };
    };
    let screen = { width: this.scale.width, height: this.scale.height };
    let sweeps: Rect[] = [];

    // Test mode reads the drawn layout: the text objects' bounds and the cards' sweep boxes.
    const publish = (): void => {
      const hero = HERO_KINDS[this.highlight] ?? 'dash';
      this.snapshot = Object.freeze({
        width: screen.width,
        height: screen.height,
        highlight: hero,
        title: Object.freeze(textRect(title)),
        hint: Object.freeze(textRect(hint)),
        options: Object.freeze({ ...optionsRect }),
        friend: friendRect === null ? null : Object.freeze({ ...friendRect }),
        notice,
        cards: Object.freeze(
          cards.map((card, i) =>
            Object.freeze({
              hero: HERO_KINDS[i]!,
              rect: Object.freeze({ ...rects[i]! }),
              content: Object.freeze(
                unionRect([
                  sweeps[i]!,
                  textRect(card.name),
                  textRect(card.weapon),
                  textRect(card.passive),
                ]),
              ),
            }),
          ),
        ),
      });
    };
    // Lay out from the current size (src/ui/selectLayout.ts): today's layout wherever it fits,
    // the compact one on short landscape screens.
    const layout = (width: number, height: number): void => {
      screen = { width, height };
      const plan = selectLayout(width, height, measure, coop !== null);
      title.setFontSize(plan.title.size).setPosition(plan.title.x, plan.title.bottom);
      hint
        .setFontSize(plan.hint.size)
        .setWordWrapWidth(plan.hint.wrap)
        .setPosition(plan.hint.x, plan.hint.y);
      optionsRect = plan.options.rect;
      optionsBack
        .setPosition(optionsRect.x, optionsRect.y)
        .setSize(optionsRect.width, optionsRect.height);
      optionsLabel
        .setFontSize(plan.options.labelSize)
        .setPosition(optionsRect.x + optionsRect.width / 2, optionsRect.y + optionsRect.height / 2);
      friendRect = plan.friend?.rect ?? null;
      if (friendRect !== null && plan.friend !== null) {
        friendBack
          ?.setPosition(friendRect.x, friendRect.y)
          .setSize(friendRect.width, friendRect.height);
        friendLabel
          ?.setFontSize(plan.friend.labelSize)
          .setPosition(friendRect.x + friendRect.width / 2, friendRect.y + friendRect.height / 2);
      }
      rects = plan.cards.map((c) => c.rect);
      sweeps = plan.cards.map((c) => c.sweep);
      plan.cards.forEach((place, i) => {
        const card = cards[i];
        if (card === undefined) return;
        const { rect } = place;
        card.back.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
        // Centred in its box on whole pixels, so the art stays crisp.
        card.hero.setPosition(Math.round(place.heroX), Math.round(place.heroY));
        card.name
          .setFontSize(place.name.size)
          .setPosition(place.name.rect.x, place.name.rect.y + place.name.rect.height / 2);
        card.weapon
          .setFontSize(place.weapon.size)
          .setWordWrapWidth(place.weapon.wrap)
          .setPosition(place.weapon.rect.x, place.weapon.rect.y);
        card.passive
          .setFontSize(place.passive.size)
          .setWordWrapWidth(place.passive.wrap)
          .setPosition(place.passive.rect.x, place.passive.rect.y);
      });
      // A press that started before the resize no longer matches the cards.
      press = null;
      optionsPress = null;
      friendPress = null;
      publish();
    };

    layout(this.scale.width, this.scale.height);
    showHighlight();
    // The theme is fetched once the select is shown, never delaying it (FR-005; once per page load).
    this.loadTheme();
    const onResize = (size: Phaser.Structs.Size): void => layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    // Back from Options or the opening: input older than its close and any press from before it
    // are dropped, and the idle count starts again.
    const onResume = (_sys: Phaser.Scenes.Systems, data?: OptionsClosedData): void => {
      ignoreKeysBefore = Math.max(ignoreKeysBefore, data?.closedAt ?? performance.now());
      press = null;
      optionsPress = null;
      friendPress = null;
      restartIdle(this.idle);
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    // A page shown again counts from 0 (the game loop, and so the count, stops while it is hidden).
    const onVisible = (): void => restartIdle(this.idle);
    this.game.events.on(Phaser.Core.Events.VISIBLE, onVisible);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      this.game.events.off(Phaser.Core.Events.VISIBLE, onVisible);
      this.snapshot = null;
      this.heroImages = [];
      this.startOpening = null;
    });

    let started = false;
    const start = (index: number): void => {
      const hero = HERO_KINDS[index];
      if (started || hero === undefined) return;
      started = true;
      const data: GameStartData = { hero };
      this.scene.start(GameScene.KEY, data);
    };
    // The friend menu (specs/021-online-coop FR-001).
    const playWithFriend = (): void => {
      if (started || coop === null) return;
      started = true;
      this.scene.start(RoomScene.KEY, {});
    };
    const showOptions = (): void => {
      if (started) return;
      press = null;
      optionsPress = null;
      openOptions(this, 'title');
    };
    // The opening plays over the paused select, which gets no input or update until it resumes
    // (specs/025-title-opening research.md R1).
    this.startOpening = (): void => {
      if (started) return;
      restartIdle(this.idle);
      press = null;
      optionsPress = null;
      friendPress = null;
      this.scene.pause();
      this.scene.launch(OpeningScene.KEY);
      this.scene.bringToTop(OpeningScene.KEY);
    };
    // `?debug=1&opening=1`: the first select of the page load starts the opening on its first frame.
    if (openAtOnce) this.idle.elapsedMs = IDLE_MS;

    const handledKeys = new WeakSet<KeyboardEvent>();
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      // A held key (auto-repeat) or a key pressed before the select appeared, for example Enter
      // still held from the game-over screen or replayed from Phaser's queue, never acts.
      // An event Phaser replays from its queue when several land in a frame acts only once.
      // Every key, also one the select ignores, counts as input for the idle count.
      restartIdle(this.idle);
      if (event.repeat || event.timeStamp < ignoreKeysBefore || handledKeys.has(event)) return;
      handledKeys.add(event);
      const code = event.keyCode;
      if (code === KEY.LEFT || code === KEY.UP || code === KEY.A) {
        this.highlight = Math.max(0, this.highlight - 1);
        showHighlight();
      } else if (code === KEY.RIGHT || code === KEY.DOWN || code === KEY.D) {
        this.highlight = Math.min(cards.length - 1, this.highlight + 1);
        showHighlight();
      } else if (code === KEY.ENTER || code === KEY.SPACE) {
        start(this.highlight);
      } else if (code === KEY.O) {
        showOptions();
      } else if (code === KEY.F) {
        playWithFriend();
      }
    });

    // A card is chosen only by the same pointer going down and up on it inside the select, so a
    // finger already down when the select appeared never chooses.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      restartIdle(this.idle);
      // The press that closed Options or the opening never acts here (research.md R2). The press's
      // own time: Phaser keeps `downTime` stale after a lost mouse up (PR #185 review).
      if (pointer.event.timeStamp < ignoreKeysBefore) return;
      // A touch is the first sign of a touch screen: the run then shows its pause button.
      if (pointer.wasTouch) this.registry.set(TOUCH_SEEN, true);
      optionsPress = rectContains(optionsRect, pointer.x, pointer.y) ? pointer.id : null;
      friendPress =
        friendRect !== null && rectContains(friendRect, pointer.x, pointer.y) ? pointer.id : null;
      const index = cardAt(rects, pointer.x, pointer.y);
      press = index >= 0 ? { pointerId: pointer.id, index } : null;
      if (index >= 0) {
        this.highlight = index;
        showHighlight();
      }
    });
    const onUp = (pointer: Phaser.Input.Pointer): void => {
      if (friendPress !== null && friendPress === pointer.id) {
        friendPress = null;
        const over = friendRect !== null && rectContains(friendRect, pointer.x, pointer.y);
        if (!pointer.wasCanceled && over) playWithFriend();
        return;
      }
      if (optionsPress !== null && optionsPress === pointer.id) {
        optionsPress = null;
        if (!pointer.wasCanceled && rectContains(optionsRect, pointer.x, pointer.y)) showOptions();
        return;
      }
      const pressed = press;
      if (pressed === null || pressed.pointerId !== pointer.id) return;
      press = null;
      // A cancelled touch (Phaser reports it as a pointer up) never chooses.
      if (pointer.wasCanceled) return;
      if (cardAt(rects, pointer.x, pointer.y) === pressed.index) start(pressed.index);
    };
    this.input.on(Phaser.Input.Events.POINTER_MOVE, () => restartIdle(this.idle));
    this.input.on(Phaser.Input.Events.POINTER_UP, onUp);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);
  }
}
