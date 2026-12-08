import { TICKS_PER_SECOND } from '../core/balance';

/** Every player-facing string, in one place so the game can be translated later. */
export const TEXT = {
  title: 'Blocky Survivors',
  comingSoon: 'Coming soon',
  play: 'Play',
  paused: 'Paused',
  resumeHint: 'Press P, Esc, Enter or Space, or tap to resume',
  gameOver: 'Game over',
  timeSurvived: 'Time survived',
  restart: 'Restart',
} as const;

/** Run time as `m:ss`, counting whole seconds of ticks. */
export function formatTime(ticks: number): string {
  const totalSeconds = Math.floor(ticks / TICKS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}
