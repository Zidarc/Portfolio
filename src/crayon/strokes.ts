import { createNoise1D, gauss, range, type Rng } from './random.ts';
import { extendEnds, polylineLength, resample, type Point } from './geometry.ts';

/** Internal unit: a letter's cap height (and 1/100 of a doodle's design box). */
export const CAP = 100;

/** A pen-down → pen-up movement before it's turned into crayon. */
export interface RawStroke {
  pts: Point[];
  /** Pause before this stroke starts, in ms at speed 1. */
  pause: number;
  /** This stroke's own crayon, as a CSS variable ("--crayon-red"), instead of the drawing's colour. */
  colour?: string;
}

export interface PlannedStroke {
  /**
   * Centre line as flat x, y pairs; the wax is laid along it off the main thread (see wax.ts).
   * A typed array, because sending it to the worker is then a plain copy instead of a slow clone.
   */
  line: Float32Array;
  width: number;
  /** Seeds the stroke's wobble and texture. */
  seed: number;
  /** ms from the start of drawing. */
  delay: number;
  duration: number;
  colour?: string;
}

export interface CrayonPlan {
  strokes: PlannedStroke[];
  /** The part of the paper it covers: its top left corner and size. */
  x: number;
  y: number;
  width: number;
  height: number;
  totalDuration: number;
  messiness: number;
  /** Exact on-screen px per unit, if known. */
  pxPerUnit?: number;
}

/**
 * How far apart (in units) to put the points that carry the wobble: about one per 3 screen px, never closer
 * than 4 units. Small drawings don't need more, and every point is more work.
 */
export const pointSpacing = (pxPerUnit = 1) => Math.min(12, Math.max(4, 3 / pxPerUnit));

/** Makes a clean stroke hand-made: shifted a bit, started/ended early or late, resampled for wobble. */
export function handDrawn(pts: Point[], m: number, rng: Rng, spacing = 4): Point[] {
  const offX = gauss(rng) * 0.022 * m * CAP;
  const offY = gauss(rng) * 0.022 * m * CAP;
  const shifted = pts.map((p) => ({ x: p.x + offX, y: p.y + offY }));
  return resample(extendEnds(shifted, range(rng, -0.02, 0.05) * m * CAP, range(rng, -0.03, 0.07) * m * CAP), spacing);
}

/** How far a hand drifts sideways off its clean line, `s` units along it: never more than 2.3m units. */
export function handDrift(rng: Rng, m: number): (s: number) => number {
  const wobble = createNoise1D(rng);
  const jitter = createNoise1D(rng);
  return (s) => (wobble(s / 45) * 1.8 + jitter(s / 12) * 0.5) * m;
}

/** A fixed piece of paper, for drawings that must line up with something else (e.g. rings around a photo). */
export interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Lays out hand-made centre lines with timing and works out the drawing's size. Laying the wax along them is
 * the expensive part, and happens in a worker (wax.ts).
 */
export function finishPlan(
  raw: RawStroke[],
  m: number,
  speed: number,
  weight: number,
  rng: Rng,
  frame?: Frame,
  pxPerUnit?: number,
): CrayonPlan {
  const W = weight * CAP;
  // crayon moves ~1.2 cap heights per 100ms at speed 1
  const penSpeed = 1.2 * speed;
  let t = 0;
  const allPts: Point[] = [];

  const strokes = raw.map((s): PlannedStroke => {
    const width = W * (1 + gauss(rng) * 0.08);
    const seed = Math.floor(rng() * 4294967296);
    for (const p of s.pts) allPts.push(p);
    t += s.pause / speed;
    const duration = Math.max(70, (polylineLength(s.pts) / penSpeed) * (1 + gauss(rng) * 0.12));
    const line = new Float32Array(s.pts.length * 2);
    s.pts.forEach((p, i) => {
      line[i * 2] = p.x;
      line[i * 2 + 1] = p.y;
    });
    const planned = { line, width, seed, delay: t, duration, colour: s.colour };
    t += duration;
    return planned;
  });

  const b = bounds(allPts);
  // room for the line's width, plus how far the hand can drift off its line (see handDrift)
  const pad = W * 1.9 + 2.3 * m;
  const { x, y, w, h } = frame ?? { x: b.minX - pad, y: b.minY - pad, w: b.maxX - b.minX + pad * 2, h: b.maxY - b.minY + pad * 2 };
  return { strokes, x, y, width: w, height: h, totalDuration: t, messiness: m, pxPerUnit };
}

export function bounds(pts: Point[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  return pts.length ? { minX, minY, maxX, maxY } : { minX: 0, minY: 0, maxX: 0, maxY: 0 };
}
