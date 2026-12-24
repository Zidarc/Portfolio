/** The linear algebra the garden is planted with. Vectors are columns, matrices are lists of rows, y points up. */
export type Vec = readonly [number, number];
export type Mat = readonly [Vec, Vec];
export type Vec3 = readonly [number, number, number];
export type Mat3 = readonly [Vec3, Vec3, Vec3];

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
/** Ax and AB again, in three dimensions. */
export const apply3 = (A: Mat3, x: Vec3): Vec3 => [dot(A[0], x), dot(A[1], x), dot(A[2], x)];
export const times = (A: Mat3, B: Mat3): Mat3 => {
  const row = (r: Vec3): Vec3 => [0, 1, 2].map((j) => r[0] * B[0][j]! + r[1] * B[1][j]! + r[2] * B[2][j]!) as unknown as Vec3;
  return [row(A[0]), row(A[1]), row(A[2])];
};
/** What A does to areas (negative: it also turns the plane over). */
export const det = ([[a, b], [c, d]]: Mat) => a * d - b * c;
export const diag = (a: number, d = a): Mat => [[a, 0], [0, d]];

/** The rotation matrix for `deg` degrees anticlockwise. */
export const rotation = (deg: number): Mat => {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return [[c, -s], [s, c]];
};

/** The direction of v, in degrees. */
export const direction = (v: Vec) => Math.atan2(v[1], v[0]) / RAD;

/** The angle between two vectors in degrees, or null if one is the zero vector (it has none). */
export function angleBetween(u: readonly number[], v: readonly number[]): number | null {
  const size = norm(u) * norm(v);
  return size === 0 ? null : Math.acos(Math.max(-1, Math.min(1, dot(u, v) / size))) / RAD;
}

/** Gram-Schmidt: v minus `share` of its projection onto u. With share 1 it's orthogonal to u. */
export const straighten = (v: Vec, u: Vec, share: number): Vec => add(v, scale((-share * dot(v, u)) / dot(u, u), u));

/** Eigenvalues (smaller first) of a symmetric matrix, with the unit eigenvectors as the columns of P. */
export function eigenSymmetric([[a, b], [, d]]: Mat): { values: Vec; P: Mat } {
  const middle = (a + d) / 2;
  const spread = Math.hypot((a - d) / 2, b);
  // the eigenvector for the smaller value; the other one is at right angles to it
  const v: Vec = b === 0 ? (a <= d ? [1, 0] : [0, 1]) : [b, middle - spread - a];
  const [x, y] = scale(1 / norm(v), v);
  return { values: [middle - spread, middle + spread], P: [[x, -y], [y, x]] };
}

/** The unit eigenvectors of any 2 x 2 matrix: none if it turns every direction (or keeps every one), else one or two. */
export function eigenvectors([[a, b], [c, d]]: Mat): Vec[] {
  const middle = (a + d) / 2;
  const gap = middle ** 2 - (a * d - b * c);
  if (gap < -1e-9) return [];
  const spread = Math.sqrt(Math.max(0, gap));
  return (spread < 1e-6 ? [middle] : [middle - spread, middle + spread]).flatMap((value): Vec[] => {
    // (A - λI)v = 0, so v is at right angles to its rows: take the longer one, the other may be zero
    const v: Vec = Math.hypot(a - value, b) > Math.hypot(c, d - value) ? [-b, a - value] : [value - d, c];
    return norm(v) < 1e-9 ? [] : [scale(1 / norm(v), v)];
  });
}

/** One step of a Markov chain, Px, for a transition matrix given by its columns. */
export const step = (columns: readonly (readonly number[])[], x: readonly number[]): number[] =>
  x.map((_, i) => columns.reduce((sum, column, j) => sum + column[i]! * x[j]!, 0));
