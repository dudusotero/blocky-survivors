import Phaser from 'phaser';
import { TEXT_STYLE, UI_COLORS, VISUALS } from '../assets/manifest';
import { HERO_KINDS } from '../core/heroes';
import type { HeroKind } from '../core/types';
import type { ChatSnapshot, RoomScreenSnapshot } from '../debug/api';
import { type ActiveBubble, createChatBubbles } from '../net/chat';
import type { Coop, CoopView } from '../net/coop';
import type { ListedRoom, RunSetup } from '../net/protocol';
import { addCharacter, heroVisual } from '../render/visuals';
import { placeRoomBubbles, type PlacedRoomBubble } from '../ui/chatBubbleLayout';
import { CHAT_CLOSED, type ChatInputState, chatKey, chatKeyName } from '../ui/chatInput';
import { chatList, chatTargetAt, type ChatItemRect, type ChatTarget } from '../ui/chatLayout';
import {
  forgetLost,
  keepPress,
  keepSelection,
  linkRefused,
  type ListSelection,
  menuEnter,
  moveSelection,
  NO_SELECTION,
  releasedRoom,
  roomAt,
  type RowPress,
} from '../ui/openListInput';
import { rectContains } from '../ui/optionsLayout';
import { codeFromInput } from '../ui/roomCode';
import {
  menuLayout,
  openMenuLayout,
  type OpenMenuLayout,
  rectAt,
  roomCardTags,
  roomChatArea,
  roomLayout,
  type Rect,
  type TextBox,
} from '../ui/roomLayout';
import {
  COOP_LINES,
  COOP_TEXT,
  coopNoticeText,
  HERO_TEXT,
  openRoomRow,
  type LineRoom,
  roomCodeLabel,
  TEXT,
} from '../ui/text';
import { ChatBubblesView, ChatControls, chatSnapshot } from './ChatView';
import { GameScene, TOUCH_SEEN, type GameOptions, type GameStartData } from './GameScene';
import { TitleScene } from './TitleScene';

/** Start data of the room scene: a room code to join at once (from `?room=<code>`). */
export interface RoomStartData {
  readonly join?: string;
}

const KEY = Phaser.Input.Keyboard.KeyCodes;
const HIGHLIGHT_WIDTH = 4;
/** How long Copy link reads "Link copied" after a copy. */
const COPIED_MS = 1500;

type ButtonName = 'create' | 'join' | 'back' | 'copy' | 'start' | 'leave';
/** What a press on this screen can be on: a button, the host's switch or a hero card (its index). */
type PressTarget = ButtonName | 'openSwitch' | number;

interface Button {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly label: Phaser.GameObjects.Text;
  rect: Rect;
  enabled: boolean;
}

interface RoomCardObjects {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly hero: Phaser.GameObjects.Image;
  readonly name: Phaser.GameObjects.Text;
  readonly tags: Phaser.GameObjects.Text;
  rect: Rect;
}

/** A drawn row of the list of open rooms. */
interface RoomRowObjects {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly code: Phaser.GameObjects.Text;
  readonly players: Phaser.GameObjects.Text;
}

function textStyle(
  size: number,
  color: string = TEXT_STYLE.color,
  bold = false,
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: TEXT_STYLE.fontFamily,
    fontStyle: bold ? 'bold' : 'normal',
    color,
    fontSize: `${size}px`,
  };
}

/** The tags of a hero card in the room `v` (specs/022-coop-revive-four FR-002). */
function cardTags(v: CoopView, kind: HeroKind): string[] {
  return roomCardTags(v.players, v.local, kind);
}

/** Unsigned 32-bit seed from the browser's random source; the core only ever receives the seed. */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * The co-op menu and the room screen (specs/021-online-coop FR-001, research.md R10), one scene
 * for both so the room's lifecycle stays in one place; the room itself lives in the coop service.
 * **Menu**: Create room, a code field (an HTML input placed over the layout's field, so a phone
 * raises its keyboard) with Join room, Back, a notice line and, unless the relay does not know open
 * rooms, the list of open rooms (specs/033-open-rooms FR-001): a tap or click on a row joins it, a
 * swipe does not, Up and Down highlight one; Enter joins the typed code, else the highlighted room,
 * says once that a highlighted room has gone (specs/034-open-room-cases), else creates a room;
 * Escape goes back. **Room**: the code with Copy link, the three hero cards with
 * each player's pick tagged P1 to P4 (and You for this page's player, specs/022-coop-revive-four
 * FR-002), a status line, Start (host only, Enter) and Leave
 * (Escape); the arrows or A/D pick. The host also has the switch "Open to everyone" (O), unless the
 * relay does not know open rooms (specs/033-open-rooms FR-002). T or the chat button opens the co-op
 * chat list over the cards, which takes every key and tap until it closes (specs/027-coop-quick-chat FR-003). The host's
 * Start builds the run setup from its own flags (research.md R9); every browser starts the run when
 * the coop service reports it started.
 */
export class RoomScene extends Phaser.Scene {
  static readonly KEY = 'room';

  private readonly coop: Coop | null;
  private readonly options: GameOptions;
  /** The seat a page reloaded during a run had in the room of its address, for that join only. */
  private readonly reloadSeat: number | undefined;
  private joinCode: string | null = null;
  private snapshot: RoomScreenSnapshot | null = null;
  private chat: (() => ChatSnapshot | null) | null = null;

  constructor(coop: Coop | null, options: GameOptions, reloadSeat?: number) {
    super(RoomScene.KEY);
    this.coop = coop;
    this.options = options;
    this.reloadSeat = reloadSeat;
  }

  init(data: RoomStartData): void {
    this.joinCode = data.join ?? null;
  }

  /** The screen as drawn, for test mode (contracts/debug-api.md `roomScreen`). */
  roomScreen(): RoomScreenSnapshot | null {
    return this.snapshot;
  }

  /** The chat on the room screen as drawn, for test mode; null on the friend menu (spec 027). */
  chatView(): ChatSnapshot | null {
    return this.chat?.() ?? null;
  }

  create(): void {
    const coop = this.coop;
    if (coop === null) {
      this.scene.start(TitleScene.KEY);
      return;
    }
    // Letters typed into the code field must reach it: no key is captured on this screen.
    this.input.keyboard?.clearCaptures();
    const runsAtStart = coop.view().runs;
    let leaving = false;
    let copiedAt: number | null = null;

    const button = (label: string): Button => ({
      back: this.add.rectangle(0, 0, 1, 1, UI_COLORS.button).setOrigin(0, 0),
      label: this.add.text(0, 0, label, textStyle(20, TEXT_STYLE.color, true)).setOrigin(0.5),
      rect: { x: 0, y: 0, width: 0, height: 0 },
      enabled: true,
    });
    const buttons: Record<ButtonName, Button> = {
      create: button(COOP_TEXT.createRoom),
      join: button(COOP_TEXT.joinRoom),
      back: button(COOP_TEXT.back),
      copy: button(COOP_TEXT.copyLink),
      start: button(COOP_TEXT.start),
      leave: button(COOP_TEXT.leave),
    };
    const openSwitch = button('');
    const menuButtons: ButtonName[] = ['create', 'join', 'back'];
    const roomButtons: ButtonName[] = ['copy', 'start', 'leave'];
    const heading = this.add
      .text(0, 0, COOP_TEXT.playTogether, textStyle(28, TEXT_STYLE.color, true))
      .setOrigin(0.5);
    const fieldBack = this.add
      .rectangle(0, 0, 1, 1, UI_COLORS.card)
      .setOrigin(0, 0)
      .setStrokeStyle(2, UI_COLORS.cardHighlight);
    const notice = this.add
      .text(0, 0, '', { ...textStyle(16, TEXT_STYLE.mutedColor), align: 'center' })
      .setOrigin(0.5, 0);
    const listHeading = this.add
      .text(0, 0, COOP_TEXT.openRooms, textStyle(20, TEXT_STYLE.color, true))
      .setOrigin(0.5);
    const listText = this.add
      .text(0, 0, '', { ...textStyle(16, TEXT_STYLE.mutedColor), align: 'center' })
      .setOrigin(0.5, 0);
    /** One entry per row the screen has had room for, made by `layout`. */
    const roomRows: RoomRowObjects[] = [];
    const codeText = this.add
      .text(0, 0, '', textStyle(28, TEXT_STYLE.color, true))
      .setOrigin(0, 0.5);
    const status = this.add
      .text(0, 0, '', { ...textStyle(16, TEXT_STYLE.mutedColor), align: 'center' })
      .setOrigin(0.5);
    const hint = this.add
      .text(0, 0, COOP_TEXT.roomHint, textStyle(14, TEXT_STYLE.mutedColor))
      .setOrigin(0.5);
    const cards: RoomCardObjects[] = HERO_KINDS.map((kind) => ({
      back: this.add.rectangle(0, 0, 1, 1, UI_COLORS.card).setOrigin(0, 0),
      hero: addCharacter(this, heroVisual(kind)).setOrigin(0.5),
      name: this.add
        .text(0, 0, HERO_TEXT[kind].name, textStyle(18, TEXT_STYLE.color, true))
        .setOrigin(0, 0.5),
      tags: this.add.text(0, 0, '', textStyle(14, TEXT_STYLE.mutedColor)).setOrigin(0, 0.5),
      rect: { x: 0, y: 0, width: 0, height: 0 },
    }));

    // Chat on the room screen (specs/027-coop-quick-chat research.md R11): the bubbles over the
    // cards, the button and the list over the bubbles.
    const bubbles = createChatBubbles();
    const bubblesView = new ChatBubblesView(this);
    const chatControls = new ChatControls(this);
    let chat: ChatInputState = CHAT_CLOSED;
    let chatItems: ChatItemRect[] = [];
    let chatPress: { readonly pointerId: number; readonly target: ChatTarget } | null = null;
    let listening = false;

    // The code field: a real input over the layout's field, so desktop typing and a phone's
    // keyboard both work (research.md R10).
    const input = document.createElement('input');
    input.type = 'text';
    // No maxLength: a pasted code with spaces or a whole room link is cut after the filter (PR #152
    // review), by `codeFromInput`.
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('autocapitalize', 'characters');
    input.setAttribute('aria-label', COOP_TEXT.joinRoom);
    input.placeholder = COOP_TEXT.codePlaceholder;
    Object.assign(input.style, {
      position: 'fixed',
      background: 'transparent',
      border: 'none',
      outline: 'none',
      color: TEXT_STYLE.color,
      fontFamily: TEXT_STYLE.fontFamily,
      fontWeight: 'bold',
      textAlign: 'center',
      letterSpacing: '0.3em',
      textTransform: 'uppercase',
      padding: '0',
      margin: '0',
      boxSizing: 'border-box',
    });
    input.addEventListener('input', () => {
      const clean = codeFromInput(input.value);
      if (clean !== input.value) input.value = clean;
      fromLink = false;
      selection = forgetLost(selection);
    });
    document.body.appendChild(input);
    let field: Rect = { x: 0, y: 0, width: 0, height: 0 };
    let fieldSize = 24;
    const placeInput = (shown: boolean): void => {
      input.style.display = shown ? 'block' : 'none';
      if (!shown) return;
      const bounds = this.game.canvas.getBoundingClientRect();
      const scale = bounds.width / Math.max(1, this.scale.width);
      Object.assign(input.style, {
        left: `${bounds.left + field.x * scale}px`,
        top: `${bounds.top + field.y * scale}px`,
        width: `${field.width * scale}px`,
        height: `${field.height * scale}px`,
        fontSize: `${fieldSize * scale}px`,
      });
    };

    const view = (): CoopView => coop.view();
    let mode: 'menu' | 'room' = view().role === null ? 'menu' : 'room';
    let screen = { width: this.scale.width, height: this.scale.height };
    /** Only the host has the switch, and only with a relay that knows open rooms (FR-002). */
    const hasSwitch = (): boolean => view().role === 'host' && view().knowsOpen === true;
    let room = roomLayout(screen.width, screen.height, hasSwitch());
    let highlight = Math.max(0, HERO_KINDS.indexOf(view().players[view().local]?.hero ?? 'dash'));

    // The list of open rooms (specs/033-open-rooms FR-001): its layout, or null with a relay that does
    // not know open rooms; the rooms in its rows; the highlight and the press, both by room code.
    const hasList = (): boolean => view().knowsOpen !== false;
    let list: OpenMenuLayout | null = null;
    let drawnRooms: readonly ListedRoom[] = [];
    let selection: ListSelection = NO_SELECTION;
    let rowPress: RowPress | null = null;
    /** The code in the field is a link's, untouched by the player (specs/034-open-room-cases FR-002). */
    let fromLink = false;

    const placeButton = (b: Button, rect: Rect): void => {
      b.rect = rect;
      b.back.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
      b.label.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2);
    };
    const placeText = (text: Phaser.GameObjects.Text, box: TextBox, left = false): void => {
      text.setFontSize(box.size).setWordWrapWidth(box.rect.width);
      if (left) text.setPosition(box.rect.x, box.rect.y + box.rect.height / 2);
      else text.setPosition(box.rect.x + box.rect.width / 2, box.rect.y + box.rect.height / 2);
    };

    const layout = (width: number, height: number): void => {
      screen = { width, height };
      list = hasList() ? openMenuLayout(width, height) : null;
      const menu = list ?? menuLayout(width, height);
      placeText(heading, menu.heading);
      placeButton(buttons.create, menu.create);
      placeButton(buttons.join, menu.join);
      placeButton(buttons.back, menu.back);
      field = menu.field;
      fieldSize = menu.fieldSize;
      fieldBack.setPosition(field.x, field.y).setSize(field.width, field.height);
      notice
        .setFontSize(menu.notice.size)
        .setWordWrapWidth(menu.notice.rect.width)
        .setPosition(menu.notice.rect.x + menu.notice.rect.width / 2, menu.notice.rect.y);
      if (list !== null) {
        placeText(listHeading, list.listHeading);
        // From the top of its area, which can be much taller than the text.
        listText
          .setFontSize(list.list.size)
          .setWordWrapWidth(list.list.rect.width)
          .setPosition(list.list.rect.x + list.list.rect.width / 2, list.list.rect.y);
        list.rows.forEach((place, i) => {
          const row = (roomRows[i] ??= {
            back: this.add.rectangle(0, 0, 1, 1, UI_COLORS.card).setOrigin(0, 0),
            code: this.add.text(0, 0, '', textStyle(20, TEXT_STYLE.color, true)).setOrigin(0, 0.5),
            players: this.add
              .text(0, 0, '', textStyle(16, TEXT_STYLE.mutedColor))
              .setOrigin(0, 0.5),
          });
          row.back
            .setPosition(place.rect.x, place.rect.y)
            .setSize(place.rect.width, place.rect.height);
          placeText(row.code, place.code, true);
          placeText(row.players, place.players, true);
        });
      }
      room = roomLayout(width, height, hasSwitch());
      const chatArea = roomChatArea(width, height, room);
      chatItems = chatList(width, height, chatArea);
      chatControls.layout(room.chat, chatItems, chatArea);
      chatPress = null;
      placeText(codeText, room.code, true);
      placeButton(buttons.copy, room.copy);
      placeButton(buttons.start, room.start);
      placeButton(buttons.leave, room.leave);
      if (room.openSwitch !== null) placeButton(openSwitch, room.openSwitch);
      placeText(status, room.status);
      if (room.hint !== null) placeText(hint, room.hint);
      hint.setData('shown', room.hint !== null);
      room.cards.forEach((place, i) => {
        const card = cards[i];
        if (card === undefined) return;
        card.rect = place.rect;
        card.back
          .setPosition(place.rect.x, place.rect.y)
          .setSize(place.rect.width, place.rect.height);
        const visual = VISUALS[heroVisual(place.hero)];
        card.hero
          .setScale(Math.min(1, place.heroBox / visual.frameSize))
          .setPosition(Math.round(place.heroX), Math.round(place.heroY));
        placeText(card.name, place.name, true);
        placeText(card.tags, place.tags, true);
      });
      draw();
    };

    /**
     * The run's setup from the host's flags (research.md R9): one hero per seat up to the highest of
     * the starters (a seat emptied on the room screen, or in an open room left out at Start, counts
     * as a player who left at once, with a placeholder hero); `?down` ids of the run, ignored when they name every player.
     */
    const hostSetup = (v: CoopView): Omit<RunSetup, 'present'> | null => {
      const ids = coop.starters();
      const seats = v.players.slice(0, (ids.at(-1) ?? -1) + 1);
      if (seats.some((p) => ids.includes(p.id) && p.hero === null)) return null;
      const heroes = seats.map((p) => (ids.includes(p.id) ? p.hero! : HERO_KINDS[0]!));
      const { debug, seed, build, firstBoss, invulnerable, down } = this.options;
      const runDown = debug ? down.filter((id) => id < heroes.length) : [];
      return {
        seed: seed ?? randomSeed(),
        heroes,
        build: debug ? build : [],
        ...(debug && firstBoss !== undefined
          ? {
              firstBossDue: firstBoss.due,
              firstBossKind: firstBoss.kind,
              firstBossRound: firstBoss.round,
            }
          : {}),
        invulnerable: debug && invulnerable,
        down: runDown.length < heroes.length ? runDown : [],
      };
    };
    const startEnabled = (): boolean => coop.canStart();

    const toTitle = (): void => {
      if (leaving) return;
      leaving = true;
      this.scene.start(TitleScene.KEY);
    };
    const leave = (): void => {
      coop.leave();
      toTitle();
    };
    const pick = (index: number): void => {
      const hero: HeroKind | undefined = HERO_KINDS[index];
      if (hero === undefined || mode !== 'room') return;
      highlight = index;
      coop.pick(hero);
      draw();
    };
    const turnSwitch = (): void => {
      if (leaving || mode !== 'room' || room.openSwitch === null) return;
      coop.setOpen(!view().open);
      draw();
    };
    const act = (name: ButtonName): void => {
      if (leaving || !buttons[name].enabled) return;
      selection = forgetLost(selection);
      if (name === 'create') {
        coop.createRoom();
      } else if (name === 'join') {
        coop.joinRoom(input.value);
      } else if (name === 'back' || name === 'leave') {
        leave();
        return;
      } else if (name === 'copy') {
        const link = view().link;
        if (link !== null) {
          void navigator.clipboard?.writeText(link).then(
            () => {
              copiedAt = this.time.now;
            },
            () => undefined,
          );
        }
      } else if (name === 'start') {
        const setup = hostSetup(view());
        if (setup !== null) coop.start(setup);
      }
      draw();
    };

    /** With a create or join on its way, or a seat whose run is still to come, the service takes no other. */
    const free = (v: CoopView): boolean => !v.busy && !v.awaitingState;
    const joinListed = (code: string): void => {
      if (leaving || !free(view())) return;
      coop.joinRoom(code);
      draw();
    };

    const closeChat = (): void => {
      chat = CHAT_CLOSED;
      chatPress = null;
    };
    /** Chat is heard, and its list may be open, only on the room screen (FR-003). */
    const listen = (on: boolean): void => {
      if (on === listening) return;
      listening = on;
      closeChat();
      bubbles.clear();
      coop.setChatListener(
        on ? (player, msg) => bubbles.show(player, msg, performance.now()) : null,
      );
    };
    /** Sends preset `id` (the coop service may refuse it, FR-004) and closes the list. */
    const sendChat = (id: number): void => {
      coop.sendChat(id);
      closeChat();
    };
    const chatTarget = (pointer: Phaser.Input.Pointer): ChatTarget | null =>
      chatTargetAt(room.chat, chat.open ? chatItems : [], pointer.x, pointer.y);
    const placeBubbles = (v: CoopView, active: readonly ActiveBubble[]): PlacedRoomBubble[] => {
      const shown = active.filter((bubble) => v.players[bubble.player]?.present === true);
      const entries = shown.map(({ player, msg }) => ({
        player,
        hero: v.players[player]?.hero ?? null,
        ...bubblesView.measure(player, msg),
      }));
      return placeRoomBubbles(entries, room.cards, room.status.rect);
    };
    this.chat = () => {
      if (mode !== 'room') return null;
      const active = bubbles.active(performance.now());
      return chatSnapshot(room.chat, chat, chatItems, active, placeBubbles(view(), active));
    };

    const lineRoom = (v: CoopView): LineRoom => ({
      players: v.players.filter((p) => p.present).length,
      open: v.open,
    });
    const guestStatus = (v: CoopView): string =>
      v.players[v.local]?.hero === null
        ? COOP_LINES.pickHeroes(lineRoom(v))
        : COOP_TEXT.waitingForHost;
    /**
     * What Start still needs (specs/033-open-rooms data-model.md "Texts"). An open room waits only
     * for those who have picked, so a player on the results counts there only with a pick, and only
     * once the host has one.
     */
    const hostStatus = (v: CoopView): string => {
      const line = lineRoom(v);
      if (line.players < 2) return COOP_LINES.waitingForJoin(line);
      if (startEnabled()) return '';
      const away = v.players
        .filter((p) => p.present && p.id !== v.local && !v.inRoom[p.id])
        .filter((p) => !v.open || (p.hero !== null && v.players[v.local]?.hero !== null))
        .map((p) => p.id);
      return away.length > 0
        ? COOP_LINES.waitingForReturn(line, away)
        : COOP_LINES.pickHeroes(line);
    };

    const draw = (): void => {
      const v = view();
      // A reloaded page that got its seat back waits on the menu for the run state, then goes
      // straight to the run (specs/022-coop-revive-four FR-005).
      mode = v.role === null || v.awaitingState ? 'menu' : 'room';
      const menu = mode === 'menu';
      if (fromLink && linkRefused(v)) {
        fromLink = false;
        input.value = '';
      }
      listen(!menu);
      coop.browse(menu);
      for (const name of menuButtons) {
        buttons[name].back.setVisible(menu);
        buttons[name].label.setVisible(menu);
      }
      heading.setVisible(menu);
      fieldBack.setVisible(menu);
      notice.setVisible(menu);
      const shownNotice =
        v.notice === 'notFound' ||
        v.notice === 'full' ||
        v.notice === 'version' ||
        v.notice === 'started' ||
        v.notice === 'ended' ||
        v.notice === 'couldNotRejoin'
          ? coopNoticeText(v.notice)
          : v.awaitingState
            ? COOP_LINES.rejoining(v.rejoinSeconds ?? 0)
            : v.retakingSeat
              ? COOP_TEXT.retakingSeat
              : '';
      notice.setText(shownNotice);
      placeInput(menu);
      drawList(v, menu);
      const host = v.role === 'host';
      for (const name of roomButtons) {
        const shown = !menu && (name !== 'start' || host);
        buttons[name].back.setVisible(shown);
        buttons[name].label.setVisible(shown);
      }
      codeText.setVisible(!menu).setText(v.code === null ? '' : roomCodeLabel(v.code));
      status.setVisible(!menu);
      // The keys hint only on a screen without touch (PR #152 Web QA).
      hint.setVisible(
        !menu && hint.getData('shown') === true && this.registry.get(TOUCH_SEEN) !== true,
      );
      const switchShown = !menu && room.openSwitch !== null;
      openSwitch.back.setVisible(switchShown);
      openSwitch.label
        .setVisible(switchShown)
        .setText(`${COOP_TEXT.openToEveryone}: ${v.open ? TEXT.on : TEXT.off}`);
      hint.setText(switchShown ? COOP_TEXT.roomHintOpen : COOP_TEXT.roomHint);
      status.setText(host ? hostStatus(v) : guestStatus(v));
      buttons.start.enabled = startEnabled();
      buttons.copy.label.setText(
        copiedAt !== null && this.time.now - copiedAt < COPIED_MS
          ? COOP_TEXT.linkCopied
          : COOP_TEXT.copyLink,
      );
      buttons.create.enabled = free(v);
      buttons.join.enabled = free(v);
      for (const b of Object.values(buttons)) b.back.setAlpha(b.enabled ? 1 : 0.5);
      const own = v.players[v.local]?.hero ?? null;
      cards.forEach((card, i) => {
        const kind = HERO_KINDS[i]!;
        for (const part of [card.back, card.hero, card.name, card.tags]) part.setVisible(!menu);
        card.tags.setText(cardTags(v, kind).join(' '));
        if (own === kind) card.back.setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
        else card.back.setStrokeStyle();
      });
      chatControls.draw(!menu, chat);
      bubblesView.draw(placeBubbles(v, bubbles.active(performance.now())));
      publish(v, shownNotice);
    };

    /** The list of open rooms on the menu: the first rooms, or the line shown instead of rows. */
    const drawList = (v: CoopView, menu: boolean): void => {
      const shown = menu && list !== null;
      drawnRooms = shown ? (v.rooms ?? []).slice(0, list?.rows.length) : [];
      selection = menu ? keepSelection(selection, drawnRooms) : NO_SELECTION;
      listHeading.setVisible(shown);
      listText
        .setVisible(shown && drawnRooms.length === 0)
        .setText(v.rooms === null ? COOP_TEXT.lookingForRooms : COOP_TEXT.noOpenRooms);
      roomRows.forEach((row, i) => {
        const entry = drawnRooms[i];
        for (const part of [row.back, row.code, row.players]) part.setVisible(entry !== undefined);
        if (entry === undefined) return;
        row.back.setAlpha(free(v) ? 1 : 0.5);
        if (entry.code === selection.code) {
          row.back.setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
        } else {
          row.back.setStrokeStyle();
        }
        // One line of text in two styles: the code, then " · 1 of 4 players" right after it.
        row.code.setText(entry.code);
        row.players
          .setText(openRoomRow(entry.code, entry.players).slice(entry.code.length))
          .setX(row.code.x + row.code.width);
      });
    };

    const publish = (v: CoopView, shownNotice: string): void => {
      const menu = mode === 'menu';
      const names = menu
        ? menuButtons
        : roomButtons.filter((n) => n !== 'start' || v.role === 'host');
      this.snapshot = {
        screen: menu ? 'menu' : 'room',
        width: screen.width,
        height: screen.height,
        code: menu ? (input.value === '' ? null : input.value) : v.code,
        notice: menu && shownNotice !== '' ? shownNotice : null,
        buttons: names.map((name) => ({
          name,
          rect: { ...buttons[name].rect },
          enabled: buttons[name].enabled,
        })),
        field: menu ? { ...field } : null,
        cards: menu
          ? []
          : cards.map((card, i) => {
              const kind = HERO_KINDS[i]!;
              return {
                hero: kind,
                rect: { ...card.rect },
                tags: cardTags(v, kind),
              };
            }),
        openRooms:
          menu && list !== null
            ? {
                rows: drawnRooms.map(({ code, players }, i) => ({
                  code,
                  players,
                  text: openRoomRow(code, players),
                  rect: { ...list!.rows[i]!.rect },
                })),
                highlighted: selection.code,
                text: drawnRooms.length === 0 ? listText.text : null,
              }
            : null,
        openSwitch:
          menu || room.openSwitch === null ? null : { on: v.open, rect: { ...room.openSwitch } },
      };
    };

    // A room link joins at once (`?room=<code>`), once per page load, so only this join names the seat;
    // before the first drawing, which asks for the open rooms when no join is on its way.
    if (this.joinCode !== null && view().role === null) {
      input.value = this.joinCode;
      fromLink = true;
      coop.joinRoom(this.joinCode, this.reloadSeat);
      this.joinCode = null;
    }

    layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      input.remove();
      this.snapshot = null;
      // Nothing carries over to the next screen (spec 027).
      listen(false);
      coop.browse(false);
      this.chat = null;
    });

    const ignoreKeysBefore = performance.now();
    const handledKeys = new WeakSet<KeyboardEvent>();
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      if (event.repeat || event.timeStamp < ignoreKeysBefore || handledKeys.has(event)) return;
      handledKeys.add(event);
      const code = event.keyCode;
      if (mode === 'room') {
        // The chat first: while its list is open it takes every key, Escape included.
        const result = chatKey(chatKeyName(code), chat, 'room');
        chat = result.state;
        if (result.send !== null) sendChat(result.send);
        if (result.consumed) return;
      }
      if (code === KEY.ESC) {
        leave();
      } else if (mode === 'menu') {
        if (code === KEY.UP || code === KEY.DOWN) {
          selection = moveSelection(selection, code === KEY.DOWN ? 1 : -1, drawnRooms);
          draw();
        } else if (code === KEY.ENTER) {
          // A typed code, even a partial one, joins (a partial one gives "Room not found"); Enter on
          // an empty field with no highlighted room creates a room (PR #152 review). For a lost
          // highlight the empty field is joined, which says "Room not found" and sends nothing.
          const enter = menuEnter(input.value, selection);
          if (enter.action === 'joinRoom') joinListed(enter.code);
          else act(enter.action === 'create' ? 'create' : 'join');
        }
      } else if (code === KEY.LEFT || code === KEY.UP || code === KEY.A) {
        pick(Math.max(0, highlight - 1));
      } else if (code === KEY.RIGHT || code === KEY.DOWN || code === KEY.D) {
        pick(Math.min(HERO_KINDS.length - 1, highlight + 1));
      } else if (code === KEY.ENTER || code === KEY.SPACE) {
        if (view().role === 'host') act('start');
        else pick(highlight);
      } else if (code === KEY.O) {
        turnSwitch();
      }
    });

    // A button, the switch or a card acts when the same pointer goes down and up on it.
    let press: { readonly pointerId: number; readonly target: PressTarget } | null = null;
    const targetAt = (x: number, y: number): PressTarget | null => {
      const names = mode === 'menu' ? menuButtons : roomButtons;
      for (const name of names) {
        if (buttons[name].back.visible && rectContains(buttons[name].rect, x, y)) return name;
      }
      if (mode !== 'room') return null;
      if (room.openSwitch !== null && rectContains(room.openSwitch, x, y)) return 'openSwitch';
      const index = rectAt(
        cards.map((card) => card.rect),
        x,
        y,
      );
      return index >= 0 ? index : null;
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      if (pointer.wasTouch) this.registry.set(TOUCH_SEEN, true);
      press = null;
      rowPress = null;
      if (mode === 'room') {
        const onChat = chatTarget(pointer);
        chatPress = onChat === null ? null : { pointerId: pointer.id, target: onChat };
        if (onChat !== null) return;
        // A press anywhere else only closes the open list.
        if (chat.open) {
          closeChat();
          return;
        }
      }
      const target = targetAt(pointer.x, pointer.y);
      press = target === null ? null : { pointerId: pointer.id, target };
      const row = roomAt(list?.rows ?? [], drawnRooms, pointer.x, pointer.y);
      rowPress =
        row === null ? null : { pointerId: pointer.id, code: row, x: pointer.x, y: pointer.y };
      // A tap outside the field closes the phone's keyboard.
      if (document.activeElement === input) input.blur();
    });
    /** A pointer that has moved away from where it went down on a row joins nothing (a swipe). */
    const followRowPress = (pointer: Phaser.Input.Pointer): void => {
      if (rowPress?.pointerId !== pointer.id) return;
      rowPress = keepPress(rowPress, pointer.x, pointer.y);
    };
    this.input.on(Phaser.Input.Events.POINTER_MOVE, followRowPress);
    const onUp = (pointer: Phaser.Input.Pointer): void => {
      followRowPress(pointer);
      if (chatPress !== null && chatPress.pointerId === pointer.id) {
        const { target } = chatPress;
        chatPress = null;
        if (pointer.wasCanceled || chatTarget(pointer) !== target) return;
        if (target !== 'button') sendChat(target);
        else if (chat.open) closeChat();
        else chat = { open: true, highlight: 0 };
        return;
      }
      if (rowPress !== null && rowPress.pointerId === pointer.id) {
        // The room the press began on, also when its row has moved since.
        const listed = releasedRoom(rowPress.code, view().rooms ?? []);
        rowPress = null;
        if (pointer.wasCanceled || list === null || listed === null) return;
        if (rectContains(list.list.rect, pointer.x, pointer.y)) joinListed(listed);
        return;
      }
      const pressed = press;
      if (pressed === null || pressed.pointerId !== pointer.id) return;
      press = null;
      if (pointer.wasCanceled || targetAt(pointer.x, pointer.y) !== pressed.target) return;
      if (typeof pressed.target === 'number') pick(pressed.target);
      else if (pressed.target === 'openSwitch') turnSwitch();
      else act(pressed.target);
    };
    this.input.on(Phaser.Input.Events.POINTER_UP, onUp);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, onUp);

    // Each frame: follow the room (a friend joining, picks, a started run, a closed room).
    const onUpdate = (): void => {
      if (leaving) return;
      const v = view();
      if (v.notice === 'connectionLost') {
        toTitle();
        return;
      }
      if (v.role !== null && v.notice === 'closed') {
        // The host left: the guest returns to the select with "The room was closed".
        leave();
        return;
      }
      if (v.runs !== runsAtStart && v.setup !== null && coop.session !== null) {
        leaving = true;
        const data: GameStartData = { coop: true };
        this.scene.start(GameScene.KEY, data);
        return;
      }
      // The relay has just shown that it does not know open rooms, so the menu has no list, or this
      // page has become a host, who has the switch.
      if (hasList() !== (list !== null) || hasSwitch() !== (room.openSwitch !== null))
        layout(screen.width, screen.height);
      else draw();
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
    });
  }
}
