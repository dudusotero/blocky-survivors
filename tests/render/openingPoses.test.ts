import { describe, expect, it } from 'vitest';
import { holdPose, poseShot } from '../../src/render/opening/poses';
import { OPENING_LENGTH, shotAt } from '../../src/render/opening/shots';
import { openingLayout } from '../../src/ui/openingLayout';
import { TEXT } from '../../src/ui/text';

describe('held frame of the title screen (specs/028-opening-first FR-003)', () => {
  it.each([
    [1280, 720],
    [390, 844],
    [844, 390],
  ])('shows the name, the prompt and three heroes with no lightning at %d×%d', (width, height) => {
    const pose = holdPose(openingLayout(width, height));
    const [name, prompt] = pose.texts;
    expect(pose.texts).toHaveLength(2);
    expect(name!.text.replaceAll('\n', ' ')).toBe(TEXT.title.toUpperCase());
    expect(prompt!.text).toBe(TEXT.openingPrompt);
    for (const text of pose.texts) {
      expect(text.visible).toBe(true);
      expect(text.alpha).toBeGreaterThanOrEqual(0.9);
      expect(text.scale).toBe(1);
    }
    expect(pose.characters.map((c) => [c.key, c.visible, c.alpha])).toEqual([
      ['hero.dash', true, 1],
      ['hero.brick', true, 1],
      ['hero.orbit', true, 1],
    ]);
    expect(pose.shapes.filter((shape) => shape.alpha > 0)).toEqual([]);
  });

  it("keeps the opening's own logo shot on the prompt to play (specs/032-opening-sound)", () => {
    const time = OPENING_LENGTH - 0.01;
    const pose = poseShot(shotAt(time)!, time, openingLayout(1280, 720));
    expect(pose.texts[1]!.text).toBe('Tap or press a key to play');
  });

  it('draws each prompt at the same place, size and alpha (specs/032-opening-sound FR-007)', () => {
    const layout = openingLayout(1280, 720);
    const pose = holdPose(layout);
    for (const prompt of [TEXT.openingPrompt, TEXT.startPrompt, TEXT.loadingPrompt]) {
      const [name, drawn] = pose.texts;
      expect(holdPose(layout, prompt)).toEqual({
        ...pose,
        texts: [name, { ...drawn, text: prompt }],
      });
    }
  });
});
