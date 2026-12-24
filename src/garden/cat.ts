/*
 * Arnold's cat map. Every pixel (x, y) of an N x N picture goes to A(x, y), wrapped round at the edges. A has
 * whole-number entries and determinant 1, so no two pixels land on the same spot, and sooner or later they all
 * come home.
 */

/** Side of the picture. It's the 12th Fibonacci number, which is why it's back so soon. */
export const SIDE = 144;
/** After this many times the picture is back. */
export const HOME = 12;

/** Where pixel (x, y) goes. */
export const hop = (x: number, y: number): [number, number] => [(2 * x + y) % SIDE, (x + y) % SIDE];

/** The picture (one number a pixel, row by row) after one more time through the map. */
export function stir(pixels: Uint32Array): Uint32Array<ArrayBuffer> {
  const next = new Uint32Array(pixels.length);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const [u, v] = hop(x, y);
      next[v * SIDE + u] = pixels[y * SIDE + x]!;
    }
  }
  return next;
}
