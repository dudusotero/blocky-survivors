import Phaser from 'phaser';
import {
  type CharacterKey,
  GRID_CELL_SIZE,
  LIGHTING,
  TEXT_STYLE,
  UI_COLORS,
  VISUALS,
} from '../assets/manifest';
import type { Sound } from '../audio/sound';
import {
  BOLT_RANGE,
  BOLT_SPEED,
  ENEMY_CAP,
  MAX_EMBER_TILES,
  MAX_CROSSCUT_BARS,
  MAX_ENTOURAGE_DRONES,
  GEM_CAP,
  MAX_BOLTS_PER_SHOT,
  MAX_RIVETS_PER_SHOT,
  MAX_SATELLITES,
  MAX_SKIMMER_TILES,
  MAX_SWATH_SWIPES,
  MAX_TAGALONG_DRONES,
  MAX_STAMPER_BLOCKS,
  TICKS_PER_SECOND,
} from '../core/balance';
import { BOSS_KINDS, ENEMY_KINDS, ENEMY_STATS, isBossKind } from '../core/enemies';
import { HERO_STATS } from '../core/heroes';
import { FUSED_STATS, PASSIVE_KINDS, topLevel, WEAPON_TOP_LEVEL } from '../core/items';
import { isBreatherAlone, newWeaponSlot } from '../core/offers';
import { createRun, stepRun } from '../core/run';
import {
  boltTicks,
  emberstepTicks,
  type Holder,
  maxHealth,
  pulseHalf,
  quakeWideHalf,
  satelliteSpeed,
  skimmerHalf,
  stamperHalf,
  weaponSlot,
  xpToNext,
} from '../core/stats';
import {
  type Bolt,
  type Card,
  EMPTY_COMMAND,
  type Enemy,
  type FirstBoss,
  type Gem,
  type EnemyKind,
  type HeroKind,
  type InputCommand,
  type ItemKind,
  type MergeRecord,
  type Player,
  type RunState,
  type StartItem,
} from '../core/types';
import { JOYSTICK_RADIUS } from '../input/command';
import { TouchJoystick } from '../input/joystick';
import { KeyboardInput } from '../input/keyboard';
import { SkillPress } from '../input/skillPress';
import { swathSummary } from '../core/swath';
import { tagalongSummary } from '../core/tagalong';
import { outerSatellitePositions, satellitePositions } from '../core/weapons';
import type {
  DrawnCharacterEntry,
  DrawnFrame,
  DrawnIcon,
  JoystickSnapshot,
  OfferScreenSnapshot,
  PauseSnapshot,
  BossHudSnapshot,
  ChatSnapshot,
  HoldSnapshot,
  HudBarsSnapshot,
} from '../debug/api';
import {
  applyTick,
  barFlash,
  createCharacterMemory,
  type DrawnCharacter,
  enemyKey,
  floatOffset,
  heroKey,
  IDLE_FPS,
  realTimeIdleFrame,
  resetCharacterMemory,
  shownFrame,
  type Tint,
  tintOf,
} from '../render/characterView';
import { cameraZoom, heroArtRect, heroScreenRect } from '../render/view';
import { EffectsEngine } from '../render/effects/engine';
import { detectPulseGrowth } from '../render/effects/growth';
import {
  detectSkills,
  paintOverclockEdge,
  paintOverclockHalo,
  paintOverclockLine,
} from '../render/effects/skills';
import { createViewRandom, tickHash } from '../render/effects/random';
import { shakeOffset } from '../render/effects/shake';
import {
  detectWeaponEffects,
  emberFlicker,
  paintBolt,
  paintDrone,
  paintEmberTile,
  paintHopwire,
  paintPulseEdge,
  paintQuakeCrack,
  paintSatellite,
  paintSkimmer,
  paintStamperShadow,
  paintSwath,
  paintTracer,
  SKIMMER_SPIN,
  stamperShadowSide,
} from '../render/effects/weapons';
import { overclockOn } from '../core/skills';
import { TURN } from '../core/trig';
import { registerMoments } from '../render/effects/moments';
import type { Effects } from '../render/effects/service';
import { GEM_KEYS, gemVisual, type GemKey } from '../render/gems';
import { resolveMerges } from '../render/gemMerges';
import {
  addCharacter,
  addOutline,
  countWeaponKeys,
  addVisual,
  applyTint,
  drawEmberTile,
  drawPlateshock,
  drawPulse,
  drawRivet,
  emberGlow,
  drawSquare,
  drawTether,
  IdPool,
  ItemIcon,
  iconVisual,
  impactFlashes,
  interpolate,
  type Landing,
  stamperBlockSide,
  STAMPER_FLASH_TICKS,
  drawSwathBar,
  swathBars,
  tagalongTracers,
  TAGALONG_TRACER_TICKS,
  trackLandings,
  trackTiles,
  type TrackedTile,
  VisualPool,
  type Positioned,
  type VisualObject,
} from '../render/visuals';
import { browserStorage, createBestTimeStore, recordRun } from '../save/bestTimes';
import { cardAt, inside, type CardRect } from '../ui/offerLayout';
import {
  COOP_LINE_PADDING,
  coopLineWrapWidth,
  HEALTH_BAR_HEIGHT,
  HEALTH_TEXT_SIZE,
  hudLayout,
  SLOT_LABEL_SIZE,
  slotsShown,
  SLOTS_PER_ROW,
  THUMB,
  XP_BAR_HEIGHT,
  XP_TEXT_SIZE,
} from '../ui/hudLayout';
import {
  friendPausedKey,
  giveUpKey,
  type GiveUpKeyName,
  waitingForGoneKey,
} from '../ui/giveUpInput';
import { rectContains, type ButtonRect, type PauseButtons } from '../ui/optionsLayout';
import { pauseLayout, pauseRows, type PauseRow } from '../ui/pauseLayout';
import {
  COOP_RESULT_ROWS,
  COOP_SUMMARY_ROWS,
  OUT_OF_SYNC_ROWS,
  RESULT_ROWS,
  resultsLayout,
} from '../ui/resultsLayout';
import {
  buildMore,
  buildRow,
  formatTime,
  healthBarText,
  HERO_TEXT,
  levelShort,
  resultsHeading,
  slotLevel,
  TEXT,
  xpBarText,
} from '../ui/text';
import { BossLayer, type BossHudView, NO_BOSS_HUD } from './BossLayer';
import { ChatBubblesView, ChatControls, chatSnapshot } from './ChatView';
import { EffectsLayer, type PlacedLight } from './EffectsLayer';
import { advanceFixedStep } from './fixedStep';
import { GemMergeEffects } from './GemMergeEffects';
import { bounds, GiveUpPanel } from './GiveUpPanel';
import { OfferPanel } from './OfferPanel';
import { SkillView } from './SkillView';
import { closeOptions, openOptions, type OptionsClosedData } from './OptionsScene';
import { TitleScene } from './TitleScene';
import { type ActiveBubble, createChatBubbles } from '../net/chat';
import type { Coop } from '../net/coop';
import { type RunSetup, setupFirstBoss } from '../net/protocol';
import type { LockstepSession, PlayerStatus } from '../net/session';
import {
  PLAYER_TAG,
  playerTagMarks,
  tagAbove,
  REVIVE_RING,
  reviveRingMarks,
  type ReviveRingMark,
} from '../render/coopMarks';
import { TICK_MS } from './fixedStep';
import { COOP_LINES, COOP_TEXT, type LineRoom, playerResult, playerRowLabel } from '../ui/text';
import { bossHudLayout, hudParts } from '../ui/bossHudLayout';
import {
  skillButton,
  skillButtonHit,
  type SkillHud,
  skillHud,
  type SkillPart,
  skillRects,
} from '../ui/skillLayout';
import { placeRunBubbles, type PlacedBubble, type RunBubbleEntry } from '../ui/chatBubbleLayout';
import { CHAT_CLOSED, type ChatInputState, chatKey, chatKeyName } from '../ui/chatInput';
import {
  chatList,
  chatTargetAt,
  type ChatItemRect,
  type ChatTarget,
  runChatButton,
} from '../ui/chatLayout';

/**
 * Start data of the game scene: the hero chosen on the character select, or `coop` for the run the
 * coop service has just started in a room (its setup and lockstep session come from the service).
 */
export interface GameStartData {
  readonly hero?: HeroKind;
  readonly coop?: boolean;
}

/** How runs are set up in this page load (from the URL flags). */
export interface GameOptions {
  /** Test mode (`?debug=1`): every run starts paused at tick 0. */
  readonly debug: boolean;
  /** Seed for every run (`?seed=<n>`); without it each run gets a new random seed. */
  readonly seed: number | undefined;
  /** Test mode only: heroes take no contact damage and collect no gems. */
  readonly invulnerable: boolean;
  /** Test mode only (`?build=`): items every player gets at the start of every run. */
  readonly build: readonly StartItem[];
  /** Test mode only (`?boss=<kind>[:<round>]`): the first boss of every run, due at 0:10. */
  readonly firstBoss: FirstBoss | undefined;
  /** Test mode only (`?down=`): players whose hero starts down in a room's runs this page starts. */
  readonly down: readonly number[];
}

/** The running game as the debug API sees it: the run state and exact pause and step control. */
export interface GameSession {
  readonly state: RunState;
  readonly paused: boolean;
  pause(): void;
  resume(): void;
  /**
   * Runs up to `ticks` core ticks with no input while paused, stopping at game over or at the first
   * level-up whose offer holds the run until the player chooses (after `resume()`); an auto-picked
   * Breather-alone level-up never holds it.
   */
  step(ticks: number): void;
  /** The pause screen or the give-up confirmation as drawn, or null when neither is shown. */
  pauseView(): PauseSnapshot | null;
  /** The level-up offer screen as drawn, or null when no offer of the local player is shown. */
  offerScreen(): OfferScreenSnapshot | null;
  /** The touch joystick as drawn, or null while it is hidden. */
  joystickView(): JoystickSnapshot | null;
  /** The boss HUD as drawn (specs/019-bosses-anvil/contracts/debug-api.md). */
  bossHud(): BossHudSnapshot;
  /** The numbers on the health and experience bars as drawn (specs/026-hud-bar-numbers). */
  hudBars(): HudBarsSnapshot;
  /** The local hero's skill in the HUD as drawn, or null while it is hidden (specs/029-hero-skills). */
  skillHud(): SkillHud | null;
  /** The co-op chat as drawn in a run in a room, else null (specs/027-coop-quick-chat). */
  chatView(): ChatSnapshot | null;
}

/** Game registry key set once a touch has been seen in the page (the Play tap counts). */
export const TOUCH_SEEN = 'touchSeen';

/**
 * Most players of a run this scene draws: one alone, up to four in a room (specs/022-coop-revive-four
 * FR-002). Every per-player pool is sized for it.
 */
const MAX_PLAYERS = 4;
/**
 * Orbit (the shortest timers) under Overclock with Bolt and every passive at the top level: the
 * fastest Bolt.
 */
const MAXED: Holder = {
  hero: 'orbit',
  build: {
    weapons: [newWeaponSlot('bolt', WEAPON_TOP_LEVEL)],
    passives: PASSIVE_KINDS.map((item) => ({ item, level: topLevel(item) })),
  },
  skill: { effect: 1, recharge: 1 },
};
/**
 * At most this many Bolts per player are alive at once (shots in the air × Bolts per shot). The
 * shortest timer is Orbit's Bolt 8 with Tight Spring 5, floor(15 × 70 × 75 / 10000) = 7 ticks,
 * halved to 3 by Overclock, and a Bolt lives 420 / 8 = 52.5 ticks, so (ceil(17.5) + 1) × 8 = 152
 * Bolts; none is dropped from the pool.
 */
const BOLTS_PER_PLAYER =
  (Math.ceil(BOLT_RANGE / BOLT_SPEED / boltTicks(MAXED, MAXED.build.weapons[0]!)) + 1) *
  MAX_BOLTS_PER_SHOT;
const BOLT_POOL = MAX_PLAYERS * BOLTS_PER_PLAYER;
/**
 * Rivetstorm's rivets alive at once per player (specs/018-fusions): as many shots in the air as the
 * fastest Bolt (Rivetstorm keeps Bolt 8's interval), each of `MAX_RIVETS_PER_SHOT` rivets.
 */
const RIVETS_PER_PLAYER =
  (Math.ceil(BOLT_RANGE / BOLT_SPEED / boltTicks(MAXED, newWeaponSlot('rivetstorm', 1))) + 1) *
  MAX_RIVETS_PER_SHOT;
const RIVET_POOL = MAX_PLAYERS * RIVETS_PER_PLAYER;
/** Every enemy kind drawn, the regular kinds then the bosses (specs/019-bosses-anvil). */
const DRAWN_ENEMY_KINDS: readonly EnemyKind[] = [...ENEMY_KINDS, ...BOSS_KINDS];
/** Images of each boss kind: one boss lives at a time. */
const BOSS_POOL = 1;
/**
 * Boss chests drawn at once: chests stay on the ground and Anvil returns every 3:00, so a player who
 * leaves chests behind can have several (specs/019-bosses-anvil).
 */
const CHEST_POOL = 4;
/** Most Hopwire links a hero shows at once: one per hit of its largest strike. */
/**
 * Most Stamper blocks a hero has falling, or flashes showing, at once: four drops of the largest
 * size, two without Overclock (specs/011-new-weapons-1 research.md R5, specs/029-hero-skills
 * research.md R10).
 */
const BLOCKS_PER_PLAYER = 4 * MAX_STAMPER_BLOCKS;
/**
 * Most Skimmer tiles a hero has in flight at once: four throws of the largest size (a tile
 * lives about as long as the shortest interval between throws, twice as long as Overclock's).
 */
const TILES_PER_PLAYER = 4 * MAX_SKIMMER_TILES;
/** Most Scatterskim shards a hero has in flight at once: each of those tiles split (specs/018-fusions R12). */
const SHARDS_PER_PLAYER = FUSED_STATS.scatterskim.shards * TILES_PER_PLAYER;
/** Scatterskim's shards are drawn this share of their hit square, so they read as pieces of a tile. */
const SHARD_SCALE = 0.8;
/** Most satellites a hero can have: one Satellites weapon at its largest count. */
const SATELLITES_PER_PLAYER = MAX_SATELLITES;
/** Most Lodestar blocks a hero can have: two rings at the largest count (specs/018-fusions R12). */
const LODESTARS_PER_PLAYER = 2 * MAX_SATELLITES;
const GRID_TEXTURE = 'grid';

/** Game-over buttons, in highlight order. */
const OVER_RESTART = 0;
const OVER_CHANGE_HERO = 1;
/** Rows of the results screen, in the order of `resultsLayout`'s rows. */
const ROW_HERO = 0;
const ROW_TIME = 1;
const ROW_LEVEL = 2;
const ROW_KILLS = 3;
const ROW_BOSSES = 4;
const ROW_BEST = 5;
/**
 * Rows of a co-op run's results, in the order of `resultsLayout`'s rows (specs/021-online-coop
 * FR-006): the summary, then one row per player of the run from `COOP_SUMMARY_ROWS` on (spec 022 FR-002).
 */
const COOP_ROW_TIME = 0;
const COOP_ROW_KILLS = 1;
const COOP_ROW_BOSSES = 2;
/** Height of a player tag in CSS px (12 px text): a chat bubble sits above it. */
const TAG_HEIGHT = 16;

/** Scene key of the room screen (RoomScene imports this scene, so its class is not imported here). */
const ROOM_SCENE_KEY = 'room';
/** How long "Your friend left" shows (specs/021-online-coop FR-006). */
const FRIEND_LEFT_MS = 3000;
/** How long "Your 30 s are used up" shows (specs/033-open-rooms data-model.md "Texts"). */
const HOLD_USED_UP_MS = 3000;
/** An offer taken for its player this soon after it appeared closed at once, so a line says why. */
const OFFER_AT_ONCE_MS = 1000;
/** A down hero is drawn at this opacity where it fell (specs/021-online-coop FR-004). */
const DOWN_ALPHA = 0.5;
/** Gap between the best time and the `New best` tag before it. */
const NEW_BEST_GAP = 12;
/**
 * Depth step between characters with the same feet row, by id, so the one with the lower id is
 * behind (specs/013-pixel-art research.md R6); far below one world unit for any id of a run.
 */
const DEPTH_PER_ID = 1e-9;

/** A hero or enemy as drawn: its image in the characters layer and its shadow in the ground layer. */
interface CharacterSprite {
  readonly key: CharacterKey;
  readonly image: Phaser.GameObjects.Image;
  readonly shadow: VisualObject;
  /** The tint drawn now (research.md R4, R5). */
  tint: Tint | null;
  setVisible(value: boolean): void;
}
const HIGHLIGHT_WIDTH = 4;

/** Real time the game-over screen ignores input, so keys held at the moment of death do not skip it. */
const RESTART_DELAY_MS = 500;
/** Real time a new offer ignores input, so a held key or a lifted thumb never chooses by accident. */
const OFFER_INPUT_DELAY_MS = 500;
/** Real time the give-up confirmation ignores input, so a double tap or a held key never confirms. */
const CONFIRM_INPUT_DELAY_MS = OFFER_INPUT_DELAY_MS;
const JOYSTICK_KNOB_RADIUS = 24;
const OVERLAY_ALPHA = 0.75;
/** Room around the paused screen's build list inside its panel. */
const LIST_PADDING = 4;
/** A pause row's partner name: in the highlight colour when held, muted otherwise (specs/018-fusions FR-006). */
const PARTNER_HELD_COLOR = `#${UI_COLORS.cardHighlight.toString(16).padStart(6, '0')}`;

/** One slot of the build as the HUD and the paused list draw it. */
interface BuildEntry {
  readonly item: ItemKind;
  readonly level: number;
}

/** True when both lists hold the same items at the same levels, in the same order. */
function sameBuild(drawn: readonly BuildEntry[], current: readonly BuildEntry[]): boolean {
  if (drawn.length !== current.length) return false;
  return drawn.every(
    (entry, i) => entry.item === current[i]?.item && entry.level === current[i]?.level,
  );
}

const KEY = Phaser.Input.Keyboard.KeyCodes;

/**
 * Key codes (`KeyboardEvent.keyCode`) of the give-up confirmation's keys (research.md R8): by code,
 * as every other key of this scene, so the layout's Y is the key labelled Y on QWERTY and the
 * numpad Enter and arrows count too.
 */
const GIVE_UP_KEYS: Partial<Record<number, GiveUpKeyName>> = {
  [KEY.Y]: 'Y',
  [KEY.N]: 'N',
  [KEY.ESC]: 'Escape',
  [KEY.P]: 'P',
  [KEY.LEFT]: 'Left',
  [KEY.UP]: 'Up',
  [KEY.A]: 'A',
  [KEY.RIGHT]: 'Right',
  [KEY.DOWN]: 'Down',
  [KEY.D]: 'D',
  [KEY.ENTER]: 'Enter',
  [KEY.SPACE]: 'Space',
};

/** Unsigned 32-bit seed from the browser's random source; the core only ever receives the seed. */
function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;
}

/**
 * A run: steps the deterministic core at a fixed rate, feeds it the local player's input and draws
 * its state through visual keys. Game rules live in `src/core`; this scene never decides them.
 * Pausing, the game-over screen and Restart are view concerns: they only stop stepping the core or
 * replace the run state.
 */
export class GameScene extends Phaser.Scene implements GameSession {
  static readonly KEY = 'game';

  /** The active session, or null while this scene is not running. */
  session: GameSession | null = null;

  state!: RunState;
  paused = false;

  private readonly options: GameOptions;
  /** The game's sound: plays the events of the steps this scene runs in real time. */
  private readonly gameSound: Sound;
  /** Hero of this session's runs, from the character select; Restart keeps it. In a room, the local hero. */
  private hero: HeroKind = 'dash';
  /** Online co-op (specs/021-online-coop), or null when no relay address is known. */
  private readonly coop: Coop | null;
  /** The lockstep session of a run in a room, or null for a run alone. */
  private lockstep: LockstepSession | null = null;
  /** The setup of a run in a room. */
  private setup: RunSetup | null = null;
  /** Id of the player this browser controls and the camera follows (0 alone, the room's id in a room). */
  private localId = 0;
  /** The local offer whose card was pressed in a room: its choice rides in a command (research.md R3). */
  private chosenOffer: readonly Card[] | null = null;
  /**
   * The co-op line over the field: "Your friend left" for 3 s, "Waiting for your friend…" after 1 s
   * of waiting for the friend's commands, or "You are down. Watching your friend.".
   */
  private waitingLine!: Phaser.GameObjects.Text;
  /** The Out of sync line, in place of the results rows (specs/021-online-coop FR-007). */
  private syncLine!: Phaser.GameObjects.Text;
  /** The friend's pause screen in a room: "Your friend paused" with Leave. */
  private friendPanel!: GiveUpPanel;
  /**
   * A pointer pressed on Leave of the friend's pause screen or of the waiting screen for a choice: it
   * opens the confirmation if lifted on it.
   */
  private friendPress: { readonly pointerId: number } | null = null;
  /** The two hashes differed: the run view ended on the Out of sync screen (FR-007). */
  private desynced = false;
  /**
   * The last player who counted as gone or left in this run and the scene time it happened, for the
   * left line (specs/022-coop-revive-four "Lines about other players"), or null.
   */
  private leftLine: {
    readonly id: number;
    readonly at: number;
    readonly kind: 'left' | 'gone' | 'back';
  } | null = null;
  /** Each player's status at the last frame, to notice who just went (here → gone or left). */
  private lastStatus: readonly PlayerStatus[] = [];
  /** Players back from gone whose first command is not taken yet. */
  private returning = new Set<number>();
  /** The heading the friend's pause screen (or the rejoining or waiting screen) shows now. */
  private friendHeading = '';
  /** The hint that screen shows now. */
  private friendHint = '';
  /** When "Your 30 s are used up" began to show (`performance.now()`), or null. */
  private usedUpAt: number | null = null;
  /** When the offer on screen appeared (`performance.now()`, which also runs under Options). */
  private offerSince = 0;
  /** The players the panel's waiting line names now, in id order. */
  private choosing: readonly number[] = [];
  /**
   * Options was asked for and has not closed yet. Phaser opens it at the next frame, and until then
   * this scene does not count as paused (specs/034-open-room-cases FR-004).
   */
  private optionsOpen = false;
  /** The countdown of a hold as drawn in the last frame, or null. */
  private holdDrawn: HoldSnapshot | null = null;
  /** The last drawn frame found the run waiting for a gone player (specs/031-coop-wait-reconnect). */
  private waitDrawn = false;
  /** `coop.endRun()` was sent for this run (once, when its results or Out of sync appear). */
  private endSent = false;
  private accumulator = 0;
  /** Scene time when the game-over screen appeared, or null while the run goes on. */
  private overAt: number | null = null;
  /** The local player's offer shown on screen (the core's array), or null. */
  private shownOffer: readonly Card[] | null = null;
  /** Scene time from which the shown offer accepts input, or null while none is shown. */
  private offerShownAt: number | null = null;
  /** Highlighted card of the shown offer. */
  private highlight = 0;
  /** A pointer pressed on a card of a ready offer: it chooses that card if it is lifted over it. */
  private cardPress: { readonly pointerId: number; readonly index: number } | null = null;
  /**
   * The auto-pick checkbox of a shown Breather-alone offer (specs/014-auto-pick-breather data-model.md):
   * whether it is ticked (view state, sent only with the choice) and a press that started on it.
   */
  private autoTicked = false;
  private checkboxPress: { readonly pointerId: number } | null = null;
  /** Keeps one best time per hero in the browser, with an in-memory fallback. */
  private readonly bestTimes = createBestTimeStore(browserStorage());
  /** The hero's best and whether this run set it, recorded once when the results screen appears. */
  private result: { readonly best: number; readonly isNew: boolean } | null = null;
  /** Highlighted game-over button: Restart or Change hero. */
  private overHighlight = OVER_RESTART;
  /** A pointer pressed on a ready game-over button: it acts if it is lifted over the same button. */
  private overPress: { readonly pointerId: number; readonly index: number } | null = null;
  /** True between the game's HIDDEN and VISIBLE events. */
  private pageHidden = false;
  /** A pointer pressed on a pause-screen button: it acts if it is lifted over the same button. */
  private pausePress: { readonly pointerId: number; readonly target: keyof PauseButtons } | null =
    null;
  /** Where the pause screen's Options, quick-mute and Give up buttons are. */
  private pauseRects: PauseButtons | null = null;
  /**
   * Scene time from which the give-up confirmation accepts input; null while it is hidden or the
   * page is hidden (the update loop sets it again once the page is back).
   */
  private confirmShownAt: number | null = null;
  /** A pointer pressed on a ready confirmation button: it acts if it is lifted over the same button. */
  private confirmPress: { readonly pointerId: number; readonly target: 'giveUp' | 'back' } | null =
    null;
  private giveUpPanel!: GiveUpPanel;
  /** Key events older than this (the scene's start, the last Options close) belonged to another screen. */
  private ignoreKeysBefore = 0;
  /** Key events already handled: Phaser replays its queued events when several land in a frame. */
  private handledKeys = new WeakSet<KeyboardEvent>();
  private keyboard!: KeyboardInput;
  private readonly joystick = new TouchJoystick();
  private grid!: Phaser.GameObjects.TileSprite;
  /** One character per player, by player id. */
  private heroes: CharacterSprite[] = [];
  /** The revive rings of the down friends, in the world (specs/022-coop-revive-four FR-001). */
  private reviveRingGraphics!: Phaser.GameObjects.Graphics;
  /** One tag text per player id, drawn above each other player's hero (FR-002). */
  private tagTexts: Phaser.GameObjects.Text[] = [];
  /** The rings and tags drawn in the last frame, for `drawn()`. */
  private drawnRings: readonly ReviveRingMark[] = [];
  private drawnTags: readonly { readonly player: number; readonly text: string }[] = [];
  /** Animation and facing of every character alive (src/render/characterView.ts). */
  private readonly characterMemory = createCharacterMemory();
  /** World point the main camera centres on in the frame drawn (the local hero's centre). */
  private cameraCentre = { x: 0, y: 0 };
  /** Whether the frame drawn shows the heroes idling on real time (the pause screen). */
  private heroesIdleOnRealTime = false;
  /** Whether the local hero's health bar flashes now (research.md R4). */
  private healthBarFlash = false;
  private pulses: VisualObject[] = [];
  /** Each player's Plateshock area and its two plated edge outlines (specs/018-fusions). */
  private plateshockAreas: VisualObject[] = [];
  private plateshockEdges: Phaser.GameObjects.Rectangle[][] = [];
  private satellites!: VisualPool;
  /** Lodestar's magnet blocks of both rings, and one `weapon.lodestarTether` per block. */
  private lodestars!: VisualPool;
  private lodestarTethers: VisualObject[] = [];
  /** Lodestar block positions of the frame being drawn, reused every frame. */
  private lodestarEntities: Positioned[] = [];
  /** One `weapon.tether` per possible satellite, under the heroes and the satellites. */
  private tethers: VisualObject[] = [];
  /** `BLOCKS_PER_PLAYER` Stamper shadows, blocks and impact flashes per player, over the enemies. */
  private stamperShadows: VisualObject[] = [];
  private stamperBlocks: VisualObject[] = [];
  private stamperFlashes: VisualObject[] = [];
  /** Each player's Stamper landings the view remembers for their flashes, by player id. */
  private landings: Landing[][] = [];
  /** `TILES_PER_PLAYER` `weapon.skimmerTile` objects per player, over the enemies. */
  private tileObjects: VisualObject[] = [];
  /** Quakeblock's shadows, blocks and cracked wide squares: Stamper's counts (specs/018-fusions). */
  private quakeShadows: VisualObject[] = [];
  private quakeBlocks: VisualObject[] = [];
  private quakeCracks: Phaser.GameObjects.Rectangle[] = [];
  /** Scatterskim's tiles (Skimmer's count) and shards per player (specs/018-fusions). */
  private scatterTiles: VisualObject[] = [];
  private scatterShards: VisualObject[] = [];
  /** Hopwire and Forkwire links painted in the frame drawn, for `drawn().weaponKeys`. */
  private paintedLinks = { hopwire: 0, forkwire: 0 };
  /** Each player's Skimmer tiles as the view tracks them for drawing between ticks, by player id. */
  private tileTracks: TrackedTile[][] = [];
  private nextTileId = 0;
  /** `MAX_EMBER_TILES` `weapon.emberTile` objects per player, under the enemies. */
  private emberTileObjects: VisualObject[] = [];
  /** `MAX_SWATH_SWIPES` `weapon.swathBar` objects per player, over the enemies. */
  private swathBarObjects: VisualObject[] = [];
  /** `MAX_TAGALONG_DRONES` `weapon.tagalongTracer` objects per player, over the enemies. */
  private tracerObjects: VisualObject[] = [];
  /** `MAX_TAGALONG_DRONES` `weapon.tagalongDrone` objects per player, over the tracers. */
  private droneObjects: VisualObject[] = [];
  /** Crosscut's bars, Cinderpath's tiles and Entourage's drones, tracers and splash rings (specs/018-fusions). */
  private crosscutBarObjects: VisualObject[] = [];
  private cinderTileObjects: VisualObject[] = [];
  private entourageDrones: VisualObject[] = [];
  private entourageTracers: VisualObject[] = [];
  private entourageSplashes: Phaser.GameObjects.Rectangle[] = [];
  /** Satellite positions of the frame being drawn, reused every frame. */
  private satelliteEntities: Positioned[] = [];
  /**
   * One pool of characters per enemy kind, each sized for the whole cap (research.md R7); a boss
   * kind's pool holds one (specs/019-bosses-anvil: one boss lives at a time).
   */
  private enemyPools!: Record<EnemyKind, IdPool<CharacterSprite>>;
  /** Enemies of each kind in the frame being drawn, reused every frame. */
  private readonly enemiesByKind: Record<EnemyKind, Enemy[]> = {
    cube: [],
    chip: [],
    slab: [],
    anvil: [],
    streak: [],
    glyph: [],
  };
  private bolts!: VisualPool;
  /** Rivetstorm's rivets: Bolt entities with `rivet` set, drawn as long bars (specs/018-fusions). */
  private rivets!: VisualPool;
  /** The run's Bolts and rivets split for their pools, reused every frame. */
  private readonly plainBolts: Bolt[] = [];
  private readonly rivetBolts: Bolt[] = [];
  /** The boss chests on the ground (specs/019-bosses-anvil), matched to chests by id. */
  private chests!: IdPool<VisualObject>;
  /** Gems by look (specs/015-merging-gems R8): one pool per gem key. */
  private gemPools!: Record<GemKey, VisualPool>;
  /** The gems of the frame being drawn, by key, reused every frame. */
  private readonly gemsByKey: Record<GemKey, Gem[]> = {
    'pickup.xp': [],
    'pickup.xpMedium': [],
    'pickup.xpLarge': [],
  };
  /** Each gem's key in the last draw, for the size of its slide when it is absorbed. */
  private readonly gemKeys = new Map<number, GemKey>();
  /** Each gem's object in the last draw, where slides end. */
  private readonly gemObjects = new Map<number, VisualObject>();
  /** Gem ids on the field, rebuilt when a frame's merges are resolved. */
  private readonly liveGemIds = new Set<number>();
  /** The merge records of the ticks run in this frame, in order (research.md R6). */
  private readonly frameMerges: MergeRecord[] = [];
  private mergeEffects!: GemMergeEffects;
  /**
   * The view's effects, ticked with every run tick this scene runs (specs/017-power-glow R4); one for
   * the page, its memory forgotten on every new run.
   */
  private readonly effects: EffectsEngine;
  private effectsLayer!: EffectsLayer;
  /** The page's effects settings (Reduce effects), read when drawing burning paths. */
  private readonly effectsSettings: Effects;
  /** The bosses' warnings on the floor, their pose cues and the boss HUD (specs/019-bosses-anvil). */
  private bossLayer!: BossLayer;
  /** What the boss HUD showed in the frame drawn. */
  private bossHudView: BossHudView = NO_BOSS_HUD;
  /** The heroes' lights of the frame being drawn, reused every frame. */
  private readonly heroLights: PlacedLight[] = [];
  /** Each hero's drawn centre in the frame being drawn, by player id, for effects that follow it. */
  private readonly heroPositions: { x: number; y: number }[] = [];
  private readonly heroAt = (player: number): { x: number; y: number } | undefined =>
    this.heroPositions[player];
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private healthBack!: Phaser.GameObjects.Rectangle;
  private healthFill!: Phaser.GameObjects.Rectangle;
  private xpBack!: Phaser.GameObjects.Rectangle;
  private xpFill!: Phaser.GameObjects.Rectangle;
  /** The numbers drawn over the health and experience bars (spec 026 research.md R4). */
  private healthText!: Phaser.GameObjects.Text;
  private xpText!: Phaser.GameObjects.Text;
  private levelLabel!: Phaser.GameObjects.Text;
  private timer!: Phaser.GameObjects.Text;
  /** HUD build slots: weapon slots 1–6, then passive slots 1–6 (research.md R11). */
  private slotIcons: ItemIcon[] = [];
  private slotLabels: Phaser.GameObjects.Text[] = [];
  /** Paused screen's build list rows, weapons first (research.md R12). */
  private buildRows: Phaser.GameObjects.Text[] = [];
  /** Each row's partner name, a second text right after the row's item text (specs/018-fusions R15). */
  private buildPartners: Phaser.GameObjects.Text[] = [];
  /** The list's rows with their partners, in build order, and the ones drawn by the last layout. */
  private pauseRowInfo: PauseRow[] = [];
  private pauseRowsDrawn: PauseRow[] = [];
  /** "+n more" rows ending the list's columns when the whole build does not fit (small screens). */
  private moreRows: Phaser.GameObjects.Text[] = [];
  /** Dark panel behind the list, so it reads over the hero and the world. */
  private buildPanel!: Phaser.GameObjects.Rectangle;
  /** The build the slots and the list were last drawn for; null forces a redraw. */
  private drawnBuild: { weapons: BuildEntry[]; passives: BuildEntry[] } | null = null;
  /** How many weapons and passives the paused screen's list shows. */
  private listed = { weapons: 0, passives: 0 };
  private offerPanel!: OfferPanel;
  private pauseButton!: Phaser.GameObjects.Container;
  private pausedOverlay!: Phaser.GameObjects.Container;
  private pausedLabel!: Phaser.GameObjects.Text;
  private resumeHint!: Phaser.GameObjects.Text;
  private pauseOptionsButton!: Phaser.GameObjects.Rectangle;
  private pauseOptionsLabel!: Phaser.GameObjects.Text;
  private pauseMuteButton!: Phaser.GameObjects.Rectangle;
  private pauseMuteLabel!: Phaser.GameObjects.Text;
  private pauseGiveUpButton!: Phaser.GameObjects.Rectangle;
  private pauseGiveUpLabel!: Phaser.GameObjects.Text;
  private gameOverOverlay!: Phaser.GameObjects.Container;
  private dim!: Phaser.GameObjects.Rectangle;
  private gameOverLabel!: Phaser.GameObjects.Text;
  private rowLabels: Phaser.GameObjects.Text[] = [];
  private rowValues: Phaser.GameObjects.Text[] = [];
  private newBestTag!: Phaser.GameObjects.Text;
  private restartButton!: Phaser.GameObjects.Rectangle;
  private restartLabel!: Phaser.GameObjects.Text;
  private changeHeroButton!: Phaser.GameObjects.Rectangle;
  private changeHeroLabel!: Phaser.GameObjects.Text;
  private joystickBase!: Phaser.GameObjects.Arc;
  private joystickKnob!: Phaser.GameObjects.Arc;
  /** Co-op chat (specs/027-coop-quick-chat): the list's state, a press waiting for its release. */
  private chat: ChatInputState = CHAT_CLOSED;
  private chatPress: { readonly pointerId: number; readonly target: ChatTarget } | null = null;
  /** This screen's chat bubbles, in real time; new for each run's screen (research.md R3). */
  private readonly chatBubbles = createChatBubbles();
  private chatControls!: ChatControls;
  private chatItems: ChatItemRect[] = [];
  private chatBubblesView!: ChatBubblesView;
  /** The local hero's skill in the HUD and the press waiting for a command (specs/029-hero-skills). */
  private skillView!: SkillView;
  private readonly skillPress = new SkillPress();

  constructor(options: GameOptions, sound: Sound, effects: Effects, coop: Coop | null = null) {
    super(GameScene.KEY);
    this.options = options;
    this.coop = coop;
    this.gameSound = sound;
    this.effectsSettings = effects;
    // Spark directions and jitter are view-only: their seed never reaches the core.
    this.effects = new EffectsEngine(effects, createViewRandom(randomSeed()));
    this.effects.register(detectWeaponEffects);
    this.effects.register(detectPulseGrowth);
    this.effects.register(detectSkills);
    registerMoments(this.effects);
  }

  /**
   * Keeps the hero chosen on the character select for this session (Dash without one); for a run in
   * a room, its setup, lockstep session and the local player id from the coop service.
   */
  init(data: GameStartData): void {
    const coop = this.coop;
    const setup = coop?.view().setup ?? null;
    const session = coop?.session ?? null;
    if (data.coop === true && coop !== null && setup !== null && session !== null) {
      this.lockstep = session;
      this.setup = setup;
      this.localId = session.local;
      this.hero = setup.heroes[session.local] ?? 'dash';
      return;
    }
    this.lockstep = null;
    this.setup = null;
    this.localId = 0;
    this.hero = data.hero ?? 'dash';
  }

  create(): void {
    // A theme still fading after a skip of the opening never plays over the run (specs/025-title-opening FR-005).
    this.gameSound.fadeTheme(0);
    this.createGridTexture();
    this.grid = this.add.tileSprite(0, 0, 1, 1, GRID_TEXTURE).setOrigin(0, 0);
    this.effectsLayer = new EffectsLayer(this);
    this.bossLayer = new BossLayer(this);
    // Created before the gems and the enemies, so burning tiles lie under both and a gem on a glowing
    // tile keeps its own colour (specs/012-new-weapons-2 R9).
    this.emberTileObjects = Array.from({ length: MAX_PLAYERS * MAX_EMBER_TILES }, () =>
      addVisual(this, 'weapon.emberTile', 0, 0).setVisible(false),
    );
    this.cinderTileObjects = Array.from({ length: MAX_PLAYERS * MAX_EMBER_TILES }, () =>
      addVisual(this, 'weapon.cinderTile', 0, 0).setVisible(false),
    );
    this.gemPools = {
      'pickup.xp': new VisualPool(this, 'pickup.xp', GEM_CAP),
      'pickup.xpMedium': new VisualPool(this, 'pickup.xpMedium', GEM_CAP),
      'pickup.xpLarge': new VisualPool(this, 'pickup.xpLarge', GEM_CAP),
    };
    this.mergeEffects = new GemMergeEffects(this);
    this.chests = new IdPool(
      Array.from({ length: CHEST_POOL }, () =>
        addVisual(this, 'pickup.chest', 0, 0).setVisible(false),
      ),
    );
    this.pulses = this.runHeroes().map(() =>
      addVisual(this, 'effect.pulse', 0, 0).setVisible(false),
    );
    this.plateshockAreas = this.runHeroes().map(() =>
      addVisual(this, 'weapon.plateshockArea', 0, 0).setVisible(false),
    );
    this.plateshockEdges = this.runHeroes().map(() =>
      [0, 1].map(() => addOutline(this, 'weapon.plateshockEdge', 0, 0).setVisible(false)),
    );
    const pools: Partial<Record<EnemyKind, IdPool<CharacterSprite>>> = {};
    for (const kind of DRAWN_ENEMY_KINDS) {
      const size = isBossKind(kind) ? BOSS_POOL : ENEMY_CAP;
      pools[kind] = new IdPool(
        Array.from({ length: size }, () => this.addCharacterSprite(enemyKey(kind))),
      );
    }
    this.enemyPools = pools as Record<EnemyKind, IdPool<CharacterSprite>>;
    this.bolts = new VisualPool(this, 'projectile.bolt', BOLT_POOL);
    this.rivets = new VisualPool(this, 'weapon.rivet', RIVET_POOL);
    this.tethers = Array.from({ length: MAX_PLAYERS * SATELLITES_PER_PLAYER }, () =>
      addVisual(this, 'weapon.tether', 0, 0).setVisible(false),
    );
    this.lodestarTethers = Array.from({ length: MAX_PLAYERS * LODESTARS_PER_PLAYER }, () =>
      addVisual(this, 'weapon.lodestarTether', 0, 0).setVisible(false),
    );
    const blockObjects = (
      key: 'weapon.stamperShadow' | 'weapon.stamperBlock' | 'effect.stamperImpact',
    ) =>
      Array.from({ length: MAX_PLAYERS * BLOCKS_PER_PLAYER }, () =>
        addVisual(this, key, 0, 0).setVisible(false),
      );
    this.stamperShadows = blockObjects('weapon.stamperShadow');
    this.stamperFlashes = blockObjects('effect.stamperImpact');
    this.stamperBlocks = blockObjects('weapon.stamperBlock');
    this.tileObjects = Array.from({ length: MAX_PLAYERS * TILES_PER_PLAYER }, () =>
      addVisual(this, 'weapon.skimmerTile', 0, 0).setVisible(false),
    );
    this.quakeShadows = Array.from({ length: MAX_PLAYERS * BLOCKS_PER_PLAYER }, () =>
      addVisual(this, 'weapon.quakeShadow', 0, 0).setVisible(false),
    );
    this.quakeBlocks = Array.from({ length: MAX_PLAYERS * BLOCKS_PER_PLAYER }, () =>
      addVisual(this, 'weapon.quakeBlock', 0, 0).setVisible(false),
    );
    this.quakeCracks = Array.from({ length: MAX_PLAYERS * BLOCKS_PER_PLAYER }, () =>
      addOutline(this, 'weapon.quakeCrack', 0, 0).setVisible(false),
    );
    this.scatterTiles = Array.from({ length: MAX_PLAYERS * TILES_PER_PLAYER }, () =>
      addVisual(this, 'weapon.scatterTile', 0, 0).setVisible(false),
    );
    this.scatterShards = Array.from({ length: MAX_PLAYERS * SHARDS_PER_PLAYER }, () =>
      addVisual(this, 'weapon.scatterShard', 0, 0).setVisible(false),
    );
    this.swathBarObjects = Array.from({ length: MAX_PLAYERS * MAX_SWATH_SWIPES }, () =>
      addVisual(this, 'weapon.swathBar', 0, 0).setVisible(false),
    );
    this.tracerObjects = Array.from({ length: MAX_PLAYERS * MAX_TAGALONG_DRONES }, () =>
      addVisual(this, 'weapon.tagalongTracer', 0, 0).setVisible(false),
    );
    this.droneObjects = Array.from({ length: MAX_PLAYERS * MAX_TAGALONG_DRONES }, () =>
      addVisual(this, 'weapon.tagalongDrone', 0, 0).setVisible(false),
    );
    this.crosscutBarObjects = Array.from({ length: MAX_PLAYERS * MAX_CROSSCUT_BARS }, () =>
      addVisual(this, 'weapon.crosscutBar', 0, 0).setVisible(false),
    );
    const entourage = (key: 'weapon.entourageDrone' | 'weapon.entourageTracer') =>
      Array.from({ length: MAX_PLAYERS * MAX_ENTOURAGE_DRONES }, () =>
        addVisual(this, key, 0, 0).setVisible(false),
      );
    this.entourageTracers = entourage('weapon.entourageTracer');
    this.entourageDrones = entourage('weapon.entourageDrone');
    this.entourageSplashes = Array.from({ length: MAX_PLAYERS * MAX_ENTOURAGE_DRONES }, () =>
      addOutline(this, 'weapon.entourageSplash', 0, 0).setVisible(false),
    );
    this.heroes = this.runHeroes().map((hero) => this.addCharacterSprite(heroKey(hero)));
    this.satellites = new VisualPool(this, 'weapon.satellite', MAX_PLAYERS * SATELLITES_PER_PLAYER);
    this.lodestars = new VisualPool(this, 'weapon.lodestar', MAX_PLAYERS * LODESTARS_PER_PLAYER);

    // The world is drawn in three layers (specs/013-pixel-art research.md R6): the floor under
    // every character, the characters sorted by their feet, and the weapons over every character.
    const ground = this.add.layer([
      this.grid,
      // The lights' glow on the floor, under everything that lies on it (specs/017-power-glow R1).
      ...this.effectsLayer.floorGlows,
      ...this.emberTileObjects,
      ...this.cinderTileObjects,
      ...GEM_KEYS.flatMap((key) => this.gemPools[key].objects),
      ...this.chests.objects,
      ...this.mergeEffects.objects,
      ...this.pulses,
      ...this.plateshockAreas,
      ...this.plateshockEdges.flat(),
      ...this.stamperShadows,
      ...this.quakeShadows,
      ...this.quakeCracks,
      // Floor effects: over the gems and their slides, under the character shadows (R13).
      this.effectsLayer.floorFx,
      // Boss warnings on the floor, under every character (specs/019-bosses-anvil R17).
      this.bossLayer.floor,
      ...this.heroes.map((c) => c.shadow),
      ...DRAWN_ENEMY_KINDS.flatMap((kind) => this.enemyPools[kind].objects.map((c) => c.shadow)),
    ]);
    const characters = this.add.layer([
      // Streak's afterimages, under every character (specs/024-bosses-streak-glyph R12).
      ...this.bossLayer.afterimages,
      ...this.heroes.map((c) => c.image),
      ...DRAWN_ENEMY_KINDS.flatMap((kind) => this.enemyPools[kind].objects.map((c) => c.image)),
    ]);
    this.reviveRingGraphics = this.add.graphics();
    this.tagTexts = Array.from({ length: MAX_PLAYERS }, () =>
      this.add
        .text(0, 0, '', {
          fontFamily: TEXT_STYLE.fontFamily,
          fontSize: `${PLAYER_TAG.fontSize}px`,
          color: PLAYER_TAG.color,
        })
        .setOrigin(0.5, 1)
        .setVisible(false),
    );
    const air = this.add.layer([
      ...this.bolts.objects,
      ...this.rivets.objects,
      ...this.tethers,
      ...this.lodestarTethers,
      ...this.stamperFlashes,
      ...this.stamperBlocks,
      ...this.quakeBlocks,
      ...this.tileObjects,
      ...this.scatterTiles,
      ...this.scatterShards,
      ...this.swathBarObjects,
      ...this.crosscutBarObjects,
      ...this.tracerObjects,
      ...this.droneObjects,
      ...this.entourageSplashes,
      ...this.entourageTracers,
      ...this.entourageDrones,
      ...this.satellites.objects,
      ...this.lodestars.objects,
      ...this.bossLayer.runes,
      this.effectsLayer.airFx,
      this.reviveRingGraphics,
      ...this.tagTexts,
    ]);

    const uiObjects = this.createInterface();

    // The world is drawn by the zoomed main camera, the interface by an unzoomed one on top.
    this.uiCamera = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    this.uiCamera.ignore([ground, characters, air]);
    this.cameras.main.ignore(uiObjects);

    this.keyboard = new KeyboardInput(this);
    // The key that started the run, pressed on the screen before, never acts here.
    this.ignoreKeysBefore = performance.now();
    // One handler for every key that pauses, resumes or restarts, so a key never acts twice.
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, this.onKeyDown, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onPointerUp, this);

    // Switching apps or tabs pauses the run; it stays paused until the player resumes. An open
    // offer already holds the run: it stays on screen and its input delay starts again on return.
    const onHidden = (): void => {
      this.pageHidden = true;
      // The confirmation stays; its input delay starts again once the page is back.
      this.confirmShownAt = null;
      this.confirmPress = null;
      // In a room a hidden page stops sending commands, so it always holds the shared pause (FR-005).
      if (this.shownOffer === null || this.lockstep !== null) {
        this.pause();
        if (this.shownOffer === null) return;
      }
      this.offerShownAt = null;
      this.cardPress = null;
      this.checkboxPress = null;
      this.joystick.reset();
    };
    const onVisible = (): void => {
      this.pageHidden = false;
    };
    this.game.events.on(Phaser.Core.Events.HIDDEN, onHidden);
    this.game.events.on(Phaser.Core.Events.VISIBLE, onVisible);
    // Back from Options: the run is still paused; the key that closed Options never acts here.
    const onResume = (_sys: Phaser.Scenes.Systems, data?: OptionsClosedData): void => {
      this.optionsOpen = false;
      this.ignoreKeysBefore = Math.max(this.ignoreKeysBefore, data?.closedAt ?? performance.now());
      this.pausePress = null;
      this.joystick.reset();
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);

    this.layout(this.scale.width, this.scale.height);
    const onResize = (size: Phaser.Structs.Size): void => this.layout(size.width, size.height);
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
      this.game.events.off(Phaser.Core.Events.HIDDEN, onHidden);
      this.game.events.off(Phaser.Core.Events.VISIBLE, onVisible);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      // Nothing of the run is on screen any more: the live counts fall to 0 (contracts/debug-api.md).
      this.effects.reset();
      this.effects.setFrameLights(0);
      this.session = null;
      // Chat shows on the screen where it arrives; nothing carries over (spec 027, PR #196 review).
      this.coop?.setChatListener(null);
      this.chatBubbles.clear();
      this.coop?.setHoldListener(null);
      this.game.events.off(Phaser.Core.Events.POST_STEP, onPostStep);
    });
    // A page that comes back to an open room's run restarts this scene in `update`, which stands still
    // under Options: the others would wait for this page with no clock (specs/033-open-rooms US3).
    const onPostStep = (): void => {
      if (this.scene.isPaused() && this.sessionReplaced() && this.lineRoom().open) {
        closeOptions(this);
      }
    };

    this.startRun();
    this.session = this;
    this.chat = CHAT_CLOSED;
    this.chatPress = null;
    this.chatBubbles.clear();
    if (this.lockstep !== null) {
      this.coop?.setChatListener((player, msg) => {
        // A seat with no hero in this run (spec 022's late joiner, an empty seat) shows nothing.
        if (this.state.players[player] === undefined || this.skipped(player)) return;
        this.chatBubbles.show(player, msg, performance.now());
      });
      this.coop?.setHoldListener(() => this.endHold());
      this.game.events.on(Phaser.Core.Events.POST_STEP, onPostStep);
    }
  }

  /** A hidden character of `key`: its image and its shadow, shown and hidden together. */
  private addCharacterSprite(key: CharacterKey): CharacterSprite {
    // Heroes and enemies take the field's light; their shadows stay unlit (R1).
    const image = addCharacter(this, key).setVisible(false).setLighting(true);
    const shadow = addVisual(this, 'shadow.character', 0, 0).setVisible(false);
    return {
      key,
      image,
      shadow,
      tint: null,
      setVisible(value: boolean) {
        image.setVisible(value);
        shadow.setVisible(value);
      },
    };
  }

  /**
   * Draws `sprite` for the character `id` centred at (x, y) with half size `half`: its feet on the
   * middle of the square's bottom edge, its frame and side from `drawn` (or `frame` when given), in
   * front of every character whose feet are higher, on its shadow.
   */
  private placeCharacter(
    sprite: CharacterSprite,
    id: number,
    x: number,
    y: number,
    half: number,
    drawn: DrawnCharacter | undefined,
    frame?: string,
    at: number = this.state.tick,
  ): void {
    const visual = VISUALS[sprite.key];
    const feet = y + half;
    // A rotating sprite (Streak) flies: drawn at the body's centre, turned, never mirrored and with
    // no shadow (specs/024-bosses-streak-glyph research.md R12).
    const rotate = visual.rotate === true;
    // A floating sprite (Glyph) bobs with the run's interpolated time `at`, as its rune tiles move,
    // so it holds whenever the run does.
    const bob = visual.float === true ? floatOffset(at) : 0;
    sprite.image
      .setPosition(x, rotate ? y : feet + bob)
      .setFrame(frame ?? (drawn === undefined ? visual.still : shownFrame(visual, drawn)))
      .setFlipX(rotate ? false : (drawn?.flipX ?? false))
      .setAngle(rotate ? (drawn?.angle ?? 0) : 0)
      .setDepth(feet + id * DEPTH_PER_ID)
      .setVisible(true);
    // Tints come from run ticks, so they hold whenever the run does.
    const isHero = sprite.key.startsWith('hero.');
    sprite.tint = drawn === undefined ? null : tintOf(drawn, this.state.tick, isHero);
    applyTint(sprite.image, sprite.tint);
    const shadowSize = VISUALS['shadow.character'].size;
    sprite.shadow
      .setPosition(x, feet)
      .setScale((visual.shadow ?? shadowSize) / shadowSize)
      .setVisible(!rotate);
  }

  /** The hero of each player: the room's picks in a room, else the one hero of the select. */
  private runHeroes(): HeroKind[] {
    return this.setup === null ? [this.hero] : [...this.setup.heroes];
  }

  /** A fresh run; in test mode it waits, paused at tick 0, for `resume()` or `step()`. */
  private startRun(): void {
    this.landings = [];
    this.tileTracks = [];
    const setup = this.setup;
    // A rejoined page starts from the run state it got (specs/022-coop-revive-four research.md R8).
    const rejoined = setup !== null ? (this.coop?.takeRejoinState() ?? null) : null;
    // In a room both browsers create the run from the host's setup (research.md R9).
    this.state =
      rejoined !== null
        ? rejoined
        : setup !== null
          ? createRun({
              seed: setup.seed,
              heroes: this.runHeroes(),
              invulnerable: setup.invulnerable,
              startItems: setup.build,
              down: setup.down,
              firstBoss: setupFirstBoss(setup),
            })
          : createRun({
              seed: this.options.seed ?? randomSeed(),
              heroes: this.runHeroes(),
              invulnerable: this.options.debug && this.options.invulnerable,
              startItems: this.options.debug ? this.options.build : [],
              firstBoss: this.options.debug ? this.options.firstBoss : undefined,
            });
    // Nothing of the previous run may read as started in this one (R15).
    this.effects.reset(this.state);
    this.accumulator = 0;
    this.overAt = null;
    this.overPress = null;
    this.result = null;
    this.setOverHighlight(OVER_RESTART);
    // A run in a room never starts paused in test mode: one browser cannot hold a shared run
    // (FR-008); it starts on the pause screen only when the coop service held the pause because
    // the page was hidden when the host pressed Start (FR-005).
    this.paused =
      this.lockstep === null
        ? this.options.debug
        : this.lockstep.view(performance.now()).pausedBy.includes(this.localId);
    this.desynced = false;
    this.leftLine = null;
    this.lastStatus = [];
    this.returning.clear();
    this.friendHeading = '';
    this.friendHint = '';
    this.usedUpAt = null;
    this.choosing = [];
    this.optionsOpen = false;
    this.holdDrawn = null;
    this.waitDrawn = false;
    this.endSent = false;
    this.friendPress = null;
    this.chosenOffer = null;
    this.joystick.reset();
    this.skillPress.clear();
    for (const kind of DRAWN_ENEMY_KINDS) this.enemyPools[kind].clear();
    resetCharacterMemory(this.characterMemory);
    this.satellites.clear();
    this.bolts.clear();
    for (const key of GEM_KEYS) this.gemPools[key].clear();
    this.chests.clear();
    this.gemKeys.clear();
    this.gemObjects.clear();
    this.frameMerges.length = 0;
    this.mergeEffects.clear();
    this.shownOffer = null;
    this.offerShownAt = null;
    this.cardPress = null;
    this.checkboxPress = null;
    this.autoTicked = false;
    this.offerPanel.hide();
    this.closeConfirm();
    this.draw(1);
    // Test-mode runs start paused and silent (spec assumption).
    if (!this.options.debug) this.gameSound.play('sound.start');
  }

  pause(): void {
    if (this.ended()) return;
    // In an open room this pause would end at once: a line says why instead of a flash of the pause
    // screen (specs/033-open-rooms). A hidden page still pauses: it can send no commands.
    if (!this.pageHidden && this.coopPeer()?.hold().usedUp(this.localId) === true) {
      this.usedUpAt = performance.now();
      return;
    }
    // In a room the pause is shared: the session holds it from `producedUpTo`, after sending its
    // unsent commands (R4; specs/023-relay-online research.md R7).
    this.coopPeer()?.pause();
    this.paused = true;
    this.accumulator = 0;
    this.joystick.reset();
    this.skillPress.clear();
    this.gameSound.stopAll();
  }

  resume(): void {
    if (this.ended()) return;
    this.coopPeer()?.resume();
    this.closeConfirm();
    this.paused = false;
    this.accumulator = 0;
    // An offer shown while paused accepts input only after its delay, counted from now.
    if (this.shownOffer !== null) this.offerShownAt = this.time.now;
  }

  /**
   * The local player has held an open room's run for 30 s (specs/033-open-rooms FR-006): their pause
   * ends, with Options (also one that opens only at the next frame) or the Leave confirmation over it,
   * and a pending choice takes the highlighted card, through the functions the keys use. The coop
   * service calls it at every reading of the clock while the hold lasts, also inside the step loop and
   * while Options has paused this scene, so it draws nothing and does no harm when repeated.
   */
  private endHold(): void {
    if (this.lockstep === null) return;
    if (this.optionsOpen) closeOptions(this);
    // The page is back in the run with a new session: the next frame restarts this scene with it.
    if (this.sessionReplaced() || this.ended()) return;
    if (this.paused) this.resume();
    // The step just run may have brought the offer, before any frame has shown it.
    this.syncOffer();
    if (this.shownOffer === null || this.chosenOffer === this.shownOffer) return;
    if (performance.now() - this.offerSince < OFFER_AT_ONCE_MS) this.usedUpAt = performance.now();
    this.sendChoice(this.highlight);
  }

  /** The coop service has a newer session than this scene: the page got its run back. */
  private sessionReplaced(): boolean {
    const session = this.coop?.session ?? null;
    return session !== null && session !== this.lockstep;
  }

  /** "Your 30 s are used up." shows now. */
  private usedUpShown(): boolean {
    return this.usedUpAt !== null && performance.now() - this.usedUpAt < HOLD_USED_UP_MS;
  }

  /** The run's room, as the lines about other players need it. */
  private lineRoom(): LineRoom {
    return {
      players: this.state.players.length,
      open: this.coopPeer()?.view().runOpen ?? false,
    };
  }

  /** The countdown of `player`'s hold, or null: there is none in a private room. */
  private holdSeconds(player: number): number | null {
    return this.coopPeer()?.hold().seconds(player) ?? null;
  }

  /** The countdown as drawn, for test mode: none while Options covers the run. */
  holdView(): HoldSnapshot | null {
    return this.scene.isActive() ? this.holdDrawn : null;
  }

  /** Keeps the merge records of the step just run for this frame's effects. */
  private collectMerges(): void {
    for (const record of this.state.merges) this.frameMerges.push(record);
  }

  /**
   * Resolves the frame's merge records against the gems on the field and starts their slides and
   * pulses (specs/015-merging-gems research.md R6, R8).
   */
  private startMergeEffects(): void {
    if (this.frameMerges.length === 0) return;
    this.liveGemIds.clear();
    for (const gem of this.state.gems) this.liveGemIds.add(gem.id);
    this.mergeEffects.start(
      resolveMerges(this.frameMerges, this.liveGemIds),
      this.gemKeys,
      this.time.now,
    );
    this.frameMerges.length = 0;
  }

  /** Test mode only: steps the run exactly and plays nothing. */
  step(ticks: number): void {
    const commands = this.emptyCommands();
    for (let i = 0; i < ticks && this.state.phase === 'running' && !this.offerPending(); i++) {
      if (stepRun(this.state, commands)) this.effects.tick(this.state);
    }
    this.draw(1);
  }

  /** The coop service while this run is in a room, else null. */
  private coopPeer(): Coop | null {
    return this.lockstep === null ? null : this.coop;
  }

  /** The run is over, or its view ended on the Out of sync screen (specs/021-online-coop FR-007). */
  private ended(): boolean {
    return this.state.phase === 'over' || this.desynced;
  }

  /**
   * What the friend's pause panel says now in a room, or null when the run needs none: this page is
   * rejoining, the run waits for a gone player (specs/031-coop-wait-reconnect FR-005), both over a
   * local pause too, or the friend holds the shared pause and this player does not
   * (specs/021-online-coop FR-005).
   */
  private friendScreen(): 'rejoining' | 'waitingForGone' | 'friendPaused' | null {
    if (this.lockstep === null || this.ended()) return null;
    if (this.rejoining()) return 'rejoining';
    const view = this.lockstep.view(performance.now());
    if (view.waitingForGone !== null) return 'waitingForGone';
    if (this.paused) return null;
    return view.pausedBy.some((id) => id !== this.localId) ? 'friendPaused' : null;
  }

  /** One of the screens of `friendScreen` holds the run. */
  private friendPaused(): boolean {
    return this.friendScreen() !== null;
  }

  /** This page lost the relay during the run and is getting its seat back (FR-005). */
  private rejoining(): boolean {
    return this.lockstep !== null && this.coop?.view().connection === 'rejoining';
  }

  /** Players of the run who were never in it (a seat empty at Start), drawn and listed nowhere. */
  private skipped(id: number): boolean {
    const present = this.setup?.present;
    return present !== undefined && !present.includes(id);
  }

  /** The friend's pause panel is drawn: one of its screens, with no offer or confirmation shown. */
  private friendScreenShown(): boolean {
    return this.friendPaused() && this.shownOffer === null && !this.giveUpPanel.shown;
  }

  /**
   * The waiting screen for a choice has Leave (specs/034-open-room-cases FR-005): in an open room's
   * run, while the own 30 s are used up, so that a pause, which has Leave too, would not open.
   */
  private leaveWhileWaiting(): boolean {
    return (
      this.offerPanel.waiting &&
      this.choosing.length > 0 &&
      this.lineRoom().open &&
      this.coopPeer()?.hold().usedUp(this.localId) === true
    );
  }

  /** Whether (x, y) is on the Leave of the friend's pause panel or of the waiting screen. */
  private leaveAt(x: number, y: number): boolean {
    if (this.friendScreenShown()) return this.friendPanel.buttonAt(x, y) !== null;
    const leave = this.offerPanel.leave;
    return leave !== null && rectContains(leave, x, y);
  }

  /** The player whose hero the camera follows: the local one while it lives, else a living friend. */
  private followedId(): number {
    const players = this.state.players;
    if ((players[this.localId]?.health ?? 0) > 0) return this.localId;
    return players.find((player) => player.health > 0)?.id ?? this.localId;
  }

  /**
   * Leave confirmed in a room (specs/021-online-coop FR-006): the coop service sends this player's
   * give-up command at once and leaves the room; this player is back on the character select.
   */
  private leaveRun(): void {
    this.closeConfirm();
    this.lockstep = null;
    this.coop?.leave();
    this.scene.start(TitleScene.KEY, { highlight: this.hero });
  }

  /**
   * One frame of a run in a room (specs/021-online-coop research.md R3): the steps the session holds
   * both players' commands for, ticks and decision steps alike (the time budget also runs while an
   * offer holds the run, so commands keep flowing), then the local horizon refilled; its commands
   * leave in batches of 3 steps (specs/023-relay-online research.md R7). While the friend's command is late the run waits, with at most one tick of budget kept.
   * Returns the drawing alpha.
   */
  private updateCoop(delta: number): number {
    const session = this.lockstep!;
    const coop = this.coop!;
    if (this.sessionReplaced()) {
      // The page rejoined: the run starts again from the state it got, with the new session.
      const data: GameStartData = { coop: true };
      this.scene.restart(data);
      return 1;
    }
    const { role, notice } = coop.view();
    if (role === null && notice === 'started') {
      // The host of an open room started the next run without this player, who is still on the results:
      // the co-op menu says so (specs/033-open-rooms FR-005). The empty data keeps Phaser from handing
      // the menu the room link of its first start again, which would join that room.
      this.lockstep = null;
      this.scene.start(ROOM_SCENE_KEY, {});
      return 1;
    }
    const ended = session.view(performance.now()).ended;
    if (ended === 'connectionLost') {
      // The own connection closed: back to the select with "Connection lost" (FR-006).
      this.lockstep = null;
      coop.leave();
      this.scene.start(TitleScene.KEY);
      return 1;
    }
    if (ended === 'desync' && !this.desynced) {
      // The hashes differed: the run ends at once on the Out of sync screen (FR-007).
      this.desynced = true;
      this.closeConfirm();
      this.layoutResults(this.scale.width, this.scale.height);
    }
    // Neither the results nor the Out of sync screen counts the friend's silence (PR #151 review).
    if (this.ended()) {
      this.accumulator = 0;
      this.sendEndRun();
      return 1;
    }
    const frame = advanceFixedStep(this.accumulator, delta);
    this.accumulator = frame.accumulator;
    let stalled = false;
    for (let i = 0; i < frame.ticks && this.state.phase === 'running'; i++) {
      coop.beforeStep(this.state);
      const standing = this.state.players.filter((p) => p.health > 0).map((p) => p.id);
      if (!session.ready(performance.now(), standing)) {
        stalled = true;
        this.accumulator = Math.min(TICK_MS, frame.accumulator + (frame.ticks - i) * TICK_MS);
        break;
      }
      if (stepRun(this.state, session.take())) {
        this.gameSound.playEvents(this.state.events);
        this.effects.tick(this.state);
        this.collectMerges();
      }
      coop.send(session.afterTick(this.state));
    }
    const input =
      this.paused || this.shownOffer !== null
        ? EMPTY_COMMAND
        : this.joystick.active
          ? this.joystick.command()
          : this.keyboard.command(!this.chat.open);
    // A friend's pause, a rejoin or an offer of this frame's steps hides the skill controls: their
    // press goes before it rides in a command.
    if (!this.playControlsShown() || this.offerPending()) this.skillPress.clear();
    coop.send(this.skillPress.produce(session, { moveX: input.moveX, moveY: input.moveY }));
    this.noticeStatus(session);
    if (this.ended()) this.sendEndRun();
    this.startMergeEffects();
    return this.state.phase === 'running' && !this.offerPending() && !stalled ? frame.alpha : 1;
  }

  /** The seconds left in the heading of the rejoining or the waiting screen; null on any other. */
  private friendSeconds(): number | null {
    const screen = this.friendScreen();
    if (screen === 'rejoining') return this.coop?.view().rejoinSeconds ?? 0;
    if (screen !== 'waitingForGone') return null;
    return this.lockstep?.view(performance.now()).waitingForGone?.seconds ?? 0;
  }

  /**
   * The heading the friend's pause panel should show now: the rejoining screen's
   * (specs/022-coop-revive-four FR-005), the waiting screen's (specs/031-coop-wait-reconnect FR-005)
   * or "Your friend paused", with three or four players or in an open room "Player N paused" for the
   * lowest pausing id, there with the countdown of that player's hold.
   */
  private wantedFriendHeading(): string {
    const screen = this.friendScreen();
    const view = this.lockstep?.view(performance.now());
    const room = this.lineRoom();
    const seconds = this.friendSeconds() ?? 0;
    if (screen === 'rejoining') return COOP_LINES.rejoining(seconds);
    if (screen === 'waitingForGone') {
      return COOP_LINES.waitingForGone(room, view?.waitingForGone?.players ?? [], seconds);
    }
    const pausing = this.friendPausing();
    return COOP_LINES.paused(room, pausing, this.holdSeconds(pausing));
  }

  /** The player the friend's pause screen names: the lowest other id that pauses. */
  private friendPausing(): number {
    const pausedBy = this.lockstep?.view(performance.now()).pausedBy ?? [];
    return pausedBy.find((id) => id !== this.localId) ?? 0;
  }

  /**
   * The hint of the friend's pause panel: its keys, or for 3 s why this player's own pause did not
   * open, since the panel takes the place of the co-op line.
   */
  private wantedFriendHint(): string {
    if (this.usedUpShown()) return COOP_TEXT.holdUsedUp;
    return this.rejoining() ? COOP_TEXT.rejoiningHint : COOP_TEXT.friendPausedHint;
  }

  /** Gives the friend's pause panel the texts of the screen it should show now; `layout` follows. */
  private setFriendTexts(): void {
    this.friendHeading = this.wantedFriendHeading();
    this.friendHint = this.wantedFriendHint();
    this.friendPanel.setTexts({
      heading: this.friendHeading,
      hint: this.friendHint,
      confirm: COOP_TEXT.leave,
      back: false,
    });
  }

  /** Once per run in a room, when it ends: tells the relay, so the room is back in its lobby (T022). */
  private sendEndRun(): void {
    if (this.endSent) return;
    this.endSent = true;
    this.coop?.endRun();
  }

  /**
   * The lines about other players (specs/022-coop-revive-four "Lines about other players"): a player
   * who just went gone shows "lost the connection" for 3 s, one who left the left line for 3 s, and
   * one back from gone "is back" for 3 s once its first command is taken. The first frame of a run
   * only records the statuses: a seat emptied before Start is left from step 0.
   */
  private noticeStatus(session: LockstepSession): void {
    const status = session.view(performance.now()).status;
    const first = this.lastStatus.length === 0;
    const backAt = session.backAt;
    status.forEach((now, id) => {
      if (first) return;
      const before = this.lastStatus[id] ?? 'here';
      if (now === before) return;
      if (now === 'here') this.returning.add(id);
      else this.leftLine = { id, at: this.time.now, kind: now === 'gone' ? 'gone' : 'left' };
      if (now !== 'here') this.returning.delete(id);
    });
    for (const id of [...this.returning]) {
      // Read each time: a player who is back can be named again for the stopped step of a wait
      // (specs/031-coop-wait-reconnect research.md R4).
      if (session.nextStep <= (backAt[id] ?? -1)) continue;
      this.returning.delete(id);
      this.leftLine = { id, at: this.time.now, kind: 'back' };
    }
    this.lastStatus = status;
  }

  override update(time: number, delta: number): void {
    let alpha = 1;
    if (this.lockstep !== null || this.setup !== null) {
      if (this.lockstep === null) return;
      alpha = this.updateCoop(delta);
      if (this.lockstep === null) return;
    }
    // While an offer waits the run holds still: no time accumulates and the field is drawn as it is.
    else if (!this.paused && this.state.phase === 'running' && !this.offerPending()) {
      const frame = advanceFixedStep(this.accumulator, delta);
      this.accumulator = frame.accumulator;
      const local = this.joystick.active ? this.joystick.command() : this.keyboard.command();
      const commands = this.localCommands(local);
      for (let i = 0; i < frame.ticks && this.state.phase === 'running'; i++) {
        // Each tick's events are played right after it, so every tick of a long frame is heard;
        // its merges are kept for the frame's effects, resolved once after the loop. A skill press
        // rides in the first tick only; a frame without a tick keeps it.
        const skill = this.skillPress.take();
        if (stepRun(this.state, skill ? this.localCommands({ ...local, skill }) : commands)) {
          this.gameSound.playEvents(this.state.events);
          this.effects.tick(this.state);
          this.collectMerges();
        }
        if (this.offerPending()) break;
      }
      this.startMergeEffects();
      alpha = this.state.phase === 'running' && !this.offerPending() ? frame.alpha : 1;
    } else {
      this.accumulator = 0;
    }
    // Back from a hidden page: the offer accepts input again after its delay, counted from now.
    if (
      this.shownOffer !== null &&
      this.offerShownAt === null &&
      !this.paused &&
      !this.pageHidden
    ) {
      this.offerShownAt = time;
    }
    // Likewise for the confirmation, which is only ever shown while paused.
    if (this.giveUpPanel.shown && this.confirmShownAt === null && !this.pageHidden) {
      this.confirmShownAt = time;
    }
    if (this.ended() && this.overAt === null) {
      this.overAt = time;
      this.joystick.reset();
    }
    this.draw(alpha);
  }

  /**
   * P and Escape pause and resume; Enter and Space resume; during play Space uses the hero's skill,
   * also while the chat list is open (specs/029-hero-skills FR-003). On the game-over screen the arrows and
   * A/D move the highlight between Restart and Change hero, and Enter or Space acts on it. On the
   * offer screen 1, 2, 3 choose, the arrows move the highlight, Enter chooses it and B toggles the
   * auto-pick checkbox of a Breather-alone offer; P and Escape do
   * nothing there, and while paused (test mode) any key resumes first. On the pause screen O opens
   * Options and Q the give-up confirmation, whose keys go to `giveUpKey` (M, which mutes, is handled
   * for the whole page in main.ts).
   */
  private onKeyDown(event: KeyboardEvent): void {
    // Auto-repeat of a held key (for example Enter still held from the title) never acts, an
    // event Phaser replays from its queue acts only once, and a key that closed Options never acts.
    if (event.repeat || this.handledKeys.has(event) || event.timeStamp < this.ignoreKeysBefore) {
      return;
    }
    this.handledKeys.add(event);
    const code = event.keyCode;
    const pauseKey = code === KEY.P || code === KEY.ESC;
    const confirmKey = code === KEY.ENTER || code === KEY.SPACE;
    if (this.ended()) {
      this.onGameOverKey(code, confirmKey);
    } else if (this.giveUpPanel.shown) {
      // Before the pause branch, so P, Escape, Enter and Space never also resume the run here.
      this.onConfirmKey(code);
    } else if (this.friendScreenShown()) {
      const key = code === KEY.Q ? 'Q' : code === KEY.P ? 'P' : code === KEY.ESC ? 'Escape' : null;
      const action =
        this.friendScreen() === 'waitingForGone' ? waitingForGoneKey(key) : friendPausedKey(key);
      if (action === 'leave') this.openConfirm();
      else if (action === 'pause') this.pause();
    } else if (this.paused) {
      if (code === KEY.O && this.pauseScreenShown()) this.showOptions();
      else if (code === KEY.Q && this.pauseScreenShown()) this.openConfirm();
      else if (pauseKey || confirmKey || this.shownOffer !== null) this.resume();
    } else if (this.shownOffer !== null) {
      this.onOfferKey(code);
    } else if (code === KEY.Q && this.offerPanel.leave !== null) {
      this.openConfirm();
    } else if (this.chatShown() && this.onChatKey(code)) {
      // The chat list took the key: Escape closes an open list instead of pausing (spec 027).
    } else if (pauseKey) {
      this.pause();
    } else if (code === KEY.SPACE && this.playControlsShown()) {
      this.skillPress.press();
    }
  }

  /** Co-op chat keys (specs/027-coop-quick-chat FR-002): true when the list used the key. */
  private onChatKey(code: number): boolean {
    const result = chatKey(chatKeyName(code), this.chat, 'run');
    this.chat = result.state;
    if (result.send !== null) this.sendChat(result.send);
    return result.consumed;
  }

  /** A run in a room: the chat exists (never alone, FR-002). */
  private chatInRun(): boolean {
    return this.lockstep !== null && this.coop !== null;
  }

  /** The chat button shows and the list may open: in a room, with the play controls. */
  private chatShown(): boolean {
    return this.chatInRun() && this.playControlsShown();
  }

  /**
   * The controls of play show and act (the chat, the hero skill): during play, with no offer (or the
   * waiting line), pause screen, friend's pause, rejoining or waiting screen, confirmation or results.
   */
  private playControlsShown(): boolean {
    return (
      !this.ended() &&
      !this.paused &&
      this.shownOffer === null &&
      !this.offerPanel.container.visible &&
      !this.giveUpPanel.shown &&
      !this.friendPaused()
    );
  }

  /** The skill's part this page uses, shown at the moment or not: the button once it saw a touch. */
  private skillPart(): SkillPart {
    return this.registry.get(TOUCH_SEEN) === true ? 'button' : 'indicator';
  }

  /** The part on screen now, or null: the button, unlike the key, also gives way to the open chat list. */
  private shownSkillPart(): SkillPart | null {
    const part = this.skillPart();
    return this.playControlsShown() && !(part === 'button' && this.chat.open) ? part : null;
  }

  private closeChat(): void {
    this.chat = CHAT_CLOSED;
    this.chatPress = null;
  }

  /** Sends preset `id` (the coop service may refuse it, FR-004) and closes the list. */
  private sendChat(id: number): void {
    this.coop?.sendChat(id);
    this.closeChat();
  }

  /** The chat button or, while the list is open, the list item under (x, y); else null. */
  private chatTargetAt(x: number, y: number): ChatTarget | null {
    const { width, height } = this.scale;
    return chatTargetAt(runChatButton(width, height), this.chat.open ? this.chatItems : [], x, y);
  }

  /** Confirmation keys count only after its delay (research.md R8); every other key does nothing. */
  private onConfirmKey(code: number): void {
    if (!this.confirmReady()) return;
    const key = giveUpKey(GIVE_UP_KEYS[code] ?? null, this.giveUpPanel.highlight);
    if (key.action === 'giveUp') this.confirmGiveUp();
    else if (key.action === 'back') this.closeConfirm();
    else if (key.action === 'highlight') this.giveUpPanel.setHighlight(key.highlight);
  }

  /** Shows the give-up confirmation over the paused run, Back highlighted; the run stays paused. */
  private openConfirm(): void {
    this.pausePress = null;
    this.confirmPress = null;
    this.confirmShownAt = this.pageHidden ? null : this.time.now;
    this.giveUpPanel.show();
    this.draw(1);
  }

  /** Hides the confirmation; the pause screen comes back while the run is still paused. */
  private closeConfirm(): void {
    this.confirmShownAt = null;
    this.confirmPress = null;
    this.giveUpPanel.hide();
  }

  private confirmReady(): boolean {
    return (
      this.giveUpPanel.shown &&
      this.confirmShownAt !== null &&
      this.time.now - this.confirmShownAt >= CONFIRM_INPUT_DELAY_MS
    );
  }

  /** The confirmation's confirm button: Leave in a room, Give up alone. */
  private confirmGiveUp(): void {
    if (this.lockstep !== null) this.leaveRun();
    else this.giveUp();
  }

  /**
   * The give-up enters the core as the local player's input command, in one decision step: the
   * run ends at the tick it was paused at and the results screen follows (research.md R1, R4).
   */
  private giveUp(): void {
    this.closeConfirm();
    if (stepRun(this.state, this.localCommands({ ...EMPTY_COMMAND, giveUp: true }))) {
      this.gameSound.playEvents(this.state.events);
      this.effects.tick(this.state);
      this.collectMerges();
      this.startMergeEffects();
    }
    this.draw(1);
  }

  /** Game-over keys count only after the delay, so a key held at the moment of death does nothing. */
  private onGameOverKey(code: number, confirmKey: boolean): void {
    if (!this.restartReady()) return;
    if (code === KEY.LEFT || code === KEY.UP || code === KEY.A) {
      if (this.overButtonShown(OVER_RESTART)) this.setOverHighlight(OVER_RESTART);
    } else if (code === KEY.RIGHT || code === KEY.DOWN || code === KEY.D) {
      this.setOverHighlight(OVER_CHANGE_HERO);
    } else if (confirmKey) {
      this.gameOverAction(this.overHighlight);
    }
  }

  private setOverHighlight(index: number): void {
    this.overHighlight = index;
    this.overButtons().forEach((button, i) => {
      if (i === index) button.setStrokeStyle(HIGHLIGHT_WIDTH, UI_COLORS.cardHighlight);
      else button.setStrokeStyle();
    });
  }

  private overButtons(): Phaser.GameObjects.Rectangle[] {
    return [this.restartButton, this.changeHeroButton];
  }

  /**
   * Whether a results button is shown: in a room Back to room only while the room is open
   * (specs/021-online-coop FR-006); every other button always.
   */
  private overButtonShown(index: number): boolean {
    if (index !== OVER_RESTART || this.lockstep === null) return true;
    return this.coop?.view().roomOpen === true;
  }

  /** The game-over button under (x, y) in screen pixels, or -1. */
  private overButtonAt(x: number, y: number): number {
    const rects: CardRect[] = this.overButtons().map((button, i) =>
      this.overButtonShown(i)
        ? {
            x: button.x - button.width / 2,
            y: button.y - button.height / 2,
            width: button.width,
            height: button.height,
          }
        : { x: 0, y: 0, width: 0, height: 0 },
    );
    return cardAt(rects, x, y);
  }

  /**
   * Restart starts a fresh run with the same hero; Change hero returns to the character select
   * with this hero highlighted. Only once the game-over screen has been up long enough.
   */
  private gameOverAction(index: number): void {
    if (!this.restartReady()) return;
    if (index === OVER_RESTART && this.lockstep === null) {
      this.startRun();
      return;
    }
    if (!this.overButtonShown(index)) return;
    // Leaving: no further input acts on this screen before the scene stops.
    this.overAt = null;
    this.overPress = null;
    if (this.lockstep !== null) {
      // In a room (specs/021-online-coop FR-006): Back to room returns to the room screen with the
      // last picks; Leave room leaves it for the character select.
      this.lockstep = null;
      if (index === OVER_RESTART) {
        this.coop?.back();
        this.scene.start(ROOM_SCENE_KEY);
        return;
      }
      this.coop?.leave();
    }
    this.scene.start(TitleScene.KEY, { highlight: this.hero });
  }

  private onOfferKey(code: number): void {
    const offer = this.shownOffer;
    if (offer === null || !this.offerReady()) return;
    const digit = [KEY.ONE, KEY.TWO, KEY.THREE].indexOf(code);
    const numpad = [KEY.NUMPAD_ONE, KEY.NUMPAD_TWO, KEY.NUMPAD_THREE].indexOf(code);
    const index = digit >= 0 ? digit : numpad;
    if (index >= 0) {
      if (index < offer.length) this.choose(index);
    } else if (code === KEY.UP || code === KEY.LEFT) {
      this.setHighlight(Math.max(0, this.highlight - 1));
    } else if (code === KEY.DOWN || code === KEY.RIGHT) {
      this.setHighlight(Math.min(offer.length - 1, this.highlight + 1));
    } else if (code === KEY.ENTER) {
      this.choose(this.highlight);
    } else if (code === KEY.B && isBreatherAlone(offer)) {
      this.toggleAutoBreather();
    }
  }

  /** Ticks or unticks the auto-pick checkbox; never takes Breather nor resumes the run. */
  private toggleAutoBreather(): void {
    this.autoTicked = !this.autoTicked;
    this.offerPanel.setTicked(this.autoTicked);
  }

  /**
   * The choice enters the core as the local player's input command, in one decision step; taking
   * Breather from a Breather-alone offer with the checkbox ticked also carries the auto-pick request.
   */
  private choose(index: number): void {
    if (this.lockstep !== null) {
      this.sendChoice(index);
      this.draw(1);
      return;
    }
    this.cardPress = null;
    this.checkboxPress = null;
    const auto = this.autoTicked && isBreatherAlone(this.shownOffer);
    const command: InputCommand = auto
      ? { ...EMPTY_COMMAND, choice: index, autoBreather: true }
      : { ...EMPTY_COMMAND, choice: index };
    if (stepRun(this.state, this.localCommands(command))) {
      this.gameSound.playEvents(this.state.events);
      this.effects.tick(this.state);
      this.collectMerges();
      this.startMergeEffects();
    }
    this.draw(1);
  }

  /**
   * In a room the choice rides in the next produced command, applied on every browser 15 steps later
   * (specs/023-relay-online); one press per offer (specs/021-online-coop research.md R3).
   */
  private sendChoice(index: number): void {
    this.cardPress = null;
    this.checkboxPress = null;
    if (this.shownOffer === null || this.chosenOffer === this.shownOffer) return;
    this.chosenOffer = this.shownOffer;
    this.lockstep?.choose(index, this.autoTicked && isBreatherAlone(this.shownOffer));
  }

  private setHighlight(index: number): void {
    this.highlight = index;
    this.offerPanel.setHighlight(index);
  }

  /**
   * Whether an offer holds the run: a player has an offer waiting for a choice (alone, the local
   * player; in a room, either player, specs/021-online-coop FR-005).
   */
  private offerPending(): boolean {
    return this.state.players.some((player) => player.offer !== null);
  }

  private offerReady(): boolean {
    return this.offerShownAt !== null && this.time.now - this.offerShownAt >= OFFER_INPUT_DELAY_MS;
  }

  /**
   * Shows a new offer of the local player (first card highlighted) or hides a settled one. In a
   * room, while the run is held and the local player has no offer or has chosen, the panel says
   * "Waiting for your friend to choose…" instead (specs/021-online-coop FR-005), in an open room with
   * the names and the countdown, and without a line while only the own choice is on its way
   * (specs/033-open-rooms FR-004, FR-006).
   */
  private syncOffer(): void {
    // On the Out of sync screen no offer or waiting line stays over it (FR-007): the run may end
    // there while an offer holds it, with the phase still running.
    if (this.desynced) {
      if (this.shownOffer !== null || this.offerPanel.container.visible) {
        this.shownOffer = null;
        this.offerShownAt = null;
        this.cardPress = null;
        this.checkboxPress = null;
        this.offerPanel.hide();
      }
      return;
    }
    const player = this.state.players[this.localId];
    const offer = player?.offer ?? null;
    const waiting =
      this.lockstep !== null &&
      this.state.phase === 'running' &&
      this.offerPending() &&
      (offer === null || offer === this.chosenOffer);
    if (waiting) {
      this.choosing = this.othersChoosing();
      const line = this.choosingLine();
      if (this.offerPanel.waiting) this.offerPanel.setWaitingLine(line);
      else {
        this.shownOffer = null;
        this.offerShownAt = null;
        this.cardPress = null;
        this.checkboxPress = null;
        this.offerPanel.showWaiting(line);
      }
      return;
    }
    if (this.offerPanel.waiting) this.offerPanel.hide();
    if (offer === this.shownOffer) return;
    this.shownOffer = offer;
    if (offer === null || player === undefined) {
      this.offerShownAt = null;
      this.offerPanel.hide();
      return;
    }
    this.offerShownAt = this.time.now;
    this.offerSince = performance.now();
    this.highlight = 0;
    this.cardPress = null;
    this.checkboxPress = null;
    this.autoTicked = false;
    this.joystick.reset();
    this.offerPanel.show(offer, player.offerSource === 'chest' ? TEXT.bossChest : TEXT.levelUp);
  }

  /** The other players in the run with a choice to make, in id order. */
  private othersChoosing(): number[] {
    const status = this.lockstep?.view(performance.now()).status ?? [];
    return this.state.players
      .filter(({ id, offer }) => id !== this.localId && offer !== null && status[id] === 'here')
      .map(({ id }) => id);
  }

  /** The largest countdown of the players `choosing`, or null. */
  private choosingSeconds(): number | null {
    const seconds = this.choosing.flatMap((id) => this.holdSeconds(id) ?? []);
    return seconds.length === 0 ? null : Math.max(...seconds);
  }

  private choosingLine(): string {
    const room = this.lineRoom();
    if (room.open && this.choosing.length === 0) return '';
    return COOP_LINES.waitingForChoice(room, this.choosing, this.choosingSeconds());
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    // Read before the touch is recorded and closes an open chat list: a touch acts on the skill
    // button only if the button was on screen when it started.
    const onSkill = pointer.wasTouch && this.skillButtonContains(pointer);
    if (pointer.wasTouch) this.registry.set(TOUCH_SEEN, true);
    // A press on a game-over button counts only once the screen is ready (a thumb already down,
    // for example on the joystick at the moment of death, never acts); it acts when lifted.
    if (this.ended()) {
      const index = this.restartReady() ? this.overButtonAt(pointer.x, pointer.y) : -1;
      this.overPress = index >= 0 ? { pointerId: pointer.id, index } : null;
      if (index >= 0) this.setOverHighlight(index);
      return;
    }
    // On the confirmation only a press that starts on Give up or Back once it is ready counts; it
    // acts when lifted over the same button. A press anywhere else does nothing.
    if (this.giveUpPanel.shown) {
      const target = this.confirmReady() ? this.giveUpPanel.buttonAt(pointer.x, pointer.y) : null;
      this.confirmPress = target === null ? null : { pointerId: pointer.id, target };
      if (target !== null) this.giveUpPanel.setHighlight(target);
      return;
    }
    // On the friend's pause screen only a press on Leave counts; it opens the confirmation when
    // lifted over it. A press anywhere else does nothing (specs/021-online-coop FR-005).
    if (this.friendScreenShown()) {
      this.friendPress = this.leaveAt(pointer.x, pointer.y) ? { pointerId: pointer.id } : null;
      return;
    }
    // On the pause screen a press on Options, the quick mute or Give up acts when lifted over it; a
    // tap anywhere else (the pause button included) resumes.
    if (this.paused) {
      const target = this.pauseButtonAt(pointer.x, pointer.y);
      if (target !== null) {
        this.pausePress = { pointerId: pointer.id, target };
        return;
      }
      this.resume();
      return;
    }
    // While an offer is shown the joystick and the pause button take no touch; a press on a card
    // counts only once the offer is ready (a thumb already down never chooses).
    if (this.shownOffer !== null) {
      // A press on the auto-pick checkbox once the offer is ready toggles it when lifted inside it.
      const checkbox = this.offerPanel.checkbox;
      if (checkbox !== null && this.offerReady() && inside(checkbox, pointer.x, pointer.y)) {
        this.cardPress = null;
        this.checkboxPress = { pointerId: pointer.id };
        return;
      }
      const index = this.offerReady() ? cardAt(this.offerPanel.cards, pointer.x, pointer.y) : -1;
      this.cardPress = index >= 0 ? { pointerId: pointer.id, index } : null;
      if (index >= 0) this.setHighlight(index);
      return;
    }
    // A press on the waiting screen's Leave never starts the joystick; a press anywhere else steers.
    if (this.leaveAt(pointer.x, pointer.y)) {
      this.friendPress = { pointerId: pointer.id };
      return;
    }
    // The chat button and the open list never start the joystick; they act when the same pointer
    // is lifted on them. A press anywhere else closes the list and steers (spec 027 research.md R10).
    if (this.chatShown()) {
      const target = this.chatTargetAt(pointer.x, pointer.y);
      if (target !== null) {
        this.chatPress = { pointerId: pointer.id, target };
        return;
      }
      if (this.chat.open) this.closeChat();
    }
    if (pointer.wasTouch && this.pauseButtonShown() && this.pauseButtonContains(pointer)) {
      this.pause();
      return;
    }
    // A touch that starts on the skill button uses the skill and never reaches the joystick,
    // whatever it does next; a finger already steering keeps steering (specs/029-hero-skills FR-003).
    if (onSkill) {
      this.skillPress.press();
      return;
    }
    this.joystick.press(pointer);
  }

  /** The same pointer lifted on the chat button toggles the list, on a list item sends it. */
  private onChatPointerUp(pointer: Phaser.Input.Pointer): void {
    const press = this.chatPress;
    if (press === null || press.pointerId !== pointer.id) return;
    this.chatPress = null;
    if (pointer.wasCanceled || !this.chatShown()) return;
    if (this.chatTargetAt(pointer.x, pointer.y) !== press.target) return;
    if (press.target !== 'button') this.sendChat(press.target);
    else if (this.chat.open) this.closeChat();
    else this.chat = { open: true, highlight: 0 };
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    this.joystick.move(pointer);
  }

  /** The same pointer, not cancelled, lifted inside the checkbox of a ready offer toggles it. */
  private onCheckboxPointerUp(pointer: Phaser.Input.Pointer): void {
    const press = this.checkboxPress;
    if (press === null || press.pointerId !== pointer.id) return;
    this.checkboxPress = null;
    if (pointer.wasCanceled) return;
    const checkbox = this.offerPanel.checkbox;
    if (checkbox === null || this.shownOffer === null || !this.offerReady()) return;
    if (inside(checkbox, pointer.x, pointer.y)) this.toggleAutoBreather();
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    this.joystick.release(pointer);
    this.onOverPointerUp(pointer);
    this.onConfirmPointerUp(pointer);
    this.onPausePointerUp(pointer);
    this.onFriendPointerUp(pointer);
    this.onCheckboxPointerUp(pointer);
    this.onChatPointerUp(pointer);
    const press = this.cardPress;
    if (press === null || press.pointerId !== pointer.id) return;
    this.cardPress = null;
    // A cancelled touch (Phaser reports it as a pointer up) never chooses.
    if (pointer.wasCanceled) return;
    // The same pointer lifted over the same card chooses it; anything else is dropped.
    const index = cardAt(this.offerPanel.cards, pointer.x, pointer.y);
    if (index === press.index && this.shownOffer !== null && this.offerReady()) this.choose(index);
  }

  /** The same pointer lifted over the same game-over button acts on it; a cancelled touch never does. */
  private onOverPointerUp(pointer: Phaser.Input.Pointer): void {
    const press = this.overPress;
    if (press === null || press.pointerId !== pointer.id) return;
    this.overPress = null;
    if (pointer.wasCanceled || !this.ended()) return;
    if (this.overButtonAt(pointer.x, pointer.y) === press.index) this.gameOverAction(press.index);
  }

  /** The same pointer lifted over the same pause-screen button acts on it; the run stays paused. */
  private onPausePointerUp(pointer: Phaser.Input.Pointer): void {
    const press = this.pausePress;
    if (press === null || press.pointerId !== pointer.id) return;
    this.pausePress = null;
    if (pointer.wasCanceled || this.pauseButtonAt(pointer.x, pointer.y) !== press.target) return;
    if (press.target === 'options') this.showOptions();
    else if (press.target === 'giveUp') this.openConfirm();
    else this.gameSound.toggleMute();
  }

  /** The same pointer lifted over Leave (`leaveAt`) opens the confirmation. */
  private onFriendPointerUp(pointer: Phaser.Input.Pointer): void {
    const press = this.friendPress;
    if (press === null || press.pointerId !== pointer.id) return;
    this.friendPress = null;
    if (!pointer.wasCanceled && this.leaveAt(pointer.x, pointer.y)) this.openConfirm();
  }

  /** The same pointer lifted over the same confirmation button acts on it once it is ready. */
  private onConfirmPointerUp(pointer: Phaser.Input.Pointer): void {
    const press = this.confirmPress;
    if (press === null || press.pointerId !== pointer.id) return;
    this.confirmPress = null;
    if (pointer.wasCanceled || !this.confirmReady()) return;
    if (this.giveUpPanel.buttonAt(pointer.x, pointer.y) !== press.target) return;
    if (press.target === 'giveUp') this.confirmGiveUp();
    else this.closeConfirm();
  }

  /** Whether the pause screen (not the confirmation, an offer, the results or a screen over it) is on screen. */
  private pauseScreenShown(): boolean {
    return (
      this.paused &&
      !this.ended() &&
      this.shownOffer === null &&
      !this.giveUpPanel.shown &&
      !this.friendPaused()
    );
  }

  /** The pause-screen button under (x, y) while the pause screen is shown, or null. */
  private pauseButtonAt(x: number, y: number): keyof PauseButtons | null {
    const rects = this.pauseRects;
    if (rects === null || !this.pauseScreenShown()) return null;
    if (rectContains(rects.options, x, y)) return 'options';
    if (rectContains(rects.mute, x, y)) return 'mute';
    if (rectContains(rects.giveUp, x, y)) return 'giveUp';
    return null;
  }

  /** The hero square on a `width` × `height` screen (the camera centres on the local hero). */
  private heroRect(width: number, height: number): ButtonRect {
    return heroScreenRect(width, height, HERO_STATS[this.hero].half);
  }

  /** The box of the hero's art on a `width` × `height` screen, which the pause screen keeps clear. */
  private heroArt(width: number, height: number): ButtonRect {
    return heroArtRect(width, height, HERO_STATS[this.hero].half, VISUALS[heroKey(this.hero)]);
  }

  offerScreen(): OfferScreenSnapshot | null {
    if (this.shownOffer === null || !this.offerPanel.container.visible) return null;
    const { width, height } = this.scale;
    const checkbox = this.offerPanel.checkbox;
    return {
      width,
      height,
      heading: this.offerPanel.heading,
      cards: this.offerPanel.cards.map((card) => ({ ...card })),
      checkbox: checkbox === null ? null : { ...checkbox, ticked: this.autoTicked },
    };
  }

  joystickView(): JoystickSnapshot | null {
    if (!this.joystickShown()) return null;
    const { originX, originY, knobX, knobY } = this.joystick;
    return { baseX: originX, baseY: originY, knobX, knobY };
  }

  /**
   * The joystick is drawn while a touch steers a running run with no pause screen, give-up
   * confirmation, offer or results shown; the drawing and `joystickView` share this rule.
   */
  private joystickShown(): boolean {
    return (
      this.joystick.active &&
      !this.paused &&
      !this.ended() &&
      !this.friendPaused() &&
      this.shownOffer === null
    );
  }

  pauseView(): PauseSnapshot | null {
    const confirm = this.giveUpPanel.shown;
    const friendScreen = this.friendScreenShown();
    const leave = this.paused || friendScreen ? null : this.offerPanel.leave;
    if (!confirm && !friendScreen && leave === null && !this.pauseScreenShown()) return null;
    const { width, height } = this.scale;
    const hero = this.heroRect(width, height);
    // In a room Give up is Leave (specs/021-online-coop/contracts/debug-api.md).
    const confirmName = this.lockstep === null ? 'giveUp' : 'leave';
    if (friendScreen) {
      const text = this.friendPanel.textBounds();
      const seconds = this.friendSeconds();
      return {
        screen: this.friendScreen() ?? 'friendPaused',
        ...(seconds === null ? {} : { seconds }),
        width,
        height,
        label: text.heading,
        hint: text.hint,
        buttons: [{ name: 'leave', rect: { ...this.friendPanel.rects.giveUp } }],
        list: null,
        hero,
        highlight: null,
        rows: [],
      };
    }
    if (confirm) {
      const text = this.giveUpPanel.textBounds();
      const { giveUp, back } = this.giveUpPanel.rects;
      return {
        screen: 'confirm',
        width,
        height,
        label: text.heading,
        hint: text.hint,
        buttons: [
          { name: confirmName, rect: { ...giveUp } },
          { name: 'back', rect: { ...back } },
        ],
        list: null,
        hero,
        highlight: this.giveUpPanel.highlight === 'giveUp' ? confirmName : 'back',
        rows: [],
      };
    }
    if (leave !== null) {
      const { line, hint } = this.offerPanel.waitingBounds();
      return {
        screen: 'waitingForChoice',
        width,
        height,
        label: line,
        hint,
        buttons: [{ name: 'leave', rect: { ...leave } }],
        list: null,
        hero,
        highlight: null,
        rows: [],
      };
    }
    const rects = this.pauseRects;
    const panel = this.buildPanel;
    return {
      screen: 'pause',
      width,
      height,
      label: bounds(this.pausedLabel),
      hint: bounds(this.resumeHint),
      buttons:
        rects === null
          ? []
          : (['options', 'mute', 'giveUp'] as const).map((name) => ({
              name: name === 'giveUp' ? confirmName : name,
              rect: { ...rects[name] },
            })),
      list: panel.visible
        ? { x: panel.x, y: panel.y, width: panel.width, height: panel.height }
        : null,
      hero,
      highlight: null,
      rows: this.pauseRowsDrawn.map((row) => ({ ...row })),
    };
  }

  /**
   * What the run draws now, for test mode (specs/013-pixel-art/contracts/debug-api.md): the heroes
   * and enemies shown, back to front, with their feet point and size in CSS px.
   */
  drawnFrame(): DrawnFrame {
    const camera = this.cameras.main;
    const zoom = camera.zoom;
    const entries: { depth: number; entry: DrawnCharacterEntry }[] = [];
    const add = (
      sprite: CharacterSprite,
      id: number,
      drawn: DrawnCharacter | undefined,
      realTime: boolean,
    ): void => {
      const { image } = sprite;
      if (!image.visible) return;
      const visual = VISUALS[sprite.key];
      entries.push({
        depth: image.depth,
        entry: {
          key: sprite.key,
          id,
          texture: image.texture.key,
          frame: image.frame.name,
          flipX: image.flipX,
          angle: image.angle,
          // The pause screen's hero idles on real time whatever it did last.
          animation: realTime ? 'idle' : (drawn?.animation ?? 'idle'),
          frameRate: realTime ? IDLE_FPS : (drawn?.frameRate ?? IDLE_FPS),
          tint: sprite.tint?.kind ?? null,
          x: camera.x + camera.width / 2 + (image.x - this.cameraCentre.x) * zoom,
          y: camera.y + camera.height / 2 + (image.y - this.cameraCentre.y) * zoom,
          width: visual.frameSize * zoom,
          height: (visual.frameHeight ?? visual.frameSize) * zoom,
        },
      });
    };
    this.state.players.forEach((player, i) => {
      const hero = this.heroes[i];
      if (hero === undefined) return;
      const drawn = this.characterMemory.heroes.get(player.id);
      add(hero, player.id, drawn, this.heroesIdleOnRealTime);
    });
    for (const enemy of this.state.enemies) {
      const sprite = this.enemyPools[enemy.kind].objectOf(enemy.id);
      if (sprite !== undefined) {
        add(sprite, enemy.id, this.characterMemory.enemies.get(enemy.id), false);
      }
    }
    entries.sort((a, b) => a.depth - b.depth);
    const slots: DrawnIcon[] = this.slotIcons.flatMap((icon) =>
      icon.iconShown && icon.key !== null
        ? [
            {
              key: icon.key,
              texture: icon.image.texture.key,
              frame: icon.image.frame.name,
              place: 'slot' as const,
              size: icon.image.displayWidth,
              fused: icon.fused,
            },
          ]
        : [],
    );
    return {
      characters: entries.map((e) => e.entry),
      icons: [...this.offerPanel.drawnIcons(), ...slots],
      healthBarFlash: this.healthBarFlash,
      reviveRings: this.drawnRings,
      tags: this.drawnTags,
      pickups: { 'pickup.chest': this.chests.objects.filter((o) => o.visible).length },
      runes: this.bossLayer.runesDrawn,
      weaponKeys: countWeaponKeys([
        ['projectile.bolt', this.bolts.objects],
        ['effect.pulse', this.pulses],
        ['weapon.rivet', this.rivets.objects],
        ['weapon.plateshockArea', this.plateshockAreas],
        ['weapon.plateshockEdge', this.plateshockEdges.flat()],
        ['weapon.satellite', this.satellites.objects],
        ['weapon.tether', this.tethers],
        ['weapon.lodestar', this.lodestars.objects],
        ['weapon.lodestarTether', this.lodestarTethers],
        ['weapon.stamperShadow', this.stamperShadows],
        ['weapon.stamperBlock', this.stamperBlocks],
        ['weapon.skimmerTile', this.tileObjects],
        ['weapon.hopwireLink', this.paintedLinks.hopwire],
        ['weapon.forkwireLink', this.paintedLinks.forkwire],
        ['weapon.quakeShadow', this.quakeShadows],
        ['weapon.quakeBlock', this.quakeBlocks],
        ['weapon.quakeCrack', this.quakeCracks],
        ['weapon.scatterTile', this.scatterTiles],
        ['weapon.scatterShard', this.scatterShards],
        ['weapon.swathBar', this.swathBarObjects],
        ['weapon.emberTile', this.emberTileObjects],
        ['weapon.tagalongDrone', this.droneObjects],
        ['weapon.tagalongTracer', this.tracerObjects],
        ['weapon.crosscutBar', this.crosscutBarObjects],
        ['weapon.cinderTile', this.cinderTileObjects],
        ['weapon.entourageDrone', this.entourageDrones],
        ['weapon.entourageTracer', this.entourageTracers],
        ['weapon.entourageSplash', this.entourageSplashes],
      ]),
    };
  }

  /** Opens Options over the pause screen; the run stays paused under it. */
  private showOptions(): void {
    this.pausePress = null;
    this.joystick.reset();
    this.optionsOpen = true;
    openOptions(this, 'game');
  }

  private restartReady(): boolean {
    return this.overAt !== null && this.time.now - this.overAt >= RESTART_DELAY_MS;
  }

  private pauseButtonShown(): boolean {
    return (
      this.registry.get(TOUCH_SEEN) === true &&
      this.state.phase === 'running' &&
      !this.desynced &&
      this.shownOffer === null
    );
  }

  private pauseButtonContains(pointer: Phaser.Input.Pointer): boolean {
    const half = THUMB / 2;
    return (
      Math.abs(pointer.x - this.pauseButton.x) <= half &&
      Math.abs(pointer.y - this.pauseButton.y) <= half
    );
  }

  /** Whether the skill button is on screen and `pointer` is on its circle. */
  private skillButtonContains(pointer: Phaser.Input.Pointer): boolean {
    const { width, height } = this.scale;
    return (
      this.shownSkillPart() === 'button' &&
      skillButtonHit(skillButton(width, height), pointer.x, pointer.y)
    );
  }

  private emptyCommands(): InputCommand[] {
    return this.state.players.map(() => EMPTY_COMMAND);
  }

  /** One command per player: the local player's input, no input for the others. */
  private localCommands(local: InputCommand): InputCommand[] {
    return this.state.players.map((p) => (p.id === this.localId ? local : EMPTY_COMMAND));
  }

  /**
   * Draws each living player's Hopwire strike as flickering jagged arcs for a moment (FR-002);
   * Forkwire's fork in violet (specs/018-fusions). Counts the links painted for `weaponKeys`.
   */
  private drawHopwireArcs(): void {
    const state = this.state;
    const links = this.paintedLinks;
    links.hopwire = 0;
    links.forkwire = 0;
    for (const player of state.players) {
      const slot = weaponSlot(player, 'hopwire');
      if (slot === undefined || slot.strike === null || player.health <= 0) continue;
      const fused = slot.item === 'forkwire';
      const painted = paintHopwire(this.effectsLayer.airFx, slot.strike, state.tick, fused);
      if (fused) links.forkwire += painted;
      else links.hopwire += painted;
      if (painted === 0 || !overclockOn(player)) continue;
      for (const hit of slot.strike.points.slice(1)) {
        paintOverclockHalo(this.effectsLayer.airFx, hit.x, hit.y, 0);
      }
    }
  }

  /**
   * Shows each living player's falling Stamper blocks (a shadow of the impact square on the mark and
   * the block over it, shrinking to that size as it falls) and the flash of each block that just
   * landed; hides the rest. Quakeblock draws its own dark stone blocks and shadows, and the cracked
   * outline of its wide square with each flash (specs/018-fusions).
   */
  private drawStamper(alpha: number): void {
    const state = this.state;
    for (const object of this.stamperShadows) object.setVisible(false);
    for (const object of this.stamperBlocks) object.setVisible(false);
    for (const object of this.stamperFlashes) object.setVisible(false);
    for (const object of this.quakeShadows) object.setVisible(false);
    for (const object of this.quakeBlocks) object.setVisible(false);
    for (const object of this.quakeCracks) object.setVisible(false);
    for (const player of state.players) {
      const slot = weaponSlot(player, 'stamper');
      if (slot === undefined || player.health <= 0) continue;
      const wideHalf = quakeWideHalf(player, slot);
      const shadows = wideHalf === null ? this.stamperShadows : this.quakeShadows;
      const blocks = wideHalf === null ? this.stamperBlocks : this.quakeBlocks;
      const shadowKey = wideHalf === null ? 'weapon.stamperShadow' : 'weapon.quakeShadow';
      const blockKey = wideHalf === null ? 'weapon.stamperBlock' : 'weapon.quakeBlock';
      const side = 2 * stamperHalf(player, slot);
      const base = player.id * BLOCKS_PER_PLAYER;
      const landings = trackLandings(this.landings[player.id] ?? [], slot.blocks, state.tick);
      this.landings[player.id] = landings;
      const fast = overclockOn(player);
      slot.blocks.slice(0, BLOCKS_PER_PLAYER).forEach((block, k) => {
        const shadow = shadows[base + k];
        const object = blocks[base + k];
        if (shadow === undefined || object === undefined) return;
        // Between two ticks the block and its shadow are drawn part of the way from the previous
        // tick's sizes; the shadow grows to the impact square as the block falls (FR-002).
        const landsIn = block.landsIn + (1 - alpha);
        const shadowSide = stamperShadowSide(landsIn, side);
        drawSquare(shadow, shadowKey, block.x, block.y, shadowSide);
        paintStamperShadow(this.effectsLayer.floorFx, block.x, block.y, shadowSide);
        const blockSide = stamperBlockSide(landsIn, side);
        drawSquare(object, blockKey, block.x, block.y, blockSide);
        if (fast) paintOverclockHalo(this.effectsLayer.airFx, block.x, block.y, blockSide);
      });
      impactFlashes(landings, state.tick)
        .slice(0, BLOCKS_PER_PLAYER)
        .forEach((landing, k) => {
          const flash = this.stamperFlashes[base + k];
          if (flash !== undefined)
            drawSquare(flash, 'effect.stamperImpact', landing.x, landing.y, side);
          const crack = this.quakeCracks[base + k];
          if (wideHalf !== null && crack !== undefined) {
            crack
              .setPosition(landing.x, landing.y)
              .setSize(2 * wideHalf, 2 * wideHalf)
              .setVisible(true);
            const age = state.tick - landing.tick + 1;
            paintQuakeCrack(
              this.effectsLayer.floorFx,
              landing.x,
              landing.y,
              wideHalf,
              age,
              STAMPER_FLASH_TICKS,
            );
          }
        });
    }
  }

  /**
   * Shows each living player's Skimmer tiles in flight, sized to their hit square and drawn between
   * ticks like Bolts; hides the rest. Scatterskim draws its own teal tiles and the smaller shards
   * they split into (specs/018-fusions).
   */
  private drawSkimmer(alpha: number): void {
    const state = this.state;
    for (const object of this.tileObjects) object.setVisible(false);
    for (const object of this.scatterTiles) object.setVisible(false);
    for (const object of this.scatterShards) object.setVisible(false);
    for (const player of state.players) {
      const slot = weaponSlot(player, 'skimmer');
      if (slot === undefined || player.health <= 0) continue;
      const tracks = trackTiles(
        this.tileTracks[player.id] ?? [],
        slot.tiles,
        state.tick,
        () => this.nextTileId++,
      );
      this.tileTracks[player.id] = tracks;
      const hitSide = 2 * skimmerHalf(player);
      const fused = slot.item === 'scatterskim';
      const tiles = fused ? this.scatterTiles : this.tileObjects;
      const fast = overclockOn(player);
      let tileCount = 0;
      let shardCount = 0;
      tracks.forEach((track, k) => {
        const tile = slot.tiles[k];
        const shard = tile?.shard === true;
        const object = shard
          ? shardCount < SHARDS_PER_PLAYER
            ? this.scatterShards[player.id * SHARDS_PER_PLAYER + shardCount++]
            : undefined
          : tileCount < TILES_PER_PLAYER
            ? tiles[player.id * TILES_PER_PLAYER + tileCount++]
            : undefined;
        if (object === undefined) return;
        const { x, y } = interpolate(track, alpha);
        // The tile spins with its age in run ticks (FR-002).
        const age = (tile?.age ?? 0) + alpha;
        const side = shard ? hitSide * SHARD_SCALE : hitSide;
        const key = shard
          ? 'weapon.scatterShard'
          : fused
            ? 'weapon.scatterTile'
            : 'weapon.skimmerTile';
        drawSquare(object, key, x, y, side);
        object.setRotation(age * SKIMMER_SPIN);
        const dx = track.x - track.px;
        const dy = track.y - track.py;
        const length = Math.sqrt(dx * dx + dy * dy);
        const trail = length > 0 && this.effectsLayer.takeTrail(this.effects);
        const ux = length > 0 ? dx / length : 0;
        const uy = length > 0 ? dy / length : 0;
        paintSkimmer(this.effectsLayer.airFx, x, y, ux, uy, side, trail, fused, shard);
        if (fast) paintOverclockHalo(this.effectsLayer.airFx, x, y, side);
      });
    }
  }

  /**
   * Shows each living player's live Emberstep tiles, brighter right after a burn; hides the rest.
   * Cinderpath draws its own blue-white tiles (specs/018-fusions).
   */
  private drawEmberstep(): void {
    for (const object of this.emberTileObjects) object.setVisible(false);
    for (const object of this.cinderTileObjects) object.setVisible(false);
    for (const player of this.state.players) {
      const slot = weaponSlot(player, 'emberstep');
      if (slot === undefined || player.health <= 0) continue;
      const glow = emberGlow(slot.timer, emberstepTicks(player, slot));
      const tick = this.state.tick;
      const fused = slot.item === 'cinderpath';
      const objects = fused ? this.cinderTileObjects : this.emberTileObjects;
      const key = fused ? 'weapon.cinderTile' : 'weapon.emberTile';
      const fast = overclockOn(player);
      slot.embers.forEach((tile, k) => {
        const object = objects[player.id * MAX_EMBER_TILES + k];
        if (object === undefined || k >= MAX_EMBER_TILES) return;
        drawEmberTile(object, tile.x, tile.y, tile.half, glow, key);
        object.setAlpha(emberFlicker(tick, k));
        paintEmberTile(this.effectsLayer.floorFx, tile.x, tile.y, tile.half, tick, k, fused);
        if (fast) paintOverclockHalo(this.effectsLayer.floorFx, tile.x, tile.y, 2 * tile.half);
      });
      // One warm steady light per player, at the newest tile (research.md R7).
      const newest = slot.embers[slot.embers.length - 1];
      if (newest !== undefined) {
        const d = (newest.x - player.x) ** 2 + (newest.y - player.y) ** 2;
        this.effectsLayer.addSteady('ember', newest.x, newest.y, d, LIGHTING.steady.ember);
      }
    }
  }

  /**
   * Shows each living player's Swath bars of its last swipe for a moment, hides the rest. Crosscut
   * draws its own crimson bars, up to `MAX_CROSSCUT_BARS` (specs/018-fusions).
   */
  private drawSwath(alpha: number): void {
    const state = this.state;
    for (const object of this.swathBarObjects) object.setVisible(false);
    for (const object of this.crosscutBarObjects) object.setVisible(false);
    for (const player of state.players) {
      const slot = weaponSlot(player, 'swath');
      if (slot === undefined || player.health <= 0) continue;
      const holder = interpolate(player, alpha);
      const fused = slot.item === 'crosscut';
      const objects = fused ? this.crosscutBarObjects : this.swathBarObjects;
      const cap = fused ? MAX_CROSSCUT_BARS : MAX_SWATH_SWIPES;
      const key = fused ? 'weapon.crosscutBar' : 'weapon.swathBar';
      const fast = overclockOn(player);
      swathBars(swathSummary(player, slot), holder, state.tick).forEach((bar, k) => {
        const object = objects[player.id * cap + k];
        if (object === undefined || k >= cap) return;
        drawSwathBar(object, bar, key);
        const age = state.tick - (slot.swipe?.tick ?? state.tick);
        paintSwath(this.effectsLayer.airFx, bar, holder, age, fused);
        if (!fast) return;
        const tipX = 2 * bar.x - holder.x;
        const tipY = 2 * bar.y - holder.y;
        paintOverclockLine(this.effectsLayer.airFx, holder.x, holder.y, tipX, tipY, bar.width);
      });
    }
  }

  /**
   * Shows each living player's Tagalong drones and, for a moment after a volley, its tracers.
   * Entourage draws its own gold drones and tracers, and a gold ring of each shot's splash square
   * around the target (specs/018-fusions).
   */
  private drawTagalong(alpha: number): void {
    const state = this.state;
    for (const object of this.tracerObjects) object.setVisible(false);
    for (const object of this.droneObjects) object.setVisible(false);
    for (const object of this.entourageTracers) object.setVisible(false);
    for (const object of this.entourageDrones) object.setVisible(false);
    for (const object of this.entourageSplashes) object.setVisible(false);
    for (const player of state.players) {
      const slot = weaponSlot(player, 'tagalong');
      if (slot === undefined || player.health <= 0) continue;
      const holder = interpolate(player, alpha);
      const summary = tagalongSummary(
        { hero: player.hero, build: player.build, x: holder.x, y: holder.y },
        slot,
      );
      const fused = slot.item === 'entourage';
      const cap = fused ? MAX_ENTOURAGE_DRONES : MAX_TAGALONG_DRONES;
      const drones = fused ? this.entourageDrones : this.droneObjects;
      const tracers = fused ? this.entourageTracers : this.tracerObjects;
      const tracerKey = fused ? 'weapon.entourageTracer' : 'weapon.tagalongTracer';
      const fast = overclockOn(player);
      summary.drones.forEach((spot, k) => {
        const object = drones[player.id * cap + k];
        if (object === undefined || k >= cap) return;
        object.setPosition(spot.x, spot.y).setVisible(true);
        paintDrone(this.effectsLayer.airFx, spot.x, spot.y, state.tick, k, fused);
        if (fast) {
          const side = VISUALS[fused ? 'weapon.entourageDrone' : 'weapon.tagalongDrone'].size;
          paintOverclockHalo(this.effectsLayer.airFx, spot.x, spot.y, side);
        }
        const d = (spot.x - holder.x) ** 2 + (spot.y - holder.y) ** 2;
        this.effectsLayer.addSteady('drone', spot.x, spot.y, d, LIGHTING.steady.drone);
      });
      const age = state.tick - (slot.volley?.tick ?? state.tick);
      tagalongTracers(summary, state.tick).forEach((link, k) => {
        const object = tracers[player.id * cap + k];
        if (object === undefined || k >= cap) return;
        drawTether(object, link.fromX, link.fromY, link.toX, link.toY, tracerKey);
        paintTracer(this.effectsLayer.airFx, link, age, fused);
        if (fast) {
          const width = VISUALS[tracerKey].size;
          const { fromX, fromY, toX, toY } = link;
          paintOverclockLine(this.effectsLayer.airFx, fromX, fromY, toX, toY, width);
        }
        // The splash square around the target, fading with the tracer.
        const ring = this.entourageSplashes[player.id * cap + k];
        if (!fused || ring === undefined || summary.splashHalf === undefined) return;
        const side = 2 * summary.splashHalf;
        ring
          .setPosition(link.toX, link.toY)
          .setSize(side, side)
          .setAlpha(1 - Math.max(0, age - 1) / TAGALONG_TRACER_TICKS)
          .setVisible(true);
      });
    }
  }

  /** The extra halo of a Bolt or rivet whose owner is under Overclock (specs/029-hero-skills R10). */
  private paintShotGlow(at: { x: number; y: number }, owner: number, side: number): void {
    const player = this.state.players[owner];
    if (player === undefined || !overclockOn(player)) return;
    paintOverclockHalo(this.effectsLayer.airFx, at.x, at.y, side);
  }

  private draw(alpha: number): void {
    const state = this.state;
    // Both effect Graphics start empty; each weapon below paints its glow into them (R13).
    this.effectsLayer.begin();
    const satellites = this.satelliteEntities;
    satellites.length = 0;
    const lodestars = this.lodestarEntities;
    lodestars.length = 0;
    // Every tether is hidden, then the ones of the satellites drawn this frame are shown again.
    for (const tether of this.tethers) tether.setVisible(false);
    for (const tether of this.lodestarTethers) tether.setVisible(false);
    // Animation and facing advance once per run tick, so they hold whenever the run does.
    applyTick(this.characterMemory, state);
    // On the pause screen and the give-up confirmation the hero idles on real time (research R4).
    const pauseIdle = this.paused && !this.ended() && !this.offerPending();
    // With more than one hero, a down hero stays where it fell, faded, its weapons not drawn, and
    // the camera follows a living friend (specs/021-online-coop FR-004).
    const shared = state.players.length > 1;
    const followed = shared ? this.followedId() : this.localId;
    this.heroesIdleOnRealTime = pauseIdle;
    const heroLights = this.heroLights;
    heroLights.length = 0;
    state.players.forEach((player, i) => {
      const { x, y } = interpolate(player, alpha);
      const fast = overclockOn(player);
      // Each living hero walks in its own steady light (FR-001), stronger under Overclock.
      if (player.health > 0) {
        heroLights.push({
          x,
          y,
          radius: LIGHTING.heroRadius,
          color: LIGHTING.heroes[player.hero],
          intensity: fast ? LIGHTING.overclockIntensity : LIGHTING.heroIntensity,
        });
      }
      if (player.id === followed) this.cameraCentre = { x, y };
      const drawnAt = this.heroPositions[player.id] ?? { x, y };
      drawnAt.x = x;
      drawnAt.y = y;
      this.heroPositions[player.id] = drawnAt;
      const hero = this.heroes[i];
      if (hero !== undefined) {
        const visual = VISUALS[hero.key];
        const drawn = this.characterMemory.heroes.get(player.id);
        const frame = pauseIdle ? realTimeIdleFrame(visual, this.time.now) : undefined;
        this.placeCharacter(hero, player.id, x, y, HERO_STATS[player.hero].half, drawn, frame);
        const opacity = shared && player.health <= 0 ? DOWN_ALPHA : 1;
        hero.image.setAlpha(opacity);
        hero.shadow.setAlpha(opacity);
        // A seat empty at Start is no hero of the run (PR #155 review).
        if (this.skipped(player.id)) {
          hero.image.setVisible(false);
          hero.shadow.setVisible(false);
        }
      }
      const area = this.pulses[i];
      if (area !== undefined) drawPulse(area, player, x, y);
      const plates = this.plateshockAreas[i];
      const edges = this.plateshockEdges[i];
      if (plates !== undefined && edges !== undefined) {
        drawPlateshock(plates, edges, player, x, y, state.tick);
      }
      const pulse = weaponSlot(player, 'pulse');
      if (pulse !== undefined && player.health > 0) {
        const half = pulseHalf(player, pulse);
        paintPulseEdge(this.effectsLayer.floorFx, x, y, half);
        if (fast) paintOverclockEdge(this.effectsLayer.floorFx, x, y, half);
      }
      const slot = weaponSlot(player, 'satellites');
      if (slot === undefined || (shared && player.health <= 0)) return;
      // Radians a satellite turns per tick, for its afterimages.
      const turn = (satelliteSpeed(player, slot) / TURN) * 2 * Math.PI;
      const side = VISUALS['weapon.satellite'].size;
      // The angle advanced by one step during the last tick: draw it part of the way, like positions.
      const back = state.tick > 0 && alpha < 1 ? satelliteSpeed(player, slot) * (1 - alpha) : 0;
      const drawnSlot = { ...slot, angle: slot.angle - back };
      // Lodestar (specs/018-fusions): magnet blocks on both rings, the outer turning the other way.
      const lodestar = slot.item === 'lodestar';
      const holder = { ...player, x, y };
      const blocks = lodestar
        ? [...satellitePositions(holder, drawnSlot), ...outerSatellitePositions(holder, drawnSlot)]
        : satellitePositions(holder, drawnSlot);
      blocks.forEach((s, k) => {
        const id = player.id * (lodestar ? LODESTARS_PER_PLAYER : SATELLITES_PER_PLAYER) + k;
        (lodestar ? lodestars : satellites).push({ id, x: s.x, y: s.y, px: s.x, py: s.y });
        const tether = (lodestar ? this.lodestarTethers : this.tethers)[id];
        if (tether !== undefined) {
          drawTether(tether, x, y, s.x, s.y, lodestar ? 'weapon.lodestarTether' : 'weapon.tether');
          // Tethers shimmer with the run tick (FR-002).
          tether.setAlpha(0.55 + 0.45 * tickHash(state.tick, id));
        }
        if (player.health <= 0) return;
        const trail = this.effectsLayer.takeTrail(this.effects);
        paintSatellite(this.effectsLayer.airFx, s.x, s.y, x, y, turn, side, trail);
        if (fast) paintOverclockHalo(this.effectsLayer.airFx, s.x, s.y, side);
        const d = (s.x - x) ** 2 + (s.y - y) ** 2;
        this.effectsLayer.addSteady('satellite', s.x, s.y, d, LIGHTING.steady.satellite);
      });
    });
    this.satellites.sync(satellites, 1);
    this.lodestars.sync(lodestars, 1);
    this.drawHopwireArcs();
    this.drawStamper(alpha);
    this.drawSkimmer(alpha);
    this.drawSwath(alpha);
    this.drawEmberstep();
    this.drawTagalong(alpha);
    for (const kind of DRAWN_ENEMY_KINDS) this.enemiesByKind[kind].length = 0;
    for (const enemy of state.enemies) this.enemiesByKind[enemy.kind].push(enemy);
    for (const kind of DRAWN_ENEMY_KINDS) {
      const half = ENEMY_STATS[kind].half;
      this.enemyPools[kind].sync(this.enemiesByKind[kind], (sprite, enemy) => {
        const { x, y } = interpolate(enemy, alpha);
        const drawn = this.characterMemory.enemies.get(enemy.id);
        const at = state.tick - 1 + alpha;
        this.placeCharacter(sprite, enemy.id, x, y, half, drawn, undefined, at);
        if (isBossKind(kind)) {
          this.bossLayer.pose(sprite.image, enemy, state, at, this.effectsLayer.airFx, heroLights);
        }
      });
    }
    this.plainBolts.length = 0;
    this.rivetBolts.length = 0;
    for (const bolt of state.bolts) (bolt.rivet ? this.rivetBolts : this.plainBolts).push(bolt);
    this.rivets.sync(this.rivetBolts, alpha, (object, bolt) => {
      drawRivet(object, bolt.dx, bolt.dy);
      const trail = this.effectsLayer.takeTrail(this.effects);
      paintBolt(
        this.effectsLayer.airFx,
        object.x,
        object.y,
        bolt.dx,
        bolt.dy,
        bolt.travelled,
        trail,
      );
      this.paintShotGlow(object, bolt.owner, VISUALS['weapon.rivet'].size);
    });
    this.bolts.sync(this.plainBolts, alpha, (object, bolt) => {
      const trail = this.effectsLayer.takeTrail(this.effects);
      paintBolt(
        this.effectsLayer.airFx,
        object.x,
        object.y,
        bolt.dx,
        bolt.dy,
        bolt.travelled,
        trail,
      );
      this.paintShotGlow(object, bolt.owner, VISUALS['projectile.bolt'].size);
    });
    this.drawGems(alpha);
    // A chest never moves, so it needs no interpolation.
    this.chests.sync(this.state.chests, (object, chest) => {
      object.setPosition(chest.x, chest.y).setVisible(true);
    });

    // The main camera follows the local hero exactly (no camera lag, so Dash stays centred).
    const cx = this.cameraCentre.x;
    const cy = this.cameraCentre.y;
    const camera = this.cameras.main;
    // A Stamper landing shakes the world camera only, on run ticks (research.md R11); `cameraCentre`
    // stays the unshaken centre.
    const frame = this.effects.frame(state.tick, alpha);
    const shake =
      frame.shakeStart === null ? { x: 0, y: 0 } : shakeOffset(state.tick - frame.shakeStart);
    camera.centerOn(cx + shake.x, cy + shake.y);

    // The grid covers the visible area plus one cell, snapped to whole cells so it stays fixed in
    // the world while the camera moves.
    const halfW = camera.width / 2 / camera.zoom;
    const halfH = camera.height / 2 / camera.zoom;
    const left = Math.floor((cx - halfW) / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    const top = Math.floor((cy - halfH) / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    this.grid.setPosition(left, top);

    // Warnings are drawn at the interpolated run time, so a fill reaches its edge as the last tick
    // before it lands is drawn; each warning's light is kept like a hero's (one warning at a time).
    const reduce = this.effectsSettings.reduce();
    this.bossLayer.draw(state, state.tick - 1 + alpha, heroLights, reduce);
    this.effectsLayer.draw(this.effects, frame, heroLights, state, this.heroAt, reduce);
    this.drawCoopMarks();
    this.drawInterface();
    this.drawChatBubbles();
  }

  /**
   * Places the bubbles showing now (research.md R8): each sender's feet point, as `drawn()` reports
   * it, and its tag's top in CSS px; edge bubbles clear of the HUD, the chat button, the hero skill's part
   * and the boss bar.
   * Sets each bubble's text, so its size is measured.
   */
  private placeChatBubbles(active: readonly ActiveBubble[]): PlacedBubble[] {
    if (active.length === 0) return [];
    const camera = this.cameras.main;
    const zoom = camera.zoom;
    const toX = (x: number) => camera.x + camera.width / 2 + (x - this.cameraCentre.x) * zoom;
    const toY = (y: number) => camera.y + camera.height / 2 + (y - this.cameraCentre.y) * zoom;
    const entries: RunBubbleEntry[] = [];
    for (const bubble of active) {
      const player = this.state.players[bubble.player];
      const hero = this.heroes[bubble.player];
      const at = this.heroPositions[bubble.player];
      if (player === undefined || hero === undefined || at === undefined) continue;
      entries.push({
        player: bubble.player,
        feetX: toX(hero.image.x),
        feetY: toY(hero.image.y),
        tagTop: toY(at.y - tagAbove(player.hero)) - TAG_HEIGHT,
        ...this.chatBubblesView.measure(bubble.player, bubble.msg),
      });
    }
    const { width, height } = this.scale;
    const part = this.skillPart();
    const avoid = [
      ...hudParts(hudLayout(width, height)),
      runChatButton(width, height),
      ...skillRects(part, width, height),
    ];
    const bar = this.bossHudView.bar;
    if (bar !== null) avoid.push(bar.rect, bossHudLayout(width, height, true, [], part).name);
    return placeRunBubbles(entries, width, height, avoid);
  }

  /** Draws up to four bubbles "P1: Help!" under the HUD and every panel (FR-005). */
  private drawChatBubbles(): void {
    const active = this.chatInRun() ? this.chatBubbles.active(performance.now()) : [];
    this.chatBubblesView.draw(this.placeChatBubbles(active));
  }

  chatView(): ChatSnapshot | null {
    if (!this.chatInRun()) return null;
    const { width, height } = this.scale;
    const button = this.chatShown() ? runChatButton(width, height) : null;
    const active = this.chatBubbles.active(performance.now());
    return chatSnapshot(button, this.chat, this.chatItems, active, this.placeChatBubbles(active));
  }

  /**
   * The revive ring around each down friend's hero, swept by its progress, and the tag above each
   * other player's hero, at the heroes' drawn positions (specs/022-coop-revive-four research.md R13).
   */
  private drawCoopMarks(): void {
    const g = this.reviveRingGraphics;
    g.clear();
    const rings = reviveRingMarks(this.state);
    for (const ring of rings) {
      const at = this.heroPositions[ring.player];
      if (at === undefined) continue;
      g.lineStyle(REVIVE_RING.width, REVIVE_RING.trackColor, REVIVE_RING.trackAlpha);
      g.strokeCircle(at.x, at.y, REVIVE_RING.radius);
      if (ring.share > 0) {
        // Clockwise from the top.
        const start = -Math.PI / 2;
        g.lineStyle(REVIVE_RING.width, REVIVE_RING.color, REVIVE_RING.alpha);
        g.beginPath();
        g.arc(at.x, at.y, REVIVE_RING.radius, start, start + ring.share * 2 * Math.PI, false);
        g.strokePath();
      }
    }
    this.drawnRings = rings;
    const tags = playerTagMarks(this.state, this.localId).filter(
      (tag) => !this.skipped(tag.player),
    );
    // The tag keeps its size in CSS pixels whatever the camera zoom.
    const fontSize = `${Math.round(PLAYER_TAG.fontSize / this.cameras.main.zoom)}px`;
    for (const text of this.tagTexts) {
      text.setVisible(false);
      if (text.style.fontSize !== fontSize) text.setFontSize(fontSize);
    }
    for (const tag of tags) {
      const at = this.heroPositions[tag.player];
      const text = this.tagTexts[tag.player];
      if (at === undefined || text === undefined) continue;
      text
        .setText(tag.text)
        .setPosition(at.x, at.y - tag.above)
        .setVisible(true);
    }
    this.drawnTags = tags.map(({ player, text }) => ({ player, text }));
  }

  /**
   * Draws each gem with its key's pool, a pulsing gem scaled, then the merge slides into the gems
   * as drawn (FR-006, research.md R8).
   */
  private drawGems(alpha: number): void {
    const now = this.time.now;
    for (const key of GEM_KEYS) this.gemsByKey[key].length = 0;
    for (const gem of this.state.gems) this.gemsByKey[gemVisual(gem.value)].push(gem);
    this.gemKeys.clear();
    this.gemObjects.clear();
    for (const key of GEM_KEYS) {
      this.gemPools[key].sync(this.gemsByKey[key], alpha, (object, gem) => {
        object.setScale(this.mergeEffects.pulseScale(gem.id, now));
        this.gemKeys.set(gem.id, key);
        this.gemObjects.set(gem.id, object);
      });
    }
    this.mergeEffects.draw(now, this.gemObjects);
  }

  private drawInterface(): void {
    const state = this.state;
    const over = this.ended();
    const player = state.players[this.localId];
    const fraction = (value: number, max: number) => Math.max(0, Math.min(1, value / max));
    if (player !== undefined) {
      this.healthFill.setScale(fraction(player.health, maxHealth(player)), 1);
      const drawn = this.characterMemory.heroes.get(player.id);
      this.healthBarFlash = drawn !== undefined && barFlash(drawn, state.tick);
      this.healthFill.setFillStyle(
        this.healthBarFlash ? UI_COLORS.healthBarFlash : UI_COLORS.healthBarFill,
      );
      // setText skips an unchanged string, so the texture is redrawn only when a number changes.
      this.healthText.setText(healthBarText(player.health, maxHealth(player)));
      this.xpFill.setScale(fraction(player.xp, xpToNext(player.level)), 1);
      this.xpText.setText(xpBarText(player.xp, player.level));
      this.levelLabel.setText(levelShort(player.level));
      this.syncBuild(player);
    }
    // Drawn from the tick, so it stops whenever the core stops stepping (research.md R4).
    this.timer.setVisible(!over).setText(formatTime(state.tick));

    this.syncOffer();
    const offerShown = this.shownOffer !== null;
    this.pauseButton.setVisible(this.pauseButtonShown());
    // The confirmation lives only on a paused run with no offer (a debug step may change that); in
    // a room also on the friend's pause screen and on a waiting screen with Leave.
    const friendPaused = this.friendPaused();
    const leaveWhileWaiting = this.leaveWhileWaiting();
    // It also closes when a wait for a gone player ends, even into a pause
    // (specs/031-coop-wait-reconnect FR-005).
    const waits = this.lockstep?.view(performance.now()).waitingForGone != null;
    const waitEnded = this.waitDrawn && !waits;
    this.waitDrawn = waits;
    if (
      this.giveUpPanel.shown &&
      (!(this.paused || friendPaused || leaveWhileWaiting) || waitEnded || over || offerShown)
    ) {
      this.closeConfirm();
    }
    const confirmShown = this.giveUpPanel.shown;
    // The offer screen and the confirmation are drawn instead of the paused screen.
    this.pausedOverlay.setVisible(
      this.paused && !over && !offerShown && !confirmShown && !friendPaused,
    );
    const friendScreen = this.friendScreenShown();
    // The keys hint only on a screen without touch, as on the room screen.
    this.friendPanel.setHintVisible(this.registry.get(TOUCH_SEEN) !== true || this.usedUpShown());
    // The heading follows the seconds, and one screen can turn straight into another.
    if (
      friendScreen &&
      (!this.friendPanel.shown ||
        this.wantedFriendHeading() !== this.friendHeading ||
        this.wantedFriendHint() !== this.friendHint)
    ) {
      this.setFriendTexts();
      this.friendPanel.layout(
        this.scale.width,
        this.scale.height,
        this.heroRect(this.scale.width, this.scale.height),
        this.heroArt(this.scale.width, this.scale.height),
      );
      this.friendPanel.show();
    } else if (!friendScreen && this.friendPanel.shown) this.friendPanel.hide();
    // "Waiting for your friend to choose…" gives way to the pause screens and the confirmation.
    const covered = this.pausedOverlay.visible || friendScreen || confirmShown;
    this.offerPanel.container.setAlpha(this.offerPanel.waiting && covered ? 0 : 1);
    this.offerPanel.setLeave(leaveWhileWaiting && !covered, this.registry.get(TOUCH_SEEN) !== true);
    this.drawHold(offerShown, friendScreen);
    // The paused screen lists the build, so the slots give way to it, to the confirmation (which
    // may use the left half), to an offer (whose cards name each level) and to the results.
    // The chat list closes when an offer, a pause screen or the results appear (spec 027 FR-002).
    const chatShown = this.chatShown();
    if (!chatShown && this.chat.open) this.closeChat();
    this.chatControls.draw(chatShown, this.chat);
    // A press never carries over to after an offer, a pause or the results (spec 029 FR-003).
    if (!this.playControlsShown()) this.skillPress.clear();
    this.skillView.draw(this.shownSkillPart(), player);
    const play = {
      over,
      pauseScreen: this.pausedOverlay.visible,
      confirm: confirmShown || friendScreen,
      offer: offerShown,
      chatOpen: false,
    };
    // The slots also give way to the open chat list; the boss HUD does not.
    const showSlots = slotsShown({ ...play, chatOpen: this.chat.open });
    for (const icon of this.slotIcons) icon.setVisible(showSlots);
    for (const label of this.slotLabels) label.setVisible(showSlots);
    this.bossHudView = this.bossLayer.drawHud(
      state,
      this.scale.width,
      this.scale.height,
      this.bossScreenPoint(),
      slotsShown(play),
      this.chatInRun(),
      this.chat.open ? this.chatItems : undefined,
      this.skillPart(),
    );
    this.drawCoopLine(over, friendPaused || confirmShown);
    // M or Options may have changed mute: the quick mute always shows the current setting.
    this.pauseMuteLabel.setText(this.gameSound.settings().muted ? TEXT.soundOff : TEXT.soundOn);

    const steering = this.joystickShown();
    this.joystickBase
      .setVisible(steering)
      .setPosition(this.joystick.originX, this.joystick.originY);
    this.joystickKnob.setVisible(steering).setPosition(this.joystick.knobX, this.joystick.knobY);

    this.gameOverOverlay.setVisible(over);
    if (over) {
      this.drawResults(player);
      const ready = this.restartReady() ? 1 : 0.5;
      this.restartButton.setAlpha(ready);
      this.changeHeroButton.setAlpha(ready);
      // In a room Back to room shows only while the room is open (FR-006).
      const back = this.overButtonShown(OVER_RESTART);
      this.restartButton.setVisible(back);
      this.restartLabel.setVisible(back);
      if (!back && this.overHighlight === OVER_RESTART) this.setOverHighlight(OVER_CHANGE_HERO);
    }
  }

  /**
   * The own countdown in place of the hint of the pause or offer screen, and what is drawn of any
   * countdown for test mode (specs/033-open-rooms FR-006, contracts/debug-api.md).
   */
  private drawHold(offerShown: boolean, friendScreen: boolean): void {
    if (this.lockstep === null) return;
    const own = this.holdSeconds(this.localId);
    this.holdDrawn = null;
    const drawn = (players: readonly number[], seconds: number | null, text: string): void => {
      if (seconds !== null) this.holdDrawn = { players: [...players], seconds, text };
    };
    const hint = own === null ? COOP_TEXT.resumeHint : COOP_LINES.resumingIn(own);
    if (this.resumeHint.text !== hint) {
      // The buttons stay where they are: a tap beside one resumes.
      this.resumeHint
        .setText(hint)
        .setColor(own === null ? TEXT_STYLE.mutedColor : TEXT_STYLE.color);
    }
    if (offerShown) {
      const text = own === null ? TEXT.offerHint : COOP_LINES.choosingIn(own);
      this.offerPanel.setHint(text);
      drawn([this.localId], own, text);
    } else if (this.pausedOverlay.visible) {
      drawn([this.localId], own, hint);
    } else if (friendScreen) {
      if (this.friendScreen() !== 'friendPaused') return;
      const id = this.friendPausing();
      drawn([id], this.holdSeconds(id), this.friendHeading);
    } else if (this.offerPanel.waiting && !this.giveUpPanel.shown) {
      drawn(this.choosing, this.choosingSeconds(), this.offerPanel.heading);
    }
  }

  /**
   * The co-op line over the field (specs/021-online-coop FR-003, FR-004, FR-006, specs/022-coop-
   * revive-four "Lines about other players"), one at a time: "Your friend left" ("Player 3 left") for
   * 3 s after a player counted as gone or left, "Waiting for your friend…" after 1 s of waiting for
   * another player's commands, or "You are down. A friend can revive you." while the local hero is
   * down and a friend lives. Before them all, for 3 s, that the own 30 s are used up
   * (specs/033-open-rooms). Never on a pause screen, the confirmation (`covered`) or the results.
   */
  private drawCoopLine(over: boolean, covered: boolean): void {
    const session = this.lockstep;
    let line: string | null = null;
    const usedUp = this.usedUpShown();
    if (session !== null && !over && !this.paused && !covered) {
      const view = session.view(performance.now());
      const local = this.state.players[this.localId];
      const room = this.lineRoom();
      const back = view.waitingFor.find((id) => this.returning.has(id));
      if (usedUp) {
        line = COOP_TEXT.holdUsedUp;
      } else if (this.leftLine !== null && this.time.now - this.leftLine.at < FRIEND_LEFT_MS) {
        const { id, kind } = this.leftLine;
        line =
          kind === 'gone'
            ? COOP_LINES.gone(room, id)
            : kind === 'back'
              ? COOP_LINES.back(room, id)
              : COOP_LINES.left(room, id);
      } else if (view.waiting && back !== undefined) {
        // At a rejoin step the run waits for the returning player's first commands.
        line = COOP_LINES.waitingFor(room, back);
      } else if (view.waiting) {
        line = COOP_LINES.waiting(room, view.waitingFor);
      } else if (
        (local?.health ?? 1) <= 0 &&
        this.state.players.some((player) => player.health > 0)
      ) {
        line = COOP_LINES.youAreDown(room);
      }
    }
    if (line !== null && this.waitingLine.text !== line) this.waitingLine.setText(line);
    // Over the dimmed field of a choice, where it is the answer to a key or a tap.
    this.waitingLine.setVisible(line !== null).setDepth(usedUp ? 1 : 0);
  }

  /** The living boss's centre in CSS pixels on the screen (outside it when out of view), or null. */
  private bossScreenPoint(): { x: number; y: number } | null {
    const boss = this.state.bosses[0];
    const body =
      boss === undefined ? undefined : this.state.enemies.find((enemy) => enemy.id === boss.id);
    if (body === undefined) return null;
    const camera = this.cameras.main;
    return {
      x: camera.x + camera.width / 2 + (body.x - this.cameraCentre.x) * camera.zoom,
      y: camera.y + camera.height / 2 + (body.y - this.cameraCentre.y) * camera.zoom,
    };
  }

  hudBars(): HudBarsSnapshot {
    const hud = hudLayout(this.scale.width, this.scale.height);
    return {
      health: { text: this.healthText.text, fontSize: HEALTH_TEXT_SIZE, bar: hud.health },
      xp: { text: this.xpText.text, fontSize: XP_TEXT_SIZE, bar: hud.xp },
    };
  }

  skillHud(): SkillHud | null {
    const part = this.shownSkillPart();
    const player = this.state.players[this.localId];
    if (part === null || player === undefined) return null;
    return skillHud(part, player, this.scale.width, this.scale.height);
  }

  bossHud(): BossHudSnapshot {
    const hud = hudLayout(this.scale.width, this.scale.height);
    return {
      ...this.bossHudView,
      timer: hud.timer,
      pauseButton: this.pauseButtonShown() ? hud.pause : null,
    };
  }

  /** Redraws the HUD slots and the paused screen's list when the build changed. */
  private syncBuild(player: Player): void {
    const { weapons, passives } = player.build;
    const drawn = this.drawnBuild;
    if (
      drawn !== null &&
      sameBuild(drawn.weapons, weapons) &&
      sameBuild(drawn.passives, passives)
    ) {
      return;
    }
    const copy = (list: readonly BuildEntry[]) => list.map(({ item, level }) => ({ item, level }));
    this.drawnBuild = { weapons: copy(weapons), passives: copy(passives) };
    const items = [...weapons, ...passives];
    const slot = (filled: readonly BuildEntry[], offset: number) => {
      for (let i = 0; i < SLOTS_PER_ROW; i++) {
        const entry = filled[i];
        const icon = this.slotIcons[offset + i];
        const label = this.slotLabels[offset + i];
        if (icon === undefined || label === undefined) continue;
        icon.show(entry === undefined ? null : iconVisual(entry.item));
        label.setText(entry === undefined ? '' : slotLevel(entry.item, entry.level));
      }
    };
    slot(weapons, 0);
    slot(passives, SLOTS_PER_ROW);
    this.listed = { weapons: weapons.length, passives: passives.length };
    this.pauseRowInfo = pauseRows(player.build);
    this.buildRows.forEach((row, i) => {
      const entry = items[i];
      const info = this.pauseRowInfo[i];
      const text =
        entry === undefined ? null : buildRow(entry.item, entry.level, info?.partner ?? null);
      row.setText(text?.item ?? '');
      this.buildPartners[i]
        ?.setText(text?.partner ?? '')
        .setColor(info?.partnerHeld === true ? PARTNER_HELD_COLOR : TEXT_STYLE.mutedColor);
    });
    this.layoutPause(this.scale.width, this.scale.height);
  }

  /**
   * Fills the results screen. The run is recorded once, the first frame the screen appears: a new
   * best is written to the browser's storage (data-model.md "Results").
   */
  private drawResults(player: Player | undefined): void {
    const state = this.state;
    const hero = player?.hero ?? this.hero;
    if (this.lockstep !== null) {
      this.drawCoopResults();
      return;
    }
    if (this.result === null) {
      const seconds = Math.floor(state.tick / TICKS_PER_SECOND);
      // A run in a room never reads or saves a best time (specs/021-online-coop FR-006).
      const recorded =
        this.lockstep === null
          ? recordRun(this.bestTimes.read(), hero, seconds)
          : { best: { [hero]: seconds }, isNew: false };
      if (recorded.isNew) this.bestTimes.write(recorded.best);
      this.result = { best: recorded.best[hero] ?? seconds, isNew: recorded.isNew };
      this.gameOverLabel.setText(resultsHeading(state.endReason, false));
      this.rowValues[ROW_HERO]?.setText(HERO_TEXT[hero].name);
      this.rowValues[ROW_TIME]?.setText(formatTime(state.tick));
      this.rowValues[ROW_LEVEL]?.setText(String(player?.level ?? 1));
      this.rowValues[ROW_KILLS]?.setText(String(state.kills));
      this.rowValues[ROW_BOSSES]?.setText(String(state.bossesDefeated));
      this.rowValues[ROW_BEST]?.setText(formatTime(this.result.best * TICKS_PER_SECOND));
      this.placeNewBestTag();
    }
    this.newBestTag.setVisible(this.result.isNew);
  }

  /**
   * The results of a run in a room (specs/021-online-coop FR-006): time, enemies and bosses
   * defeated, then each player's hero and level; no best time is read or saved. After a hash
   * mismatch, the Out of sync screen instead (FR-007).
   */
  private drawCoopResults(): void {
    const state = this.state;
    if (this.result !== null) return;
    this.result = { best: 0, isNew: false };
    this.newBestTag.setVisible(false);
    if (this.desynced) {
      this.gameOverLabel.setText(COOP_TEXT.outOfSync);
      for (const text of [...this.rowLabels, ...this.rowValues]) text.setVisible(false);
      this.syncLine.setVisible(true);
      return;
    }
    this.syncLine.setVisible(false);
    this.gameOverLabel.setText(resultsHeading(state.endReason, true));
    this.rowValues[COOP_ROW_TIME]?.setText(formatTime(state.tick));
    this.rowValues[COOP_ROW_KILLS]?.setText(String(state.kills));
    this.rowValues[COOP_ROW_BOSSES]?.setText(String(state.bossesDefeated));
    // One row per player: "P2" or "P1 · You", then hero and level (spec 022 FR-002).
    const shown = state.players.filter((player) => !this.skipped(player.id));
    for (let i = 0; i < COOP_RESULT_ROWS - COOP_SUMMARY_ROWS; i++) {
      const p = shown[i];
      const row = COOP_SUMMARY_ROWS + i;
      this.rowLabels[row]?.setText(
        p === undefined ? '' : playerRowLabel(p.id, p.id === this.localId),
      );
      this.rowValues[row]?.setText(
        p === undefined ? '' : playerResult(HERO_TEXT[p.hero].name, p.level),
      );
    }
  }

  /** The `New best` tag sits in the best-time row, just before the value. */
  private placeNewBestTag(): void {
    const value = this.rowValues[ROW_BEST];
    if (value === undefined) return;
    this.newBestTag.setPosition(value.x - value.width - NEW_BEST_GAP, value.y);
  }

  /** Health bar, pause button, joystick and overlays, all drawn by the unzoomed UI camera. */
  private createInterface(): Phaser.GameObjects.GameObject[] {
    const style = (size: number, color: string = TEXT_STYLE.color, bold = true) => ({
      fontFamily: TEXT_STYLE.fontFamily,
      fontStyle: bold ? 'bold' : 'normal',
      color,
      fontSize: `${size}px`,
      align: 'center',
    });

    // Chat bubbles first, so the HUD and every panel are drawn over them (spec 027 research.md R9).
    this.chatBubblesView = new ChatBubblesView(this);

    this.healthBack = this.add.rectangle(0, 0, 1, HEALTH_BAR_HEIGHT, UI_COLORS.healthBarBack);
    this.healthBack.setOrigin(0, 0);
    this.healthFill = this.add.rectangle(0, 0, 1, HEALTH_BAR_HEIGHT, UI_COLORS.healthBarFill);
    this.healthFill.setOrigin(0, 0);
    this.xpBack = this.add.rectangle(0, 0, 1, XP_BAR_HEIGHT, UI_COLORS.xpBarBack).setOrigin(0, 0);
    this.xpFill = this.add.rectangle(0, 0, 1, XP_BAR_HEIGHT, UI_COLORS.xpBarFill).setOrigin(0, 0);
    // Near-white with a dark outline, so the numbers read on the fill, the back and the flash.
    const barText = (size: number) => ({
      ...style(size),
      stroke: `#${UI_COLORS.overlay.toString(16).padStart(6, '0')}`,
      strokeThickness: 3,
    });
    this.healthText = this.add.text(0, 0, '', barText(HEALTH_TEXT_SIZE)).setOrigin(0.5);
    this.xpText = this.add.text(0, 0, '', barText(XP_TEXT_SIZE)).setOrigin(0.5);
    this.levelLabel = this.add.text(0, 0, levelShort(1), style(16)).setOrigin(0, 0);
    this.timer = this.add.text(0, 0, formatTime(0), style(20)).setOrigin(1, 0);
    this.waitingLine = this.add
      .text(0, 0, COOP_TEXT.waitingForFriend, {
        ...style(20),
        backgroundColor: `#${UI_COLORS.overlay.toString(16).padStart(6, '0')}`,
        padding: { x: COOP_LINE_PADDING, y: 8 },
      })
      .setOrigin(0.5)
      .setVisible(false);
    const bossHud = this.bossLayer.createHud(this);
    // `create()` runs again on this scene for each run after Change hero: start from fresh objects.
    this.slotIcons = [];
    this.slotLabels = [];
    this.buildRows = [];
    this.buildPartners = [];
    this.pauseRowInfo = [];
    this.pauseRowsDrawn = [];
    this.drawnBuild = null;
    this.listed = { weapons: 0, passives: 0 };
    this.buildPanel = this.add
      .rectangle(0, 0, 1, 1, UI_COLORS.overlay, OVERLAY_ALPHA)
      .setOrigin(0, 0);
    for (let i = 0; i < 2 * SLOTS_PER_ROW; i++) {
      this.slotIcons.push(new ItemIcon(this));
      this.slotLabels.push(this.add.text(0, 0, '', style(SLOT_LABEL_SIZE)).setOrigin(0.5, 0));
      this.buildRows.push(this.add.text(0, 0, '', { ...style(16), align: 'left' }).setOrigin(0, 0));
      this.buildPartners.push(
        this.add
          .text(0, 0, '', { ...style(16, TEXT_STYLE.mutedColor), align: 'left' })
          .setOrigin(0, 0),
      );
    }
    this.moreRows = [0, 1].map(() =>
      this.add.text(0, 0, '', style(16, TEXT_STYLE.mutedColor)).setOrigin(0, 0),
    );

    // Two bars on a square: the pause symbol, no text needed.
    const bar = THUMB / 8;
    this.pauseButton = this.add.container(0, 0, [
      this.add.rectangle(0, 0, THUMB, THUMB, UI_COLORS.button),
      this.add.rectangle(-bar, 0, bar, THUMB / 2, UI_COLORS.buttonText),
      this.add.rectangle(bar, 0, bar, THUMB / 2, UI_COLORS.buttonText),
    ]);

    this.chatControls = new ChatControls(this);
    this.skillView = new SkillView(this);

    this.joystickBase = this.add.circle(0, 0, JOYSTICK_RADIUS, UI_COLORS.joystickBase, 0.15);
    this.joystickKnob = this.add.circle(0, 0, JOYSTICK_KNOB_RADIUS, UI_COLORS.joystickKnob, 0.7);

    // The paused screen sits in the upper part of the screen, so it never covers the hero.
    // In a room the pause screen's Give up and Q are Leave (specs/021-online-coop FR-005).
    const room = this.lockstep !== null;
    this.pausedLabel = this.add.text(0, 0, TEXT.paused, style(32)).setOrigin(0.5);
    this.resumeHint = this.add
      .text(
        0,
        0,
        room ? COOP_TEXT.resumeHint : TEXT.resumeHint,
        style(16, TEXT_STYLE.mutedColor, false),
      )
      .setOrigin(0.5, 0);
    this.pauseOptionsButton = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button);
    this.pauseOptionsLabel = this.add.text(0, 0, TEXT.options, style(20)).setOrigin(0.5);
    this.pauseMuteButton = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button);
    this.pauseMuteLabel = this.add.text(0, 0, TEXT.soundOn, style(20)).setOrigin(0.5);
    this.pauseGiveUpButton = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button);
    this.pauseGiveUpLabel = this.add
      .text(0, 0, room ? COOP_TEXT.leave : TEXT.giveUp, style(20))
      .setOrigin(0.5);
    this.pausedOverlay = this.add.container(0, 0, [
      this.pausedLabel,
      this.resumeHint,
      this.pauseOptionsButton,
      this.pauseOptionsLabel,
      this.pauseMuteButton,
      this.pauseMuteLabel,
      this.pauseGiveUpButton,
      this.pauseGiveUpLabel,
      this.buildPanel,
      ...this.buildRows,
      ...this.buildPartners,
      ...this.moreRows,
    ]);

    this.dim = this.add.rectangle(0, 0, 1, 1, UI_COLORS.overlay, OVERLAY_ALPHA).setOrigin(0, 0);
    this.gameOverLabel = this.add.text(0, 0, TEXT.gameOver, style(40)).setOrigin(0.5);
    // Label (left, muted) and value (right) per row, in the order of ROW_HERO … ROW_BEST; in a
    // room COOP_ROW_TIME … COOP_ROW_BOSSES and one row per player, filled when the results appear,
    // with no best time (specs/021-online-coop FR-006).
    const labels = room
      ? [
          TEXT.timeSurvived,
          TEXT.enemiesDefeated,
          TEXT.bossesDefeated,
          ...Array.from({ length: COOP_RESULT_ROWS - COOP_SUMMARY_ROWS }, () => ''),
        ]
      : [
          TEXT.hero,
          TEXT.timeSurvived,
          TEXT.levelReached,
          TEXT.enemiesDefeated,
          TEXT.bossesDefeated,
          TEXT.bestTime,
        ];
    this.rowLabels = labels.map((label) =>
      this.add.text(0, 0, label, style(18, TEXT_STYLE.mutedColor, false)).setOrigin(0, 0.5),
    );
    this.rowValues = labels.map(() => this.add.text(0, 0, '', style(20)).setOrigin(1, 0.5));
    const highlight = `#${UI_COLORS.cardHighlight.toString(16).padStart(6, '0')}`;
    this.newBestTag = this.add.text(0, 0, TEXT.newBest, style(16, highlight)).setOrigin(1, 0.5);
    this.restartButton = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button);
    this.restartLabel = this.add
      .text(0, 0, room ? COOP_TEXT.backToRoom : TEXT.restart, style(24))
      .setOrigin(0.5);
    this.changeHeroButton = this.add.rectangle(0, 0, 1, 1, UI_COLORS.button);
    this.changeHeroLabel = this.add
      .text(0, 0, room ? COOP_TEXT.leaveRoom : TEXT.changeHero, style(24))
      .setOrigin(0.5);
    this.syncLine = this.add
      .text(0, 0, COOP_TEXT.outOfSyncLine, style(18, TEXT_STYLE.color, false))
      .setOrigin(0.5)
      .setVisible(false);
    this.gameOverOverlay = this.add.container(0, 0, [
      this.dim,
      this.gameOverLabel,
      ...this.rowLabels,
      ...this.rowValues,
      this.newBestTag,
      this.restartButton,
      this.restartLabel,
      this.changeHeroButton,
      this.changeHeroLabel,
      this.syncLine,
    ]);

    this.pauseButton.setVisible(false);
    this.pausedOverlay.setVisible(false);
    this.gameOverOverlay.setVisible(false);
    this.joystickBase.setVisible(false);
    this.joystickKnob.setVisible(false);
    // Created last so the offer screen covers the rest of the interface.
    this.offerPanel = new OfferPanel(this);
    this.giveUpPanel = new GiveUpPanel(this);
    this.friendPanel = new GiveUpPanel(this);
    if (room) {
      this.giveUpPanel.setTexts({
        heading: COOP_TEXT.leaveHeading,
        hint: COOP_TEXT.leaveHint,
        confirm: COOP_TEXT.leave,
        back: true,
      });
    }
    return [
      ...this.chatBubblesView.objects(),
      this.healthBack,
      this.healthFill,
      this.xpBack,
      this.xpFill,
      this.healthText,
      this.xpText,
      this.levelLabel,
      this.timer,
      this.waitingLine,
      ...bossHud,
      ...this.slotIcons.flatMap((icon) => [icon.image, icon.empty, icon.frame]),
      ...this.slotLabels,
      this.offerPanel.container,
      this.pauseButton,
      ...this.chatControls.objects(),
      ...this.skillView.objects(),
      this.joystickBase,
      this.joystickKnob,
      this.pausedOverlay,
      this.friendPanel.container,
      this.giveUpPanel.container,
      this.gameOverOverlay,
    ];
  }

  /** Lays the view out for the current screen size; the run state is never touched. */
  private layout(width: number, height: number): void {
    const camera = this.cameras.main;
    camera.setSize(width, height);
    camera.setZoom(cameraZoom(width, height));
    this.uiCamera.setSize(width, height);
    const cells = (side: number) =>
      (Math.ceil(side / camera.zoom / GRID_CELL_SIZE) + 2) * GRID_CELL_SIZE;
    this.grid.setSize(cells(width), cells(height));

    // Health bar, experience bar, level and build slots top left; pause button top right, the only
    // touch control of a running screen (a touch anywhere else steers), with the run timer under it
    // (research.md R4, R11).
    const hud = hudLayout(width, height);
    const bar = (back: Phaser.GameObjects.Rectangle, rect: ButtonRect) =>
      back.setPosition(rect.x, rect.y).setSize(rect.width, rect.height);
    bar(this.healthBack, hud.health);
    bar(this.healthFill, hud.health);
    bar(this.xpBack, hud.xp);
    bar(this.xpFill, hud.xp);
    const centre = (text: Phaser.GameObjects.Text, rect: ButtonRect) =>
      text.setPosition(rect.x + rect.width / 2, rect.y + rect.height / 2);
    centre(this.healthText, hud.health);
    centre(this.xpText, hud.xp);
    this.levelLabel.setPosition(hud.level.x, hud.level.y);
    hud.slots.forEach((slot, i) => {
      this.slotIcons[i]?.setPosition(
        slot.icon.x + slot.icon.width / 2,
        slot.icon.y + slot.icon.height / 2,
      );
      this.slotLabels[i]?.setPosition(slot.label.x + slot.label.width / 2, slot.label.y);
    });
    this.offerPanel.layout(width, height);
    this.pauseButton.setPosition(hud.pause.x + THUMB / 2, hud.pause.y + THUMB / 2);
    this.timer.setPosition(hud.timer.x + hud.timer.width, hud.timer.y);
    // Above the hero, which the camera keeps at the centre.
    this.waitingLine
      .setWordWrapWidth(coopLineWrapWidth(width, height))
      .setPosition(width / 2, height * 0.3);
    this.layoutPause(width, height);
    this.giveUpPanel.layout(
      width,
      height,
      this.heroRect(width, height),
      this.heroArt(width, height),
    );
    this.friendPanel.layout(
      width,
      height,
      this.heroRect(width, height),
      this.heroArt(width, height),
    );
    this.layoutResults(width, height);

    // A touch that started before the resize (joystick, card or button press) no longer matches the
    // screen.
    this.joystick.reset();
    this.cardPress = null;
    this.checkboxPress = null;
    this.overPress = null;
    this.pausePress = null;
    this.confirmPress = null;
    this.friendPress = null;
    this.chatPress = null;
    this.layoutChat(width, height);
    this.skillView.layout(width, height);
  }

  /** The chat button under the run timer and the list at the bottom (specs/027-coop-quick-chat R6). */
  private layoutChat(width: number, height: number): void {
    this.chatItems = chatList(width, height);
    this.chatControls.layout(runChatButton(width, height), this.chatItems);
  }

  /**
   * The results screen: six rows alone, five in a room, and on the Out of sync screen its line in
   * place of the rows (specs/021-online-coop FR-006, FR-007).
   */
  private layoutResults(width: number, height: number): void {
    this.dim.setSize(width, height);
    // Restart above Change hero when the screen is tall enough, side by side otherwise (a phone in
    // landscape); both the same thumb-sized width.
    const buttonWidth = Math.max(
      180,
      Math.max(this.restartLabel.width, this.changeHeroLabel.width) + 64,
    );
    const rowCount = this.desynced
      ? OUT_OF_SYNC_ROWS
      : this.lockstep !== null
        ? COOP_SUMMARY_ROWS + (this.setup?.present.length ?? 2)
        : RESULT_ROWS;
    const results = resultsLayout(width, height, buttonWidth, rowCount);
    this.gameOverLabel.setPosition(results.heading.x, results.heading.y);
    const first = results.rows[0];
    const last = results.rows[rowCount - 1];
    if (first !== undefined && last !== undefined) {
      this.syncLine
        .setWordWrapWidth(Math.max(1, first.valueX - first.labelX))
        .setPosition((first.labelX + first.valueX) / 2, (first.y + last.y) / 2);
    }
    for (let i = 0; i < this.rowLabels.length; i++) {
      const row = results.rows[i];
      // Rows past the run's players (a room of two or three) stay hidden.
      const used = row !== undefined && i < rowCount;
      if (!this.desynced) {
        this.rowLabels[i]?.setVisible(used);
        this.rowValues[i]?.setVisible(used);
      }
      if (row === undefined) continue;
      this.rowLabels[i]?.setPosition(row.labelX, row.y);
      this.rowValues[i]?.setPosition(row.valueX, row.y);
    }
    this.placeNewBestTag();
    const buttons = [
      [this.restartButton, this.restartLabel],
      [this.changeHeroButton, this.changeHeroLabel],
    ] as const;
    buttons.forEach(([button, label], i) => {
      const rect = results.buttons[i];
      if (rect === undefined) return;
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      button.setSize(rect.width, rect.height).setPosition(x, y);
      label.setPosition(x, y);
    });
    this.setOverHighlight(this.overHighlight);
  }

  /**
   * The paused screen: label, hint, Options and quick mute, and the build list, in the first
   * arrangement of research.md R12 that fits the screen and the build.
   */
  private layoutPause(width: number, height: number): void {
    const { weapons, passives } = this.listed;
    // Always laid out for the hint of the keys, which is taller on a phone than the countdown that
    // takes its place (`drawHold`).
    const shownHint = this.resumeHint.text;
    this.resumeHint.setText(this.lockstep === null ? TEXT.resumeHint : COOP_TEXT.resumeHint);
    const hintHeight = (wrapWidth: number) =>
      this.resumeHint.setWordWrapWidth(Math.max(1, wrapWidth)).height;
    const hero = this.heroRect(width, height);
    const art = this.heroArt(width, height);
    const pause = pauseLayout(width, height, hintHeight, weapons, passives, hero, art);
    this.pausedLabel.setPosition(pause.label.x, pause.label.y);
    this.resumeHint
      .setText(shownHint)
      .setWordWrapWidth(pause.hint.wrapWidth)
      .setPosition(pause.hint.x, pause.hint.y);
    this.pauseRects = pause.buttons;
    const placeButton = (
      button: Phaser.GameObjects.Rectangle,
      label: Phaser.GameObjects.Text,
      rect: ButtonRect,
    ): void => {
      const x = rect.x + rect.width / 2;
      const y = rect.y + rect.height / 2;
      button.setSize(rect.width, rect.height).setPosition(x, y);
      label.setPosition(x, y);
    };
    placeButton(this.pauseOptionsButton, this.pauseOptionsLabel, pause.buttons.options);
    placeButton(this.pauseMuteButton, this.pauseMuteLabel, pause.buttons.mute);
    placeButton(this.pauseGiveUpButton, this.pauseGiveUpLabel, pause.buttons.giveUp);
    const place = (row: Phaser.GameObjects.Text, rect: ButtonRect | null | undefined): void => {
      row.setVisible(rect !== null && rect !== undefined);
      if (rect === null || rect === undefined) return;
      row.setScale(1).setFontSize(pause.fontSize).setPosition(rect.x, rect.y);
      // A font wider than the layout's estimate shrinks the row rather than crossing its column.
      if (row.width > rect.width) row.setScale(rect.width / row.width);
    };
    this.pauseRowsDrawn = [];
    this.buildRows.forEach((row, i) => {
      const rect = i < weapons + passives ? pause.rows[i] : null;
      const partner = this.buildPartners[i];
      place(row, rect);
      if (partner === undefined) return;
      partner.setVisible(row.visible);
      if (!row.visible || rect === null || rect === undefined) return;
      const info = this.pauseRowInfo[i];
      if (info !== undefined) this.pauseRowsDrawn.push(info);
      // The partner follows the item text; when the two are wider than the column both shrink.
      partner.setScale(1).setFontSize(pause.fontSize);
      const total = row.setScale(1).width + partner.width;
      const scale = total > rect.width ? rect.width / total : 1;
      row.setScale(scale);
      partner.setScale(scale).setPosition(rect.x + row.width * scale, rect.y);
    });
    this.moreRows.forEach((row, i) => {
      const more = pause.more[i];
      if (more !== undefined) row.setText(buildMore(more.count));
      place(row, more?.rect);
    });
    const listed = [
      ...pause.rows.slice(0, weapons + passives).filter((rect) => rect !== null),
      ...pause.more.map((row) => row.rect),
    ];
    const left = Math.min(...listed.map((rect) => rect.x));
    const top = Math.min(...listed.map((rect) => rect.y));
    const right = Math.max(...listed.map((rect) => rect.x + rect.width));
    const bottom = Math.max(...listed.map((rect) => rect.y + rect.height));
    this.buildPanel
      .setPosition(left - LIST_PADDING, top - LIST_PADDING)
      .setSize(right - left + 2 * LIST_PADDING, bottom - top + 2 * LIST_PADDING)
      .setVisible(listed.length > 0);
  }

  /**
   * One grid cell, filled a little darker than the page background, with its top and left lines,
   * baked once into a texture the TileSprite repeats (specs/017-power-glow R1).
   */
  private createGridTexture(): void {
    if (this.textures.exists(GRID_TEXTURE)) return;
    const g = this.make.graphics({}, false);
    g.fillStyle(LIGHTING.floorFill, 1);
    g.fillRect(0, 0, GRID_CELL_SIZE, GRID_CELL_SIZE);
    g.fillStyle(LIGHTING.floorLine, 1);
    g.fillRect(0, 0, GRID_CELL_SIZE, 2);
    g.fillRect(0, 0, 2, GRID_CELL_SIZE);
    g.generateTexture(GRID_TEXTURE, GRID_CELL_SIZE, GRID_CELL_SIZE);
    g.destroy();
  }
}
