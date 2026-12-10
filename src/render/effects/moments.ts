import { EFFECT_STYLE, SHATTER_COLORS, VISUALS } from '../../assets/manifest';
import type { RunState } from '../../core/types';
import { gemVisual } from '../gems';
import type { Detector, EffectsEngine, EffectsFrame } from './engine';
import type { TrailPool } from './particles';

/**
 * The moments every build shares (specs/017-power-glow FR-003, research.md R6): an enemy shatters
 * when it is defeated, gems glow and leave a streak when they fly to a hero, and a level-up raises a
 * beam of light through the hero. Starts are read from the run state against the previous tick;
 * nothing here changes the run.
 */

/** Ticks a shatter's fragments fly and fade. */
export const SHATTER_TICKS = 16;
/** Fragments one defeated enemy breaks into, before the limits; the Slab breaks into more. */
export const SHATTER_FRAGMENTS = { cube: 6, chip: 6, slab: 12, anvil: 16 } as const;
/** Ticks a gem streak lives at most; its trail ends earlier when the gem is collected. */
export const GEM_STREAK_TICKS = 30;
/** Ticks a level-up beam shows. */
export const BEAM_TICKS = 30;
/** Run ticks of one gem glow pulse. */
export const GEM_GLOW_PERIOD = 40;

/** A gem's trail key in the trail pool. */
export function gemTrailSource(id: number): string {
  return `gem:${id}`;
}

// Reused every tick, so detection allocates nothing per enemy or gem.
const enemyIds = new Set<number>();
const gemIds = new Set<number>();

/** `shatter`: an enemy id of the previous tick gone now, at its last position, in its colours. */
export const detectShatter: Detector = (state, memory, start) => {
  enemyIds.clear();
  for (const enemy of state.enemies) enemyIds.add(enemy.id);
  for (const [id, last] of memory.enemies) {
    if (enemyIds.has(id)) continue;
    const big = last.kind === 'slab' || last.kind === 'anvil';
    start({
      kind: 'shatter',
      player: -1,
      x: last.x,
      y: last.y,
      duration: SHATTER_TICKS,
      colors: SHATTER_COLORS[last.kind],
      burst: {
        count: SHATTER_FRAGMENTS[last.kind],
        life: SHATTER_TICKS,
        speed: big ? [2, 4.5] : [1.5, 3.5],
        size: big ? EFFECT_STYLE.shatter.haloSize : EFFECT_STYLE.shatter.size,
        spin: 0.4,
      },
    });
  }
};

/**
 * `gemStreak`: a gem whose target went from −1 to a player id, or a new gem already flying; its
 * trail is sampled every tick while it flies and ends when the gem is gone.
 */
export const detectGemStreaks: Detector = (state, memory, start, trails) => {
  gemIds.clear();
  for (const gem of state.gems) {
    gemIds.add(gem.id);
    if (gem.target < 0) continue;
    const before = memory.gemTargets.get(gem.id);
    // A gem dropped inside a pickup radius is already flying the tick it first appears.
    if (before === undefined || before < 0) {
      start({
        kind: 'gemStreak',
        player: gem.target,
        x: gem.x,
        y: gem.y,
        duration: GEM_STREAK_TICKS,
        colors: [EFFECT_STYLE.gemStreak.core, EFFECT_STYLE.gemStreak.halo],
        trail: true,
        trailSource: gemTrailSource(gem.id),
      });
    }
  }
  endGoneGemTrails(memory.gemTargets, trails);
};

/** Samples each flying gem's trail once per run tick (a new trail gets its first point a tick later). */
export function sampleGemTrails(state: RunState, trails: TrailPool): void {
  if (trails.live === 0) return;
  for (const gem of state.gems) {
    if (gem.target < 0) continue;
    const source = gemTrailSource(gem.id);
    if (trails.has(source)) trails.sample(source, gem.x, gem.y);
  }
}

function endGoneGemTrails(previous: ReadonlyMap<number, number>, trails: TrailPool): void {
  if (trails.live === 0) return;
  for (const [id, target] of previous) {
    if (target >= 0 && !gemIds.has(id)) trails.end(gemTrailSource(id));
  }
}

/**
 * `levelUpBeam`: a player's level rose. While the run holds on an offer the beam waits, and starts
 * on the first tick processed with no offer left (after the choice); an auto-picked Breather level-up
 * holds nothing, so its beam starts at once.
 */
export const detectLevelUps: Detector = (state, memory, start) => {
  for (const player of state.players) {
    const before = memory.levels[player.id];
    if (before === undefined || player.level <= before) continue;
    if (!memory.pendingBeams.includes(player.id)) memory.pendingBeams.push(player.id);
  }
  if (memory.pendingBeams.length === 0) return;
  if (state.players.some((player) => player.offer !== null)) return;
  for (const id of memory.pendingBeams) {
    const player = state.players.find((p) => p.id === id);
    if (player === undefined) continue;
    start({
      kind: 'levelUpBeam',
      player: id,
      x: player.x,
      y: player.y,
      duration: BEAM_TICKS,
      colors: [EFFECT_STYLE.levelUpBeam.core, EFFECT_STYLE.levelUpBeam.halo],
      flash: true,
    });
  }
  memory.pendingBeams.length = 0;
};

/** Registers the shared moments' detectors and the gem trail sampling with the engine. */
export function registerMoments(engine: EffectsEngine): void {
  engine.register(detectShatter);
  engine.register(detectGemStreaks);
  engine.register(detectLevelUps);
  engine.register((state, _memory, _start, trails) => sampleGemTrails(state, trails));
}

/** What the moments draw with: the part of a Phaser Graphics they use, so this module loads in tests. */
export interface Painter {
  fillStyle(color: number, alpha?: number): unknown;
  fillRect(x: number, y: number, width: number, height: number): unknown;
}

/** A position between the previous tick's and this tick's. */
function lerp(from: number, to: number, alpha: number): number {
  return from + (to - from) * alpha;
}

/** Fills a square of side `size` centred on (x, y). */
function square(g: Painter, x: number, y: number, size: number): void {
  g.fillRect(x - size / 2, y - size / 2, size, size);
}

/** Draws a square ring of side `size` and thickness `thick` centred on (x, y). */
function ring(g: Painter, x: number, y: number, size: number, thick: number): void {
  const h = size / 2;
  g.fillRect(x - h, y - h, size, thick);
  g.fillRect(x - h, y + h - thick, size, thick);
  g.fillRect(x - h, y - h + thick, thick, size - 2 * thick);
  g.fillRect(x + h - thick, y - h + thick, thick, size - 2 * thick);
}

/** Glow strength of each gem look: merged gems glow stronger (FR-003). */
const GEM_GLOW = {
  'pickup.xp': { scale: 1, alpha: 0.16 },
  'pickup.xpMedium': { scale: 1.35, alpha: 0.24 },
  'pickup.xpLarge': { scale: 1.7, alpha: 0.26 },
} as const;

/**
 * Draws the moments of one frame: each gem's soft glow pulsing with the run tick and its streak while
 * it flies in `floor`, the level-up beams and rings in `air`. Shatter fragments are particles, drawn
 * with every other particle.
 */
export function drawMoments(
  floor: Painter,
  air: Painter,
  frame: EffectsFrame,
  state: RunState,
): void {
  const at = frame.tick + frame.alpha;
  const glow = EFFECT_STYLE.gemGlow;
  for (const gem of state.gems) {
    const key = gemVisual(gem.value);
    const look = GEM_GLOW[key];
    const x = lerp(gem.px, gem.x, frame.alpha);
    const y = lerp(gem.py, gem.y, frame.alpha);
    // Each gem pulses a little out of step with its neighbours.
    const wave = 0.5 + 0.5 * Math.sin(((at + gem.id * 7) / GEM_GLOW_PERIOD) * 2 * Math.PI);
    const color = VISUALS[key].color;
    floor.fillStyle(color, look.alpha * (0.6 + 0.4 * wave));
    square(floor, x, y, glow.haloSize * look.scale);
    floor.fillStyle(color, look.alpha * 1.4 * (0.6 + 0.4 * wave));
    square(floor, x, y, glow.size * look.scale * 1.6);
    if (gem.target < 0 || frame.trails.live === 0) continue;
    const trail = frame.trails.get(gemTrailSource(gem.id));
    if (trail === undefined) continue;
    const points = trail.points;
    const streak = EFFECT_STYLE.gemStreak;
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!;
      const fade = (i + 1) / (points.length + 1);
      floor.fillStyle(streak.halo, 0.35 * fade);
      square(floor, p.x, p.y, streak.haloSize * fade);
      floor.fillStyle(streak.core, 0.6 * fade);
      square(floor, p.x, p.y, streak.size * (0.5 + fade));
    }
  }

  for (const effect of frame.effects) {
    if (effect.kind !== 'levelUpBeam') continue;
    const player = state.players.find((p) => p.id === effect.player);
    if (player === undefined) continue;
    const x = lerp(player.px, player.x, frame.alpha);
    const y = lerp(player.py, player.y, frame.alpha);
    const t = Math.min(1, Math.max(0, (at - effect.startTick) / effect.duration));
    const style = EFFECT_STYLE.levelUpBeam;
    const fade = 1 - t;
    // The beam rises fast and thins as it fades; the ring spreads from the hero's feet.
    const width = style.size * (0.4 + 0.6 * fade);
    const height = style.haloSize * 1.5 * Math.min(1, t * 6);
    air.fillStyle(style.halo, 0.35 * fade);
    air.fillRect(x - width, y - height, width * 2, height + width / 2);
    air.fillStyle(style.core, 0.7 * fade);
    air.fillRect(x - width / 4, y - height, width / 2, height + width / 4);
    const size = style.size * (1 + 5 * t);
    air.fillStyle(style.halo, 0.6 * fade);
    ring(air, x, y, size, Math.max(2, style.size / 6));
  }
}
