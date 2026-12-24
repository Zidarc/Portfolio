import { projects, type Bed, type Project } from '../data/projects.ts';
import type { Vec } from './linalg.ts';

/* The petals (one is one project), which flower each belongs to, and its colour. */

export interface BedPlan {
  id: Bed;
  name: string;
  /** Coordinates of the flower, relative to whatever basis the bed is laid out with. */
  at: Vec;
  /** A linear combination: its colour is this much red, yellow and blue crayon. */
  mix: readonly [number, number, number];
}

/** In colour order, so the whole bloom fades from one crayon to the next. */
export const beds: BedPlan[] = [
  { id: 'games', name: 'games', at: [1, 1], mix: [0.5, 0.5, 0] },
  { id: 'people', name: 'for people', at: [2, -1], mix: [1, 0, 0] },
  { id: 'pictures', name: 'pictures', at: [0, -1], mix: [0.5, 0, 0.5] },
  { id: 'maps', name: 'maps & space', at: [-2, 1], mix: [0, 0, 1] },
  // still a secret, so it's the zero vector, and a bit of every crayon
  { id: 'secret', name: '???', at: [0, 0], mix: [0.3, 0.3, 0.4] },
  { id: 'markets', name: 'markets & data', at: [-1, -1], mix: [0, 1, 0] },
];

export interface Petal {
  project: Project;
  bed: BedPlan;
  /** Which petal of its own flower it is, counted from the middle one (…, -1, 0, 1, …; halves if even). */
  fan: number;
  colour: string;
}

/** A linear combination of the three crayons, as CSS (so it turns to chalk at night by itself). */
function mixed([red, yellow, blue]: BedPlan['mix']) {
  const rest = yellow + blue;
  const cool = `color-mix(in srgb, var(--crayon-yellow) ${rest ? (yellow / rest) * 100 : 0}%, var(--crayon-blue))`;
  return `color-mix(in srgb, var(--crayon-red) ${red * 100}%, ${cool})`;
}

export const petals: Petal[] = beds.flatMap((bed) => {
  const own = projects.filter((p) => p.bed === bed.id);
  return own.map((project, i) => ({ project, bed, fan: i - (own.length - 1) / 2, colour: mixed(bed.mix) }));
});

/**
 * Where petal i sits when the petals fill rings of these sizes, from the inside out (the last one takes all that
 * are left): which ring, and that it's the nth of so many in it.
 */
export function inRings(i: number, sizes: readonly number[]): { ring: number; nth: number; of: number } {
  let before = 0;
  let ring = 0;
  while (ring < sizes.length - 1 && i >= before + sizes[ring]!) before += sizes[ring++]!;
  return { ring, nth: i - before, of: Math.min(sizes[ring]!, petals.length - before) };
}
