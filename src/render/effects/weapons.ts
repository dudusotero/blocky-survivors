import { EFFECT_STYLE, GRID_CELL_SIZE } from '../../assets/manifest';
import { BOLT_HALF, BOLT_RANGE, BOLT_SPEED, STAMPER_FALL_TICKS } from '../../core/balance';
import { ENEMY_STATS } from '../../core/enemies';
import { emberstepTicks, pulseHalf, pulseTicks, stamperHalf, weaponSlot } from '../../core/stats';
import type { HopwireStrike, RunState } from '../../core/types';
import {
  HOPWIRE_LINK_TICKS,
  type Link,
  SWATH_BAR_TICKS,
  type SwathBar,
  TAGALONG_TRACER_TICKS,
} from '../visuals';
import { type ArcPoint, jaggedArc } from './arcs';
import type { Detector, EffectsFrame, EffectStart, EngineMemory } from './engine';
import { tickHash } from './random';

/**
 * Weapon effects (specs/017-power-glow FR-002, research.md R6, R12, R13): what starts them, read from
 * the run state after each tick, and how they are drawn as additive blocky shapes. View-only: it reads
 * the run state and never changes it.
 */

/** Ticks each started weapon effect lives. */
export const MUZZLE_TICKS = 4;
export const SPARK_TICKS = 10;
export const PULSE_WAVE_TICKS = 8;
export const PULSE_GRID_TICKS = 6;
export const STAMPER_DUST_TICKS = 14;
export const EMBER_FLARE_TICKS = 8;
/** Radians a Skimmer tile turns per run tick of its flight. */
export const SKIMMER_SPIN = 0.35;
/** Most sparks one Swath swipe or Hopwire strike starts at its hits. */
export const MAX_HIT_SPARKS = 8;

/**
 * What the effects draw with: the subset of Phaser's `Graphics` the effects use, so this module never
 * loads Phaser and its drawing stays testable.
 */
export interface Painter {
  fillStyle(color: number, alpha?: number): unknown;
  fillRect(x: number, y: number, width: number, height: number): unknown;
  fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number): unknown;
  lineStyle(width: number, color: number, alpha?: number): unknown;
  lineBetween(x1: number, y1: number, x2: number, y2: number): unknown;
  strokeRect(x: number, y: number, width: number, height: number): unknown;
}

// ---------------------------------------------------------------------------------------------
// Starts
// ---------------------------------------------------------------------------------------------

/**
 * Whether a Pulse of `interval` ticks pulsed in the tick that brought the run to `tick`: its timer
 * was just reset to the interval (never before the run's first pulse). The `pulse` event is shared
 * with Emberstep's burns, so the timer is read instead (research.md R6).
 */
export function pulseFired(timer: number, interval: number, tick: number): boolean {
  return tick >= interval && timer === interval;
}

/**
 * Side of a Stamper shadow `landsIn` ticks (fractional between ticks) before its block lands on an
 * impact square of side `impactSide`: a quarter of that side when dropped, growing evenly to the
 * impact side as it lands (research.md R13).
 */
export function stamperShadowSide(landsIn: number, impactSide: number): number {
  const left = Math.min(Math.max(landsIn, 0), STAMPER_FALL_TICKS) / STAMPER_FALL_TICKS;
  return impactSide * (1 - 0.75 * left);
}

/** The memory key a detector uses to see each run tick once (a decision step repeats the tick). */
const SEEN_KEY = 'weapons';

const style = EFFECT_STYLE;

function sparks(
  kind: 'boltSparks' | 'hopwireArc' | 'tagalongTracer' | 'sparks',
  player: number,
  x: number,
  y: number,
  colors: readonly number[],
  count: number,
  size: number,
  extra: Partial<EffectStart> = {},
): EffectStart {
  return {
    kind,
    player,
    x,
    y,
    duration: SPARK_TICKS,
    colors,
    burst: { count, life: SPARK_TICKS, speed: [1, 3], size, spin: 0.4 },
    ...extra,
  };
}

/** Where an enemy of the previous tick or this one stands: now if alive, else where it was. */
function enemyAt(
  state: RunState,
  memory: EngineMemory,
  id: number,
): { x: number; y: number } | undefined {
  for (const enemy of state.enemies) if (enemy.id === id) return enemy;
  return memory.enemies.get(id);
}

/**
 * Bolts: the muzzle flash on new shots, sparks on Bolts gone next to a hit enemy and on rivets that
 * hit and fly on.
 */
function detectBolts(state: RunState, memory: EngineMemory, start: (s: EffectStart) => void): void {
  let fired = 0;
  for (const bolt of state.bolts) {
    if (memory.bolts.has(bolt.id) || (fired >> bolt.owner) & 1) continue;
    fired |= 1 << bolt.owner;
    const owner = state.players[bolt.owner];
    if (owner === undefined) continue;
    start({
      kind: 'boltMuzzle',
      player: owner.id,
      x: owner.x,
      y: owner.y,
      duration: MUZZLE_TICKS,
      colors: [style.boltMuzzle.core, style.boltMuzzle.halo],
      flash: true,
      // The muzzle flash is all flash: none starts under Reduce effects (FR-005).
      reducible: true,
    });
  }
  // A Rivetstorm rivet flies on after a hit: sparks where its hit list grew (specs/018-fusions
  // FR-005, so the rivets keep Bolt's sparks).
  for (const bolt of state.bolts) {
    const last = memory.bolts.get(bolt.id);
    if (last === undefined || bolt.hit.length <= last.hits) continue;
    start(
      sparks(
        'boltSparks',
        bolt.owner,
        bolt.x,
        bolt.y,
        [style.boltSparks.core, style.boltSparks.halo],
        6,
        style.boltSparks.size,
      ),
    );
  }
  for (const [id, last] of memory.bolts) {
    if (state.bolts.some((b) => b.id === id)) continue;
    // A Bolt that reached its range ends quietly.
    if (last.travelled + BOLT_SPEED >= BOLT_RANGE) continue;
    const hit = state.events.some(
      (e) => (e.kind === 'hit' || e.kind === 'defeat') && e.player === last.owner,
    );
    if (!hit || !nearEnemy(state, memory, last.x, last.y)) continue;
    start(
      sparks(
        'boltSparks',
        last.owner,
        last.x,
        last.y,
        [style.boltSparks.core, style.boltSparks.halo],
        6,
        style.boltSparks.size,
      ),
    );
  }
}

/** Whether an enemy (alive now or gone this tick) is within a Bolt's step of (x, y). */
function nearEnemy(state: RunState, memory: EngineMemory, x: number, y: number): boolean {
  const near = (ex: number, ey: number, half: number): boolean =>
    Math.max(Math.abs(ex - x), Math.abs(ey - y)) <= half + 2 * BOLT_HALF + BOLT_SPEED + 2;
  for (const enemy of state.enemies) {
    if (near(enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)) return true;
  }
  for (const enemy of memory.enemies.values()) {
    if (near(enemy.x, enemy.y, ENEMY_STATS[enemy.kind].half)) return true;
  }
  return false;
}

/**
 * The weapon effects that start in the tick just run (research.md R6). Registered with the effects
 * engine; a decision step (a choice, which does not advance the run) starts nothing.
 */
export const detectWeaponEffects: Detector = (state, memory, start) => {
  if (memory.lastTicks.get(SEEN_KEY) === state.tick) return;
  memory.lastTicks.set(SEEN_KEY, state.tick);
  const tick = state.tick;
  detectBolts(state, memory, start);

  // Stamper: the blocks that were one tick from landing have landed; one shake per tick.
  let shook = false;
  for (const landing of memory.landing) {
    const player = state.players[landing.player];
    if (player === undefined) continue;
    start({
      kind: 'stamperImpact',
      player: player.id,
      x: landing.x,
      y: landing.y,
      duration: STAMPER_DUST_TICKS,
      colors: [style.stamperImpact.core, style.stamperImpact.halo],
      burst: { count: 6, life: 12, speed: [0.8, 2], size: style.stamperImpact.size, spin: 0.2 },
      flash: true,
      shake: !shook,
    });
    shook = true;
  }
  memory.landing.length = 0;

  for (const player of state.players) {
    if (player.health <= 0) continue;
    const id = player.id;
    const pulse = weaponSlot(player, 'pulse');
    if (pulse !== undefined && pulseFired(pulse.timer, pulseTicks(player, pulse), tick)) {
      const at = { player: id, x: player.x, y: player.y };
      start({
        ...at,
        kind: 'pulseWave',
        duration: PULSE_WAVE_TICKS,
        colors: [style.pulseWave.core, style.pulseWave.halo],
      });
      // The grid light-up carries Pulse's warm flash; both are off under Reduce effects (R9).
      start({
        ...at,
        kind: 'pulseGrid',
        duration: PULSE_GRID_TICKS,
        colors: [style.pulseGrid.core, style.pulseFlash.halo],
        flash: true,
        reducible: true,
      });
    }

    const hopwire = weaponSlot(player, 'hopwire');
    const strike = hopwire?.strike;
    if (strike != null && strike.tick + 1 === tick && strike.points.length > 1) {
      const arc = hopwire!.item === 'forkwire' ? style.forkwireArc : style.hopwireArc;
      const colors = [arc.core, arc.halo];
      strike.points.slice(1, 1 + MAX_HIT_SPARKS).forEach((point, k) => {
        const last = strike.points[strike.points.length - 1]!;
        start(
          k === 0
            ? sparks('hopwireArc', id, point.x, point.y, colors, 5, style.hopwireArc.size + 1, {
                toX: last.x,
                toY: last.y,
                duration: HOPWIRE_LINK_TICKS,
              })
            : sparks('sparks', id, point.x, point.y, colors, 3, style.hopwireArc.size + 1),
        );
      });
    }

    const stamper = weaponSlot(player, 'stamper');
    if (stamper !== undefined) {
      for (const block of stamper.blocks) {
        if (block.landsIn === 1) memory.landing.push({ player: id, x: block.x, y: block.y });
      }
    }

    const swath = weaponSlot(player, 'swath');
    const swipe = swath?.swipe;
    if (swipe != null && swipe.tick + 1 === tick) {
      const sweep = swath!.item === 'crosscut' ? style.crosscutSweep : style.swathSweep;
      const colors = [sweep.core, sweep.halo];
      start({
        kind: 'swathSweep',
        player: id,
        x: player.x,
        y: player.y,
        duration: SWATH_BAR_TICKS,
        colors,
      });
      for (const enemyId of swipe.hits.slice(0, MAX_HIT_SPARKS)) {
        const enemy = enemyAt(state, memory, enemyId);
        if (enemy !== undefined) start(sparks('sparks', id, enemy.x, enemy.y, colors, 3, 4));
      }
    }

    const emberstep = weaponSlot(player, 'emberstep');
    const newest = emberstep?.embers[emberstep.embers.length - 1];
    if (emberstep !== undefined && newest !== undefined) {
      if (emberstep.timer === emberstepTicks(player, emberstep)) {
        const flare = emberstep.item === 'cinderpath' ? style.cinderFlare : style.emberFlare;
        start({
          kind: 'emberFlare',
          player: id,
          x: newest.x,
          y: newest.y,
          duration: EMBER_FLARE_TICKS,
          colors: [flare.core, flare.halo],
          burst: { count: 4, life: 16, speed: [0.3, 1], size: flare.size, spin: 0.2 },
          flash: true,
          // The flare is all flash: none starts under Reduce effects (FR-005); the tiles still glow.
          reducible: true,
        });
      }
    }

    const tagalong = weaponSlot(player, 'tagalong');
    const volley = tagalong?.volley;
    if (volley != null && volley.tick + 1 === tick) {
      const tracer = tagalong!.item === 'entourage' ? style.entourageTracer : style.tagalongTracer;
      const colors = [tracer.core, tracer.halo];
      for (const shot of volley.shots) {
        start({
          ...sparks('tagalongTracer', id, shot.target.x, shot.target.y, colors, 4, 3),
          duration: TAGALONG_TRACER_TICKS,
        });
      }
    }
  }
};

// ---------------------------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------------------------

/** A glowing square: two additive halos at falling alpha and, when `core` > 0, a solid core. */
export function glowSquare(
  p: Painter,
  x: number,
  y: number,
  core: number,
  halo: number,
  coreColor: number,
  haloColor: number,
  alpha: number,
): void {
  if (alpha <= 0) return;
  // One halo only: on a phone every extra layer is paid in fill rate (research.md R10).
  p.fillStyle(haloColor, 0.28 * alpha);
  p.fillRect(x - halo / 2, y - halo / 2, halo, halo);
  if (core > 0) {
    p.fillStyle(coreColor, 0.85 * alpha);
    p.fillRect(x - core / 2, y - core / 2, core, core);
  }
}

/** A glowing straight line: a wide faint halo and a thin bright core. */
export function glowLine(
  p: Painter,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  coreColor: number,
  haloColor: number,
  alpha: number,
): void {
  if (alpha <= 0) return;
  p.lineStyle(width * 3, haloColor, 0.22 * alpha);
  p.lineBetween(x1, y1, x2, y2);
  p.lineStyle(width, coreColor, 0.9 * alpha);
  p.lineBetween(x1, y1, x2, y2);
}

/** A filled bar from (x1, y1) to (x2, y2), `width` across, as two triangles. */
function fillBar(p: Painter, x1: number, y1: number, x2: number, y2: number, width: number): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length <= 0) return;
  const nx = (-dy / length) * (width / 2);
  const ny = (dx / length) * (width / 2);
  p.fillTriangle(x1 + nx, y1 + ny, x2 + nx, y2 + ny, x2 - nx, y2 - ny);
  p.fillTriangle(x1 + nx, y1 + ny, x2 - nx, y2 - ny, x1 - nx, y1 - ny);
}

/** Bolt: a glowing white-cyan dart and, with `trail`, a short fading trail behind it. */
export function paintBolt(
  air: Painter,
  x: number,
  y: number,
  dx: number,
  dy: number,
  travelled: number,
  trail: boolean,
): void {
  const s = style.boltSparks;
  glowSquare(air, x, y, 0, s.haloSize + 6, s.core, s.halo, 0.9);
  if (!trail) return;
  const length = Math.min(travelled, BOLT_SPEED * 3);
  const mx = x - dx * length * 0.5;
  const my = y - dy * length * 0.5;
  glowLine(air, x, y, mx, my, 3, s.core, s.halo, 0.55);
  glowLine(air, mx, my, x - dx * length, y - dy * length, 2, s.halo, s.halo, 0.25);
}

/** Pulse between pulses: the area's edge glows faintly. */
export function paintPulseEdge(floor: Painter, x: number, y: number, half: number): void {
  const s = style.pulseWave;
  floor.lineStyle(s.haloSize / 2, s.halo, 0.05);
  floor.strokeRect(x - half, y - half, 2 * half, 2 * half);
  floor.lineStyle(2, s.halo, 0.22);
  floor.strokeRect(x - half, y - half, 2 * half, 2 * half);
}

/** Pulse's shockwave `age` ticks into it: a square ring running from the hero to the area's edge. */
export function paintPulseWave(
  floor: Painter,
  x: number,
  y: number,
  half: number,
  age: number,
): void {
  const t = Math.min(1, Math.max(0, age / PULSE_WAVE_TICKS));
  const eased = 1 - (1 - t) * (1 - t);
  const h = half * (0.15 + 0.85 * eased);
  const a = 1 - t;
  const s = style.pulseWave;
  floor.lineStyle(s.haloSize, s.halo, 0.18 * a);
  floor.strokeRect(x - h, y - h, 2 * h, 2 * h);
  floor.lineStyle(s.size, s.core, 0.85 * a);
  floor.strokeRect(x - h, y - h, 2 * h, 2 * h);
}

/** Pulse's grid light-up `age` ticks into it: the floor grid's lines inside the area, fading. */
export function paintPulseGrid(
  floor: Painter,
  x: number,
  y: number,
  half: number,
  age: number,
): void {
  const a = 1 - Math.min(1, Math.max(0, age / PULSE_GRID_TICKS));
  if (a <= 0) return;
  const s = style.pulseGrid;
  const left = x - half;
  const right = x + half;
  const top = y - half;
  const bottom = y + half;
  floor.lineStyle(s.haloSize, s.halo, 0.12 * a);
  for (
    let gx = Math.ceil(left / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    gx <= right;
    gx += GRID_CELL_SIZE
  ) {
    floor.lineBetween(gx, top, gx, bottom);
  }
  for (
    let gy = Math.ceil(top / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    gy <= bottom;
    gy += GRID_CELL_SIZE
  ) {
    floor.lineBetween(left, gy, right, gy);
  }
  floor.lineStyle(s.size, s.core, 0.6 * a);
  for (
    let gx = Math.ceil(left / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    gx <= right;
    gx += GRID_CELL_SIZE
  ) {
    floor.lineBetween(gx, top, gx, bottom);
  }
  for (
    let gy = Math.ceil(top / GRID_CELL_SIZE) * GRID_CELL_SIZE;
    gy <= bottom;
    gy += GRID_CELL_SIZE
  ) {
    floor.lineBetween(left, gy, right, gy);
  }
}

/** Satellites per trail: how many afterimages one leaves, and how far back each is, in ticks. */
const SATELLITE_TRAIL = 3;
const SATELLITE_TRAIL_STEP = 1.5;

/**
 * A Satellite at (x, y) circling its hero at (hx, hy) at `turn` radians per tick: a gold additive
 * halo and, with `trail`, short afterimages where it was.
 */
export function paintSatellite(
  air: Painter,
  x: number,
  y: number,
  hx: number,
  hy: number,
  turn: number,
  side: number,
  trail: boolean,
): void {
  const s = style.satelliteGlow;
  if (trail) {
    const ox = x - hx;
    const oy = y - hy;
    for (let k = SATELLITE_TRAIL; k >= 1; k--) {
      const angle = turn * SATELLITE_TRAIL_STEP * k;
      const c = Math.cos(angle);
      const sn = Math.sin(angle);
      const tx = hx + ox * c + oy * sn;
      const ty = hy - ox * sn + oy * c;
      const size = side * (1 - 0.2 * k);
      air.fillStyle(s.halo, 0.3 * (1 - k / (SATELLITE_TRAIL + 1)));
      air.fillRect(tx - size / 2, ty - size / 2, size, size);
    }
  }
  glowSquare(air, x, y, 0, s.haloSize, s.core, s.halo, 0.8);
}

const arcBuffer: ArcPoint[] = [];
const arcFrom: ArcPoint = { x: 0, y: 0 };
const arcTo: ArcPoint = { x: 0, y: 0 };
/**
 * Hopwire: the jagged arcs of `strike` at run tick `tick`, flickering as they fade; Forkwire's
 * (`fused`) in its violet, each from the point its spark came from. Returns the links painted (0
 * outside the links' ticks), for `drawn().weaponKeys`.
 */
export function paintHopwire(
  air: Painter,
  strike: HopwireStrike,
  tick: number,
  fused = false,
): number {
  const age = tick - strike.tick;
  if (age < 1 || age > HOPWIRE_LINK_TICKS) return 0;
  // Forkwire's arcs are violet and fork: each link runs from the point its spark came from.
  const s = fused ? style.forkwireArc : style.hopwireArc;
  const fade = 1 - (age - 1) / HOPWIRE_LINK_TICKS;
  for (let i = 1; i < strike.points.length; i++) {
    const from = strike.points[strike.from[i - 1] ?? i - 1]!;
    const to = strike.points[i]!;
    arcFrom.x = from.x;
    arcFrom.y = from.y;
    arcTo.x = to.x;
    arcTo.y = to.y;
    const points = jaggedArc(arcFrom, arcTo, tick, i, arcBuffer);
    // Forkwire flickers less deep, so its forks stay clearly visible (slice 2 Web QA).
    const a =
      fade *
      (fused ? 0.85 + 0.15 * tickHash(tick, 500 + i) : 0.55 + 0.45 * tickHash(tick, 500 + i));
    for (let k = 1; k < points.length; k++) {
      const p0 = points[k - 1]!;
      const p1 = points[k]!;
      glowLine(air, p0.x, p0.y, p1.x, p1.y, s.size, s.core, s.halo, a);
    }
    glowSquare(air, to.x, to.y, s.size * 2, s.haloSize * 2, s.core, s.halo, a);
  }
  return strike.points.length - 1;
}

/** Stamper's falling shadow: a faint additive halo the size of the shadow. */
export function paintStamperShadow(floor: Painter, x: number, y: number, side: number): void {
  const s = style.stamperImpact;
  floor.fillStyle(s.halo, 0.12);
  floor.fillRect(x - side / 2 - 3, y - side / 2 - 3, side + 6, side + 6);
}

/** Dust squares on Stamper's ring. */
const DUST = 12;

/** Stamper's landing `age` ticks into it: a ring of square dust spreading out of an impact square. */
export function paintStamperDust(
  floor: Painter,
  x: number,
  y: number,
  side: number,
  age: number,
): void {
  const t = Math.min(1, Math.max(0, age / STAMPER_DUST_TICKS));
  const a = 1 - t;
  if (a <= 0) return;
  const s = style.stamperImpact;
  const h = (side / 2) * (0.9 + 0.8 * t);
  floor.fillStyle(s.core, 0.6 * a);
  for (let i = 0; i < DUST; i++) {
    // Around the square's perimeter, starting at its top-left corner.
    const u = (i / DUST) * 4;
    const edge = Math.floor(u);
    const f = u - edge;
    const px = edge === 0 ? -h + 2 * h * f : edge === 1 ? h : edge === 2 ? h - 2 * h * f : -h;
    const py = edge === 0 ? -h : edge === 1 ? -h + 2 * h * f : edge === 2 ? h : h - 2 * h * f;
    const size = s.size * (1 - 0.4 * t);
    floor.fillRect(x + px - size / 2, y + py - size / 2, size, size);
  }
  floor.lineStyle(2, s.halo, 0.35 * a);
  floor.strokeRect(x - h, y - h, 2 * h, 2 * h);
}

/**
 * A Skimmer tile at (x, y) of side `side` moving along the unit (ux, uy): a soft glow and, with
 * `trail`, a short motion trail behind it; Scatterskim's (`fused`) in its teal, and its shards
 * (`shard`) with a white core and a brighter, longer trail so they read on a phone.
 */
export function paintSkimmer(
  air: Painter,
  x: number,
  y: number,
  ux: number,
  uy: number,
  side: number,
  trail: boolean,
  fused = false,
  shard = false,
): void {
  // Scatterskim's tiles and shards glow teal.
  const s = shard ? style.scatterShard : fused ? style.scatterGlow : style.skimmerGlow;
  const trailAlpha = shard ? 0.5 : 0.28;
  if (trail) {
    for (let k = 3; k >= 1; k--) {
      const size = side * (1 - 0.2 * k);
      air.fillStyle(s.halo, trailAlpha * (1 - k / 4));
      air.fillRect(x - ux * 7 * k - size / 2, y - uy * 7 * k - size / 2, size, size);
    }
  }
  glowSquare(
    air,
    x,
    y,
    shard ? side * 0.5 : 0,
    side + (s.haloSize - s.size),
    s.core,
    s.halo,
    shard ? 1 : 0.75,
  );
}

/**
 * Quakeblock's wide square around an impact at (x, y) of half side `half`, `age` ticks into its
 * flash (1 to `ticks`): a faint fill and four glowing cracks from the impact to its corners, so the
 * wide square reads over the floor and the crowd (slice 2 Web QA).
 */
export function paintQuakeCrack(
  floor: Painter,
  x: number,
  y: number,
  half: number,
  age: number,
  ticks: number,
): void {
  const a = 1 - Math.max(0, age - 1) / ticks;
  if (a <= 0) return;
  const s = style.quakeCrack;
  floor.fillStyle(s.halo, 0.14 * a);
  floor.fillRect(x - half, y - half, 2 * half, 2 * half);
  for (const [cx, cy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    // A crack bends once at its middle, off the diagonal, for a broken look.
    const mx = x + cx * half * 0.5 + cy * half * 0.12;
    const my = y + cy * half * 0.5 - cx * half * 0.12;
    glowLine(floor, x, y, mx, my, s.size, s.core, s.halo, a);
    glowLine(floor, mx, my, x + cx * half, y + cy * half, s.size, s.core, s.halo, a);
  }
}

/**
 * Swath's sweep along `bar` held at `holder`, `age` ticks after the swipe (1 to `SWATH_BAR_TICKS`):
 * a bright strip that fades back from its leading edge (the far end) over the bar's ticks.
 */
export function paintSwath(
  air: Painter,
  bar: SwathBar,
  holder: { x: number; y: number },
  age: number,
  fused = false,
): void {
  const left = 1 - Math.max(0, age - 1) / SWATH_BAR_TICKS;
  if (left <= 0) return;
  const ux = Math.cos(bar.rotation);
  const uy = Math.sin(bar.rotation);
  const tipX = holder.x + ux * bar.length * left;
  const tipY = holder.y + uy * bar.length * left;
  // Crosscut's sweep in its crimson.
  const s = fused ? style.crosscutSweep : style.swathSweep;
  air.fillStyle(s.core, 0.55 * left);
  fillBar(air, holder.x, holder.y, tipX, tipY, Math.min(bar.width, s.size));
  glowSquare(air, tipX, tipY, s.size, s.haloSize * 1.5, s.core, s.halo, left);
}

/** Ticks of one Emberstep ember's rise. */
const EMBER_RISE_TICKS = 24;

/** Every how many Emberstep tiles one ember rises (embers are cheap squares, but tiles are many). */
export const EMBER_EVERY = 3;

/**
 * How bright Emberstep's tile `index` is drawn at run tick `tick`, as a factor of its opacity: it
 * flickers with the run tick, so it holds while the run holds. Applied to the tile object itself, so
 * the flicker costs no extra drawing.
 */
export function emberFlicker(tick: number, index: number): number {
  return 0.7 + 0.3 * tickHash(tick, index);
}

/**
 * One ember rising from Emberstep's tile `index` at (x, y), half side `half`, at run tick `tick`
 * (from the run tick, so it holds while the run holds); only every `EMBER_EVERY`th tile has one.
 */
export function paintEmberTile(
  floor: Painter,
  x: number,
  y: number,
  half: number,
  tick: number,
  index: number,
  fused = false,
): void {
  if (index % EMBER_EVERY !== 0) return;
  // Cinderpath's embers are blue-white.
  const s = fused ? style.cinderFlare : style.emberFlare;
  const shifted = tick + index * 5;
  const phase = shifted % EMBER_RISE_TICKS;
  const cycle = Math.floor(shifted / EMBER_RISE_TICKS);
  const ex = x + (tickHash(cycle, index) * 2 - 1) * half * 0.8;
  const ey = y + half * 0.5 - phase * 1.2;
  floor.fillStyle(s.core, 0.9 * (1 - phase / EMBER_RISE_TICKS));
  floor.fillRect(ex - s.size / 2, ey - s.size / 2, s.size, s.size);
}

/** Ticks between two blinks of a Tagalong drone, and how long a blink lasts. */
const DRONE_BLINK_EVERY = 36;
const DRONE_BLINK_TICKS = 6;

/** A Tagalong drone `index` at (x, y): a small light that blinks with the run tick; Entourage's gold. */
export function paintDrone(
  air: Painter,
  x: number,
  y: number,
  tick: number,
  index: number,
  fused = false,
): void {
  const s = fused ? style.entourageTracer : style.tagalongTracer;
  const on = (tick + index * 11) % DRONE_BLINK_EVERY < DRONE_BLINK_TICKS;
  glowSquare(air, x, y, on ? 4 : 0, on ? 22 : 16, s.core, s.halo, on ? 1 : 0.45);
}

/**
 * Tagalong's tracer `link`, `age` ticks after its volley (1 to `TAGALONG_TRACER_TICKS`); Entourage's
 * in gold.
 */
export function paintTracer(air: Painter, link: Link, age: number, fused = false): void {
  const s = fused ? style.entourageTracer : style.tagalongTracer;
  const a = 1 - Math.max(0, age - 1) / TAGALONG_TRACER_TICKS;
  glowLine(air, link.fromX, link.fromY, link.toX, link.toY, s.size / 2, s.core, s.halo, a);
}

/** A drawn hero position by player id, for effects that follow their hero. */
export type HeroAt = (player: number) => { x: number; y: number } | undefined;

/**
 * Draws the started weapon effects' own shapes (their particles are drawn with every particle):
 * the muzzle flash, Pulse's shockwave and grid light-up, Stamper's dust ring and Emberstep's flare.
 */
export function paintWeaponEffects(
  floor: Painter,
  air: Painter,
  frame: EffectsFrame,
  state: RunState,
  heroAt: HeroAt,
): void {
  const at = frame.tick + frame.alpha;
  for (const effect of frame.effects) {
    const age = at - effect.startTick;
    switch (effect.kind) {
      case 'boltMuzzle': {
        const hero = heroAt(effect.player);
        if (hero === undefined) break;
        const s = style.boltMuzzle;
        glowSquare(air, hero.x, hero.y, s.size, s.size * 3, s.core, s.halo, 1 - age / MUZZLE_TICKS);
        break;
      }
      case 'pulseWave':
      case 'pulseGrid': {
        const hero = heroAt(effect.player);
        const player = state.players[effect.player];
        const slot = player === undefined ? undefined : weaponSlot(player, 'pulse');
        if (hero === undefined || player === undefined || slot === undefined) break;
        const half = pulseHalf(player, slot);
        if (effect.kind === 'pulseWave') paintPulseWave(floor, hero.x, hero.y, half, age);
        else paintPulseGrid(floor, hero.x, hero.y, half, age);
        break;
      }
      case 'stamperImpact': {
        const player = state.players[effect.player];
        const slot = player === undefined ? undefined : weaponSlot(player, 'stamper');
        if (player === undefined || slot === undefined) break;
        paintStamperDust(floor, effect.x, effect.y, 2 * stamperHalf(player, slot), age);
        break;
      }
      case 'emberFlare': {
        const s = style.emberFlare;
        const t = Math.min(1, age / EMBER_FLARE_TICKS);
        glowSquare(floor, effect.x, effect.y, 0, 40 + 40 * t, s.core, s.halo, 1 - t);
        break;
      }
      default:
        break;
    }
  }
}
