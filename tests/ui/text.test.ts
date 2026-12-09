import { describe, expect, it } from 'vitest';
import { HERO_KINDS } from '../../src/core/heroes';
import { UPGRADE_KINDS } from '../../src/core/upgrades';
import {
  formatTime,
  HERO_TEXT,
  levelShort,
  TEXT,
  UPGRADE_TEXT,
  upgradeLevel,
} from '../../src/ui/text';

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

  it('names every hero with its weapon and passive lines', () => {
    for (const hero of HERO_KINDS) {
      expect(HERO_TEXT[hero].name.length).toBeGreaterThan(0);
      expect(HERO_TEXT[hero].weapon.length).toBeGreaterThan(0);
      expect(HERO_TEXT[hero].passive.length).toBeGreaterThan(0);
    }
    expect(TEXT.selectHint.length).toBeGreaterThan(0);
    expect(TEXT.changeHero.length).toBeGreaterThan(0);
  });

  it('describes Brick’s Pulse as an area and Heavy Pulse without a damage number (US1)', () => {
    expect(HERO_TEXT.brick.weapon).toBe('Pulse: an area that hurts every enemy around you');
    expect(UPGRADE_TEXT.pulseDamage.description).toBe('Pulse hits harder.');
    expect(UPGRADE_TEXT.pulseDamage.description).not.toMatch(/\d/);
  });

  it('labels every row of the results screen', () => {
    for (const label of [
      TEXT.gameOver,
      TEXT.hero,
      TEXT.timeSurvived,
      TEXT.levelReached,
      TEXT.enemiesDefeated,
      TEXT.bestTime,
      TEXT.newBest,
    ]) {
      expect(label.length).toBeGreaterThan(0);
    }
  });

  it('labels the Options screen and names its keys in the hints', () => {
    for (const label of [
      TEXT.options,
      TEXT.volume,
      TEXT.mute,
      TEXT.back,
      TEXT.soundOn,
      TEXT.soundOff,
      TEXT.on,
      TEXT.off,
      TEXT.optionsHint,
    ]) {
      expect(label.length).toBeGreaterThan(0);
    }
    expect(TEXT.resumeHint).toContain('O options');
    expect(TEXT.resumeHint).toContain('M mute');
    expect(TEXT.selectHint).toContain('O options');
  });

  it('formats levels', () => {
    expect(levelShort(3)).toBe('Lv 3');
    expect(upgradeLevel(2)).toBe('Level 2');
  });
});
