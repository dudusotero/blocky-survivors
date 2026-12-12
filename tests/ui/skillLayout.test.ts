import { describe, expect, it } from 'vitest';
import { SKILL_STATS } from '../../src/core/skills';
import { hudParts } from '../../src/ui/bossHudLayout';
import { runChatButton } from '../../src/ui/chatLayout';
import { hudLayout } from '../../src/ui/hudLayout';
import type { ButtonRect } from '../../src/ui/optionsLayout';
import {
  filledPolygons,
  skillButton,
  skillButtonHit,
  skillFill,
  skillIndicator,
} from '../../src/ui/skillLayout';

const SIZES = [
  [1280, 720],
  [390, 844],
  [844, 390],
  [640, 280],
] as const;

function overlaps(a: ButtonRect, b: ButtonRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

describe('hero skill in the HUD (specs/029-hero-skills FR-004, research.md R8)', () => {
  for (const [width, height] of SIZES) {
    it(`keeps the indicator and the button inside ${width}×${height}, clear of the HUD and the chat button`, () => {
      const { icon, hint } = skillIndicator();
      const button = skillButton(width, height);
      expect(icon).toEqual({ x: 264, y: 20, width: 36, height: 36 });
      expect(button).toEqual({ x: width - 96, y: height - 96, width: 72, height: 72 });
      expect(overlaps(icon, hint)).toBe(false);
      for (const part of [icon, hint, button]) {
        expect(part.x >= 0 && part.y >= 0).toBe(true);
        expect(part.x + part.width <= width && part.y + part.height <= height).toBe(true);
        for (const other of [...hudParts(hudLayout(width, height)), runChatButton(width, height)]) {
          expect(overlaps(part, other), JSON.stringify([part, other])).toBe(false);
        }
      }
    });
  }

  it('hits the button as a circle, not its corners', () => {
    const button = skillButton(390, 844);
    expect(skillButtonHit(button, 330, 784)).toBe(true);
    expect(skillButtonHit(button, 294, 784)).toBe(true);
    expect(skillButtonHit(button, 293, 784)).toBe(false);
    expect(skillButtonHit(button, 297, 751)).toBe(false);
  });

  it('fills from empty at a use to full when the recharge is over', () => {
    const { rechargeTicks } = SKILL_STATS.brick;
    const fill = (recharge: number) => skillFill({ hero: 'brick', skill: { effect: 0, recharge } });
    expect(skillFill({ hero: 'brick' })).toBe(1);
    expect(fill(rechargeTicks)).toBe(0);
    expect(fill(rechargeTicks / 4)).toBe(0.75);
    expect(fill(0)).toBe(1);
  });

  it('fills an icon from its lowest point up', () => {
    const low = [
      [0, 0.6],
      [1, 0.6],
      [1, 1],
      [0, 1],
    ] as const;
    const high = [
      [0, 0.2],
      [1, 0.2],
      [1, 0.4],
      [0, 0.4],
    ] as const;
    expect(filledPolygons([low, high], 0)).toEqual([]);
    expect(filledPolygons([low, high], 1)).toEqual([low, high]);
    // A quarter of the icon's 0.8: the lower half of the low block only.
    const [cut, ...others] = filledPolygons([low, high], 0.25);
    expect(others).toEqual([]);
    expect(cut).toHaveLength(4);
    expect(Math.min(...cut!.map(([, y]) => y))).toBeCloseTo(0.8);
    expect(Math.max(...cut!.map(([, y]) => y))).toBe(1);
  });
});
