import {
  DANGER_RED,
  EFFECT_STYLE,
  GLYPH_VIOLET,
  SHATTER_COLORS,
  STREAK_ORANGE,
  VISUALS,
} from '../../assets/manifest';
import { STREAK_DASH_TICKS } from '../../core/balance';
import { isBossKind } from '../../core/enemies';
import type { BossKind, RunState, Warning } from '../../core/types';
import { warningCentre } from '../warningShape';
import { gemVisual } from '../gems';
import type { Detector, Effect, EffectsEngine, EffectsFrame, EngineMemory } from './engine';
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
export const SHATTER_FRAGMENTS = {
  cube: 6,
  chip: 6,
  slab: 12,
  anvil: 16,
  streak: 16,
  glyph: 16,
} as const;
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
    const big = last.kind !== 'cube' && last.kind !== 'chip';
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
 * holds nothing, so its beam starts at once. A revived hero gets the same beam (specs/022-coop-revive-four
 * FR-001, from the step's `revive` event).
 */
export const detectLevelUps: Detector = (state, memory, start) => {
  for (const player of state.players) {
    const before = memory.levels[player.id];
    if (before === undefined || player.level <= before) continue;
    if (!memory.pendingBeams.includes(player.id)) memory.pendingBeams.push(player.id);
  }
  for (const event of state.events) {
    if (event.kind === 'revive' && !memory.pendingBeams.includes(event.player)) {
      memory.pendingBeams.push(event.player);
    }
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

/** Ticks the alert ring around a boss shows when it starts a warning. */
export const WARN_RING_TICKS = 14;
/** Ticks an attack impact's burst flies and fades. */
export const IMPACT_TICKS = 20;
/** Fragments of an attack impact's burst at its first area, before the limits. */
export const IMPACT_FRAGMENTS = 24;
/** Fragments of the burst at each further area of a landing (Runes, a path, a pair). */
export const IMPACT_MORE_FRAGMENTS = 12;
/** Ticks Streak's afterimage trail lives: its dash. */
export const STREAK_DASH_EFFECT_TICKS = STREAK_DASH_TICKS;

/** The burst colour of each boss kind's impact (specs/024-bosses-streak-glyph research.md R13). */
const IMPACT_HALO: Readonly<Record<BossKind, number>> = {
  anvil: DANGER_RED,
  streak: STREAK_ORANGE,
  glyph: GLYPH_VIOLET,
};

/** The trail key of a boss's afterimages in the trail pool. */
export function streakTrailSource(id: number): string {
  return `${STREAK_TRAIL_PREFIX}${id}`;
}
const STREAK_TRAIL_PREFIX = 'streak:';

/**
 * The centres an impact bursts at for one landed area (specs/024-bosses-streak-glyph research.md
 * R13): a circle's centre, a lane's midpoint, each of a path's three segment midpoints.
 */
export function impactCentres(warning: Warning): { x: number; y: number }[] {
  if (warning.shape === 'path' && warning.points !== null) {
    const centres: { x: number; y: number }[] = [];
    for (let i = 1; i < warning.points.length; i++) {
      const a = warning.points[i - 1]!;
      const b = warning.points[i]!;
      centres.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
    return centres;
  }
  return [warningCentre(warning)];
}

/**
 * Boss attacks (specs/019-bosses-anvil research.md R17; specs/024-bosses-streak-glyph R12, R13):
 * `attackWarn` once per move when its warnings appear, a danger-red alert ring spreading from the
 * boss (its eye lights and pose are drawn by the scene); `attackImpact` once per landing when its
 * warnings that landed are gone, with a flash and a camera shake (neither under Reduce effects), its
 * burst at the first area's centre and an `impactBurst` at every other area's centre (four Runes
 * circles, a path's three segments, both areas of a pair), in the boss kind's colour. A path's
 * landing also starts `streakDash`, one trail following Streak's dash in `STREAK_ORANGE`. Warnings
 * removed before they land (their boss defeated) start nothing.
 */
/**
 * The landing boss's kind: its body's, or, when it was defeated in the step it landed, its kind on the
 * previous tick, else the step's `attackImpact` event's boss kind, so the halo stays its own colour.
 */
function landingKind(state: RunState, memory: EngineMemory, id: number): BossKind {
  const kind = state.enemies.find((e) => e.id === id)?.kind ?? memory.enemies.get(id)?.kind;
  if (kind !== undefined && isBossKind(kind)) return kind;
  const event = state.events.find((e) => e.kind === 'attackImpact' && e.enemy !== null);
  return event?.enemy !== undefined && event.enemy !== null && isBossKind(event.enemy)
    ? event.enemy
    : 'anvil';
}

export const detectBossAttacks: Detector = (state, memory, start) => {
  const seen = (
    list: readonly { boss: number; start: number }[],
    w: { boss: number; start: number },
  ) => list.some((o) => o.boss === w.boss && o.start === w.start);
  const firstOf = (list: readonly Warning[], w: Warning, i: number) =>
    list.findIndex((o) => o.boss === w.boss && o.start === w.start) === i;
  state.warnings.forEach((warning, i) => {
    if (seen(memory.warnings, warning) || !firstOf(state.warnings, warning, i)) return;
    const boss = state.enemies.find((e) => e.id === warning.boss);
    const style = EFFECT_STYLE.attackWarn;
    start({
      kind: 'attackWarn',
      player: -1,
      x: boss?.x ?? warning.x,
      y: boss?.y ?? warning.y,
      duration: WARN_RING_TICKS,
      colors: [style.core, style.halo],
    });
  });
  memory.warnings.forEach((warning, i) => {
    if (warning.land >= state.tick || seen(state.warnings, warning)) return;
    if (!firstOf(memory.warnings, warning, i)) return;
    const landing = memory.warnings.filter(
      (w) => w.boss === warning.boss && w.start === warning.start,
    );
    const body = state.enemies.find((e) => e.id === warning.boss);
    const kind = landingKind(state, memory, warning.boss);
    const style = EFFECT_STYLE.attackImpact;
    const colors = [style.core, IMPACT_HALO[kind]];
    const centres = landing.flatMap(impactCentres);
    centres.forEach((centre, n) => {
      start({
        kind: n === 0 ? 'attackImpact' : 'impactBurst',
        player: -1,
        x: centre.x,
        y: centre.y,
        duration: IMPACT_TICKS,
        colors,
        burst: {
          count: n === 0 ? IMPACT_FRAGMENTS : IMPACT_MORE_FRAGMENTS,
          life: IMPACT_TICKS,
          speed: [2, 5],
          size: style.size,
          spin: 0.4,
        },
        flash: n === 0,
        shake: n === 0,
      });
    });
    if (body !== undefined && landing.some((w) => w.shape === 'path')) {
      start({
        kind: 'streakDash',
        player: -1,
        x: body.x,
        y: body.y,
        duration: STREAK_DASH_EFFECT_TICKS,
        colors: [STREAK_ORANGE],
        trail: true,
        trailSource: streakTrailSource(body.id),
      });
    }
  });
};

/**
 * Samples each dashing Streak's afterimage trail once per run tick, and ends it once the dash is over
 * or Streak is gone.
 */
export function sampleStreakTrails(state: RunState, trails: TrailPool): void {
  if (trails.live === 0) return;
  for (const source of trails.sources()) {
    if (!source.startsWith(STREAK_TRAIL_PREFIX)) continue;
    const id = Number(source.slice(STREAK_TRAIL_PREFIX.length));
    const boss = state.bosses.find((b) => b.id === id);
    const body = state.enemies.find((e) => e.id === id);
    if (boss === undefined || body === undefined || boss.dash === null) trails.end(source);
    else trails.sample(source, body.x, body.y);
  }
}

/** Registers the shared moments' detectors and the gem trail sampling with the engine. */
export function registerMoments(engine: EffectsEngine): void {
  engine.register(detectShatter);
  engine.register(detectBossAttacks);
  engine.register(detectGemStreaks);
  engine.register(detectLevelUps);
  engine.register((state, _memory, _start, trails) => sampleGemTrails(state, trails));
  engine.register((state, _memory, _start, trails) => sampleStreakTrails(state, trails));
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
 * it flies in `floor`, Streak's dash trail, the level-up beams and rings in `air`. Shatter fragments are particles, drawn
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

  drawStreakTrails(air, frame, state);
  for (const effect of frame.effects) {
    if (
      effect.kind === 'attackWarn' ||
      effect.kind === 'attackImpact' ||
      effect.kind === 'impactBurst'
    ) {
      drawAttackRing(air, effect, at);
      continue;
    }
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

/** Body widths in world units the attack rings start from and spread to. */
const ATTACK_RING = {
  attackWarn: { from: 64, to: 150, thick: 4 },
  attackImpact: { from: 40, to: 180, thick: 6 },
  impactBurst: { from: 30, to: 120, thick: 4 },
} as const;

/** Streak's afterimage trails: orange squares fading toward their oldest point. */
function drawStreakTrails(g: Painter, frame: EffectsFrame, state: RunState): void {
  if (frame.trails.live === 0) return;
  const look = EFFECT_STYLE.gemStreak;
  for (const boss of state.bosses) {
    const trail = frame.trails.get(streakTrailSource(boss.id));
    if (trail === undefined) continue;
    const points = trail.points;
    for (let i = 0; i < points.length; i++) {
      const p = points[i]!;
      const fade = (i + 1) / (points.length + 1);
      g.fillStyle(STREAK_ORANGE, 0.3 * fade);
      square(g, p.x, p.y, look.haloSize * 2 * fade);
      g.fillStyle(STREAK_ORANGE, 0.55 * fade);
      square(g, p.x, p.y, look.size * 2 * (0.5 + fade));
    }
  }
}

/** A danger-red square ring spreading and fading over the effect's life. */
function drawAttackRing(g: Painter, effect: Effect, at: number): void {
  if (
    effect.kind !== 'attackWarn' &&
    effect.kind !== 'attackImpact' &&
    effect.kind !== 'impactBurst'
  ) {
    return;
  }
  const t = Math.min(1, Math.max(0, (at - effect.startTick) / effect.duration));
  const look = ATTACK_RING[effect.kind];
  const fade = 1 - t;
  const size = look.from + (look.to - look.from) * t;
  g.fillStyle(effect.colors[1] ?? effect.colors[0] ?? 0xffffff, 0.7 * fade);
  ring(g, effect.x, effect.y, size, look.thick);
  g.fillStyle(effect.colors[0] ?? 0xffffff, 0.5 * fade);
  ring(g, effect.x, effect.y, size - look.thick, Math.max(1, look.thick / 2));
}
