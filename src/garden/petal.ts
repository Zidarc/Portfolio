import type { Point } from '../crayon/geometry.ts';
import { createRng } from '../crayon/random.ts';
import { finishPlan, handDrawn, type CrayonPlan } from '../crayon/strokes.ts';
import { det, type Mat, type Vec } from './linalg.ts';

/** Every petal is this one drawing, with the same seed: only its matrix and its colour differ. */
export const PETAL_SEED = 18;
const LENGTH = 100;
const HALF = 17;
/** Bare paper left in the middle of the flower for the seeds. */
const BASE = 15;
/** The paper it's on, in hundredths of a petal: its left edge is the middle of the flower. */
export const PETAL_PAPER = { x: 0, y: -25, w: 108, h: 50 };

/** The picked petal is this much bigger (garden.css). */
export const PICKED = 1.07;

/** The stage is this many petals high (garden.css). */
export const STAGE_HIGH = 2.5;

/** Half the petal's width, `t` of the way from its base to its tip: widest past the middle. */
const halfWidth = (t: number) => HALF * Math.sin(Math.PI * t ** 1.5) ** 0.8;
const along = (t: number) => BASE + (LENGTH - BASE) * t;

const side = (sign: number): Point[] =>
  Array.from({ length: 25 }, (_, i) => ({ x: along(i / 24), y: sign * halfWidth(i / 24) }));

export const PETAL_OUTLINE: Point[] = [...side(-1), ...side(1).reverse()];
/** Is a point (in petals from the middle of the flower) on the petal that m places? Undoing m puts it on the drawing. */
export function covers(m: Mat, [x, y]: Vec): boolean {
  const [[a, b], [c, d]] = m;
  const t = ((100 * (d * x - b * y)) / det(m) - BASE) / (LENGTH - BASE);
  return t > 0 && t < 1 && Math.abs((100 * (a * y - c * x)) / det(m)) < halfWidth(t);
}
/** Roughly the petal, with room for its wax: only this takes the pointer, because its neighbours' paper overlaps it. */
export const PETAL_TOUCH: Point[] = [[13, 0], [48.6, -13], [75.6, -19], [95, -14], [108, 0], [95, 14], [75.6, 19], [48.6, 13]].map(([x, y]) => ({ x: x!, y: y! }));

/** A shape on the petal's paper as a CSS clip-path. */
const clip = (points: Point[]) =>
  `polygon(${points.map(({ x, y }) => `${((x / PETAL_PAPER.w) * 100).toFixed(1)}% ${(((y - PETAL_PAPER.y) / PETAL_PAPER.h) * 100).toFixed(1)}%`).join(',')})`;
/** For the garden's stage: the petal cut out of its paper, and the part of it to touch. */
export const PETAL_SHAPE = clip(PETAL_OUTLINE);
export const PETAL_TOUCH_SHAPE = clip(PETAL_TOUCH);

function petal(): Point[][] {
  // coloured in with one zigzag that stays just inside the outline, then a vein down the middle
  const zigzag: Point[] = Array.from({ length: 30 }, (_, i) => {
    const t = 0.06 + (0.88 * i) / 29;
    return { x: along(t) + (i % 2 ? 2.5 : -2.5), y: (i % 2 ? 1 : -1) * halfWidth(t) * 0.84 };
  });
  return [zigzag, [...side(-1), ...side(1).reverse()], [{ x: along(0.02), y: 0 }, { x: along(0.6), y: 1 }]];
}

/** The project as a star instead: five points without lifting the crayon, coloured in. */
function star(): Point[][] {
  const at = (r: number, turn: number): Point => ({ x: 54 + r * Math.sin(turn * 2 * Math.PI), y: 2 - r * Math.cos(turn * 2 * Math.PI) });
  const five = (r: number) => Array.from({ length: 6 }, (_, i) => at(r, (i * 2) / 5));
  return [five(46), five(38), five(26), five(14)];
}

function plan(lines: Point[][], weight: number, paper: { x: number; y: number; w: number; h: number }): CrayonPlan {
  const rng = createRng(PETAL_SEED);
  const messiness = 0.55;
  const strokes = lines.map((pts, i) => ({ pts: handDrawn(pts, messiness, rng), pause: i ? 60 : 0 }));
  return finishPlan(strokes, messiness, 14, weight, rng, paper);
}

export const PETAL = plan(petal(), 0.032, PETAL_PAPER);
export const STAR = plan(star(), 0.1, { x: 0, y: -54, w: 108, h: 108 });
