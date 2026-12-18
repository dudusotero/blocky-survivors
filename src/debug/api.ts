import type Phaser from 'phaser';
import type { CharacterKey, SoundKey } from '../assets/manifest';
import { KEY_MIN_GAPS } from '../audio/select';
import type { Sound } from '../audio/sound';
import { collisionStats } from '../core/collision';
import { hashState } from '../core/hash';
import { PASSIVE_SLOTS, WEAPON_SLOTS } from '../core/balance';
import { SKILL_STATS } from '../core/skills';
import { maxHealth, xpToNext } from '../core/stats';
import type {
  BossAttack,
  BossKind,
  BossMove,
  BossPhase,
  BossSide,
  Card,
  EnemyKind,
  GameEventKind,
  HeroKind,
  OfferSource,
  PassiveKind,
  RegularKind,
  SkillKind,
  SlotWeapon,
  WarningShape,
} from '../core/types';
import { type WeaponSummary, weaponSummary } from '../core/weapons';
import type { Counts } from '../render/effects/budget';
import type { ShotName } from '../render/opening/shots';
import { createEffects, type Effects, type StartedKey } from '../render/effects/service';
import type { CoopView } from '../net/coop';
import { INPUT_DELAY, type PlayerStatus, type SessionView } from '../net/session';
import type { GameSession } from '../scenes/GameScene';
import type { PauseRow } from '../ui/pauseLayout';
import type { SkillHud } from '../ui/skillLayout';

/** The current run as automated checks see it (contracts/debug-api.md). */
export interface RunSnapshot {
  readonly tick: number;
  /** `paused` while the scene does not step the run; `over` wins once the run has ended. */
  readonly phase: 'running' | 'paused' | 'over';
  /** Why the run ended: null while it is not over (specs/010-give-up/contracts/debug-api.md). */
  readonly endReason: null | 'died' | 'gaveUp';
  readonly players: readonly {
    readonly id: number;
    /** The player's hero, fixed for the run. */
    readonly hero: HeroKind;
    readonly x: number;
    readonly y: number;
    readonly health: number;
    /** The hero's maximum health with Sturdy Frame (specs/026-hud-bar-numbers/contracts/debug-api.md). */
    readonly maxHealth: number;
    /** Starts at 1. */
    readonly level: number;
    /** Experience toward the next level. */
    readonly xp: number;
    /** Experience the current level needs. */
    readonly xpToNext: number;
    /** Items and levels held, in slot order (specs/009-build-slots/contracts/debug-api.md). */
    readonly build: {
      readonly weapons: readonly { readonly item: SlotWeapon; readonly level: number }[];
      readonly passives: readonly { readonly item: PassiveKind; readonly level: number }[];
      readonly weaponSlots: number;
      readonly passiveSlots: number;
    };
    /** The pending offer's cards in order (`level` = the level a card leads to), or null. */
    readonly offer: readonly Card[] | null;
    /** Source of the pending offer: a level-up or a boss chest; null without one. */
    readonly offerSource: OfferSource | null;
    /** Auto-pick Breather setting: false at the start of every run (specs/014-auto-pick-breather). */
    readonly autoBreather: boolean;
    /** Revive progress, 0 to 180 (specs/022-coop-revive-four contracts/debug-api.md). */
    readonly revive: number;
    /** Away: a give-up request in a multi-player run until the next ordinary command. */
    readonly away: boolean;
    /** The hero's skill after the last step (specs/029-hero-skills/contracts/debug-api.md). */
    readonly skill: {
      readonly name: SkillKind;
      /** A press now would work: no recharge left and the hero lives. */
      readonly ready: boolean;
      /** Ticks left of the effect, 0 when none (always 0 for Zip). */
      readonly effectLeft: number;
      /** Ticks left of the recharge, 0 when none. */
      readonly rechargeLeft: number;
    };
    /** Crowd speed factor of the player's last move (`Player.crowd`); 1 while standing still. */
    readonly crowdFactor: number;
    /** Integer axes of the player's last command with a non-zero move; `{ x: 1, y: 0 }` at the start. */
    readonly facing: { readonly x: number; readonly y: number };
    /** Enemies touching the hero's body (overlapping or within the contact margin); 0 when fallen. */
    readonly touching: number;
    /** Enemies overlapping the hero beyond the tolerance (a quarter of the smaller half); 0 when fallen. */
    readonly overlapping: number;
    /** Summary of each weapon in the build, in the order of `build.weapons` (spec 008's shapes). */
    readonly weapons: readonly WeaponSummary[];
  }[];
  /** Enemy pairs overlapping beyond the tolerance (specs/006-collisions/contracts/debug-api.md). */
  readonly overlapPairs: number;
  /** Enemies alive, all kinds together, a living boss included. */
  readonly enemies: number;
  /**
   * Regular enemies alive of each kind; the three counts add up to `enemies` minus the living bosses
   * (specs/019-bosses-anvil contracts/debug-api.md).
   */
  readonly enemiesByKind: Readonly<Record<RegularKind, number>>;
  /**
   * Living bosses in id order (specs/019-bosses-anvil and specs/024-bosses-streak-glyph
   * contracts/debug-api.md).
   */
  readonly bosses: readonly {
    readonly id: number;
    readonly kind: BossKind;
    readonly cycle: number;
    readonly round: number;
    readonly x: number;
    readonly y: number;
    readonly health: number;
    readonly maxHealth: number;
    readonly target: number;
    readonly attack: BossMove;
    readonly attacks: number;
    readonly phase: BossPhase;
    readonly phaseEnd: number;
  }[];
  /** Locked warning areas in start order; the fields of the other shapes are null. */
  readonly warnings: readonly {
    readonly boss: number;
    readonly attack: BossAttack;
    readonly shape: WarningShape;
    readonly x: number;
    readonly y: number;
    readonly radius: number | null;
    readonly angle: number | null;
    readonly length: number | null;
    readonly halfWidth: number | null;
    readonly side: 1 | -1 | null;
    /** Path only: the four points from Streak's end to the far end. */
    readonly points: readonly { readonly x: number; readonly y: number }[] | null;
    readonly start: number;
    readonly land: number;
  }[];
  /** Burning Streak paths in land order. */
  readonly burns: readonly {
    readonly boss: number;
    readonly points: readonly { readonly x: number; readonly y: number }[];
    readonly halfWidth: number;
    readonly end: number;
  }[];
  /** The next boss of the schedule; the alarm fields are null until its alarm starts. */
  readonly bossNext: {
    readonly kind: BossKind;
    readonly cycle: number;
    readonly round: number;
    readonly due: number;
    readonly alarm: number | null;
    readonly arrive: number | null;
    readonly side: BossSide | null;
  };
  /** Boss chests on the ground in id order. */
  readonly chests: readonly { readonly id: number; readonly x: number; readonly y: number }[];
  readonly bossesDefeated: number;
  readonly kills: number;
  /** Gems on the field, at most 200. */
  readonly gems: number;
  /** Every gem on the field in id order (specs/015-merging-gems/contracts/debug-api.md). */
  readonly gemList: readonly {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    /** Dropped gems it stands for, at least 1. */
    readonly value: number;
    /** Ticks spent waiting since it dropped or last started flying. */
    readonly waited: number;
    /** True while it flies to a hero. */
    readonly flying: boolean;
  }[];
  /**
   * The merges of the last step that changed the run, in the order they happened (cap merges, then
   * the merge pass); empty after a decision or give-up step. A later record of the same step may
   * absorb the gem an earlier record joined, so follow the records in order to the gem that remains.
   */
  readonly merges: readonly {
    readonly id: number;
    readonly x: number;
    readonly y: number;
    readonly into: number;
  }[];
  /** `hashState` of the core state, unsigned 32-bit. */
  readonly hash: number;
  /** Game events of the last step that changed the run (copy of `state.events`). */
  readonly events: readonly {
    readonly kind: GameEventKind;
    readonly player: number;
    readonly enemy: EnemyKind | null;
    readonly count: number;
  }[];
}

/** A rectangle in CSS px with a top-left origin. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The character select as drawn (specs/007-select-short-landscape/contracts/debug-api.md). */
export interface SelectSnapshot {
  /** Screen (game canvas) size in CSS px. */
  readonly width: number;
  readonly height: number;
  /** Hero whose card is highlighted. */
  readonly highlight: HeroKind;
  /** Drawn bounds of the title and the hint text. */
  readonly title: Rect;
  readonly hint: Rect;
  /** The Options button (its touch area). */
  readonly options: Rect;
  /** The Play together button, or null when no relay address is known (specs/021-online-coop). */
  readonly friend: Rect | null;
  /** Connection lost or The room was closed, shown in the hint's place; null otherwise. */
  readonly notice: string | null;
  /** The three cards, in the order Dash, Brick, Orbit. */
  readonly cards: readonly {
    readonly hero: HeroKind;
    /** The card (its touch area). */
    readonly rect: Rect;
    /** Smallest rectangle holding the hero square's sweep box and the drawn name, skill, weapon and passive lines. */
    readonly content: Rect;
  }[];
}

/**
 * The pause screen or the give-up confirmation as drawn, in CSS px
 * (specs/010-give-up/contracts/debug-api.md).
 */
export interface PauseSnapshot {
  /**
   * Which one is shown; `friendPaused` is the friend's pause screen in a room
   * (specs/021-online-coop/contracts/debug-api.md), `waitingForGone` the screen of a run that waits
   * for the last player standing (specs/031-coop-wait-reconnect/contracts/debug-api.md),
   * `waitingForChoice` the waiting screen for a choice while it has Leave
   * (specs/034-open-room-cases/contracts/debug-api.md).
   */
  readonly screen:
    'pause' | 'confirm' | 'friendPaused' | 'rejoining' | 'waitingForGone' | 'waitingForChoice';
  /**
   * On the rejoining screen (specs/022-coop-revive-four) and the waiting screen: whole seconds left
   * of the 60.
   */
  readonly seconds?: number;
  /** Screen (game canvas) size. */
  readonly width: number;
  readonly height: number;
  /** Drawn bounds of the Paused label (pause) or of the heading "Give up this run?" (confirm). */
  readonly label: Rect;
  /** Drawn bounds of the hint text. */
  readonly hint: Rect;
  /**
   * Each button with its touch rectangle: pause → options, mute, giveUp; confirm → giveUp, back. In
   * a room giveUp is named leave, and friendPaused, rejoining, waitingForGone and waitingForChoice
   * → leave.
   */
  readonly buttons: readonly {
    readonly name: 'options' | 'mute' | 'giveUp' | 'back' | 'leave';
    readonly rect: Rect;
  }[];
  /** Bounds of the build list panel; null on the confirmation. */
  readonly list: Rect | null;
  /** The hero square as drawn on screen (the camera keeps it at the centre). */
  readonly hero: Rect;
  /** Highlighted button on the confirmation (leave in a room); null on the pause screens. */
  readonly highlight: 'giveUp' | 'back' | 'leave' | null;
  /**
   * One entry per build list row drawn, in order (weapons then passives; a "+n more" row has none),
   * with the item's fusion partner and whether it is held; empty on the confirmation
   * (specs/018-fusions/contracts/debug-api.md).
   */
  readonly rows: readonly PauseRow[];
}

/**
 * The level-up offer screen as drawn, in CSS px (specs/014-auto-pick-breather/contracts/debug-api.md).
 */
export interface OfferScreenSnapshot {
  /** Screen (game canvas) size. */
  readonly width: number;
  readonly height: number;
  /** The heading: "Level up!" or "Boss chest!" (specs/019-bosses-anvil/contracts/debug-api.md). */
  readonly heading: string;
  /** Card rectangles in offer order. */
  readonly cards: readonly Rect[];
  /** The auto-pick checkbox's touch rectangle and state; null when the offer holds an item card. */
  readonly checkbox: (Rect & { readonly ticked: boolean }) | null;
}

/** Read-only view of the game for automated checks and developers. */
/**
 * The boss HUD as drawn (specs/019-bosses-anvil/contracts/debug-api.md), in CSS pixels: the alarm
 * banner, the boss health bar, the arrow to a boss out of view, and the timer and pause button
 * rectangles it stays clear of (`pauseButton` null where the pause button is not drawn).
 */
export interface BossHudSnapshot {
  readonly banner: {
    readonly text: string;
    readonly side: 'top' | 'right' | 'bottom' | 'left';
  } | null;
  readonly bar: { readonly rect: Rect; readonly name: string; readonly share: number } | null;
  readonly arrow: { readonly x: number; readonly y: number } | null;
  readonly timer: Rect;
  readonly pauseButton: Rect | null;
}

/** One HUD bar's number as drawn: its text, font size and the bar's rectangle in CSS pixels. */
export interface HudBarText {
  readonly text: string;
  readonly fontSize: number;
  readonly bar: Rect;
}

/** The numbers on the health and experience bars (specs/026-hud-bar-numbers/contracts/debug-api.md). */
export interface HudBarsSnapshot {
  readonly health: HudBarText;
  readonly xp: HudBarText;
}

/** One chat bubble as drawn (specs/027-coop-quick-chat/contracts/debug-api.md). */
export interface ChatBubbleSnapshot {
  readonly player: number;
  readonly tag: string;
  readonly message: number;
  readonly text: string;
  readonly timeLeft: number;
  readonly place: 'hero' | 'edge' | 'card' | 'status';
  readonly rect: Rect;
}

/** The co-op chat as drawn (specs/027-coop-quick-chat/contracts/debug-api.md). */
export interface ChatSnapshot {
  readonly open: boolean;
  readonly highlight: number | null;
  readonly button: Rect | null;
  readonly list:
    readonly { readonly id: number; readonly text: string; readonly rect: Rect }[] | null;
  readonly bubbles: readonly ChatBubbleSnapshot[];
}

export interface DebugSnapshot {
  /** Key of the scene drawn on top, for example `title` or `game`. */
  readonly scene: string | undefined;
  /** Seed of the current run, or the page seed before a run exists. */
  readonly seed: number;
  /** The current run, or null until a run exists. */
  readonly run: RunSnapshot | null;
  /** Sound as the game applies it; present before any run exists. */
  readonly sound: SoundSnapshot;
  /** The character select's layout while scene `title` is drawn on top; null on any other scene. */
  readonly select: SelectSnapshot | null;
  /**
   * The pause screen or the give-up confirmation while scene `game` is on top and one of them is
   * shown; null on every other screen (specs/010-give-up/contracts/debug-api.md).
   */
  readonly pause: PauseSnapshot | null;
  /**
   * The level-up offer screen while scene `game` is on top and the local player's offer is shown;
   * null on every other screen, including while an auto-picked level-up passes
   * (specs/014-auto-pick-breather/contracts/debug-api.md).
   */
  readonly offerScreen: OfferScreenSnapshot | null;
  /**
   * The touch joystick as drawn while scene `game` is on top: present while a touch steers a
   * running run with no offer, pause screen, give-up confirmation or results shown; null otherwise,
   * and always null on desktop (specs/016-joystick-either-side/contracts/debug-api.md).
   */
  readonly joystick: JoystickSnapshot | null;
  /** The boss HUD while scene `game` is on top; null otherwise (specs/019-bosses-anvil). */
  readonly bossHud: BossHudSnapshot | null;
  /** The numbers on the health and experience bars while scene `game` is on top; null otherwise (spec 026). */
  readonly hudBars: HudBarsSnapshot | null;
  /**
   * The local hero's skill in the HUD as drawn while scene `game` is on top and it is shown; null
   * otherwise (specs/029-hero-skills/contracts/debug-api.md).
   */
  readonly skillHud: SkillHud | null;
  /**
   * The effects' setting, counts and limits; present on every scene, before any run
   * (specs/017-power-glow/contracts/debug-api.md).
   */
  readonly effects: EffectsSnapshot;
  /** The room, null outside a room (specs/021-online-coop/contracts/debug-api.md). */
  readonly room: RoomSnapshot | null;
  /** The friend menu or the room screen while scene `room` is on top; null otherwise. */
  readonly roomScreen: RoomScreenSnapshot | null;
  /**
   * The co-op chat while scene `game` shows a run in a room or scene `room` shows the room screen;
   * null otherwise
   * (specs/027-coop-quick-chat/contracts/debug-api.md).
   */
  readonly chat: ChatSnapshot | null;
  /**
   * The opening; present on every scene, before and after any run
   * (specs/025-title-opening/contracts/debug-api.md).
   */
  readonly opening: OpeningSnapshot;
  /**
   * The title screen while it is shown (scene `opening`, with `opening.playing` false), before an
   * opening, while its start waits and after it; null otherwise
   * (specs/032-opening-sound/contracts/debug-api.md).
   */
  readonly titleScreen: TitleScreenSnapshot | null;
}

/** The title screen as drawn, in CSS px (specs/028-opening-first/contracts/debug-api.md). */
export interface TitleScreenSnapshot {
  /** Screen (game canvas) size. */
  readonly width: number;
  readonly height: number;
  /** Drawn bounds of the game's name and of the prompt. */
  readonly name: Rect;
  readonly prompt: Rect;
  /** The prompt as drawn (specs/032-opening-sound/contracts/debug-api.md). */
  readonly promptText: string;
  /** The version played, as drawn. */
  readonly version: { readonly text: string; readonly rect: Rect };
  /** "Source on GitHub", then "by Eduardo Sotero"; `rect` is the touch rectangle. */
  readonly links: readonly { readonly text: string; readonly url: string; readonly rect: Rect }[];
}

/** The opening as the page reports it (specs/025-title-opening/contracts/debug-api.md). */
export interface OpeningSnapshot {
  /** The opening plays; false on the title screen, which the same scene shows. */
  readonly playing: boolean;
  /** The shot playing; null when not playing. */
  readonly shot: ShotName | null;
  /** Seconds since the opening started; null when not playing. */
  readonly time: number | null;
  /**
   * The theme: `silent` while an opening plays without it, `fading` after a skip, also on the select,
   * `off` when no opening theme plays, also while a start waits for it.
   */
  readonly music: 'silent' | 'playing' | 'fading' | 'off';
}

/** The opening's report while none has started. */
export const NO_OPENING: OpeningSnapshot = Object.freeze({
  playing: false,
  shot: null,
  time: null,
  music: 'off',
});

/**
 * The room this browser is in (specs/021-online-coop/contracts/debug-api.md, changed by
 * specs/022-coop-revive-four/contracts/debug-api.md, specs/031-coop-wait-reconnect/contracts/debug-api.md
 * and specs/033-open-rooms/contracts/debug-api.md).
 */
export interface RoomSnapshot {
  readonly code: string | null;
  readonly link: string | null;
  readonly role: 'host' | 'guest';
  readonly localPlayer: number;
  readonly connection: 'connecting' | 'open' | 'rejoining' | 'closed';
  /** The run's players (in a run) or the seated players (on the room screen), by id. */
  readonly players: readonly {
    readonly id: number;
    readonly tag: string;
    readonly hero: HeroKind | null;
    readonly status: PlayerStatus;
  }[];
  readonly inputDelay: number;
  /** The run waits for another player's commands (any duration) or for a gone player to return. */
  readonly waiting: boolean;
  /**
   * While the run waits for the last player standing to reconnect: the gone players whose heroes
   * stand, in id order, and the whole seconds left, 0 to 60; else null.
   */
  readonly waitingForGone: { readonly players: readonly number[]; readonly seconds: number } | null;
  /** Player ids holding the shared pause. */
  readonly pausedBy: readonly number[];
  /** The last compared hashes: the local one and every other present player's. */
  readonly hashCheck: {
    readonly tick: number;
    readonly local: number;
    readonly remote: readonly { readonly id: number; readonly hash: number }[];
  } | null;
  /** Tick of the first hash mismatch, or null. */
  readonly desync: number | null;
  /** This page's last rejoin: the step it got the state for, its hash and whether it matched. */
  readonly rejoin: {
    readonly step: number;
    readonly hash: number;
    readonly matched: boolean;
  } | null;
  /** In a run: it is an open room's run. Else: the room is open now. */
  readonly open: boolean;
  /** The countdown of a pause or choice in an open room's run, only while it is drawn. */
  readonly hold: HoldSnapshot | null;
}

/** A hold's countdown as drawn (specs/033-open-rooms/contracts/debug-api.md). */
export interface HoldSnapshot {
  /** The holders the line is about, in id order; on the holder's own screen the local player. */
  readonly players: readonly number[];
  /** Whole seconds left, 0 to 10. */
  readonly seconds: number;
  /** The line as drawn, e.g. "Player 2 paused… 10" or "Resuming in 10". */
  readonly text: string;
}

/**
 * The friend menu or the room screen as drawn (specs/021-online-coop/contracts/debug-api.md, changed
 * by specs/033-open-rooms/contracts/debug-api.md).
 */
export interface RoomScreenSnapshot {
  readonly screen: 'menu' | 'room';
  readonly width: number;
  readonly height: number;
  /** The shown code (room) or the field's text (menu). */
  readonly code: string | null;
  /** The notice line, e.g. "Room not found"; null when none is shown. */
  readonly notice: string | null;
  readonly buttons: readonly {
    readonly name: 'create' | 'join' | 'back' | 'copy' | 'start' | 'leave';
    readonly rect: Rect;
    readonly enabled: boolean;
  }[];
  /** The code field (menu); null on the room screen. */
  readonly field: Rect | null;
  /** The hero cards with each player's tag (room); empty on the menu. */
  readonly cards: readonly {
    readonly hero: HeroKind;
    readonly rect: Rect;
    /** "P1" to "P4" of each player who picked this hero, and "You" for the local one. */
    readonly tags: readonly string[];
  }[];
  /** The menu's list of open rooms; null on the room screen and with a relay without open rooms. */
  readonly openRooms: {
    /** The rows drawn, in their order. */
    readonly rows: readonly {
      readonly code: string;
      readonly players: number;
      readonly text: string;
      readonly rect: Rect;
    }[];
    /** The highlighted row's room code. */
    readonly highlighted: string | null;
    /** The line shown instead of rows. */
    readonly text: string | null;
  } | null;
  /** The host's switch; null on the menu, for guests and with a relay without open rooms. */
  readonly openSwitch: { readonly on: boolean; readonly rect: Rect } | null;
}

/** Where the debug API reads the room from: the coop service's view and the room scene. */
export interface RoomSource {
  /** The room, or null outside a room. */
  room(): RoomSnapshot | null;
  /** The friend menu or room screen as drawn, or null when scene `room` is not shown. */
  screen(): RoomScreenSnapshot | null;
  /** The chat on the room screen as drawn, or null on the friend menu (specs/027-coop-quick-chat). */
  chat?(): ChatSnapshot | null;
  /** Closes the relay socket as a network drop would (specs/022-coop-revive-four). */
  drop?(): void;
}

const NO_ROOM: RoomSource = { room: () => null, screen: () => null };

/**
 * The room from the coop service's view, its roster (the run's players with their status, or the
 * seated players), its run's session view and the countdown the run screen draws (`hold`); null
 * outside a room.
 */
export function roomSnapshot(
  view: CoopView,
  session: SessionView | null,
  roster: RoomSnapshot['players'],
  hold: HoldSnapshot | null = null,
): RoomSnapshot | null {
  if (view.role === null) return null;
  return {
    code: view.code,
    link: view.link,
    role: view.role,
    localPlayer: view.local,
    connection: view.connection,
    players: roster.map(({ id, tag, hero, status }) => ({ id, tag, hero, status })),
    inputDelay: INPUT_DELAY,
    waiting: session !== null && (session.stalled || session.waitingForGone !== null),
    waitingForGone: session?.waitingForGone ?? null,
    pausedBy: session?.pausedBy ?? [],
    hashCheck: session?.hashCheck ?? null,
    desync: session?.desync ?? null,
    rejoin: view.rejoin,
    open: session === null ? view.open : view.runOpen,
    hold,
  };
}

/** Effects as the view runs them (specs/017-power-glow/contracts/debug-api.md). */
export interface EffectsSnapshot {
  /** The Reduce effects setting. */
  readonly reduce: boolean;
  /** Counts on screen now (lights include the heroes' and the steady lights). */
  readonly live: Counts;
  /** Highest live counts since the page loaded or since Reduce effects last changed. */
  readonly peak: Counts;
  /** Limits in force: particles 256 (64 while `reduce`), trails 64, lights 12. */
  readonly caps: Counts;
  /** Effects started since the page loaded, per kind, counting those started inside `step(ticks)`. */
  readonly started: Readonly<Record<StartedKey, number>>;
}

/**
 * The touch joystick as drawn: centres in CSS px, not a `Rect` (no top-left corner here).
 */
export interface JoystickSnapshot {
  /** Base centre, where the thumb landed. */
  readonly baseX: number;
  readonly baseY: number;
  /** Knob centre, at most the joystick radius (64 px) from the base. */
  readonly knobX: number;
  readonly knobY: number;
}

/** Sound settings, output level and sounds started (specs/005-sound/contracts/debug-api.md). */
export interface SoundSnapshot {
  /** Volume step, 0 (silent) .. 10 (full). */
  readonly volume: number;
  readonly muted: boolean;
  /** Output level applied to every sound: 0 while muted or at step 0, otherwise (volume / 10)². */
  readonly level: number;
  /**
   * The page's audio context exists and runs: the browser lets the page play sound, audible or not
   * (specs/032-opening-sound/contracts/debug-api.md).
   */
  readonly running: boolean;
  /** Sounds actually started since the page loaded, per sound key; 0 when never started. */
  readonly started: Readonly<Record<SoundKey, number>>;
  /** Minimum seconds between two starts, per rate-limited key (specs/008-balance-lab/contracts/debug-api.md). */
  readonly minGap: Readonly<Partial<Record<SoundKey, number>>>;
}

/** One hero or enemy as drawn (specs/013-pixel-art/contracts/debug-api.md). */
export interface DrawnCharacterEntry {
  readonly key: CharacterKey;
  /** Entity id; null on the select. */
  readonly id: number | null;
  readonly texture: string;
  /** Atlas frame shown. */
  readonly frame: string;
  readonly flipX: boolean;
  /** Rotation in degrees (Streak, specs/024-bosses-streak-glyph research.md R12); 0 for every other character. */
  readonly angle: number;
  readonly animation: 'walk' | 'idle';
  /** Frames per second of that animation now. */
  readonly frameRate: number;
  readonly tint: null | 'hit' | 'hurt';
  /** Feet point (middle of the square's bottom edge; a rotating sprite's centre), CSS px. */
  readonly x: number;
  readonly y: number;
  /** Drawn frame size, CSS px. */
  readonly width: number;
  readonly height: number;
}

/** One item icon as drawn. */
export interface DrawnIcon {
  readonly key: string;
  readonly texture: string;
  readonly frame: string;
  readonly place: 'card' | 'slot';
  readonly size: number;
  /** A fused form's icon, drawn in the gold fused frame (specs/018-fusions). */
  readonly fused: boolean;
}

/** What the scene on top draws in the current frame (specs/013-pixel-art/contracts/debug-api.md). */
export interface DrawnFrame {
  /** Back to front. */
  readonly characters: readonly DrawnCharacterEntry[];
  readonly icons: readonly DrawnIcon[];
  /** Whether the local hero's health bar is flashing. */
  readonly healthBarFlash: boolean;
  /**
   * The visual keys of the weapon shapes visible in the current frame (`projectile.bolt`,
   * `effect.pulse` and every `weapon.*` key), each with its count, in key order; empty outside scene
   * `game` (specs/018-fusions contracts/debug-api.md).
   */
  readonly weaponKeys: readonly { readonly key: string; readonly count: number }[];
  /** Pickups other than gems on screen, by key: `{ 'pickup.chest': n }`; empty outside scene `game`. */
  readonly pickups: Readonly<Record<string, number>>;
  /** Glyph's rune tiles drawn: 4 while Glyph lives, 0 without it (specs/024-bosses-streak-glyph contracts/debug-api.md). */
  readonly runes: number;
  /** One per revive ring drawn, `share` = revive / 180 (specs/022-coop-revive-four contracts/debug-api.md). */
  readonly reviveRings: readonly { readonly player: number; readonly share: number }[];
  /** The tags drawn above other players' heroes (specs/022-coop-revive-four contracts/debug-api.md). */
  readonly tags: readonly { readonly player: number; readonly text: string }[];
}

/** Nothing drawn: any scene other than the select and the run. */
export const EMPTY_DRAWN: DrawnFrame = Object.freeze({
  characters: Object.freeze([]),
  icons: Object.freeze([]),
  healthBarFlash: false,
  weaponKeys: Object.freeze([]),
  pickups: Object.freeze({}),
  runes: 0,
  reviveRings: Object.freeze([]),
  tags: Object.freeze([]),
});

/** Debug and test API, installed only with `?debug=1` as `window.__blocky`. */
export interface DebugApi {
  snapshot(): DebugSnapshot;
  /** Same effect as the player's pause; no-op without a run or after game over. */
  pause(): void;
  /** Same effect as the player's resume; no-op without a run or after game over. */
  resume(): void;
  /**
   * Only while the run is paused: runs up to `ticks` core ticks (integer ≥ 1) with no input for
   * every player, stopping early at game over or at a level-up whose offer holds the run until a
   * choice is made through the normal input after `resume()` (an auto-picked Breather-alone level-up
   * does not hold it, specs/014-auto-pick-breather); the run stays paused. Returns the
   * new snapshot.
   */
  step(ticks: number): DebugSnapshot;
  /** What the scene on top draws now: characters, icons and the health bar flash. */
  drawn(): DrawnFrame;
  /**
   * In a room: closes the relay socket as a network drop would (no `leave`), so the page takes the
   * rejoin path by itself; outside a room nothing. Returns the snapshot
   * (specs/022-coop-revive-four/contracts/debug-api.md).
   */
  dropConnection(): DebugSnapshot;
}

declare global {
  interface Window {
    __blocky?: DebugApi;
  }
}

function runSnapshot(session: GameSession): RunSnapshot {
  const { state } = session;
  const collisions = collisionStats(state);
  return Object.freeze({
    tick: state.tick,
    phase: state.phase === 'over' ? 'over' : session.paused ? 'paused' : 'running',
    endReason: state.endReason,
    players: Object.freeze(
      state.players.map((p, index) =>
        Object.freeze({
          id: p.id,
          hero: p.hero,
          x: p.x,
          y: p.y,
          health: p.health,
          maxHealth: maxHealth(p),
          level: p.level,
          xp: p.xp,
          xpToNext: xpToNext(p.level),
          build: Object.freeze({
            weapons: Object.freeze(
              p.build.weapons.map((slot) => Object.freeze({ item: slot.item, level: slot.level })),
            ),
            passives: Object.freeze(
              p.build.passives.map((slot) => Object.freeze({ item: slot.item, level: slot.level })),
            ),
            weaponSlots: WEAPON_SLOTS,
            passiveSlots: PASSIVE_SLOTS,
          }),
          offer:
            p.offer === null
              ? null
              : Object.freeze(p.offer.map((card) => Object.freeze({ ...card }))),
          offerSource: p.offerSource,
          autoBreather: p.autoBreather,
          revive: p.revive,
          away: p.away,
          skill: Object.freeze({
            name: SKILL_STATS[p.hero].name,
            ready: p.health > 0 && (p.skill?.recharge ?? 0) === 0,
            effectLeft: p.skill?.effect ?? 0,
            rechargeLeft: p.skill?.recharge ?? 0,
          }),
          crowdFactor: p.crowd,
          facing: Object.freeze({ x: p.facing.x, y: p.facing.y }),
          touching: collisions.players[index]!.touching,
          overlapping: collisions.players[index]!.overlapping,
          weapons: Object.freeze(
            p.build.weapons.map((slot) => Object.freeze(weaponSummary(p, slot, state.bolts))),
          ),
        }),
      ),
    ),
    enemies: state.enemies.length,
    enemiesByKind: Object.freeze({
      cube: state.enemies.filter((e) => e.kind === 'cube').length,
      chip: state.enemies.filter((e) => e.kind === 'chip').length,
      slab: state.enemies.filter((e) => e.kind === 'slab').length,
    }),
    bosses: Object.freeze(
      state.bosses.map((boss) => {
        const body = state.enemies.find((enemy) => enemy.id === boss.id);
        return Object.freeze({
          id: boss.id,
          kind: boss.kind,
          cycle: boss.cycle,
          round: boss.round,
          x: body?.x ?? 0,
          y: body?.y ?? 0,
          health: body?.health ?? 0,
          maxHealth: boss.maxHealth,
          target: boss.target,
          attack: boss.attack,
          attacks: boss.attacks,
          phase: boss.phase,
          phaseEnd: boss.phaseEnd,
        });
      }),
    ),
    warnings: Object.freeze(
      state.warnings.map((warning) =>
        Object.freeze({
          ...warning,
          points: warning.points === null ? null : freezePoints(warning.points),
        }),
      ),
    ),
    burns: Object.freeze(
      state.burns.map((burn) =>
        Object.freeze({
          boss: burn.boss,
          points: freezePoints(burn.points),
          halfWidth: burn.halfWidth,
          end: burn.end,
        }),
      ),
    ),
    bossNext: Object.freeze({
      kind: state.bossNext.kind,
      cycle: state.bossNext.cycle,
      round: state.bossNext.round,
      due: state.bossNext.due,
      alarm: state.bossNext.alarm,
      arrive: state.bossNext.arrive,
      side: state.bossNext.side,
    }),
    chests: Object.freeze(state.chests.map((chest) => Object.freeze({ ...chest }))),
    bossesDefeated: state.bossesDefeated,
    kills: state.kills,
    gems: state.gems.length,
    gemList: Object.freeze(
      state.gems.map((gem) =>
        Object.freeze({
          id: gem.id,
          x: gem.x,
          y: gem.y,
          value: gem.value,
          waited: gem.waited,
          flying: gem.target >= 0,
        }),
      ),
    ),
    merges: Object.freeze(state.merges.map((merge) => Object.freeze({ ...merge }))),
    overlapPairs: collisions.overlapPairs,
    hash: hashState(state),
    events: Object.freeze(state.events.map((event) => Object.freeze({ ...event }))),
  });
}

/** A frozen copy of the opening's status. */
function openingSnapshot(opening: OpeningSnapshot): OpeningSnapshot {
  return Object.freeze({
    playing: opening.playing,
    shot: opening.shot,
    time: opening.time,
    music: opening.music,
  });
}

/** A frozen copy of the title screen. */
function freezeTitleScreen(screen: TitleScreenSnapshot): TitleScreenSnapshot {
  return Object.freeze({
    width: screen.width,
    height: screen.height,
    name: Object.freeze({ ...screen.name }),
    prompt: Object.freeze({ ...screen.prompt }),
    promptText: screen.promptText,
    version: Object.freeze({
      text: screen.version.text,
      rect: Object.freeze({ ...screen.version.rect }),
    }),
    links: Object.freeze(
      screen.links.map(({ text, url, rect }) =>
        Object.freeze({ text, url, rect: Object.freeze({ ...rect }) }),
      ),
    ),
  });
}

function effectsSnapshot(effects: Effects): EffectsSnapshot {
  return Object.freeze({
    reduce: effects.reduce(),
    live: Object.freeze({ ...effects.live }),
    peak: Object.freeze({ ...effects.peak }),
    caps: Object.freeze({ ...effects.caps() }),
    started: Object.freeze({ ...effects.started }),
  });
}

function soundSnapshot(sound: Sound): SoundSnapshot {
  const { volume, muted } = sound.settings();
  return Object.freeze({
    volume,
    muted,
    level: sound.level(),
    running: sound.running(),
    started: Object.freeze(sound.started()),
    minGap: Object.freeze({ ...KEY_MIN_GAPS }),
  });
}

/**
 * Builds the frozen debug API over the scene key, the active game session, the sound and the
 * character select's drawn layout, the page's effects, the opening and the title screen.
 */
export function createDebugApi(
  getScene: () => string | undefined,
  getSession: () => GameSession | null,
  pageSeed: number,
  sound: Sound,
  getSelect: () => SelectSnapshot | null = () => null,
  getDrawn: () => DrawnFrame = () => EMPTY_DRAWN,
  effects: Effects = createEffects(),
  rooms: RoomSource = NO_ROOM,
  getOpening: () => OpeningSnapshot = () => NO_OPENING,
  getTitleScreen: () => TitleScreenSnapshot | null = () => null,
): DebugApi {
  const snapshot = (): DebugSnapshot => {
    const session = getSession();
    const scene = getScene();
    const titleScreen = getTitleScreen();
    const select = scene === 'title' ? getSelect() : null;
    const pause = scene === 'game' ? (session?.pauseView() ?? null) : null;
    const offerScreen = scene === 'game' ? (session?.offerScreen() ?? null) : null;
    const joystick = scene === 'game' ? (session?.joystickView() ?? null) : null;
    const bossHud = scene === 'game' ? (session?.bossHud() ?? null) : null;
    const hudBars = scene === 'game' ? (session?.hudBars() ?? null) : null;
    const skillHud = scene === 'game' ? (session?.skillHud() ?? null) : null;
    const room = rooms.room();
    const chat =
      room === null
        ? null
        : scene === 'game'
          ? (session?.chatView() ?? null)
          : scene === 'room'
            ? (rooms.chat?.() ?? null)
            : null;
    const roomScreen = scene === 'room' ? rooms.screen() : null;
    return Object.freeze({
      scene,
      seed: session?.state.seed ?? pageSeed,
      run: session === null ? null : runSnapshot(session),
      sound: soundSnapshot(sound),
      select: select === null ? null : Object.freeze(select),
      pause: pause === null ? null : freezePause(pause),
      offerScreen: offerScreen === null ? null : freezeOfferScreen(offerScreen),
      joystick: joystick === null ? null : Object.freeze({ ...joystick }),
      bossHud: bossHud === null ? null : freezeBossHud(bossHud),
      hudBars: hudBars === null ? null : freezeHudBars(hudBars),
      skillHud:
        skillHud === null
          ? null
          : Object.freeze({ ...skillHud, rect: Object.freeze({ ...skillHud.rect }) }),
      effects: effectsSnapshot(effects),
      room: room === null ? null : freezeRoom(room),
      roomScreen: roomScreen === null ? null : freezeRoomScreen(roomScreen),
      chat: chat === null ? null : freezeChat(chat),
      opening: openingSnapshot(getOpening()),
      titleScreen: titleScreen === null ? null : freezeTitleScreen(titleScreen),
    });
  };
  // In a room one browser cannot pause or step a shared run: these change nothing there.
  const inRoom = (): boolean => rooms.room() !== null;
  return Object.freeze({
    snapshot,
    pause: () => {
      if (!inRoom()) getSession()?.pause();
    },
    resume: () => {
      if (!inRoom()) getSession()?.resume();
    },
    step: (ticks: number) => {
      if (!Number.isInteger(ticks) || ticks < 1) {
        throw new RangeError(`step(ticks): ticks must be a positive integer, got ${ticks}`);
      }
      if (inRoom()) return snapshot();
      const session = getSession();
      // After game over the run never advances, however it ended: report it as it is.
      if (session?.state.phase === 'over') return snapshot();
      if (session === null || !session.paused) {
        throw new Error('step(ticks): needs a paused run; call pause() first');
      }
      session.step(ticks);
      return snapshot();
    },
    drawn: () => freezeDrawn(getDrawn()),
    dropConnection: () => {
      if (inRoom()) rooms.drop?.();
      return snapshot();
    },
  });
}

function freezeChat(chat: ChatSnapshot): ChatSnapshot {
  return Object.freeze({
    ...chat,
    button: chat.button === null ? null : Object.freeze({ ...chat.button }),
    list:
      chat.list === null
        ? null
        : Object.freeze(
            chat.list.map((item) =>
              Object.freeze({ ...item, rect: Object.freeze({ ...item.rect }) }),
            ),
          ),
    bubbles: Object.freeze(
      chat.bubbles.map((bubble) =>
        Object.freeze({ ...bubble, rect: Object.freeze({ ...bubble.rect }) }),
      ),
    ),
  });
}

function freezeRoom(room: RoomSnapshot): RoomSnapshot {
  return Object.freeze({
    ...room,
    players: Object.freeze(room.players.map((p) => Object.freeze({ ...p }))),
    waitingForGone:
      room.waitingForGone === null
        ? null
        : Object.freeze({
            ...room.waitingForGone,
            players: Object.freeze([...room.waitingForGone.players]),
          }),
    pausedBy: Object.freeze([...room.pausedBy]),
    rejoin: room.rejoin === null ? null : Object.freeze({ ...room.rejoin }),
    hold:
      room.hold === null
        ? null
        : Object.freeze({ ...room.hold, players: Object.freeze([...room.hold.players]) }),
    hashCheck:
      room.hashCheck === null
        ? null
        : Object.freeze({
            ...room.hashCheck,
            remote: Object.freeze(room.hashCheck.remote.map((r) => Object.freeze({ ...r }))),
          }),
  });
}

function freezeRoomScreen(screen: RoomScreenSnapshot): RoomScreenSnapshot {
  return Object.freeze({
    ...screen,
    buttons: Object.freeze(
      screen.buttons.map((b) => Object.freeze({ ...b, rect: Object.freeze({ ...b.rect }) })),
    ),
    field: screen.field === null ? null : Object.freeze({ ...screen.field }),
    cards: Object.freeze(
      screen.cards.map((c) =>
        Object.freeze({
          ...c,
          rect: Object.freeze({ ...c.rect }),
          tags: Object.freeze([...c.tags]),
        }),
      ),
    ),
    openRooms:
      screen.openRooms === null
        ? null
        : Object.freeze({
            ...screen.openRooms,
            rows: Object.freeze(
              screen.openRooms.rows.map((row) =>
                Object.freeze({ ...row, rect: Object.freeze({ ...row.rect }) }),
              ),
            ),
          }),
    openSwitch:
      screen.openSwitch === null
        ? null
        : Object.freeze({
            ...screen.openSwitch,
            rect: Object.freeze({ ...screen.openSwitch.rect }),
          }),
  });
}

/** A frozen copy of `drawn`, its lists and entries. */
export function freezeDrawn(drawn: DrawnFrame): DrawnFrame {
  return Object.freeze({
    characters: Object.freeze(drawn.characters.map((c) => Object.freeze({ ...c }))),
    icons: Object.freeze(drawn.icons.map((i) => Object.freeze({ ...i }))),
    healthBarFlash: drawn.healthBarFlash,
    weaponKeys: Object.freeze(drawn.weaponKeys.map((w) => Object.freeze({ ...w }))),
    pickups: Object.freeze({ ...drawn.pickups }),
    runes: drawn.runes,
    reviveRings: Object.freeze(drawn.reviveRings.map((r) => Object.freeze({ ...r }))),
    tags: Object.freeze(drawn.tags.map((t) => Object.freeze({ ...t }))),
  });
}

function freezeOfferScreen(screen: OfferScreenSnapshot): OfferScreenSnapshot {
  return Object.freeze({
    ...screen,
    cards: Object.freeze(screen.cards.map((card) => Object.freeze({ ...card }))),
    checkbox: screen.checkbox === null ? null : Object.freeze({ ...screen.checkbox }),
  });
}

function freezeBossHud(hud: BossHudSnapshot): BossHudSnapshot {
  return Object.freeze({
    banner: hud.banner === null ? null : Object.freeze({ ...hud.banner }),
    bar:
      hud.bar === null
        ? null
        : Object.freeze({ ...hud.bar, rect: Object.freeze({ ...hud.bar.rect }) }),
    arrow: hud.arrow === null ? null : Object.freeze({ ...hud.arrow }),
    timer: Object.freeze({ ...hud.timer }),
    pauseButton: hud.pauseButton === null ? null : Object.freeze({ ...hud.pauseButton }),
  });
}

function freezeHudBars(bars: HudBarsSnapshot): HudBarsSnapshot {
  const freezeBar = (bar: HudBarText): HudBarText =>
    Object.freeze({ ...bar, bar: Object.freeze({ ...bar.bar }) });
  return Object.freeze({ health: freezeBar(bars.health), xp: freezeBar(bars.xp) });
}

function freezePause(pause: PauseSnapshot): PauseSnapshot {
  return Object.freeze({
    ...pause,
    label: Object.freeze({ ...pause.label }),
    hint: Object.freeze({ ...pause.hint }),
    buttons: Object.freeze(
      pause.buttons.map((b) => Object.freeze({ name: b.name, rect: Object.freeze({ ...b.rect }) })),
    ),
    list: pause.list === null ? null : Object.freeze({ ...pause.list }),
    hero: Object.freeze({ ...pause.hero }),
    rows: Object.freeze(pause.rows.map((row) => Object.freeze({ ...row }))),
  });
}

export function installDebugApi(
  getScene: () => string | undefined,
  getSession: () => GameSession | null,
  pageSeed: number,
  sound: Sound,
  getSelect: () => SelectSnapshot | null = () => null,
  getDrawn: () => DrawnFrame = () => EMPTY_DRAWN,
  effects: Effects = createEffects(),
  rooms: RoomSource = NO_ROOM,
  getOpening: () => OpeningSnapshot = () => NO_OPENING,
  getTitleScreen: () => TitleScreenSnapshot | null = () => null,
): DebugApi {
  const api = createDebugApi(
    getScene,
    getSession,
    pageSeed,
    sound,
    getSelect,
    getDrawn,
    effects,
    rooms,
    getOpening,
    getTitleScreen,
  );
  window.__blocky = api;
  return api;
}

/** Key of the active scene drawn last, that is, on top. */
export function topSceneKey(game: Phaser.Game): string | undefined {
  return game.scene.getScenes(true, true)[0]?.scene.key;
}

/** Frozen copies of `points`. */
function freezePoints(
  points: readonly { readonly x: number; readonly y: number }[],
): readonly { readonly x: number; readonly y: number }[] {
  return Object.freeze(points.map((point) => Object.freeze({ x: point.x, y: point.y })));
}
