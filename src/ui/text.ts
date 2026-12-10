import { BREATHER_HEAL, TICKS_PER_SECOND } from '../core/balance';
import { HERO_KINDS, HERO_STATS } from '../core/heroes';
import {
  levelAdditions,
  PASSIVE_STATS,
  SPARE_PARTS_PULSE_ECHO,
  topLevel,
  type StatKey,
} from '../core/items';
import type { Card, HeroKind, ItemKind, PassiveKind, WeaponKind } from '../core/types';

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
  levelReached: 'Level reached',
  selectHint: 'Arrows or A/D to pick, Enter to start, or tap a hero · O options',
  changeHero: 'Change hero',
  hero: 'Hero',
  enemiesDefeated: 'Enemies defeated',
  bestTime: 'Best time',
  newBest: 'New best',
  options: 'Options',
  volume: 'Volume',
  mute: 'Mute',
  back: 'Back',
  soundOn: 'Sound: On',
  soundOff: 'Sound: Off',
  on: 'On',
  off: 'Off',
  optionsHint: 'Up/Down to pick, Left/Right for volume, Enter to toggle, Esc to go back',
  /** Label of a card that adds an item to the build. */
  new: 'NEW',
  /** Shown instead of the level number of an item at its top level. */
  max: 'MAX',
} as const;

/** Name, weapon line and passive line of each hero, as shown on the character select cards. */
export const HERO_TEXT: Readonly<
  Record<HeroKind, { readonly name: string; readonly weapon: string; readonly passive: string }>
> = {
  dash: {
    name: 'Dash',
    weapon: 'Bolt: shoots the nearest enemy',
    passive: 'Quick feet and a long gem pull',
  },
  brick: {
    name: 'Brick',
    weapon: 'Pulse: an area that hurts every enemy around you',
    passive: 'Armor and slow healing',
  },
  orbit: {
    name: 'Orbit',
    weapon: 'Satellites: two squares circle you',
    passive: 'Faster weapons and more experience',
  },
};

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

/** Breather, the fallback card. */
export const BREATHER_TEXT = {
  name: 'Breather',
  description: `Heal ${Math.round(BREATHER_HEAL * 100)}% of your health`,
} as const;

/** Name of any item. */
export function itemName(item: ItemKind): string {
  return item in WEAPON_TEXT
    ? WEAPON_TEXT[item as WeaponKind].name
    : PASSIVE_TEXT[item as PassiveKind].name;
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

/** A card part whose amount rounds to zero at the shown precision, such as "+0 damage". */
const ZERO_PART = /^[+-]?0%? /;

/**
 * What going to `level` changes, as a card line: "+1 damage, +1 Bolt per shot". A part whose amount
 * rounds to zero is left out, unless every part does.
 */
export function levelLine(item: ItemKind, level: number): string {
  const parts = levelAdditions(item, level).map(({ stat, amount }) => STAT_TEXT[stat](amount));
  const shown = parts.filter((part) => !ZERO_PART.test(part));
  return (shown.length > 0 ? shown : parts).join(', ');
}

/** Name, label (NEW, "Level n", or none for Breather) and change line of an offer card. */
export function cardText(card: Card): { name: string; label: string; description: string } {
  if (card.item === 'breather') {
    return { name: BREATHER_TEXT.name, label: '', description: BREATHER_TEXT.description };
  }
  const name = itemName(card.item);
  if (card.card === 'level') {
    return { name, label: levelLabel(card.level), description: levelLine(card.item, card.level) };
  }
  if (card.item in WEAPON_TEXT) {
    // A NEW hero weapon reads as on the character select card of the hero who starts with it.
    const owner = HERO_KINDS.find((hero) => HERO_STATS[hero].weapon === card.item);
    const description =
      owner === undefined
        ? (WEAPON_TEXT[card.item as WeaponKind].description ?? '')
        : HERO_TEXT[owner].weapon;
    return { name, label: TEXT.new, description };
  }
  return { name, label: TEXT.new, description: PASSIVE_TEXT[card.item as PassiveKind].description };
}

/** Run time as `m:ss`, counting whole seconds of ticks. */
export function formatTime(ticks: number): string {
  const totalSeconds = Math.floor(ticks / TICKS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

/** Level under a HUD build slot: the number, or `MAX` at the item's top level. */
export function slotLevel(item: ItemKind, level: number): string {
  return level >= topLevel(item) ? TEXT.max : String(level);
}

/** One row of the paused screen's build list: "Name  Lv n", or "Name  MAX" at the top level. */
export function buildRow(item: ItemKind, level: number): string {
  return `${itemName(item)}  ${level >= topLevel(item) ? TEXT.max : levelShort(level)}`;
}

/** Last row of a paused-screen list column that does not fit: "+n more". */
export function buildMore(count: number): string {
  return `+${count} more`;
}
