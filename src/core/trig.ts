/**
 * Deterministic cosine and sine of integer angles (research.md R4). Angles are integers in turn
 * units, `TURN` per full turn (5040 = 7!, so 2 to 7 evenly spaced satellites sit at exact integer
 * angles). Only `+ − × /` on fixed literals, in a fixed order, so every engine returns the same bits.
 */

/** Turn units per full turn. */
export const TURN = 5040;

const QUARTER = TURN / 4;
const OCTANT = TURN / 8;
/** 2π / TURN, radians per turn unit. */
const RADIANS_PER_UNIT = 0.001246663751424521;

/** Taylor polynomial of sin(x) to the x^13 term; error below 1e-13 on [0, π/4]. */
function sinPoly(x: number): number {
  const x2 = x * x;
  return (
    x *
    (1 -
      (x2 / 6) *
        (1 - (x2 / 20) * (1 - (x2 / 42) * (1 - (x2 / 72) * (1 - (x2 / 110) * (1 - x2 / 156))))))
  );
}

/** Taylor polynomial of cos(x) to the x^12 term; error below 1e-12 on [0, π/4]. */
function cosPoly(x: number): number {
  const x2 = x * x;
  return (
    1 -
    (x2 / 2) *
      (1 - (x2 / 12) * (1 - (x2 / 30) * (1 - (x2 / 56) * (1 - (x2 / 90) * (1 - x2 / 132)))))
  );
}

/**
 * Cosine and sine of the integer angle `units` (any integer; reduced modulo `TURN`). Exact 0 and ±1
 * on the axes. y grows downward on screen, so a growing angle turns clockwise there.
 */
export function turnCosSin(units: number): { cos: number; sin: number } {
  const angle = ((units % TURN) + TURN) % TURN;
  const quadrant = Math.floor(angle / QUARTER);
  const rest = angle - quadrant * QUARTER;
  // First octant by symmetry: cos and sin of `rest` from the smaller of `rest` and its complement.
  let c: number;
  let s: number;
  if (rest <= OCTANT) {
    const x = rest * RADIANS_PER_UNIT;
    c = cosPoly(x);
    s = sinPoly(x);
  } else {
    const x = (QUARTER - rest) * RADIANS_PER_UNIT;
    c = sinPoly(x);
    s = cosPoly(x);
  }
  // Rotate by whole quarter turns; `+ 0` turns a negative zero into 0.
  if (quadrant === 1) return { cos: -s + 0, sin: c + 0 };
  if (quadrant === 2) return { cos: -c + 0, sin: -s + 0 };
  if (quadrant === 3) return { cos: s + 0, sin: -c + 0 };
  return { cos: c + 0, sin: s + 0 };
}
