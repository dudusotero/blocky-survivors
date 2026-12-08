import { describe, expect, it } from 'vitest';
import { UPGRADE_KINDS } from '../../src/core/upgrades';
import { formatTime, levelShort, UPGRADE_TEXT, upgradeLevel } from '../../src/ui/text';

describe('formatTime', () => {
  it('shows whole minutes and two-digit seconds of run ticks', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(59)).toBe('0:00');
    expect(formatTime(60)).toBe('0:01');
    expect(formatTime(60 * 59 + 59)).toBe('0:59');
    expect(formatTime(60 * 60)).toBe('1:00');
    expect(formatTime(60 * 185)).toBe('3:05');
  });
});

describe('upgrade and level text', () => {
  it('names and describes every upgrade kind', () => {
    for (const kind of UPGRADE_KINDS) {
      expect(UPGRADE_TEXT[kind].name.length).toBeGreaterThan(0);
      expect(UPGRADE_TEXT[kind].description.length).toBeGreaterThan(0);
    }
  });

  it('formats levels', () => {
    expect(levelShort(3)).toBe('Lv 3');
    expect(upgradeLevel(2)).toBe('Level 2');
  });
});
