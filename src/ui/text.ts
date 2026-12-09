import { TICKS_PER_SECOND } from '../core/balance';
import type { HeroKind, UpgradeKind } from '../core/types';

/** Every player-facing string, in one place so the game can be translated later. */
export const TEXT = {
  title: 'Blocky Survivors',
  paused: 'Paused',
  resumeHint: 'Press P, Esc, Enter or Space, or tap to resume · O options · M mute',
  gameOver: 'Game over',
  timeSurvived: 'Time survived',
  restart: 'Restart',
  levelUp: 'Level up!',
  offerHint: 'Press 1, 2 or 3, or use the arrows and Enter, or tap or click a card',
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
    weapon: 'Pulse: a shockwave that pushes enemies back',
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

/** Level an offered upgrade will reach, shown on its card. */
export function upgradeLevel(n: number): string {
  return `Level ${n}`;
}

/** Name and description of each upgrade, as shown on the offer cards. */
export const UPGRADE_TEXT: Readonly<
  Record<UpgradeKind, { readonly name: string; readonly description: string }>
> = {
  damage: { name: 'Heavy Bolt', description: 'Bolt deals 1 more damage.' },
  cooldown: { name: 'Rapid Charge', description: 'Bolt fires more often.' },
  multishot: { name: 'Split Bolt', description: 'Fire 1 more Bolt with each shot.' },
  speed: { name: 'Quick Step', description: 'Move a little faster.' },
  vitality: { name: 'Sturdy Frame', description: '+100 max health, and heal 100 now.' },
  reach: { name: 'Gem Pull', description: 'Pull gems in from farther away.' },
  pulseSize: { name: 'Wide Pulse', description: 'Pulse reaches farther.' },
  pulseDamage: { name: 'Heavy Pulse', description: 'Pulse deals 1 more damage.' },
  satelliteCount: { name: 'Extra Satellite', description: 'One more satellite circles you.' },
  satelliteSpeed: { name: 'Swift Orbit', description: 'Satellites circle faster.' },
};

/** Run time as `m:ss`, counting whole seconds of ticks. */
export function formatTime(ticks: number): string {
  const totalSeconds = Math.floor(ticks / TICKS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}
