import { BREATHER_HEAL, TICKS_PER_SECOND } from '../core/balance';
import { HERO_KINDS, HERO_STATS } from '../core/heroes';
import { PARTNERS } from '../core/fusions';
import { xpToNext } from '../core/stats';
import {
  baseWeapon,
  FUSED_STATS,
  levelAdditions,
  PASSIVE_STATS,
  SPARE_PARTS_PULSE_ECHO,
  topLevel,
  type StatKey,
} from '../core/items';
import type {
  BossKind,
  Card,
  FusedKind,
  HeroKind,
  ItemKind,
  PassiveKind,
  RunState,
  WeaponKind,
} from '../core/types';

/** Every player-facing string, in one place so the game can be translated later. */
export const TEXT = {
  title: 'Blocky Survivors',
  paused: 'Paused',
  resumeHint: 'Press P, Esc, Enter or Space, or tap to resume · O options · M mute · Q give up',
  gameOver: 'Game over',
  /** Results heading after the player gave up (spec 010). */
  gaveUp: 'You gave up',
  /** Pause-screen button and the confirmation's confirm button (spec 010). */
  giveUp: 'Give up',
  giveUpHeading: 'Give up this run?',
  giveUpHint: 'Y to give up · N or Esc to go back',
  timeSurvived: 'Time survived',
  restart: 'Restart',
  levelUp: 'Level up!',
  offerHint: 'Press 1, 2 or 3, or use the arrows and Enter, or tap or click a card',
  /** The checkbox of a Breather-alone offer (specs/014-auto-pick-breather FR-001). */
  autoBreatherLabel: 'Auto-pick Breather from now on',
  /** The key that toggles that checkbox, shown next to its label. */
  autoBreatherKey: 'B',
  /** The key that uses the hero's skill, under its indicator (specs/029-hero-skills FR-004). */
  skillKey: 'Space',
  levelReached: 'Level reached',
  /** The prompt of the opening's logo shot and of the title screen after an opening. */
  openingPrompt: 'Tap or press a key to play',
  /** The title screen's prompts before the first opening and while its start waits (specs/032-opening-sound FR-007). */
  startPrompt: 'Tap or press a key to start',
  loadingPrompt: 'Loading the music…',
  /** The title screen's links (specs/028-opening-first FR-004). */
  sourceLink: 'Source on GitHub',
  authorLink: 'by Eduardo Sotero',
  selectHint: 'Arrows or A/D to pick, Enter to start, or tap a hero · O options',
  changeHero: 'Change hero',
  hero: 'Hero',
  enemiesDefeated: 'Enemies defeated',
  bestTime: 'Best time',
  newBest: 'New best',
  options: 'Options',
  volume: 'Volume',
  mute: 'Mute',
  reduceEffects: 'Reduce effects',
  back: 'Back',
  soundOn: 'Sound: On',
  soundOff: 'Sound: Off',
  on: 'On',
  off: 'Off',
  optionsHint: 'Up/Down to pick, Left/Right for volume, Enter to toggle, Esc to go back',
  /** Label of a card that adds an item to the build. */
  new: 'NEW',
  /** Shown instead of the level number of an item at its top level (and for a fused form). */
  max: 'MAX',
  /** Label of a fusion card, in place of NEW or the level (specs/018-fusions FR-002). */
  fusion: 'FUSION',
  /** Heading of a boss chest's offer (specs/019-bosses-anvil FR-005). */
  bossChest: 'Boss chest!',
  /** Results row: bosses defeated in the run. */
  bossesDefeated: 'Bosses defeated',
} as const;

/** Every player-facing string of online co-op (specs/021-online-coop). */
export const COOP_TEXT = {
  /** The select's button (F) and the friend menu's heading. */
  playWithFriend: 'Play with a friend',
  /** The name of both from specs/033-open-rooms FR-004 on, also with a relay without open rooms. */
  playTogether: 'Play together',
  createRoom: 'Create room',
  joinRoom: 'Join room',
  /** Placeholder of the friend menu's code field. */
  codePlaceholder: 'CODE',
  back: 'Back',
  copyLink: 'Copy link',
  linkCopied: 'Link copied',
  start: 'Start',
  leave: 'Leave',
  you: 'You',
  friend: 'Friend',
  waitingForHost: 'Waiting for the host to start',
  waitingForJoin: 'Waiting for a friend to join',
  /** Host with a friend present: what Start still needs. */
  pickHeroes: 'Both players pick a hero',
  roomNotFound: 'Room not found',
  roomFull: 'Room is full',
  versionMismatch: 'Your friend has a different version of the game. Reload the page.',
  roomClosed: 'The room was closed',
  connectionLost: 'Connection lost',
  /** The run waits for the friend's commands for more than 1 s. */
  waitingForFriend: 'Waiting for your friend…',
  waitingForChoice: 'Waiting for your friend to choose…',
  friendPaused: 'Your friend paused',
  friendLeft: 'Your friend left',
  youAreDown: 'You are down. A friend can revive you.',
  leaveHeading: 'Leave this run?',
  leaveHint: 'Y to leave · N or Esc to go back',
  backToRoom: 'Back to room',
  leaveRoom: 'Leave room',
  outOfSync: 'Out of sync',
  outOfSyncLine: 'Your games drifted apart, so the run ended.',
  /** Keys of the room screen. */
  roomHint: 'Arrows to pick · Enter to start · Esc to leave',
  /** The same keys for a host who has the switch (specs/033-open-rooms FR-002). */
  roomHintOpen: 'Arrows to pick · O to open or close · Enter to start · Esc to leave',
  /** Host with a friend still on the last run's results. */
  waitingForReturn: 'Waiting for your friend to come back',
  /** The pause screen's hint in a room: Q leaves instead of giving up (FR-005). */
  resumeHint: 'Press P, Esc, Enter or Space, or tap to resume · O options · M mute · Q leave',
  /** Keys of the friend's pause screen. */
  friendPausedHint: 'Q to leave',
  /** A join while the room's run is on (specs/022-coop-revive-four FR-002). */
  runStarted: 'The run has already started.',
  /** A rejoin after the run ended (specs/022-coop-revive-four FR-005). */
  runEnded: 'The run has ended.',
  /** The run state of a rejoin did not match (specs/022-coop-revive-four FR-005). */
  couldNotRejoin: 'Could not rejoin.',
  /** The friend menu of a reloaded page that asks for its seat again (specs/033-open-rooms). */
  retakingSeat: 'Rejoining…',
  /** The menu's list (specs/033-open-rooms FR-001): its heading, and its lines without rows. */
  openRooms: 'Open rooms',
  lookingForRooms: 'Looking for rooms…',
  noOpenRooms: 'No open rooms right now. Create a room and open it to everyone.',
  /** The host's switch on the room screen (specs/033-open-rooms FR-002). */
  openToEveryone: 'Open to everyone',
  /**
   * The player whose pause or choice ended at once, because their 30 s (`HOLD_MS`) were used up and
   * the run had not moved on since (specs/033-open-rooms FR-006).
   */
  holdUsedUp: 'Your 30 s are used up. The run goes on.',
  /** Keys of the rejoining screen. */
  rejoiningHint: 'Q to leave',
} as const;

/** "Player 3" for player id 2 (specs/022-coop-revive-four "Lines about other players"). */
export function playerName(id: number): string {
  return `Player ${id + 1}`;
}

/** "Player 2", "P2 and P3" or "P2, P3 and P4": several players by the tags above their heroes. */
function playerNames(ids: readonly number[]): string {
  if (ids.length === 1) return playerName(ids[0]!);
  const tags = ids.map((id) => `P${id + 1}`);
  return `${tags.slice(0, -1).join(', ')} and ${tags.at(-1)}`;
}

/** The room a line is for: its player count (the run's, or the room's) and whether it is open. */
export interface LineRoom {
  readonly players: number;
  /** An open room, or an open room's run (specs/033-open-rooms FR-004). */
  readonly open: boolean;
}

/** Spec 021's "your friend" wording: a private room with two players. */
function friends({ players, open }: LineRoom): boolean {
  return !open && players <= 2;
}

/**
 * The lines that name another player (specs/022-coop-revive-four "Lines about other players",
 * specs/033-open-rooms "Texts"): in a private room with two players spec 021's "your friend"
 * wording, with more the player's name or "your friends"; in an open room always the names. The
 * lists of ids are in id order and name at least one player.
 */
export const COOP_LINES = {
  /**
   * "Your friend paused" or "Player 3 paused", with the seconds of the countdown in an open room's
   * run: "Player 2 paused… 10".
   */
  paused: (room: LineRoom, id: number, seconds: number | null = null): string => {
    const line = friends(room) ? COOP_TEXT.friendPaused : `${playerName(id)} paused`;
    return seconds === null ? line : `${line}… ${seconds}`;
  },
  /** "Your friend lost the connection" or "Player 3 lost the connection". */
  gone: (room: LineRoom, id: number): string =>
    `${friends(room) ? 'Your friend' : playerName(id)} lost the connection`,
  /** "Your friend is back" or "Player 3 is back". */
  back: (room: LineRoom, id: number): string =>
    `${friends(room) ? 'Your friend' : playerName(id)} is back`,
  /** "Waiting for your friend…" or "Waiting for Player 3…" at a rejoin step. */
  waitingFor: (room: LineRoom, id: number): string =>
    friends(room) ? COOP_TEXT.waitingForFriend : `Waiting for ${playerName(id)}…`,
  /** The rejoining screen's heading with the whole seconds left: "Connection lost. Rejoining… 58". */
  rejoining: (seconds: number): string => `Connection lost. Rejoining… ${seconds}`,
  /**
   * The waiting screen's heading, for the gone players `ids` the run waits for, with the whole
   * seconds left (specs/031-coop-wait-reconnect FR-005): "Waiting for your friend… 57",
   * "Waiting for Player 3… 57" or "Waiting for P2 and P3… 57".
   */
  waitingForGone: (room: LineRoom, ids: readonly number[], seconds: number): string =>
    `Waiting for ${friends(room) ? 'your friend' : playerNames(ids)}… ${seconds}`,
  /** "Your friend left" or "Player 3 left". */
  left: (room: LineRoom, id: number): string =>
    friends(room) ? COOP_TEXT.friendLeft : `${playerName(id)} left`,
  /** The run waits for the commands of the players `ids`, named only in an open room. */
  waiting: (room: LineRoom, ids: readonly number[]): string => {
    if (room.open) return `Waiting for ${playerNames(ids)}…`;
    return friends(room) ? COOP_TEXT.waitingForFriend : 'Waiting for your friends…';
  },
  /**
   * The run waits for the choices of the players `ids`, named only in an open room, there with the
   * seconds of the countdown: "Waiting for P2 and P3 to choose… 10".
   */
  waitingForChoice: (
    room: LineRoom,
    ids: readonly number[],
    seconds: number | null = null,
  ): string => {
    if (room.open) {
      const line = `Waiting for ${playerNames(ids)} to choose…`;
      return seconds === null ? line : `${line} ${seconds}`;
    }
    return friends(room) ? COOP_TEXT.waitingForChoice : 'Waiting for your friends to choose…';
  },
  /** The local hero is down and another player's stands. */
  youAreDown: (room: LineRoom): string =>
    room.open ? 'You are down. Another player can revive you.' : COOP_TEXT.youAreDown,
  /** Host alone on the room screen. */
  waitingForJoin: (room: LineRoom): string =>
    room.open ? 'Waiting for a player to join' : COOP_TEXT.waitingForJoin,
  /** On the room screen: what Start still needs. */
  pickHeroes: (room: LineRoom): string => {
    if (room.open) return 'You and one more player pick a hero';
    return friends(room) ? COOP_TEXT.pickHeroes : 'Every player picks a hero';
  },
  /** Host with the players `ids` still on the last run's results, named only in an open room. */
  waitingForReturn: (room: LineRoom, ids: readonly number[]): string => {
    if (room.open) return `Waiting for ${playerNames(ids)} to come back`;
    return friends(room) ? COOP_TEXT.waitingForReturn : 'Waiting for your friends to come back';
  },
  /** The own pause's last seconds, in place of the pause screen's hint (specs/033-open-rooms FR-006). */
  resumingIn: (seconds: number): string => `Resuming in ${seconds}`,
  /** The own choice's last seconds, in place of the offer's hint (specs/033-open-rooms FR-006). */
  choosingIn: (seconds: number): string => `Choosing in ${seconds}`,
} as const;

/** A row of the list of open rooms: "ABCD · 1 of 4 players" (specs/033-open-rooms FR-001). */
export function openRoomRow(code: string, players: number): string {
  return `${code} · ${players} of 4 players`;
}

/**
 * The results' heading: "You gave up" after giving up alone, else "Game over". In a room always
 * "Game over": a run there also ends without anybody giving up (specs/031-coop-wait-reconnect FR-006).
 */
export function resultsHeading(endReason: RunState['endReason'], inRoom: boolean): string {
  return endReason === 'gaveUp' && !inRoom ? TEXT.gaveUp : TEXT.gameOver;
}

/** A player's label on the co-op results: "P2", or "P1 · You" for the local one (spec 022 FR-002). */
export function playerRowLabel(id: number, local: boolean): string {
  return local ? `P${id + 1} · ${COOP_TEXT.you}` : `P${id + 1}`;
}

/** A player's row on the co-op results: "Brick · Level 5". */
export function playerResult(hero: string, level: number): string {
  return `${hero} · Level ${level}`;
}

/** The room code as the room screen shows it: "Room ABCD". */
export function roomCodeLabel(code: string): string {
  return `Room ${code}`;
}

/** Why a room ended or was refused, as the friend menu or the select shows it. */
export function coopNoticeText(
  notice:
    | 'notFound'
    | 'full'
    | 'version'
    | 'started'
    | 'ended'
    | 'closed'
    | 'connectionLost'
    | 'couldNotRejoin',
): string {
  switch (notice) {
    case 'couldNotRejoin':
      return COOP_TEXT.couldNotRejoin;
    case 'started':
      return COOP_TEXT.runStarted;
    case 'ended':
      return COOP_TEXT.runEnded;
    case 'notFound':
      return COOP_TEXT.roomNotFound;
    case 'full':
      return COOP_TEXT.roomFull;
    case 'version':
      return COOP_TEXT.versionMismatch;
    case 'closed':
      return COOP_TEXT.roomClosed;
    case 'connectionLost':
      return COOP_TEXT.connectionLost;
  }
}

/** Each boss's name, as the boss health bar and the alarm banner show it (specs/019-bosses-anvil). */
const BOSS_NAMES: Readonly<Record<BossKind, string>> = {
  anvil: 'ANVIL',
  streak: 'STREAK',
  glyph: 'GLYPH',
};

/** The name of a boss: "ANVIL". */
export function bossName(kind: BossKind): string {
  return BOSS_NAMES[kind];
}

/** The alarm banner before a boss arrives: "BOSS · ANVIL". */
export function bossBanner(name: string): string {
  return `BOSS · ${name}`;
}

/** Name, skill line (spec 029 FR-005), weapon line and passive line of each hero, as shown on the character select cards. */
export const HERO_TEXT: Readonly<
  Record<
    HeroKind,
    {
      readonly name: string;
      readonly skill: string;
      readonly weapon: string;
      readonly passive: string;
    }
  >
> = {
  dash: {
    name: 'Dash',
    skill: 'Zip: jump ahead over enemies',
    weapon: 'Bolt: shoots the nearest enemy',
    passive: 'Quick feet and a long gem pull',
  },
  brick: {
    name: 'Brick',
    skill: 'Bulwark: no damage for 3 s',
    weapon: 'Pulse: an area that hurts every enemy around you',
    passive: 'Armor and slow healing',
  },
  orbit: {
    name: 'Orbit',
    skill: 'Overclock: faster weapons for 5 s',
    weapon: 'Satellites: two squares circle you',
    passive: 'Faster weapons and more experience',
  },
};

/** Number drawn in the health bar: the health left, rounded up, out of the maximum (spec 026 FR-001). */
export function healthBarText(health: number, max: number): string {
  return `${Math.ceil(health)} / ${max}`;
}

/** Number drawn in the experience bar: the experience gathered, rounded down, out of what the next level needs (spec 026 FR-001). */
export function xpBarText(xp: number, level: number): string {
  return `${Math.floor(xp)} / ${xpToNext(level)}`;
}

/** HUD label of the hero's level. */
export function levelShort(n: number): string {
  return `Lv ${n}`;
}

/** Level an offered item will reach, shown on its card. */
export function levelLabel(n: number): string {
  return `Level ${n}`;
}

/**
 * Name of each weapon, and the one-line description a NEW card shows for a weapon no hero starts
 * with (a hero's own weapon reads as on that hero's select card; specs/011-new-weapons-1 R8).
 */
export const WEAPON_TEXT: Readonly<
  Record<WeaponKind, { readonly name: string; readonly description?: string }>
> = {
  bolt: { name: 'Bolt' },
  pulse: { name: 'Pulse' },
  satellites: { name: 'Satellites' },
  hopwire: { name: 'Hopwire', description: 'A spark leaps from enemy to enemy' },
  stamper: { name: 'Stamper', description: 'Blocks drop on enemies around you' },
  skimmer: { name: 'Skimmer', description: 'A tile flies where you move and comes back' },
  swath: { name: 'Swath', description: 'A wide swipe ahead of you' },
  emberstep: { name: 'Emberstep', description: 'Your steps leave burning tiles' },
  tagalong: { name: 'Tagalong', description: 'A drone zaps the toughest enemy' },
};

/** Name and one-line description of each passive item, as its NEW card shows them. */
export const PASSIVE_TEXT: Readonly<
  Record<PassiveKind, { readonly name: string; readonly description: string }>
> = {
  hardEdge: { name: 'Hard Edge', description: 'Every weapon hits harder.' },
  tightSpring: { name: 'Tight Spring', description: 'Every weapon fires more often.' },
  wideGrid: {
    name: 'Wide Grid',
    description: 'Bigger areas and ranges for every weapon.',
  },
  spareParts: {
    name: 'Spare Parts',
    description: 'More of every weapon; longer embers.',
  },
  quickStep: { name: 'Quick Step', description: 'Move a little faster.' },
  sturdyFrame: {
    name: 'Sturdy Frame',
    description: `+${PASSIVE_STATS.sturdyFrame.step} max health, and heal ${PASSIVE_STATS.sturdyFrame.step} now.`,
  },
  gemPull: { name: 'Gem Pull', description: 'Pull gems in from farther away.' },
  thickPlating: { name: 'Thick Plating', description: 'Take less damage from enemies.' },
  selfRepair: { name: 'Self Repair', description: 'Slowly regain health.' },
  fastLearner: { name: 'Fast Learner', description: 'More experience from gems.' },
};

/** 1st, 2nd, 3rd, 4th, … (for counts under 20). */
function ordinal(n: number): string {
  const suffix = n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

/**
 * Name and one-line description of each fused form (specs/018-fusions "Fusion table"), as its fusion
 * card shows them; each description fits one line of a stacked card at 390×844 under the pair line.
 */
export const FUSED_TEXT: Readonly<
  Record<FusedKind, { readonly name: string; readonly description: string }>
> = {
  rivetstorm: {
    name: 'Rivetstorm',
    description: `${FUSED_STATS.rivetstorm.count} rivets pierce ${FUSED_STATS.rivetstorm.pierce} (${Math.round(FUSED_STATS.rivetstorm.pierceShare * 100)}% past the 1st)`,
  },
  plateshock: {
    name: 'Plateshock',
    description: `Every ${ordinal(FUSED_STATS.plateshock.heavyEvery)} pulse hits ${FUSED_STATS.plateshock.heavyFactor}× as hard`,
  },
  lodestar: { name: 'Lodestar', description: 'A second ring turns the other way' },
  forkwire: {
    name: 'Forkwire',
    description: `The spark forks to ${FUSED_STATS.forkwire.forks} enemies a hit`,
  },
  quakeblock: { name: 'Quakeblock', description: 'Landings also shake a wide square' },
  scatterskim: {
    name: 'Scatterskim',
    description: `Tiles split into ${FUSED_STATS.scatterskim.shards} returning shards`,
  },
  crosscut: {
    name: 'Crosscut',
    description: `Swipes ${FUSED_STATS.crosscut.bars} bars around you at once`,
  },
  cinderpath: { name: 'Cinderpath', description: 'Faster burns; defeats leave a tile' },
  entourage: {
    name: 'Entourage',
    description: `${FUSED_STATS.entourage.drones} drones, +Spare Parts; shots splash`,
  },
};

/** Breather, the fallback card. */
export const BREATHER_TEXT = {
  name: 'Breather',
  description: `Heal ${Math.round(BREATHER_HEAL * 100)}% of your health`,
} as const;

/** Name of any item. */
export function itemName(item: ItemKind): string {
  if (item in WEAPON_TEXT) return WEAPON_TEXT[item as WeaponKind].name;
  if (item in FUSED_TEXT) return FUSED_TEXT[item as FusedKind].name;
  return PASSIVE_TEXT[item as PassiveKind].name;
}

/** The pair line of a fused form's fusion card: "Bolt + Tight Spring". */
export function fusionPair(fused: FusedKind): string {
  const weapon = baseWeapon(fused);
  return `${WEAPON_TEXT[weapon].name} + ${PASSIVE_TEXT[PARTNERS[weapon]].name}`;
}

/** A share as a whole signed percent: 0.06 reads "+6%". */
function percent(share: number): string {
  return `${signed(Math.round(share * 100))}%`;
}

function signed(amount: number): string {
  const value = Math.round(amount * 100) / 100;
  return `${value >= 0 ? '+' : ''}${value}`;
}

/** How each stat change of a level reads on a card: numbers for amounts, words for timers and speed. */
const STAT_TEXT: Readonly<Record<StatKey, (amount: number) => string>> = {
  boltDamage: (n) => `${signed(n)} damage`,
  boltCount: (n) => `${signed(n)} Bolt${n === 1 ? '' : 's'} per shot`,
  boltTicks: () => 'fires more often',
  pulseDamage: (n) => `${signed(n)} damage`,
  pulseHalf: (n) => `${signed(n)} area size`,
  pulseTicks: () => 'pulses more often',
  satelliteCount: (n) => `${signed(n)} satellite${n === 1 ? '' : 's'}`,
  satelliteDamage: (n) => `${signed(n)} damage`,
  satelliteSpeed: () => 'circles faster',
  satelliteRehit: () => 'hits again sooner',
  hopwireHits: (n) => `${signed(n)} hit${n === 1 ? '' : 's'} per strike`,
  hopwireDamage: (n) => `${signed(n)} damage`,
  hopwireTicks: () => 'strikes more often',
  hopwireJump: (n) => `${signed(n)} jump range`,
  stamperBlocks: (n) => `${signed(n)} block${n === 1 ? '' : 's'} per drop`,
  stamperHalf: (n) => `${signed(n)} impact size`,
  stamperDamage: (n) => `${signed(n)} damage`,
  stamperTicks: () => 'drops more often',
  skimmerTiles: (n) => `${signed(n)} tile${n === 1 ? '' : 's'} per throw`,
  skimmerDamage: (n) => `${signed(n)} damage`,
  skimmerTicks: () => 'throws more often',
  skimmerSpeed: (n) => `${signed(n)} speed`,
  swathDamage: (n) => `${signed(n)} damage`,
  swathTicks: () => 'swipes more often',
  swathWidth: (n) => `${signed(n)} swipe width`,
  emberstepDamage: (n) => `${signed(n)} damage`,
  emberstepHalf: (n) => `${signed(n)} tile size`,
  emberstepLife: () => 'tiles burn longer',
  tagalongDrones: (n) => `${signed(n)} drone`,
  tagalongDamage: (n) => `${signed(n)} damage`,
  tagalongTicks: () => 'zaps more often',
  tagalongRange: (n) => `${signed(n)} range`,
  damageShare: (n) => `${percent(n)} damage`,
  timerShare: () => 'weapons fire more often',
  areaShare: (n) => `${percent(n)} area`,
  amount: (n) =>
    `${signed(n)} to every weapon's count; Pulse ${percent(n * SPARE_PARTS_PULSE_ECHO)}; embers ${percent(n / 2)}`,
  moveSpeed: () => 'move faster',
  maxHealth: (n) => `${signed(n)} max health, heal ${n} now`,
  pickupRadius: (n) => `${signed(n)} gem pull range`,
  contactShare: (n) => `-${Math.round(n * 100)}% damage taken`,
  regen: (n) => `${signed(n * TICKS_PER_SECOND)} health per second`,
  xpShare: (n) => `${percent(n)} experience per gem`,
};

/** What going to `level` changes, as a card line: "+1 damage, +1 Bolt per shot". */
export function levelLine(item: ItemKind, level: number): string {
  return levelAdditions(item, level)
    .map(({ stat, amount }) => STAT_TEXT[stat](amount))
    .join(', ');
}

/** What an offer card shows: its name, label, change line and, for a fusion card, its pair line. */
export interface CardText {
  readonly name: string;
  /** NEW, "Level n", FUSION, or none for Breather. */
  readonly label: string;
  readonly description: string;
  /** "<weapon> + <passive>" on a fusion card; empty otherwise. */
  readonly pair: string;
}

/** The text of an offer card. */
export function cardText(card: Card): CardText {
  if (card.item === 'breather') {
    return {
      name: BREATHER_TEXT.name,
      label: '',
      description: BREATHER_TEXT.description,
      pair: '',
    };
  }
  const name = itemName(card.item);
  if (card.card === 'fusion') {
    return {
      name,
      label: TEXT.fusion,
      description: FUSED_TEXT[card.item].description,
      pair: fusionPair(card.item),
    };
  }
  if (card.card === 'level') {
    return {
      name,
      label: levelLabel(card.level),
      description: levelLine(card.item, card.level),
      pair: '',
    };
  }
  if (card.item in WEAPON_TEXT) {
    // A NEW hero weapon reads as on the character select card of the hero who starts with it.
    const owner = HERO_KINDS.find((hero) => HERO_STATS[hero].weapon === card.item);
    const description =
      owner === undefined
        ? (WEAPON_TEXT[card.item as WeaponKind].description ?? '')
        : HERO_TEXT[owner].weapon;
    return { name, label: TEXT.new, description, pair: '' };
  }
  return {
    name,
    label: TEXT.new,
    description: PASSIVE_TEXT[card.item as PassiveKind].description,
    pair: '',
  };
}

/** Run time as `m:ss`, counting whole seconds of ticks. */
export function formatTime(ticks: number): string {
  const totalSeconds = Math.floor(ticks / TICKS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

/** Level under a HUD build slot: the number, or `MAX` at the item's top level (a fused form's only). */
export function slotLevel(item: ItemKind, level: number): string {
  return level >= topLevel(item) ? TEXT.max : String(level);
}

/**
 * One row of the paused screen's build list (specs/018-fusions research.md R15): the item part,
 * "Name  Lv n" or "Name  MAX" at the top level (always for a fused form), and the partner part,
 * " · Partner" for a weapon or fused form, empty when `partner` is null (a passive).
 */
export function buildRow(
  item: ItemKind,
  level: number,
  partner: PassiveKind | null,
): { item: string; partner: string } {
  return {
    item: `${itemName(item)}  ${level >= topLevel(item) ? TEXT.max : levelShort(level)}`,
    partner: partner === null ? '' : ` · ${PASSIVE_TEXT[partner].name}`,
  };
}

/** Last row of a paused-screen list column that does not fit: "+n more". */
export function buildMore(count: number): string {
  return `+${count} more`;
}

/** How many preset chat messages there are (specs/027-coop-quick-chat data-model.md `Preset message`). */
export const CHAT_COUNT = 8;

/** The preset chat messages by id (key = id + 1). */
export const CHAT_MESSAGES: readonly string[] = [
  'Help!',
  'Revive me!',
  'Follow me!',
  'Wait for me!',
  'Ready!',
  'Nice!',
  'Thanks!',
  'Good game!',
];

/** A chat bubble's text: "P1: Help!" for player 0's message 0. */
export function chatBubbleText(player: number, id: number): string {
  return `P${player + 1}: ${CHAT_MESSAGES[id] ?? ''}`;
}
