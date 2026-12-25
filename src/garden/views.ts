import { createRng } from '../crayon/random.ts';
import { projects } from '../data/projects.ts';
import { beds, inRings, petals } from './beds.ts';
import {
  add, add3, angleBetween, apply, det, diag, direction, dot, eigenSymmetric, eigenvectors, mul, norm, rotation, scale, step, straighten,
  transpose, type Mat, type Mat3, type Vec, type Vec3,
} from './linalg.ts';
import { landed, STANDS, type Pose } from './bee.ts';
import { CLEARING, FAR, ROW, seenFrom, type Land } from './land.ts';
import { isFibonacci } from './secrets.ts';
import { bloom, flat, lily, onBloom, perch, seeds, spot, stem, turn3, type Screen, type Standing } from './lily.ts';
import { PICKED } from './petal.ts';

/*
 * One petal is one project. A view re-plants the same petals using one idea from linear algebra, with one number
 * to turn. Lengths are in petals: the first petal is e1, from (0, 0) to (1, 0).
 */

const N = petals.length;
const TURN = 360 / N;
const nameOf = (i: number) => petals[i]!.project.name;

// ---------- which projects are alike ----------

export const tools = [...new Set(projects.flatMap((p) => p.stack))];
/** Each project as a vector: a 1 for every tool it uses. */
const toolVectors = petals.map(({ project }) => tools.map((t) => Number(project.stack.includes(t))));
const angles = toolVectors.map((u) => toolVectors.map((v) => angleBetween(u, v)));

/** Hop weights: the tools two projects share, plus a little so the bee can get anywhere (which makes the chain regular). */
const HOP_ANYWHERE = 0.15;
/** As far as the slider goes. */
const HOPS = 12;
/** The transition matrix, by columns: column j is where the bee goes from petal j. Each adds up to 1. */
export const hops = toolVectors.map((u, j) => {
  const weights = toolVectors.map((v, i) => (i === j ? 0 : dot(u, v) + HOP_ANYWHERE));
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / total);
});

/** The odds of where she is, hop by hop, for each petal she can start on: worked out once, then looked up. */
const odds = petals.map((_, start) => [petals.map((_, i) => Number(i === start))]);

/** (Halfway between two hops, while the slider is being pulled: a mix of both.) */
export function beeAfter(n: number, start: number): number[] {
  const known = odds[start]!;
  while (known.length <= Math.ceil(n)) known.push(step(hops, known.at(-1)!));
  const k = Math.floor(n);
  const now = known[k]!;
  return k === n ? now : now.map((p, i) => p + (n - k) * (known[k + 1]![i]! - p));
}

/** Where she hops next from petal i: a throw of the dice (0 to 1), weighted by the column she's on. */
export const hopFrom = (i: number, dice: number) => Math.max(0, hops[i]!.findIndex((p) => (dice -= p) < 0));

/** One flight of the bee, hop by hop. */
export const beeRoute = petals.map((_, start) => {
  const rng = createRng(start + 1);
  const route = [start];
  while (route.length <= HOPS) route.push(hopFrom(route.at(-1)!, rng()));
  return route;
});

// ---------- the views ----------

/** Where a petal goes: multiplied by m, then moved by t. (`depth` and `normal` only in 3D.) */
export interface Place extends Partial<Standing> {
  m: Mat;
  t: Vec;
  /** Where its name goes, if that isn't just past its tip: from the same point as the petal. */
  name?: Vec;
}

export interface Line {
  pts: Vec[];
  colour: string;
  look?: 'faint' | 'dashed' | 'bold' | 'area';
}
export interface Dot {
  at: Vec;
  r: number;
  colour: string;
}
export interface Art {
  lines?: Line[];
  dots?: Dot[];
}

/** Everything that can be turned: the slider's number, and any others a view has (its matrix, its tilt). */
export interface Numbers {
  x: number;
  free: readonly number[];
}

export interface Knob {
  label: string;
  min: number;
  max: number;
  step: number;
  /** Opening the view runs the slider from here… */
  from: number;
  /** …to here. */
  start: number;
  unit?: string;
  /** Its end is its start again, so it can turn for ever. */
  round?: boolean;
}

export interface View {
  id: string;
  idea: string;
  title: string;
  knob: Knob;
  free?: readonly number[];
  /** What's written next to the petals ('hovered': too crowded for more than the one under the mouse). */
  labels: 'projects' | 'beds' | 'hovered';
  /** Names are at least this far from the middle, so they clear what's drawn there. */
  clear?: number;
  shape?: 'star';
  /** How far from the middle things get, if that's further than the stage does. */
  reach?: number;
  /** Its lines go over the petals, not under them. */
  over?: boolean;
  /** The bee's size, if the petals are small here. */
  bee?: number;
  place: (i: number, now: Numbers, picked: number) => Place;
  art?: (now: Numbers, picked: number) => Art;
  /** What it does to the garden behind the flower: only what's different from LAND (land.ts). */
  land: (now: Numbers, picked: number) => Partial<Land>;
  /** The matrix being used right now, and what it says about the picked project. */
  read: (now: Numbers, picked: number) => { name: string; matrix?: readonly (readonly number[])[]; note: string };
  /** Dragging anywhere from one point to another adds this much to x, and to each free number (a tilt first). */
  spin?: (from: Vec, to: Vec) => readonly number[];
  /** Handles to pull instead (dragging anywhere pulls the nearest): where they are, and what pulling one to a point sets. */
  grips?: (now: Numbers) => Vec[];
  pull?: (to: Vec, grip: number, now: Numbers) => Partial<Numbers>;
}

const HERE: Vec = [0, 0];
/** The middle of the flower in 3D: low enough to leave room for the petals standing up. */
const LILY_AT: Vec = [0, -0.12];
const E1: Vec = [1, 0];
const GREEN = 'var(--crayon-green)';
const INK = 'var(--crayon-graphite)';
const BLUE = 'var(--crayon-blue)';
const RED = 'var(--crayon-red)';
const PURPLE = 'var(--crayon-purple)';
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
export const fix = (n: number, digits = 2) => (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toFixed(digits);

/** An arrow from the middle to v. */
const arrow = (v: Vec, colour: string): Line => {
  if (norm(v) < 0.01) return { pts: [HERE, v], colour, look: 'bold' };
  const barb = (deg: number) => add(v, scale(0.09 / norm(v), apply(rotation(deg), v)));
  return { pts: [HERE, v, barb(152), v, barb(208)], colour, look: 'bold' };
};

/** The seeds in the middle of the bloom. */
const heart: Dot[] = Array.from({ length: 34 }, (_, k) => ({
  at: scale(0.021 * Math.sqrt(k), apply(rotation(137.5 * k), E1)),
  r: 0.011,
  colour: 'var(--crayon-brown)',
}));

// -- flower beds --

const B1: Vec = [0.56, 0];
const LEAN = 62;
const FLOWER = 0.36;

function flowerBeds(b1: Vec, b2: Vec): { place: (i: number) => Place; art: () => Required<Pick<Art, 'lines'>> } {
  const at = ([c1, c2]: Vec) => add(scale(c1, b1), scale(c2, b2));
  return {
    place: (i) => {
      const { bed, fan } = petals[i]!;
      return { m: mul(rotation(90 - fan * 44), diag(FLOWER)), t: at(bed.at) };
    },
    art: () => {
      const grid: Line[] = [
        ...[-2, -1, 0, 1, 2].map((c): Line => ({ pts: [at([c, -1.4]), at([c, 1.4])], colour: INK, look: 'faint' })),
        ...[-1, 0, 1].map((c): Line => ({ pts: [at([-2.4, c]), at([2.4, c])], colour: INK, look: 'faint' })),
      ];
      const stems = beds.flatMap(({ at: c }): Line[] => {
        const [x, y] = at(c);
        return [
          { pts: [[x, y], [x + 0.015, y - 0.12], [x - 0.01, y - 0.27]], colour: GREEN },
          { pts: [[x, y - 0.2], [x + 0.06, y - 0.15], [x + 0.12, y - 0.14], [x + 0.08, y - 0.2], [x, y - 0.22]], colour: GREEN },
        ];
      });
      return {
        lines: [...grid, ...stems, arrow(b1, RED), arrow(b2, BLUE)],
      };
    },
  };
}
/** The beds' two arrows as steps on the ground, for the rows of plants there. */
const inRows = (b2: Vec): Partial<Land> => ({ pitch: 21, away: 5, rows: 1, B: mul(diag(ROW / B1[0]), transpose([B1, b2])), grid: 0.5, mist: 0.9 });
const leaning = (deg: number): Vec => scale(0.62, apply(rotation(deg), E1));

// -- wind --

/** How much the wind shortens the petals on the blue line. */
const SQUASH = 0.55;
/** Symmetric, with eigenvectors along the second petal and at right angles to it: Q D Q^T. */
const Q = rotation(TURN);
const wind = (x: number): Mat => mul(mul(Q, diag(1 + 0.22 * x, 1 - SQUASH * x)), transpose(Q));

// -- bee --

const BLOOM_AT: Vec = [0, 0.04];
/** The likelier she's on it, the longer the petal. (The small power: 1 in 16 still has to look like a petal.) */
const likely = (p: number) => 0.28 + 0.97 * p ** 0.27;

/** Which petal she's on now (or halfway to), where on it she stands, and how the flower is turned. */
export function beeNow({ x, free: [tilt = 0, turn = 0] }: Numbers, picked: number): Pick<Perch, 'to' | 'midway' | 'R' | 'at'> {
  const now = beeAfter(x, picked);
  const stand = (hop: number): Vec3 => {
    const i = beeRoute[picked]![Math.max(0, hop)]!;
    return add3(spot(i * TURN, 0.66 * likely(now[i]!)), [0, 0, STANDS]);
  };
  const place = { to: stand(Math.ceil(x)), R: turn3(turn, tilt), at: BLOOM_AT };
  const k = Math.floor(x);
  if (k === x) return place;
  const [before, from] = [stand(k - 1), stand(k)];
  return { ...place, midway: { from: landed(from, direction([from[0] - before[0], from[1] - before[1]])), t: x - k } };
}

/** Everything the page needs to draw her. */
export interface Perch {
  /** Where she stands, in coordinates that R turns and `at` moves. */
  to: Vec3;
  /** She isn't there yet: the slider is this far (0 to 1) through her flight from here. */
  midway?: { from: Pose; t: number };
  R: Mat3;
  at: Vec;
  size: number;
  /** How high the ground is under a point, for her shadow (null: nothing there). */
  ground: (x: number, y: number) => number | null;
  /** The petals she can be behind, in 3D. */
  petals: readonly Screen[];
}

/** The flat views are drawn on the ground, and she stands on it, seen from this many degrees above it. */
const ABOVE = 50;
const FROM_ABOVE = turn3(0, ABOVE);
const level = () => 0;
const air = () => null;

/** The bee in any view: on the picked project, except where she follows her own dice. */
export function beeOn(view: View, now: Numbers, picked: number, { m, t }: Place): Perch {
  const standing = petals.flatMap((_, i): Screen[] => {
    const { m, normal } = view.place(i, now, picked);
    return normal ? [{ m: i === picked ? mul(m, diag(PICKED)) : m, normal }] : [];
  });
  if (view.id === 'markov') return { ...beeNow(now, picked), size: 1, ground: onBloom, petals: standing };
  if (view.id === 'lily') return { to: add3(perch(picked), [0, 0, STANDS]), R: turn3(now.x, now.free[0]!), at: LILY_AT, size: 1, ground: air, petals: standing };
  const size = view.bee ?? 1;
  const [x, y] = view.shape === 'star' ? t : add(t, apply(m, [0.66, 0]));
  // seen from above at an angle, the ground looks shorter from front to back
  return { to: [x, y / Math.sin((ABOVE * Math.PI) / 180), STANDS * size], R: FROM_ABOVE, at: HERE, size, ground: level, petals: [] };
}

// -- sunflower --

const SHRINK = 0.985;
const SEEDS = 260;
/** x_k = A^k x_0 for A = SHRINK times a rotation: turning k times and shrinking k times. */
const seedAt = (k: number, deg: number): Vec => scale(0.84 * SHRINK ** k, apply(rotation(k * deg), E1));

// -- stars --

/** Spread out like seeds, turned by the angles that keep every star clear of the other stars' names. */
const stars: Vec[] = petals.map((_, k) => {
  const [x, y] = apply(rotation(65 * k + 216), scale(Math.sqrt((k + 0.9) / N), E1));
  return [1.18 * x, y];
});

// -- waves --

const FLAT = 0.62;
const LOBE = 0.42;
/** The outline of the bloom, r = FLAT + LOBE |cos(N phi / 2)|, or the first n waves of its Fourier series. */
function outline(phi: number, n = Infinity): number {
  if (n === Infinity) return FLAT + LOBE * Math.abs(Math.cos((N * phi) / 2));
  let r = 2 / Math.PI;
  // (4.3 waves are four waves and 0.3 of the fifth)
  for (let k = 1; k < n + 1; k++) r += (Math.min(1, n + 1 - k) * (4 / Math.PI) * (-1) ** (k + 1) * Math.cos(k * N * phi)) / (4 * k * k - 1);
  return FLAT + LOBE * r;
}
/** Points on each of the N lobes, and the way to every point of the outline. */
const PER_LOBE = 60;
const ways = Array.from({ length: N * PER_LOBE + 1 }, (_, i): Vec => apply(rotation((i * 360) / (N * PER_LOBE)), E1));
const drawOutline = (n?: number): Vec[] => {
  // (the lobes are all the same, so one is enough to work out)
  const lobe = Array.from({ length: PER_LOBE }, (_, i) => outline((i * 2 * Math.PI) / (N * PER_LOBE), n));
  return ways.map((way, i) => scale(lobe[i % PER_LOBE]!, way));
};
const wanted = drawOutline();

// -- pond --

const Y2 = 2.2;
const form = (k: number): Mat => [[1, k / 2], [k / 2, Y2]];
const RINGS = [
  { size: 0.28, drops: 3 },
  { size: 0.55, drops: 5 },
  { size: 0.82, drops: Infinity },
];
/** The points of the ellipse x^T A x = size^2, by angle: undo the stretch along each principal axis, then turn by P. */
function ellipse(A: Mat, size: number): (deg: number) => Vec {
  const { values, P } = eigenSymmetric(A);
  const M = mul(P, diag(size / Math.sqrt(values[0]), size / Math.sqrt(values[1])));
  return (deg) => apply(M, apply(rotation(deg), E1));
}
const DROPS = RINGS.map((r) => r.drops);
function dropAt(i: number, A: Mat): Vec {
  const { ring, nth, of } = inRings(i, DROPS);
  return ellipse(A, RINGS[ring]!.size)(((nth + 0.25) / of) * 360);
}
/** Turns the circles round the flower into the ellipses x^T A x = constant: it's P D^(-1/2) P^T, the inverse of A's square root. */
export const unroot = (A: Mat): Mat => {
  const { values, P } = eigenSymmetric(A);
  return mul(mul(P, diag(1 / Math.sqrt(values[0]), 1 / Math.sqrt(values[1]))), transpose(P));
};
/** The clearing round the flower (land.ts), this many times wider, is the pond. */
const POND = 1.5;
/** Seen from straight above, from as far away as makes its edge the outer ripple. */
const POND_AWAY = FAR * ((0.94 * POND * CLEARING) / 0.92 - 1);
/** The pond's handle is where the outer ripple crosses this direction: only the xy term moves it. */
const DIAGONAL = apply(rotation(45), E1);

// -- any matrix --

/** How long 1 is on this view's grid. */
const UNIT = 0.62;
/** Halfway there (x = 0.5) is the matrix halfway between I and A. */
const partly = ({ x, free: [a = 1, b = 0, c = 0, d = 1] }: Numbers): Mat => [[1 + (a - 1) * x, b * x], [c * x, 1 + (d - 1) * x]];
/** A in steps of 0.05, and small enough to stay on the paper. */
export const entry = (n: number) => clamp(Math.round(n * 20) / 20, -2, 2);
/** Matrices worth trying, as a, b, c, d. */
export const tries: { name: string; free: readonly number[] }[] = [
  { name: 'stretch', free: [1.5, 0, 0, 0.6] },
  { name: 'shear', free: [1, 0.8, 0, 1] },
  { name: 'turn', free: [0.6, -0.8, 0.8, 0.6] },
  { name: 'flip', free: [0, 1, 1, 0] },
  { name: 'squash', free: [0.8, 0.8, 0.4, 0.4] },
];

/** Squares with sides 1, 1, 2, 3, 5, 8, 13, 21, each along the whole side of the ones before it, and a quarter turn in each. */
function goldenSpiral(): Line[] {
  let [left, bottom, right, top] = [0, 0, 1, 1];
  const squares: Vec[][] = [];
  const spiral: Vec[] = [];
  for (let k = 0; k < 8; k++) {
    // the first two are 1 by 1; after that they go on at the right, the top, the left, the bottom
    const way = (k + 3) % 4;
    const s = k === 0 ? 1 : way % 2 ? right - left : top - bottom;
    const [x, y] = k === 0 ? [0, 0] : ([[right, bottom], [left, top], [left - s, bottom], [left, bottom - s]] as const)[way]!;
    squares.push([[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]);
    const middle: Vec = ([[x, y + s], [x, y], [x + s, y], [x + s, y + s]] as const)[way]!;
    for (let q = 0; q <= 12; q++) spiral.push(add(middle, scale(s, apply(rotation(90 * (way - 1) + 7.5 * q), E1))));
    [left, bottom, right, top] = [Math.min(left, x), Math.min(bottom, y), Math.max(right, x + s), Math.max(top, y + s)];
  }
  const placed = (v: Vec) => scale(2.9 / (right - left), add(v, [-(left + right) / 2, -(bottom + top) / 2]));
  return [
    ...squares.map((pts): Line => ({ pts: pts.map(placed), colour: INK, look: 'faint' })),
    { pts: spiral.map(placed), colour: 'var(--crayon-orange)', look: 'bold' },
  ];
}

export const views: View[] = [
  {
    id: 'rotation',
    idea: 'Rotation matrices',
    title: 'One petal, turned',
    knob: { label: 'turn the flower', min: 0, max: 360, step: 1, from: 0, start: 0, unit: '°', round: true },
    labels: 'projects',
    place: (i, { x }) => ({ m: rotation(i * TURN + x), t: HERE }),
    art: () => ({ dots: heart }),
    land: ({ x }) => ({ yaw: x, pitch: 20, away: 3 }),
    read: ({ x }, i) => ({
      name: 'R',
      matrix: rotation(i * TURN + x),
      note: `${nameOf(i)} is the first petal turned by ${fix((i * TURN + x) % 360, 1)}°.`,
    }),
    spin: (from, to) => [((direction(to) - direction(from) + 540) % 360) - 180],
  },
  {
    id: 'lily',
    idea: 'Rotation in 3D',
    title: 'The whole flower',
    knob: { label: 'walk round it', min: 0, max: 360, step: 1, from: 0, start: 0, unit: '°', round: true },
    free: [34],
    labels: 'hovered',
    place: (i, { x, free }) => ({ ...lily(i, turn3(x, free[0]!)), t: LILY_AT }),
    art: ({ x, free }) => {
      const R = turn3(x, free[0]!);
      return {
        lines: stem(R).map((pts, i): Line => ({ pts: pts.map((p) => add(p, LILY_AT)), colour: GREEN, look: i ? 'area' : 'bold' })),
        dots: seeds(R).map((p) => ({ at: add(p, LILY_AT), r: 0.013, colour: 'var(--crayon-brown)' })),
      };
    },
    land: ({ x, free }) => ({ yaw: x, pitch: seenFrom(free[0]!), mist: 0.2 }),
    read: ({ x, free }, i) => {
      const R = turn3(x, free[0]!);
      const { depth } = lily(i, R);
      return { name: 'R', matrix: R, note: `${nameOf(i)}’s tip is ${fix(Math.abs(depth))} petals ${depth < 0 ? 'behind' : 'in front of'} the middle. That’s the number the projection throws away.` };
    },
    spin: (from, to) => [100 * (to[0] - from[0]), -70 * (to[1] - from[1])],
  },
  {
    id: 'matrix',
    bee: 0.85,
    reach: 1.9,
    over: true,
    idea: 'Determinants',
    title: 'Any matrix you like',
    knob: { label: 'how far it’s gone', min: 0, max: 1, step: 0.01, from: 0, start: 1 },
    free: [1.2, 0.5, 0.3, 0.8],
    labels: 'hovered',
    place: (i, now) => ({ m: mul(partly(now), mul(rotation(i * TURN), diag(UNIT))), t: HERE }),
    art: (now) => {
      const M = mul(partly(now), diag(UNIT));
      const line = (from: Vec, to: Vec, colour: string, look: Line['look'] = 'faint'): Line => ({ pts: [apply(M, from), apply(M, to)], colour, look });
      const corner = apply(M, [1, 1]);
      const [e1, e2] = transpose(M);
      return {
        lines: [
          ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((c) => [line([c, -4], [c, 4], BLUE), line([-4, c], [4, c], RED)]),
          { pts: [HERE, e1, corner, e2, HERE], colour: det(M) < 0 ? PURPLE : GREEN, look: 'area' },
          ...eigenvectors(partly(now)).map((v): Line => ({ pts: [scale(-1.3, v), scale(1.3, v)], colour: INK, look: 'dashed' })),
          arrow(e1, RED),
          arrow(e2, BLUE),
          ...(isFibonacci(now.free) ? goldenSpiral() : []),
        ],
      };
    },
    land: (now) => ({ pitch: 52, away: 9, A: partly(now), hills: 0.15, grid: 0.8, mist: 0.85 }),
    read: (now) => {
      const size = det(partly(now));
      const says =
        Math.abs(size) < 0.005
          ? 'everything is squashed onto one line, and no matrix can undo that'
          : size < 0
            ? `the garden is flipped over, with every area ${fix(-size)} times as big`
            : `every area is ${fix(size)} times as big`;
      const still = eigenvectors(partly(now)).length;
      return {
        name: 'A',
        matrix: [now.free.slice(0, 2), now.free.slice(2)],
        note: `Determinant ${fix(size)}: ${says}.${still ? ` The dashed ${still > 1 ? 'lines don’t' : 'line doesn’t'} turn: eigenvectors.` : ''}`,
      };
    },
    grips: (now) => transpose(mul(partly(now), diag(UNIT))).slice(),
    pull: (to, grip, { free }) => ({ x: 1, free: free.map((n, k) => (k % 2 === grip ? entry(to[k >> 1]! / UNIT) : n)) }),
  },
  {
    id: 'basis',
    bee: 0.62,
    idea: 'Basis and coordinates',
    title: 'The flower beds',
    knob: { label: 'lean the blue arrow', min: 35, max: 145, step: 1, from: 120, start: LEAN, unit: '°' },
    labels: 'beds',
    place: (i, { x }) => flowerBeds(B1, leaning(x)).place(i),
    art: ({ x }) => flowerBeds(B1, leaning(x)).art(),
    land: ({ x }) => inRows(leaning(x)),
    read: ({ x }, i) => {
      const { bed } = petals[i]!;
      const zero = bed.at[0] === 0 && bed.at[1] === 0;
      return {
        name: 'B',
        matrix: transpose([B1, leaning(x)]),
        note: `${nameOf(i)} grows at coordinates (${bed.at.join(', ')})${zero ? ': the zero vector, because it’s still a secret' : ''}.`,
      };
    },
    grips: ({ x }) => [leaning(x)],
    pull: (to) => ({ x: clamp((direction(to) + 450) % 360 - 90, 35, 145) }),
  },
  {
    id: 'gram-schmidt',
    bee: 0.62,
    idea: 'Gram–Schmidt',
    title: 'Tidying the beds',
    knob: { label: 'take away the overlap', min: 0, max: 100, step: 1, from: 0, start: 100, unit: '%' },
    labels: 'beds',
    place: (i, { x }) => flowerBeds(B1, straighten(leaning(LEAN), B1, x / 100)).place(i),
    art: ({ x }) => {
      const { lines } = flowerBeds(B1, straighten(leaning(LEAN), B1, x / 100)).art();
      return { lines: [...lines, { pts: [HERE, leaning(LEAN)], colour: BLUE, look: 'dashed' }] };
    },
    land: ({ x }) => inRows(straighten(leaning(LEAN), B1, x / 100)),
    read: ({ x }) => {
      const b2 = straighten(leaning(LEAN), B1, x / 100);
      const left = dot(B1, b2);
      return {
        name: 'B',
        matrix: transpose([B1, b2]),
        note: `red · blue = ${fix(left, 3)}${Math.abs(left) < 1e-9 ? '. Zero, so they’re orthogonal.' : '. It has to reach 0.'}`,
      };
    },
    grips: ({ x }) => [straighten(leaning(LEAN), B1, x / 100)],
    // (the red arrow is along the x-axis, so the overlap is how far right the blue one points)
    pull: (to) => ({ x: 100 * clamp(1 - to[0] / leaning(LEAN)[0]) }),
  },
  {
    id: 'eigen',
    idea: 'Eigenvectors',
    title: 'Wind in the petals',
    knob: { label: 'wind', min: 0, max: 1, step: 0.01, from: 0, start: 0.75 },
    labels: 'projects',
    place: (i, { x }) => ({ m: mul(wind(x), rotation(i * TURN)), t: HERE }),
    art: () => ({
      lines: [
        ...petals.map((_, i): Line => ({ pts: [HERE, scale(1.12, apply(rotation(i * TURN), E1))], colour: INK, look: 'faint' })),
        ...transpose(Q).map((v, i): Line => ({ pts: [scale(-1.32, v), scale(1.32, v)], colour: i ? BLUE : RED, look: 'dashed' })),
      ],
      dots: heart,
    }),
    land: ({ x }) => ({ pitch: 15, away: 2, A: wind(x), wind: 0.05 + x }),
    read: ({ x }, i) => {
      const before = apply(rotation(i * TURN), E1);
      const after = apply(wind(x), before);
      const turned = angleBetween(before, after) ?? 0;
      const still = [Q[0][0] * before[0] + Q[1][0] * before[1], Q[0][1] * before[0] + Q[1][1] * before[1]].some((c) => Math.abs(c) < 1e-9);
      return {
        name: 'A',
        matrix: wind(x),
        note: still
          ? `${nameOf(i)} is on an eigenvector: it didn’t turn, it’s just ${fix(norm(after))} times as long. That number is its eigenvalue.`
          : `${nameOf(i)} was turned by ${fix(turned, 1)}°, so it isn’t an eigenvector.`,
      };
    },
    // the tip of the petal on the blue line: pushing it in is more wind
    grips: ({ x }) => [scale(1 - SQUASH * x, transpose(Q)[1])],
    pull: (to) => ({ x: clamp((1 - dot(to, transpose(Q)[1])) / SQUASH) }),
  },
  {
    id: 'spiral',
    bee: 0.6,
    idea: 'Complex eigenvalues',
    title: 'The sunflower',
    knob: { label: 'turn per seed', min: 90, max: 179, step: 0.1, from: 120, start: 137.5, unit: '°' },
    labels: 'projects',
    place: (i, { x }) => ({ m: mul(rotation(i * x), diag(0.34 * SHRINK ** i)), t: seedAt(i, x) }),
    art: ({ x }) => ({
      dots: Array.from({ length: SEEDS }, (_, j) => ({
        at: seedAt(j + N, x),
        r: 0.034 * SHRINK ** j,
        colour: j % 3 ? 'var(--crayon-yellow)' : 'var(--crayon-orange)',
      })),
    }),
    land: ({ x }) => ({ pitch: 72, away: 13, spiral: 1, turn: x, hills: 0, mist: 0.7 }),
    read: ({ x }, i) => ({
      name: 'A',
      matrix: mul(diag(SHRINK), rotation(x)),
      note: `Eigenvalues ${fix(SHRINK * Math.cos((x * Math.PI) / 180))} ± ${fix(SHRINK * Math.sin((x * Math.PI) / 180))}i. ${nameOf(i)} is the start multiplied by A ${i} times.`,
    }),
    // the second seed is turned exactly once
    grips: ({ x }) => [seedAt(1, x)],
    pull: (to) => ({ x: clamp((direction(to) + 360) % 360, 90, 179) }),
  },
  {
    id: 'markov',
    idea: 'Markov chains',
    title: 'Where the bee goes',
    knob: { label: 'hops', min: 0, max: HOPS, step: 1, from: 0, start: 4 },
    labels: 'projects',
    free: [46, 0],
    place: (i, { x, free: [tilt = 0, turn = 0] }, picked) => {
      const R = turn3(turn, tilt);
      const size = likely(beeAfter(x, picked)[i]!);
      return { ...bloom(R, i * TURN, size), t: BLOOM_AT, name: flat(R, spot(i * TURN, Math.max(size, 1.04))) };
    },
    art: ({ free: [tilt = 0, turn = 0] }) => {
      const R = turn3(turn, tilt);
      return {
        // (from a little way down, or its top would show between the seeds, but from the side it would hang loose)
        lines: [{ pts: stem(R)[0]!.slice(Math.round(4 * Math.sin((tilt * Math.PI) / 180))).map((p) => add(p, BLOOM_AT)), colour: GREEN, look: 'bold' }],
        dots: seeds(R).map((p) => ({ at: add(p, BLOOM_AT), r: 0.013, colour: 'var(--crayon-brown)' })),
      };
    },
    land: ({ x, free: [tilt = 0, turn = 0] }, picked) => ({ yaw: turn, pitch: seenFrom(tilt), often: beeAfter(x, picked).map((p) => 1.5 * likely(p)), mist: 0.4 }),
    read: ({ x: at }, picked) => {
      const x = Math.round(at);
      const now = beeAfter(x, picked);
      const top = now.indexOf(Math.max(...now));
      return {
        name: 'P',
        note:
          x === 0
            ? `She starts on ${nameOf(picked)}, for certain.`
            : `${x} ${x === 1 ? 'hop' : 'hops'} after ${nameOf(picked)}, she’s most likely on ${nameOf(top)} (${fix(now[top]! * 100, 0)}%). This time she’s on ${nameOf(beeRoute[picked]![x]!)}.`,
      };
    },
    spin: (from, to) => [0, -70 * (to[1] - from[1]), 100 * (to[0] - from[0])],
  },
  {
    id: 'angle',
    bee: 0.62,
    idea: 'Angle and orthogonality',
    title: 'The constellation',
    knob: { label: 'join angles under', min: 30, max: 90, step: 1, from: 30, start: 68, unit: '°' },
    labels: 'projects',
    shape: 'star',
    place: (i) => ({ m: diag(0.3), t: stars[i]! }),
    art: ({ x }, picked) => ({
      lines: petals.flatMap((_, i) =>
        petals.slice(i + 1).flatMap((_, d): Line[] => {
          const j = i + 1 + d;
          const angle = angles[i]![j]!;
          if (angle === null || angle >= x - 1e-9) return [];
          return [{ pts: [stars[i]!, stars[j]!], colour: i === picked || j === picked ? RED : BLUE, ...(i === picked || j === picked ? {} : { look: 'faint' as const }) }];
        }),
      ),
    }),
    land: () => ({ pitch: 7, stars: 1, mist: 0.88 }),
    read: (_, i) => {
      if (norm(toolVectors[i]!) === 0) return { name: '', note: `${nameOf(i)} hasn’t told anyone its tools yet. That’s the zero vector, and it has no angle to anything.` };
      const near = petals
        .map((_, j) => ({ j, angle: j === i ? null : angleBetween(toolVectors[i]!, toolVectors[j]!) }))
        .filter((n): n is { j: number; angle: number } => n.angle !== null)
        .sort((a, b) => a.angle - b.angle);
      const right = near.filter((n) => n.angle > 90 - 1e-6).length;
      const best = near[0]!;
      return {
        name: '',
        note:
          right === near.length
            ? `${nameOf(i)} is orthogonal to every other project.`
            : `${nameOf(i)} is closest to ${nameOf(best.j)}: ${fix(best.angle, 0)}° apart. It’s orthogonal to ${right} others.`,
      };
    },
  },
  {
    id: 'waves',
    idea: 'Fourier series',
    title: 'A flower made of waves',
    knob: { label: 'waves', min: 0, max: 10, step: 1, from: 0, start: 4 },
    labels: 'projects',
    clear: 1.05,
    place: (i) => ({ m: mul(rotation(i * TURN), diag(0.88)), t: HERE }),
    art: ({ x }) => ({
      lines: [
        { pts: wanted, colour: INK, look: 'dashed' },
        { pts: drawOutline(x), colour: RED, look: 'bold' },
      ],
      dots: heart,
    }),
    land: ({ x }) => ({ pitch: 20, away: 7, hills: 0.1, ripples: 1, waves: x }),
    read: ({ x: at }) => {
      const x = Math.round(at);
      let worst = 0;
      for (let k = 0; k <= 200; k++) worst = Math.max(worst, Math.abs(outline((k * 2 * Math.PI) / N / 200) - outline((k * 2 * Math.PI) / N / 200, x)));
      return { name: '', note: `${x === 0 ? 'No waves: just a circle' : `${x} ${x === 1 ? 'wave' : 'waves'}`}. The furthest it’s off is ${fix((worst / LOBE) * 100, 0)}% of a petal’s bump.` };
    },
  },
  {
    id: 'quadratic',
    bee: 0.55,
    idea: 'Quadratic forms',
    title: 'Drops on a pond',
    knob: { label: 'the xy term, k', min: -2, max: 2, step: 0.05, from: -2, start: 1.3 },
    labels: 'hovered',
    place: (i, { x }) => {
      const A = form(x);
      const t = dropAt(i, A);
      // each drop points straight out of its ripple: that's the direction of Ax
      return { m: mul(rotation(direction(apply(A, t))), diag(0.25)), t };
    },
    art: ({ x }) => {
      const A = form(x);
      const { values, P } = eigenSymmetric(A);
      const ring = (size: number): Vec[] => {
        const at = ellipse(A, size);
        return Array.from({ length: 97 }, (_, i) => at(i * 3.75));
      };
      return {
        lines: [
          ...RINGS.map(({ size }): Line => ({ pts: ring(size), colour: BLUE })),
          ...RINGS.map(({ size }): Line => ({ pts: ring(size + 0.05), colour: BLUE, look: 'faint' })),
          ...transpose(P).map((v, i): Line => {
            const reach = 1 / Math.sqrt(values[i]!);
            return { pts: [scale(-reach, v), scale(reach, v)], colour: i ? GREEN : RED, look: 'dashed' };
          }),
        ],
      };
    },
    land: ({ x }) => ({ pitch: 86, away: POND_AWAY, A: mul(diag(POND), unroot(form(x))), pond: 1, S: mul(diag((0.94 * POND * CLEARING) ** -2), form(x)), hills: 0, mist: 0.35 }),
    read: ({ x }) => {
      const { values } = eigenSymmetric(form(x));
      return {
        name: 'A',
        matrix: form(x),
        note: `x² ${x < 0 ? '−' : '+'} ${fix(Math.abs(x))}xy + ${Y2}y². Eigenvalues ${fix(values[0])} and ${fix(values[1])}: both positive, so the ripples close up.`,
      };
    },
    // on the diagonal r² (1 + k + Y2) / 2 = size², for one way or the other
    grips: ({ x }) => [scale(RINGS[2]!.size / Math.sqrt((1 + x + Y2) / 2), DIAGONAL)],
    pull: (to) => ({ x: clamp((2 * RINGS[2]!.size ** 2) / Math.max(0.01, dot(to, DIAGONAL)) ** 2 - 1 - Y2, -2, 2) }),
  },
];
