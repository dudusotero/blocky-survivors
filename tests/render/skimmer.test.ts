import { describe, expect, it } from 'vitest';
import { VISUALS } from '../../src/assets/manifest';
import type { Tile } from '../../src/core/types';
import { interpolate, trackTiles, type TrackedTile } from '../../src/render/visuals';

function tile(x: number, y: number, dx: number, dy: number, age: number): Tile {
  return { x, y, dx, dy, travelled: 0, back: false, age, hit: [], shard: false };
}

describe('Skimmer looks (specs/011-new-weapons-1 FR-002)', () => {
  it('has its own 20 px tile in a color of its own and its icon as art', () => {
    expect(VISUALS['weapon.skimmerTile'].size).toBe(20);
    // Its icon is 32 px pixel art (specs/013-pixel-art FR-005).
    expect(VISUALS['icon.skimmer']).toMatchObject({
      texture: 'icons',
      still: 'icon/skimmer',
      frameSize: 32,
    });
    const others = Object.entries(VISUALS)
      .filter(([key]) => !key.includes('skimmer'))
      .flatMap(([, visual]) => ('color' in visual ? [visual.color] : []));
    expect(others).not.toContain(VISUALS['weapon.skimmerTile'].color);
  });
});

describe('trackTiles: Skimmer tiles drawn between ticks', () => {
  let id = 0;
  const nextId = () => id++;

  it('gives a new tile an id and its own position as the previous one', () => {
    id = 0;
    const tracks = trackTiles([], [tile(0, 0, 1, 0, 0), tile(0, 0, -1, 0, 0)], 10, nextId);
    expect(tracks.map((t) => [t.id, t.x, t.px, t.tick])).toEqual([
      [0, 0, 0, 10],
      [1, 0, 0, 10],
    ]);
  });

  it('keeps a tile’s id across ticks and makes its last position the previous one', () => {
    id = 0;
    const first = trackTiles([], [tile(0, 0, 1, 0, 0)], 10, nextId);
    // Several frames of the same tick change nothing.
    expect(trackTiles(first, [tile(0, 0, 1, 0, 0)], 10, nextId)).toEqual(first);
    const second = trackTiles(first, [tile(7, 0, 1, 0, 1)], 11, nextId);
    expect(second).toEqual<TrackedTile[]>([
      { id: 0, key: first[0]!.key, x: 7, y: 0, px: 0, py: 0, tick: 11 },
    ]);
    expect(interpolate(second[0]!, 0.5)).toEqual({ x: 3.5, y: 0 });
  });

  it('tells apart tiles of different throws and drops the tiles no longer in flight', () => {
    id = 0;
    const one = trackTiles([], [tile(0, 0, 1, 0, 0)], 10, nextId);
    const two = trackTiles(one, [tile(70, 0, 1, 0, 10), tile(5, 5, 1, 0, 0)], 20, nextId);
    expect(two.map((t) => t.id)).toEqual([0, 1]);
    const three = trackTiles(two, [tile(9, 5, 1, 0, 1)], 21, nextId);
    expect(three.map((t) => [t.id, t.px, t.x])).toEqual([[1, 5, 9]]);
  });
});
