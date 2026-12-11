import { PARTICLE_CAP, TRAIL_CAP } from './budget';
import type { ViewRandom } from './random';

/**
 * One square particle (specs/017-power-glow data-model.md): where it is, how it turns and fades are
 * pure functions of its age in run ticks plus the frame fraction, so it holds while the run holds and
 * advances exactly with `step(ticks)` (research.md R3).
 */
export interface Particle {
  active: boolean;
  startTick: number;
  /** Ticks it lives, > 0. */
  life: number;
  x: number;
  y: number;
  /** World units per tick at its start; it slows to rest at the end of its life. */
  vx: number;
  vy: number;
  /** Radians per tick. */
  spin: number;
  /** Side of its square, world units, > 0. */
  size: number;
  color: number;
}

/** A particle as drawn at one moment. */
export interface ParticleLook {
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly size: number;
  readonly alpha: number;
}

/**
 * `particle` at age `age` (ticks plus the frame fraction): it slows evenly to rest at the end of its
 * life (a fixed drag), turns at its spin and fades linearly to 0.
 */
export function particleLook(particle: Particle, age: number): ParticleLook {
  const a = Math.min(Math.max(0, age), particle.life);
  const travel = a * (1 - a / (2 * particle.life));
  return {
    x: particle.x + particle.vx * travel,
    y: particle.y + particle.vy * travel,
    rotation: particle.spin * a,
    size: particle.size,
    alpha: 1 - a / particle.life,
  };
}

/** How a burst of particles flies out of a point. */
export interface Burst {
  readonly x: number;
  readonly y: number;
  readonly count: number;
  readonly life: number;
  /** Speed range in world units per tick. */
  readonly speed: readonly [number, number];
  readonly size: number;
  /** Colours picked in turn. */
  readonly colors: readonly number[];
  /** Spin range in radians per tick, either way. */
  readonly spin?: number;
}

/** A fixed pool of `PARTICLE_CAP` particles, never grown (FR-006). */
export class ParticlePool {
  readonly particles: Particle[] = Array.from({ length: PARTICLE_CAP }, () => ({
    active: false,
    startTick: 0,
    life: 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    size: 1,
    color: 0,
  }));
  private liveCount = 0;
  private readonly random: ViewRandom;

  constructor(random: ViewRandom) {
    this.random = random;
  }

  /** Particles alive now. */
  get live(): number {
    return this.liveCount;
  }

  /** Starts up to `burst.count` particles at `tick`, as many as free records allow; returns how many. */
  emit(burst: Burst, tick: number): number {
    let started = 0;
    for (const p of this.particles) {
      if (started >= burst.count) break;
      if (p.active) continue;
      const angle = this.random.next() * 2 * Math.PI;
      const [low, high] = burst.speed;
      const speed = low + (high - low) * this.random.next();
      p.active = true;
      p.startTick = tick;
      p.life = Math.max(1, burst.life);
      p.x = burst.x;
      p.y = burst.y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.spin = (this.random.next() * 2 - 1) * (burst.spin ?? 0.3);
      p.size = burst.size;
      p.color = burst.colors[started % Math.max(1, burst.colors.length)] ?? 0xffffff;
      started++;
    }
    this.liveCount += started;
    return started;
  }

  /** Releases every particle whose life ended by `tick`. */
  release(tick: number): void {
    for (const p of this.particles) {
      if (p.active && tick - p.startTick >= p.life) {
        p.active = false;
        this.liveCount--;
      }
    }
  }

  clear(): void {
    for (const p of this.particles) p.active = false;
    this.liveCount = 0;
  }
}

/** Points a trail keeps: its source's last positions, one per run tick. */
export const TRAIL_POINTS = 6;

/** The last positions of a moving source (Bolt, Satellite, Skimmer tile, flying gem). */
export interface Trail {
  readonly points: { x: number; y: number }[];
}

/** At most `TRAIL_CAP` trails, keyed by their source; counted while their source is drawn. */
export class TrailPool {
  private readonly trails = new Map<string, Trail>();

  get live(): number {
    return this.trails.size;
  }

  has(source: string): boolean {
    return this.trails.has(source);
  }

  /** Starts a trail for `source` if one is free; returns whether it has one now. */
  start(source: string): boolean {
    if (this.trails.has(source)) return true;
    if (this.trails.size >= TRAIL_CAP) return false;
    this.trails.set(source, { points: [] });
    return true;
  }

  /** Adds `source`'s position of this tick, keeping the last `TRAIL_POINTS`. */
  sample(source: string, x: number, y: number): void {
    const trail = this.trails.get(source);
    if (trail === undefined) return;
    trail.points.push({ x, y });
    if (trail.points.length > TRAIL_POINTS) trail.points.shift();
  }

  get(source: string): Trail | undefined {
    return this.trails.get(source);
  }

  /** The sources of the live trails, as a copy, so a caller may end trails while it reads them. */
  sources(): string[] {
    return [...this.trails.keys()];
  }

  end(source: string): void {
    this.trails.delete(source);
  }

  /** Ends every trail whose source is not in `alive`. */
  keepOnly(alive: ReadonlySet<string>): void {
    for (const source of this.trails.keys()) if (!alive.has(source)) this.trails.delete(source);
  }

  clear(): void {
    this.trails.clear();
  }
}
