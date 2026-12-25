import { inRings } from './beds.ts';
import { about, apply3, det, dot, scale, scale3, times, type Mat, type Mat3, type Vec, type Vec3 } from './linalg.ts';
import { covers } from './petal.ts';

/*
 * The flower in 3D. Each petal is still the one flat drawing: it's stood up in space, turned with a 3 x 3 rotation
 * matrix, and projected onto the screen by dropping its depth. What's left is a 2 x 2 matrix, as in every other view.
 */

const RAD = Math.PI / 180;

/** From the middle out: how many petals, how steeply they stand (degrees) and how long they are. */
const RINGS = [
  { petals: 3, up: 64, size: 0.92 },
  { petals: 5, up: 37, size: 1.08 },
  { petals: Infinity, up: 9, size: 1.2 },
];
/** Wider than in the flat bloom, so the rings close up. */
const WIDE = 1.45;
const SIZES = RINGS.map((r) => r.petals);

/** Spin about the flower's own axis (z), then tip it towards you about the x-axis. Tilt 0 looks from the side, 90 from above. */
export const turn3 = (spin: number, tilt: number): Mat3 => times(about(0, tilt - 90), about(2, spin));

/** The direction `round` degrees round the flower and `up` degrees above flat. */
export const toward = (round: number, up: number): Vec3 => {
  const [a, e] = [round * RAD, up * RAD];
  return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
};

/** A petal stood up in space, as it's seen: what's left of it on the screen, how near its tip is, and straight up from it. */
export interface Standing {
  m: Mat;
  depth: number;
  normal: Vec3;
}
/** What it takes to know if something's hidden by it. */
export type Screen = Pick<Standing, 'm' | 'normal'>;
export function standing(R: Mat3, round: number, up: number, size: number, wide = 1): Standing {
  const along = apply3(R, toward(round, up));
  const across = apply3(R, toward(round + 90, 0));
  return {
    m: [scale(size, [along[0], wide * across[0]]), scale(size, [along[1], wide * across[1]])],
    depth: size * along[2],
    normal: toward(round, up + 90),
  };
}

/**
 * Is a point on the far side of the petal's plane? The dot product with its normal says which side the point is on, and
 * the determinant which side you see (negative: the petal's back).
 */
export const behind = ({ m, normal }: Screen, at: Vec3) => dot(normal, at) * det(m) < 0;
/** Do any of these petals hide the point from you? */
export const hidden = (petals: readonly Screen[], R: Mat3, at: Vec3) => petals.some((p) => behind(p, at) && covers(p.m, flat(R, at)));

/** How petal i stands. Each ring starts a bit further round, so its petals fill the gaps of the ring below. */
function stood(i: number) {
  const { ring, nth, of } = inRings(i, SIZES);
  return { round: (nth / of) * 360 + ring * 25, ...RINGS[ring]! };
}
export function lily(i: number, R: Mat3): Standing {
  const { round, up, size } = stood(i);
  return standing(R, round, up, size, WIDE);
}
/** Just inside the tip of petal i, for the bee to sit on. */
export function perch(i: number): Vec3 {
  const { round, up, size } = stood(i);
  return scale3(0.9 * size, toward(round, up));
}

/** Where a point in space is seen. */
export const flat = (R: Mat3, at: Vec3): Vec => {
  const [x, y] = apply3(R, at);
  return [x, y];
};
/** Down the stem, bending a little: 0 is under the flower, 1 is the end. */
const down = (t: number): Vec3 => [0.1 * Math.sin(t * 3), 0, -1.15 * t];

/** The stem, and two leaves on opposite sides of it. */
export function stem(R: Mat3): Vec[][] {
  const leaf = (t: number, side: number): Vec[] =>
    Array.from({ length: 17 }, (_, k) => {
      const turn = (k / 16) * 2 * Math.PI;
      const out = (1 - Math.cos(turn)) / 2;
      const [x, , z] = down(t);
      return flat(R, [x + side * 0.5 * out, 0.11 * Math.sin(turn), z + 0.3 * out ** 0.8]);
    });
  return [Array.from({ length: 13 }, (_, k) => flat(R, down(k / 12))), leaf(0.6, 1), leaf(0.78, -1)];
}

/** Seeds on a little dome in the middle. */
const SEEDS = Array.from({ length: 40 }, (_, k): Vec3 => {
  const out = 0.026 * Math.sqrt(k);
  const a = 137.5 * k * RAD;
  return [out * Math.cos(a), out * Math.sin(a), 0.16 - 2.6 * out * out];
});
export const seeds = (R: Mat3): Vec[] => SEEDS.map((at) => flat(R, at));

// ---------- the open bloom, for the bee to walk on ----------

/** How far its petals lift towards the tip, in degrees. */
const CUP = 13;
/** Further out than this there's hardly ever a petal to throw a shadow on. */
const EDGE = 1;

export const bloom = (R: Mat3, round: number, size: number) => standing(R, round, CUP, size);
/** A point on (or beyond) one of its petals, this far from the middle. */
export const spot = (round: number, out: number): Vec3 => scale3(out, toward(round, CUP));
/** How high the bloom is at a point on the ground plan, or null beside it. */
export function onBloom(x: number, y: number): number | null {
  const out = Math.hypot(x, y);
  return out > EDGE ? null : out * Math.tan(CUP * RAD);
}
