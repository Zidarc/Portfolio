import { about, add3, apply3, norm, scale3, sized, times, type Mat, type Mat3, type Vec, type Vec3 } from './linalg.ts';

/*
 * The bee, in three dimensions. She's a list of round parts and lines in her own coordinates (x forward, y to her
 * left, z up, in bee lengths). A 3 x 3 matrix turns and sizes them all at once, and dropping the depth puts them on
 * the screen. Her wings are flat, so like every petal each ends up as the petal drawing times a 2 x 2 matrix.
 */

/** Her length, in petals, at size 1. */
const SIZE = 0.4;
/** How high she stands: her feet to her middle. */
export const STANDS = 0.3 * SIZE;

export type Ink = 'yellow' | 'dark' | 'fur' | 'white';

export interface Pose {
  /** Where she is, in the flower's coordinates. */
  at: Vec3;
  /** Which way she faces, in degrees round the flower's axis, and how far her nose is up. */
  heading: number;
  pitch: number;
  /** How far her wings are up, in degrees, and folded back, 0 to 1. */
  wings: number;
  folded: number;
  /** Smaller where the petals are small. */
  size: number;
}

/** A part on the screen, with how near it is, so the nearest can go on top. */
export type Part = { depth: number } & (
  | { is: 'ball'; at: Vec; r: number; ink: Ink }
  | { is: 'line'; pts: Vec[] }
  | { is: 'wing'; at: Vec; m: Mat }
);

const STRIPES = 11;
const BALLS: { at: Vec3; r: number; ink: Ink }[] = [
  // her tail end: round slices from her waist back, narrower at both ends, two of each colour in turn
  ...Array.from({ length: STRIPES }, (_, i) => {
    const t = i / (STRIPES - 1);
    const colour: Ink = Math.floor((i + 1) / 2) % 2 ? 'dark' : 'yellow';
    return { at: [-0.06 - 0.52 * t, 0, 0.02 - 0.13 * t * t] as const, r: 0.1 + 0.15 * Math.sin(Math.PI * (0.12 + 0.8 * t)), ink: colour };
  }),
  { at: [0.12, 0, 0.05], r: 0.2, ink: 'fur' },
  { at: [0.36, 0, 0.03], r: 0.155, ink: 'dark' },
  ...[1, -1].flatMap((side) => [
    { at: [0.45, side * 0.09, 0.07] as const, r: 0.066, ink: 'white' as const },
    { at: [0.495, side * 0.102, 0.075] as const, r: 0.036, ink: 'dark' as const },
  ]),
];

const LINES: Vec3[][] = [
  [[-0.58, 0, -0.1], [-0.7, 0, -0.15]], // sting
  ...[1, -1].flatMap((side): Vec3[][] => [
    [[0.42, side * 0.05, 0.16], [0.5, side * 0.1, 0.29], [0.6, side * 0.14, 0.31]], // antenna
    ...[0.02, 0.12, 0.22].map((x): Vec3[] => [[x, side * 0.12, -0.08], [x + 0.02, side * 0.24, -0.14], [x, side * 0.27, -0.3]]),
  ]),
];

/** Fore wings and hind wings: where they join, how long and wide, and how far back they point. */
const WINGS = [
  { root: [0.14, 0.08, 0.2], long: 0.78, wide: 0.95, back: 0.35 },
  { root: [0.02, 0.07, 0.19], long: 0.56, wide: 0.95, back: 0.95 },
] as const;

export function parts({ at, heading, pitch, wings, folded, size }: Pose, R: Mat3): Part[] {
  const M = sized(SIZE * size, times(R, times(about(2, heading), about(1, -pitch))));
  const [x, y, z] = apply3(R, at);
  const seen = (p: Vec3): Vec3 => {
    const q = apply3(M, p);
    return [x + q[0], y + q[1], z + q[2]];
  };
  return [
    ...BALLS.map(({ at, r, ink }): Part => {
      const p = seen(at);
      return { is: 'ball', at: [p[0], p[1]], r: r * SIZE * size, ink, depth: p[2] };
    }),
    ...LINES.map((line): Part => {
      const ps = line.map(seen);
      return { is: 'line', pts: ps.map((p) => [p[0], p[1]] as const), depth: ps[1]![2] };
    }),
    ...WINGS.flatMap(({ root, long, wide, back }) =>
      [1, -1].map((side): Part => {
        const up = (wings * Math.PI) / 180;
        const out: Vec3 = [-(back + 1.6 * folded), side * Math.cos(up), Math.sin(up)];
        const along = scale3(1 / norm(out), out);
        // across the wing, at right angles to it: Gram-Schmidt on "forward"
        const flat: Vec3 = [1 - along[0] ** 2, -along[0] * along[1], -along[0] * along[2]];
        const across = scale3(1 / norm(flat), flat);
        const u = apply3(M, scale3(long, along));
        const v = apply3(M, scale3(long * wide, across));
        const p = seen([root[0], side * root[1], root[2]]);
        return { is: 'wing', at: [p[0], p[1]], m: [[u[0], v[0]], [u[1], v[1]]], depth: p[2] + u[2] / 2 };
      }),
    ),
  ].sort((a, b) => a.depth - b.depth);
}

// ---------- flying ----------

/** She comes in from here, the first time. */
export const FAR: Vec3 = [3, -1.3, 1.2];

/** `t` of the way (0 to 1) along a flight: straight across, and up and over. */
export function arc(from: Vec3, to: Vec3, t: number): Vec3 {
  const across = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [x, y, z] = add3(scale3(1 - t, from), scale3(t, to));
  return [x, y, z + 4 * (0.22 + 0.3 * across) * t * (1 - t)];
}

/** Seconds from take-off to landing, however far it is. */
export const FLIGHT = 0.95;
/** Seconds to fold her wings once she's down. */
export const FOLD = 0.35;
const BEATS = 9;
const RESTING = { wings: 38, folded: 1 };
/** Slow away, slow to land, and no jerk at either end. */
const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const part = (t: number) => Math.max(0, Math.min(1, t));

export const landed = (at: Vec3, heading: number, size = 1): Pose => ({ at, heading, pitch: 0, size, ...RESTING });

/** Her pose `s` seconds into a flight. She turns to face where she's going as she takes off. */
export function flying(from: Pose, to: Vec3, s: number, size = 1): Pose {
  const t = ease(part(s / FLIGHT));
  const [dx, dy] = [to[0] - from.at[0], to[1] - from.at[1]];
  const aim = Math.hypot(dx, dy) < 0.01 ? from.heading : Math.atan2(dy, dx) * (180 / Math.PI);
  const turn = ((((aim - from.heading + 180) % 360) + 360) % 360) - 180;
  const beat = 30 + 42 * Math.sin(2 * Math.PI * BEATS * s);
  const fold = ease(part((s - FLIGHT) / FOLD));
  const unfold = 1 - ease(part(s / 0.18));
  return {
    at: arc(from.at, to, t),
    heading: from.heading + turn * ease(part(s / (FLIGHT * 0.45))),
    pitch: 26 * Math.sin(2 * Math.PI * t) * (t < 0.5 ? 1 : 0.7),
    wings: beat + (RESTING.wings - beat) * fold,
    folded: Math.max(fold, from.folded * unfold),
    size: from.size + (size - from.size) * t,
  };
}

/** Seconds for a loop-the-loop, and how big it is. */
export const LOOP = 0.8;
const ROUND = 0.22;

/** The same pose, `t` of the way (0 to 1) round a loop: once round a circle, nose first. */
export function looping(pose: Pose, t: number): Pose {
  const turn = 2 * Math.PI * ease(part(t));
  const [ahead, up] = [ROUND * Math.sin(turn), ROUND * (1 - Math.cos(turn))];
  const heading = (pose.heading * Math.PI) / 180;
  return {
    ...pose,
    at: add3(pose.at, [ahead * Math.cos(heading), ahead * Math.sin(heading), up]),
    pitch: pose.pitch + (turn * 180) / Math.PI,
  };
}
