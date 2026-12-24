import { dot } from './linalg.ts';

/** How much red, yellow and blue crayon. The amounts add up to 1. */
export type Mix = readonly [number, number, number];

/** A linear combination of the three crayons, as CSS (so it turns to chalk at night by itself). */
export function mixed([red, yellow, blue]: Mix) {
  const rest = yellow + blue;
  const cool = `color-mix(in srgb, var(--crayon-yellow) ${rest ? (yellow / rest) * 100 : 0}%, var(--crayon-blue))`;
  return `color-mix(in srgb, var(--crayon-red) ${red * 100}%, ${cool})`;
}

/** The permutation matrix that hands every crayon's share to the next one (red to yellow to blue to red), used `times` times. */
export const swapped = (mix: Mix, times: number): Mix => {
  const [red, yellow, blue] = mix;
  return times % 3 === 0 ? mix : swapped([blue, red, yellow], times - 1);
};

/**
 * Crayon to chalk: night = NIGHT (red, green, blue, 1), with colours from 0 to 1. It's the least-squares fit to the
 * eight chalks that were first picked by eye, and garden.css uses what it gives.
 */
export const NIGHT = [
  [0.51, -0.13, -0.04, 0.58],
  [-0.12, 0.5, -0.04, 0.58],
  [-0.09, -0.12, 0.66, 0.52],
] as const;

export const toNight = (rgb: readonly number[]) => NIGHT.map((row) => Math.round(Math.min(1, Math.max(0, dot(row, [...rgb.map((n) => n / 255), 1]))) * 255));
