import type { Mat, Vec } from './linalg.ts';

/* From the garden's coordinates (in petals, y up) to CSS and SVG. */

/** On screen y points down, so a matrix is flipped on both sides on its way into CSS (which lists it by columns). */
export const css = ([[a, b], [c, d]]: Mat) => `matrix(${[a, -c, -b, d].map((n) => n.toFixed(4)).join(',')},0,0)`;
const petals = (n: number) => `calc(var(--petal) * ${n.toFixed(4)})`;
export const move = ([x, y]: Vec) => `translate(${petals(x)}, ${petals(-y)})`;
/** The same for CSS's own `translate`, which a turning petal can leave alone while its matrix changes. */
export const shift = ([x, y]: Vec) => `${petals(x)} ${petals(-y)}`;
export const point = ([x, y]: Vec) => `${(x * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`;
