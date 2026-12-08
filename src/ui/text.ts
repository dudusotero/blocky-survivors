import { TICKS_PER_SECOND } from '../core/balance';
import type { UpgradeKind } from '../core/types';

/** Every player-facing string, in one place so the game can be translated later. */
export const TEXT = {
  title: 'Blocky Survivors',
  play: 'Play',
  paused: 'Paused',
  resumeHint: 'Press P, Esc, Enter or Space, or tap to resume',
  gameOver: 'Game over',
  timeSurvived: 'Time survived',
  restart: 'Restart',
  levelUp: 'Level up!',
  offerHint: 'Press 1, 2 or 3, or use the arrows and Enter, or tap or click a card',
  levelReached: 'Level reached',
} as const;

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
};

/** Run time as `m:ss`, counting whole seconds of ticks. */
export function formatTime(ticks: number): string {
  const totalSeconds = Math.floor(ticks / TICKS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}
