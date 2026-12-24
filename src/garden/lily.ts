import { inRings } from './beds.ts';
import { apply3, scale, times, type Mat, type Mat3, type Vec, type Vec3 } from './linalg.ts';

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
export function turn3(spin: number, tilt: number): Mat3 {
  const [c, s] = [Math.cos(spin * RAD), Math.sin(spin * RAD)];
  const [p, q] = [Math.cos((tilt - 90) * RAD), Math.sin((tilt - 90) * RAD)];
  return times(
    [[1, 0, 0], [0, p, -q], [0, q, p]],
    [[c, -s, 0], [s, c, 0], [0, 0, 1]],
  );
}

export function lily(i: number, R: Mat3): { m: Mat; depth: number } {
  const { ring, nth, of } = inRings(i, SIZES);
  const { up, size } = RINGS[ring]!;
  // each ring starts a bit further round, so petals fill the gaps of the ring below
  const a = ((nth / of) * 360 + ring * 25) * RAD;
  const e = up * RAD;
  const along = apply3(R, [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]);
  const across = apply3(R, [-Math.sin(a), Math.cos(a), 0]);
  return {
    m: [scale(size, [along[0], WIDE * across[0]]), scale(size, [along[1], WIDE * across[1]])],
    depth: size * along[2],
  };
}

const flat = (R: Mat3, at: Vec3): Vec => {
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
