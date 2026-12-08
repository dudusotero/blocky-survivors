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
 * Chip: small and fast, falls to one hit (research.md R1). Its half is 10, not smaller, because of
 * Orbit: a Chip on Orbit's centre overlaps a satellite on the ring of 28 only while |28 cos| and
 * |28 sin| are both below 12 + 10, an arc of about 13.6° (190 turn units) around each diagonal,
 * longer than the fastest Swift Orbit step (154 units), so every satellite still hits it within a
 * quarter turn. A smaller half shrinks the arc below that step (half 8 leaves about 1.2°, 16
 * units, which faster speeds can step over), and at half 7.8 or less there is no arc at all
 * (28 × 0.7071 ≈ 19.8 ≥ 12 + half).
 */
export const CHIP_HALF = 10;
export const CHIP_SPEED = 2.4;
export const CHIP_HEALTH = 1;
export const CHIP_CONTACT_DAMAGE = 0.5;

/**
 * Slab: big and slow, takes several hits. Its reach on a satellite (12 + 22 = 34) exceeds the ring
 * (28), so a Slab on Orbit's centre always overlaps every satellite.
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
/** Spawn interval at tick 0, in ticks. */
export const SPAWN_INTERVAL_START = 90;
/** Shortest spawn interval, in ticks. */
export const SPAWN_INTERVAL_MIN = 12;
/** The spawn interval shrinks by one tick every this many ticks. */
export const SPAWN_RAMP_TICKS = 120;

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
export const PULSE_SIZE_STEP = 16;
export const PULSE_DAMAGE_STEP = 1;
export const SATELLITE_COUNT_STEP = 1;
export const SATELLITE_SPEED_STEP = 14;

/** Brick's passive: share of contact damage it takes (armor) and health regained per tick. */
export const BRICK_DAMAGE_TAKEN = 0.625;
export const BRICK_REGEN = 0.0625;
/** Orbit's passive: factor of its weapon timers (floored) and of the experience per gem. */
export const ORBIT_COOLDOWN_FACTOR = 0.75;
export const ORBIT_XP_MULTIPLIER = 1.5;

/** Pulse (Brick): ticks between pulses; it fires whether or not an enemy is near (research.md R2). */
export const PULSE_COOLDOWN = 150;
/** Half side of the square a pulse reaches around Brick. */
export const PULSE_HALF = 80;
export const PULSE_DAMAGE = 1;
/**
 * Distance an enemy of any kind that survives a pulse is pushed away from Brick; more than every
 * kind's speed (the fastest, `CHIP_SPEED`, is 2.4).
 */
export const PULSE_PUSH = 32;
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
 * Satellites (Orbit): count at the start, distance from Orbit's centre and collision half size. A
 * Cube on Orbit's centre overlaps a satellite while |28 cos| and |28 sin| are both below 12 + 12, an
 * arc of about 28° (391 turn units) around each diagonal; every Swift Orbit speed (at most 154 units
 * per tick) is shorter than that arc, so each satellite hits such a Cube within a quarter turn
 * (review note b). The same holds for a Chip (see `CHIP_HALF`) and a Slab (always overlapping). Inner edge 28 − 12 = 16 stays outside Orbit's body (half 15).
 */
export const SATELLITE_COUNT = 2;
export const SATELLITE_RING = 28;
export const SATELLITE_HALF = 12;
/** Turn speed in turn units per tick (`TURN` = 5040 units per turn): one turn in 60 ticks. */
export const SATELLITE_SPEED = 84;
export const SATELLITE_DAMAGE = 1;
/** Ticks before the Satellites may hit the same enemy again (before Orbit's passive). */
export const SATELLITE_REHIT = 32;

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
