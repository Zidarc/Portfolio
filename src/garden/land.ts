import { petals } from './beds.ts';
import type { Mat } from './linalg.ts';

/*
 * The land round the big flower, and what an idea does to it. A plant is planted once, at p (planting.ts). Where it's
 * seen is Ap, or its place in a row, or on a spiral: the shader (meadow.glsl.ts) works that out for all of them, every
 * frame, with the numbers in a Land. The flower stands at (0, 0), and the camera looks at it.
 */

/** What an idea does to the garden. Every number can glide to another idea's. */
export interface Land {
  /** Where it's seen from, in degrees: how far round the flower, and how high up (90 is from straight above). */
  yaw: number;
  pitch: number;
  /** How many steps back the camera takes. At 0 the garden is as big as the flower. */
  away: number;
  /** Every plant's place is multiplied by this. */
  A: Mat;
  /** 1: the plants stand in rows, at whole numbers of steps along the columns of B. */
  rows: number;
  B: Mat;
  /** 1: they stand on a spiral, each turned by `turn` degrees more than the one before it. */
  spiral: number;
  turn: number;
  /** How high the hills are, and the ripples in the ground, which are a sum of this many waves. */
  hills: number;
  ripples: number;
  waves: number;
  wind: number;
  /** How far the stars have risen out of the grass. */
  stars: number;
  /** 1: there's a pond, x^T S x < 1, with the flower in the middle. */
  pond: number;
  S: Mat;
  /** How much of a grid shows on the ground: A's, or B's if there are rows. */
  grid: number;
  /** How much the garden steps back behind the flower, so its lines can be read. */
  mist: number;
  /** How well each project's flowers do. */
  often: readonly number[];
}

const I: Mat = [[1, 0], [0, 1]];
export const LAND: Land = {
  yaw: 0, pitch: 8.5, away: 0, A: I, rows: 0, B: I, spiral: 0, turn: 137.508, hills: 0.62, ripples: 0, waves: 0, wind: 0.05, stars: 0, pond: 0, S: I, grid: 0, mist: 0.4,
  often: petals.map(() => 1),
};

/** As one list, for gliding from one to the next. */
export const listed = (l: Land): number[] => [
  l.yaw, l.pitch, l.away, ...l.A.flat(), l.rows, ...l.B.flat(), l.spiral, l.turn, l.hills, l.ripples, l.waves, l.wind, l.stars, l.pond, ...l.S.flat(), l.grid, l.mist, ...l.often,
];
/** Where things are in that list. */
export const AT = { yaw: 0, pitch: 1, away: 2, A: 3, rows: 7, B: 8, spiral: 12, turn: 13, hills: 14, ripples: 15, waves: 16, wind: 17, stars: 18, pond: 19, S: 20, grid: 24, mist: 25, often: 26 } as const;

/** The camera follows the flower's tilt, but slowly at first, so the horizon stays in sight for longer. */
export const seenFrom = (tilt: number) => 3 + 81 * (tilt / 86) ** 2.9;

/** One plant takes this much ground, and none stands closer to the flower than this. */
export const ROOM = 1.25;
export const CLEARING = 1.75;
/** How far the camera is from the flower, in petals. */
export const FAR = 4.6;
/** From one plant to the next in a row. */
export const ROW = 1.32;
