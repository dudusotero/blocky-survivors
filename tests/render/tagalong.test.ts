import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import { TAGALONG_TRACER_TICKS, tagalongTracers } from '../../src/render/visuals';

const SUMMARY = {
  drones: [
    { x: 0, y: -40 },
    { x: 0, y: 40 },
  ],
  lastVolley: {
    tick: 100,
    shots: [
      { drone: 0, target: { x: 50, y: -120 } },
      { drone: 1, target: { x: -30, y: 90 } },
    ],
  },
};

describe('Tagalong tracers (specs/012-new-weapons-2 FR-002)', () => {
  it('draws a line from each shot’s drone to its target’s centre for 8 ticks after the volley', () => {
    expect(TAGALONG_TRACER_TICKS).toBe(8);
    expect(tagalongTracers(SUMMARY, 101)).toEqual([
      { fromX: 0, fromY: -40, toX: 50, toY: -120 },
      { fromX: 0, fromY: 40, toX: -30, toY: 90 },
    ]);
    expect(tagalongTracers(SUMMARY, 108)).toHaveLength(2);
    expect(tagalongTracers(SUMMARY, 100)).toEqual([]);
    expect(tagalongTracers(SUMMARY, 109)).toEqual([]);
    expect(tagalongTracers({ ...SUMMARY, lastVolley: null }, 101)).toEqual([]);
  });

  it('starts each tracer at the drone’s current spot', () => {
    const moved = {
      ...SUMMARY,
      drones: [
        { x: 10, y: -30 },
        { x: 10, y: 50 },
      ],
    };
    expect(tagalongTracers(moved, 104)[0]).toEqual({ fromX: 10, fromY: -30, toX: 50, toY: -120 });
  });

  it('has its own visual keys, at least 3 px, in colors of their own', () => {
    expect(VISUALS['weapon.tagalongDrone'].size).toBe(12);
    expect(VISUALS['weapon.tagalongTracer'].size).toBeGreaterThanOrEqual(3);
    // Its icon is 32 px pixel art (specs/013-pixel-art FR-005).
    expect(VISUALS['icon.tagalong']).toMatchObject({
      texture: 'icons',
      still: 'icon/tagalong',
      frameSize: 32,
    });
    const others = Object.entries(VISUALS)
      .filter(([key]) => !key.includes('tagalong'))
      .flatMap(([, visual]) => ('color' in visual ? [visual.color] : []));
    expect(others).not.toContain(VISUALS['weapon.tagalongDrone'].color);
    expect(others).not.toContain(VISUALS['weapon.tagalongTracer'].color);
  });
});
