/** The linear algebra the garden is planted with. Vectors are columns, matrices are lists of rows, y points up. */
export type Vec = readonly [number, number];
export type Mat = readonly [Vec, Vec];

const RAD = Math.PI / 180;

export const add = (u: Vec, v: Vec): Vec => [u[0] + v[0], u[1] + v[1]];
export const scale = (k: number, v: Vec): Vec => [k * v[0], k * v[1]];
export const dot = (u: readonly number[], v: readonly number[]) => u.reduce((sum, x, i) => sum + x * v[i]!, 0);
export const norm = (v: readonly number[]) => Math.sqrt(dot(v, v));

/** Ax */
export const apply = (A: Mat, x: Vec): Vec => [dot(A[0], x), dot(A[1], x)];
export const transpose = ([[a, b], [c, d]]: Mat): Mat => [[a, c], [b, d]];
/** AB: each column of B, transformed by A. */
export const mul = (A: Mat, B: Mat): Mat => {
  const [col1, col2] = transpose(B);
  return transpose([apply(A, col1), apply(A, col2)]);
};
export const diag = (a: number, d = a): Mat => [[a, 0], [0, d]];

/** Section 1.8: the rotation matrix for `deg` degrees anticlockwise. */
export const rotation = (deg: number): Mat => {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return [[c, -s], [s, c]];
};

/** The direction of v, in degrees. */
export const direction = (v: Vec) => Math.atan2(v[1], v[0]) / RAD;

/** Section 6.2: the angle between two vectors in degrees, or null if one is the zero vector (it has none). */
export function angleBetween(u: readonly number[], v: readonly number[]): number | null {
  const size = norm(u) * norm(v);
  return size === 0 ? null : Math.acos(Math.max(-1, Math.min(1, dot(u, v) / size))) / RAD;
}

/** Section 6.3: v minus `share` of its projection onto u. With share 1 it's orthogonal to u. */
export const straighten = (v: Vec, u: Vec, share: number): Vec => add(v, scale((-share * dot(v, u)) / dot(u, u), u));

/** Section 7.2: eigenvalues (smaller first) of a symmetric matrix, with the unit eigenvectors as the columns of P. */
export function eigenSymmetric([[a, b], [, d]]: Mat): { values: Vec; P: Mat } {
  const middle = (a + d) / 2;
  const spread = Math.hypot((a - d) / 2, b);
  // the eigenvector for the smaller value; the other one is at right angles to it
  const v: Vec = b === 0 ? (a <= d ? [1, 0] : [0, 1]) : [b, middle - spread - a];
  const [x, y] = scale(1 / norm(v), v);
  return { values: [middle - spread, middle + spread], P: [[x, -y], [y, x]] };
}

/** Section 5.5: one step of a Markov chain, Px, for a transition matrix given by its columns. */
export const step = (columns: readonly (readonly number[])[], x: readonly number[]): number[] =>
  x.map((_, i) => columns.reduce((sum, column, j) => sum + column[i]! * x[j]!, 0));
