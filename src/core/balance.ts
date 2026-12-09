/**
 * Balance and area constants of the game rules. All values are original to Blocky Survivors.
 * Units: world units (1 unit = 1 px at camera zoom 1) and ticks.
 */

/** Simulation rate: the core advances in fixed ticks, this many per second of run time. */
export const TICKS_PER_SECOND = 60;

/**
 * Half side of the target square around each hero: the largest area the view guarantees to show
 * on every screen shape. Bolt only targets enemies inside it and is removed when it leaves it.
 */
export const TARGET_HALF = 300;
/** The view never shows more than this from the hero along its longer screen side. */
export const VIEW_MAX_HALF = 720;
/** Half side of the spawn square: enemies appear on its perimeter, always beyond the view. */
export const SPAWN_HALF = 760;
/**
 * An enemy farther than this from every living hero is moved to a fresh spawn point. Larger than
 * the spawn square's corner distance (760 * sqrt(2) ~ 1075), so a new enemy is never recycled at
 * once.
 */
export const RECYCLE_DISTANCE = 1400;

/** Base hero speed in units per tick; Orbit moves at it, Dash faster and Brick slower (research.md R1). */
export const HERO_SPEED = 2.5;
/** Dash's passive: extra speed on top of `HERO_SPEED` and extra pickup radius on top of `PICKUP_RADIUS`. */
export const DASH_SPEED_BONUS = 0.5;
export const DASH_PICKUP_BONUS = 32;
export const BRICK_SPEED = 2;

export const DASH_MAX_HEALTH = 600;
export const BRICK_MAX_HEALTH = 900;
export const ORBIT_MAX_HEALTH = 700;

/** Collision half sizes; equal to half the manifest sizes of the matching visual keys. */
export const DASH_HALF = 12;
export const BRICK_HALF = 20;
export const ORBIT_HALF = 15;
export const CUBE_HALF = 12;
export const BOLT_HALF = 4;

/** Largest absolute value of an input command axis. */
export const MOVE_AXIS_MAX = 127;

export const CUBE_SPEED = 1.2;
export const CUBE_HEALTH = 2;
/** Health a hero loses per touching Cube per tick. */
export const CUBE_CONTACT_DAMAGE = 1;
/** Most enemies of every kind together alive at once; while reached, spawns wait. */
export const ENEMY_CAP = 100;

/**
 * Chip: small and fast, falls to one hit (research.md R1). Enemies stop against a hero's body
 * (specs/006-collisions/research.md R9), so a Chip pressed against Orbit's side sits 15 + 10 = 25
 * from Orbit's centre, inside the Satellites' reach of 28 + 12 = 40: a satellite on the ring of 28
 * overlaps it while |28 sin| (across the Chip's side) stays below 12 + 10, an arc of about 100°
 * per turn, far longer than the fastest Swift Orbit step (154 turn units, 11°), so every satellite
 * hits it each turn. Later rings of a crowd are mostly out of the Satellites' reach.
 */
export const CHIP_HALF = 10;
export const CHIP_SPEED = 2.4;
export const CHIP_HEALTH = 1;
export const CHIP_CONTACT_DAMAGE = 0.5;

/**
 * Slab: big and slow, takes several hits. Pressed against Orbit it sits 15 + 22 = 37 from Orbit's
 * centre, inside the Satellites' reach of 28 + 12 = 40, and its reach on a satellite (12 + 22 = 34)
 * covers almost half of the ring, so every satellite hits it each turn.
 */
export const SLAB_HALF = 22;
export const SLAB_SPEED = 0.6;
export const SLAB_HEALTH = 6;
export const SLAB_CONTACT_DAMAGE = 2;

/** Ticks between Bolt shots while a target exists. */
export const BOLT_COOLDOWN = 45;
export const BOLT_DAMAGE = 1;
/** Bolt speed in units per tick. */
export const BOLT_SPEED = 8;
/** Distance after which a Bolt disappears. */
export const BOLT_RANGE = 420;

/** Tick of the first spawn attempt of a run. */
export const SPAWN_FIRST_TICK = 30;

/** Experience a gem gives. Every gem is worth the same. */
export const GEM_XP = 1;
/** Most gems on the field at once; a drop beyond it removes the oldest gem. */
export const GEM_CAP = 200;
/** Half the manifest size of `pickup.xp`. */
export const GEM_HALF = 5;
/**
 * Flight speed of a pulled gem, in units per tick; faster than the fastest hero's top speed (Dash
 * with every Quick Step level, 4.25), so a pulled gem always reaches its hero.
 */
export const GEM_SPEED = 6;
/** Base pickup radius, centre to centre: a gem this close starts flying to the hero. */
export const PICKUP_RADIUS = 64;

/** Experience from level 1 to 2; each later level needs `XP_STEP` more. */
export const XP_BASE = 5;
export const XP_STEP = 4;

/** Highest level of each upgrade. */
export const UPGRADE_MAX_LEVEL = 5;
/** Most upgrades offered at one level-up. */
export const OFFER_SIZE = 3;

/** Per-level steps of the upgrades (research.md R3). */
export const DAMAGE_STEP = 1;
export const COOLDOWN_STEP = 6;
export const MULTISHOT_STEP = 1;
export const SPEED_STEP = 0.25;
export const VITALITY_STEP = 100;
export const REACH_STEP = 24;
/** Wide Pulse: half side added per level (60 → 95 at level 5). */
export const PULSE_SIZE_STEP = 7;
/** Heavy Pulse: damage added per level (0.21 → 0.31 at level 5). */
export const PULSE_DAMAGE_STEP = 0.02;
export const SATELLITE_COUNT_STEP = 1;
/** Swift Orbit: turn units per tick added per level (72 → 107 at level 5). */
export const SATELLITE_SPEED_STEP = 7;

/** Brick's passive: share of contact damage it takes (armor) and health regained per tick. */
export const BRICK_DAMAGE_TAKEN = 0.625;
export const BRICK_REGEN = 0.0625;
/** Orbit's passive: factor of its weapon timers (floored) and of the experience per gem. */
export const ORBIT_COOLDOWN_FACTOR = 0.75;
export const ORBIT_XP_MULTIPLIER = 1.5;

/**
 * Pulse (Brick): a constant area around Brick that pulses every `PULSE_INTERVAL` ticks (four times
 * a second), whether or not an enemy is inside; the first pulse comes one interval after the start
 * (specs/008-balance-lab research.md R5).
 */
export const PULSE_INTERVAL = 15;
/**
 * Half side of the square the area covers around Brick: 40 past Brick's body (half 20), tuned with
 * the balance lab (research.md R9).
 */
export const PULSE_HALF = 60;
/**
 * Damage each enemy inside takes per pulse: 0.84 per second, below 1 per pulse so a Cube (health 2)
 * survives several pulses and can reach Brick's body (research.md R5, R9).
 */
export const PULSE_DAMAGE = 0.21;
/**
 * Distance an enemy that survives a pulse is pushed away from Brick: 32 units per second, less than
 * a Cube walks (72), so the area slows the crowd without holding it off (research.md R5).
 */
export const PULSE_PUSH = 8;
/**
 * Push directions of an enemy exactly on Brick's centre, by `enemy.id % 8`: right, down-right, down,
 * down-left, left, up-left, up, up-right, as unit vectors (no trigonometry at run time).
 */
export const PUSH_FALLBACK: readonly { readonly x: number; readonly y: number }[] = [
  { x: 1, y: 0 },
  { x: 0.7071067811865476, y: 0.7071067811865476 },
  { x: 0, y: 1 },
  { x: -0.7071067811865476, y: 0.7071067811865476 },
  { x: -1, y: 0 },
  { x: -0.7071067811865476, y: -0.7071067811865476 },
  { x: 0, y: -1 },
  { x: 0.7071067811865476, y: -0.7071067811865476 },
];

/**
 * Satellites (Orbit): count at the start, distance from Orbit's centre and collision half size.
 * Each satellite is joined to Orbit's centre by a tether that hits too (specs/008-balance-lab
 * research.md R6), so the ring of 60 reaches far into the crowd while an enemy pressed against
 * Orbit's body (half 15) is still swept by the tethers every turn. The satellite square is closest
 * to Orbit's body at the diagonals, 60 × 0.7071 − 15 − 12 ≈ 15.4, so a gap of at least 12 always
 * separates them.
 */
export const SATELLITE_COUNT = 2;
export const SATELLITE_RING = 60;
export const SATELLITE_HALF = 12;
/** Turn speed in turn units per tick (`TURN` = 5040 units per turn): one turn in 70 ticks. */
export const SATELLITE_SPEED = 72;
/**
 * Damage per hit of a satellite or a tether, tuned with the balance lab (research.md R10): a Chip
 * falls to one hit, a Cube to two and a Slab to five.
 */
export const SATELLITE_DAMAGE = 1.25;
/**
 * Ticks before the Satellites may hit the same enemy again (before Orbit's passive, 23 after): short
 * enough that two satellites hit on every pass up to Swift Orbit level 5 (research.md R6).
 */
export const SATELLITE_REHIT = 31;

/**
 * Turns of the extra Bolts that find no enemy of their own, aimed around the nearest enemy:
 * +10°, −10°, +20°, −20°, +30°, as cosine and sine literals (no trigonometry at run time).
 */
export const SPREAD_TURNS: readonly { readonly cos: number; readonly sin: number }[] = [
  { cos: 0.984807753012208, sin: 0.17364817766693033 },
  { cos: 0.984807753012208, sin: -0.17364817766693033 },
  { cos: 0.9396926207859084, sin: 0.3420201433256687 },
  { cos: 0.9396926207859084, sin: -0.3420201433256687 },
  { cos: 0.8660254037844387, sin: 0.5 },
];

/**
 * Collision passes per tick (specs/006-collisions/research.md R3): each pass separates the
 * overlapping enemy pairs through the grid, then moves enemies out of every living hero. Twelve
 * settle a crowd of 100 enemies within the tolerance, and the work per tick stays bounded.
 */
export const COLLISION_PASSES = 12;
/**
 * Side of a collision grid cell: at least the largest reach of two enemies (Slab + Slab = 44), so
 * two overlapping enemies are always in the same or neighbouring cells (research.md R4).
 */
export const COLLISION_CELL = 48;
/** A hero touches an enemy within this gap between their bodies, on both axes (research.md R6). */
export const CONTACT_MARGIN = 1;
/** Percentage points of hero speed lost per enemy in the way of its move (research.md R5). */
export const CROWD_STEP_PERCENT = 15;
/** Lowest crowd speed factor, in percent: a crowd slows a hero but never stops it (research.md R5). */
export const CROWD_MIN_PERCENT = 40;
/**
 * Steps of a Pulse push, with one collision pass after each. `PULSE_PUSH / PULSE_PUSH_STEPS` (8)
 * is no more than `CHIP_HALF`, so a pushed enemy cannot jump over a neighbour (research.md R5).
 */
export const PULSE_PUSH_STEPS = 1;

/**
 * Damage bench (balance lab only, `bench.ts`): health of each dummy Cube, so no dummy is defeated
 * during a bench, and the distance from the hero at which the dummies start.
 */
export const BENCH_DUMMY_HEALTH = 1e9;
export const BENCH_RADIUS = 100;
