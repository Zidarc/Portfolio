import { projects, type Bed, type Project } from '../data/projects.ts';
import {
  add, angleBetween, apply, diag, direction, dot, eigenSymmetric, mul, norm, rotation, scale, step, straighten, transpose,
  type Mat, type Vec,
} from './linalg.ts';

/*
 * One petal is one project. A view re-plants the same petals using one idea from linear algebra, with one number
 * to turn. Lengths are in petals: the first petal is e1, from (0, 0) to (1, 0).
 * Section numbers are from Anton & Kaul, Elementary Linear Algebra, 12th edition.
 */

// ---------- the flower beds ----------

interface BedPlan {
  id: Bed;
  name: string;
  /** Coordinates of the flower, relative to whatever basis the bed is laid out with. */
  at: Vec;
  /** Section 4.3: its colour is this much red, yellow and blue crayon. */
  mix: readonly [number, number, number];
}

/** In colour order, so the whole bloom fades from one crayon to the next. */
const BEDS: BedPlan[] = [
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

export const petals: Petal[] = BEDS.flatMap((bed) => {
  const own = projects.filter((p) => p.bed === bed.id);
  return own.map((project, i) => ({ project, bed, fan: i - (own.length - 1) / 2, colour: mixed(bed.mix) }));
});
export const beds = BEDS;

const N = petals.length;
const TURN = 360 / N;
const nameOf = (i: number) => petals[i]!.project.name;

// ---------- which projects are alike ----------

const tools = [...new Set(projects.flatMap((p) => p.stack))];
/** Each project as a vector: a 1 for every tool it uses. */
const toolVectors = petals.map(({ project }) => tools.map((t) => Number(project.stack.includes(t))));

/** Hop weights: the tools two projects share, plus a little so the bee can get anywhere (which makes the chain regular). */
const HOP_ANYWHERE = 0.15;
/** The transition matrix, by columns: column j is where the bee goes from petal j. Each adds up to 1. */
export const hops = toolVectors.map((u, j) => {
  const weights = toolVectors.map((v, i) => (i === j ? 0 : dot(u, v) + HOP_ANYWHERE));
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / total);
});

export function beeAfter(n: number, start: number): number[] {
  let x = petals.map((_, i) => Number(i === start));
  for (let k = 0; k < n; k++) x = step(hops, x);
  return x;
}

// ---------- the views ----------

/** Where a petal goes: multiplied by m, then moved by t. */
export interface Place {
  m: Mat;
  t: Vec;
}

export interface Line {
  pts: Vec[];
  colour: string;
  look?: 'faint' | 'dashed' | 'bold';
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

export interface View {
  id: string;
  section: string;
  idea: string;
  title: string;
  /** Not in the course I took: read up for this page. */
  extra?: boolean;
  /** What it does here, in plain words. */
  say: string;
  knob: { label: string; min: number; max: number; step: number; start: number; unit?: string };
  /** What's written next to the petals ('picked': too crowded for more than the picked one and the one under the mouse). */
  labels: 'projects' | 'beds' | 'picked';
  /** Names are at least this far from the middle, so they clear what's drawn there. */
  clear?: number;
  shape?: 'star';
  place: (i: number, x: number, picked: number) => Place;
  art?: (x: number, picked: number) => Art;
  /** The matrix being used right now, and what it says about the picked project. */
  read: (x: number, picked: number) => { name: string; matrix?: Mat; note: string };
}

const HERE: Vec = [0, 0];
const E1: Vec = [1, 0];
const GREEN = 'var(--crayon-green)';
const INK = 'var(--crayon-graphite)';
const BLUE = 'var(--crayon-blue)';
const RED = 'var(--crayon-red)';
const fix = (n: number, digits = 2) => (Math.abs(n) < 0.5 * 10 ** -digits ? 0 : n).toFixed(digits);

/** An arrow from the middle to v. */
const arrow = (v: Vec, colour: string): Line => {
  const barb = (deg: number) => add(v, scale(0.09 / norm(v), apply(rotation(deg), v)));
  return { pts: [HERE, v, barb(152), v, barb(208)], colour, look: 'bold' };
};

/** The seeds in the middle of the bloom. */
const heart: Dot[] = Array.from({ length: 34 }, (_, k) => ({
  at: scale(0.021 * Math.sqrt(k), apply(rotation(137.5 * k), E1)),
  r: 0.011,
  colour: 'var(--crayon-brown)',
}));

// -- flower beds (4.5 and 6.3) --

const B1: Vec = [0.56, 0];
const LEAN = 62;
const FLOWER = 0.36;

function flowerBeds(b1: Vec, b2: Vec): Pick<View, 'art'> & { place: (i: number) => Place } {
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
      const stems = BEDS.flatMap(({ at: c }): Line[] => {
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
const leaning = (deg: number): Vec => scale(0.62, apply(rotation(deg), E1));

// -- wind (5.1) --

/** Symmetric, with eigenvectors along the second petal and at right angles to it: Q D Q^T. */
const Q = rotation(TURN);
const wind = (x: number): Mat => mul(mul(Q, diag(1 + 0.22 * x, 1 - 0.55 * x)), transpose(Q));

// -- sunflower (5.3) --

const SHRINK = 0.985;
const SEEDS = 260;
/** x_k = A^k x_0 for A = SHRINK times a rotation: turning k times and shrinking k times. */
const seedAt = (k: number, deg: number): Vec => scale(0.84 * SHRINK ** k, apply(rotation(k * deg), E1));

// -- stars (6.2) --

const stars: Vec[] = petals.map((_, k) => {
  const [x, y] = apply(rotation(137.5 * k + 20), scale(Math.sqrt((k + 0.4) / N), E1));
  return [1.2 * x, 0.98 * y];
});

// -- waves (6.6) --

const FLAT = 0.62;
const LOBE = 0.42;
/** The outline of the bloom, r = FLAT + LOBE |cos(N phi / 2)|, or the first n waves of its Fourier series. */
function outline(phi: number, n = Infinity): number {
  if (n === Infinity) return FLAT + LOBE * Math.abs(Math.cos((N * phi) / 2));
  let r = 2 / Math.PI;
  for (let k = 1; k <= n; k++) r += ((4 / Math.PI) * (-1) ** (k + 1) * Math.cos(k * N * phi)) / (4 * k * k - 1);
  return FLAT + LOBE * r;
}
const drawOutline = (n?: number): Vec[] =>
  Array.from({ length: 961 }, (_, i) => {
    const phi = (i * 2 * Math.PI) / 960;
    return scale(outline(phi, n), [Math.cos(phi), Math.sin(phi)]);
  });

// -- pond (7.3) --

const Y2 = 2.2;
const form = (k: number): Mat => [[1, k / 2], [k / 2, Y2]];
const RINGS = [
  { size: 0.28, drops: 3 },
  { size: 0.55, drops: 5 },
  { size: 0.82, drops: Infinity },
];
/** The point of the ellipse x^T A x = size^2 at `deg`: undo the stretch along each principal axis, then turn by P. */
function onEllipse(A: Mat, size: number, deg: number): Vec {
  const { values, P } = eigenSymmetric(A);
  return apply(mul(P, diag(size / Math.sqrt(values[0]), size / Math.sqrt(values[1]))), apply(rotation(deg), E1));
}
function dropAt(i: number, A: Mat): Vec {
  let before = 0;
  for (const { size, drops } of RINGS) {
    const count = Math.min(drops, N - before);
    if (i < before + count) return onEllipse(A, size, ((i - before + 0.25) * 360) / count);
    before += count;
  }
  return HERE;
}

export const views: View[] = [
  {
    id: 'rotation',
    section: '1.8',
    idea: 'Rotation matrices',
    title: 'One petal, turned',
    say: `I only drew one petal. The other ${N - 1} are that petal multiplied by a rotation matrix.`,
    knob: { label: 'turn the flower', min: 0, max: 360, step: 1, start: 0, unit: '°' },
    labels: 'projects',
    place: (i, x) => ({ m: rotation(i * TURN + x), t: HERE }),
    art: () => ({ dots: heart }),
    read: (x, i) => ({
      name: 'R',
      matrix: rotation(i * TURN + x),
      note: `${nameOf(i)} is the first petal turned by ${fix((i * TURN + x) % 360, 1)}°.`,
    }),
  },
  {
    id: 'basis',
    section: '4.5',
    idea: 'Basis and coordinates',
    title: 'The flower beds',
    say: 'Each kind of project is one flower. Its spot is so many steps along the red arrow and so many along the blue one. Lean the blue arrow over: the whole bed leans, but nobody’s coordinates change.',
    knob: { label: 'lean the blue arrow', min: 35, max: 145, step: 1, start: LEAN, unit: '°' },
    labels: 'beds',
    place: (i, x) => flowerBeds(B1, leaning(x)).place(i),
    art: (x, i) => flowerBeds(B1, leaning(x)).art!(x, i),
    read: (x, i) => {
      const { bed } = petals[i]!;
      const zero = bed.at[0] === 0 && bed.at[1] === 0;
      return {
        name: 'B',
        matrix: transpose([B1, leaning(x)]),
        note: `${nameOf(i)} grows at coordinates (${bed.at.join(', ')})${zero ? ': the zero vector, because it’s still a secret' : ''}.`,
      };
    },
  },
  {
    id: 'eigen',
    section: '5.1',
    idea: 'Eigenvectors',
    title: 'Wind in the petals',
    say: 'A matrix blows on the flower and nearly every petal swings round. The ones on the two dashed lines don’t: they only get longer or shorter. Those directions are the eigenvectors.',
    knob: { label: 'wind', min: 0, max: 1, step: 0.01, start: 0.75 },
    labels: 'projects',
    place: (i, x) => ({ m: mul(wind(x), rotation(i * TURN)), t: HERE }),
    art: () => ({
      lines: [
        ...petals.map((_, i): Line => ({ pts: [HERE, scale(1.12, apply(rotation(i * TURN), E1))], colour: INK, look: 'faint' })),
        ...transpose(Q).map((v, i): Line => ({ pts: [scale(-1.32, v), scale(1.32, v)], colour: i ? BLUE : RED, look: 'dashed' })),
      ],
      dots: heart,
    }),
    read: (x, i) => {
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
  },
  {
    id: 'spiral',
    section: '5.3',
    idea: 'Complex eigenvalues',
    title: 'The sunflower',
    extra: true,
    say: 'One matrix, used over and over. It turns every seed and shrinks it a little, and a matrix that turns everything has complex eigenvalues. 137.5° is the angle real sunflowers use, because the seeds never line up. Try 120° or 90° to see them line up.',
    knob: { label: 'turn per seed', min: 90, max: 179, step: 0.1, start: 137.5, unit: '°' },
    labels: 'projects',
    place: (i, x) => ({ m: mul(rotation(i * x), diag(0.34 * SHRINK ** i)), t: seedAt(i, x) }),
    art: (x) => ({
      dots: Array.from({ length: SEEDS }, (_, j) => ({
        at: seedAt(j + N, x),
        r: 0.034 * SHRINK ** j,
        colour: j % 3 ? 'var(--crayon-yellow)' : 'var(--crayon-orange)',
      })),
    }),
    read: (x, i) => ({
      name: 'A',
      matrix: mul(diag(SHRINK), rotation(x)),
      note: `Eigenvalues ${fix(SHRINK * Math.cos((x * Math.PI) / 180))} ± ${fix(SHRINK * Math.sin((x * Math.PI) / 180))}i. ${nameOf(i)} is the start multiplied by A ${i} times.`,
    }),
  },
  {
    id: 'markov',
    section: '5.5',
    idea: 'Markov chains',
    title: 'Where the bee goes',
    say: 'A bee hops between projects, more often to ones built with the same tools. The bigger the petal, the likelier she’s on it. Pick any petal to start from: after enough hops the flower always settles into the same shape.',
    knob: { label: 'hops', min: 0, max: 12, step: 1, start: 1 },
    labels: 'projects',
    clear: 0.86,
    place: (i, x, picked) => ({ m: mul(rotation(i * TURN), diag(0.22 + 1.05 * Math.sqrt(beeAfter(x, picked)[i]!))), t: HERE }),
    art: () => ({ dots: heart }),
    read: (x, picked) => {
      const now = beeAfter(x, picked);
      const top = now.indexOf(Math.max(...now));
      return {
        name: 'P',
        note:
          x === 0
            ? `She starts on ${nameOf(picked)}, for certain.`
            : `${x} ${x === 1 ? 'hop' : 'hops'} after ${nameOf(picked)}, she’s most likely on ${nameOf(top)} (${fix(now[top]! * 100, 0)}%).`,
      };
    },
  },
  {
    id: 'angle',
    section: '6.2',
    idea: 'Angle and orthogonality',
    title: 'The constellation',
    say: 'Write each project as a vector with a 1 for every tool it uses. Two projects with a small angle between them are alike, so a line joins them. At 90° they share nothing at all: they’re orthogonal.',
    knob: { label: 'join angles under', min: 30, max: 90, step: 1, start: 68, unit: '°' },
    labels: 'projects',
    shape: 'star',
    place: (i) => ({ m: diag(0.3), t: stars[i]! }),
    art: (x, picked) => ({
      lines: petals.flatMap((_, i) =>
        petals.slice(i + 1).flatMap((_, d): Line[] => {
          const j = i + 1 + d;
          const angle = angleBetween(toolVectors[i]!, toolVectors[j]!);
          if (angle === null || angle >= x - 1e-9) return [];
          return [{ pts: [stars[i]!, stars[j]!], colour: i === picked || j === picked ? RED : BLUE, ...(i === picked || j === picked ? {} : { look: 'faint' as const }) }];
        }),
      ),
    }),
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
    id: 'gram-schmidt',
    section: '6.3',
    idea: 'Gram–Schmidt',
    title: 'Tidying the beds',
    say: 'The leaning flower beds again. Take away the part of the blue arrow that points along the red one, and what’s left is exactly at right angles.',
    knob: { label: 'take away the overlap', min: 0, max: 100, step: 1, start: 45, unit: '%' },
    labels: 'beds',
    place: (i, x) => flowerBeds(B1, straighten(leaning(LEAN), B1, x / 100)).place(i),
    art: (x, i) => {
      const art = flowerBeds(B1, straighten(leaning(LEAN), B1, x / 100)).art!(x, i);
      return { ...art, lines: [...art.lines!, { pts: [HERE, leaning(LEAN)], colour: BLUE, look: 'dashed' }] };
    },
    read: (x) => {
      const b2 = straighten(leaning(LEAN), B1, x / 100);
      const left = dot(B1, b2);
      return {
        name: 'B',
        matrix: transpose([B1, b2]),
        note: `red · blue = ${fix(left, 3)}${Math.abs(left) < 1e-9 ? '. Zero, so they’re orthogonal.' : '. It has to reach 0.'}`,
      };
    },
  },
  {
    id: 'waves',
    section: '6.6',
    idea: 'Fourier series',
    title: 'A flower made of waves',
    extra: true,
    say: 'The dashed line is the outline I want. Start from a circle and add one wave at a time. Each wave is orthogonal to the others, so adding one never spoils the ones before it.',
    knob: { label: 'waves', min: 0, max: 10, step: 1, start: 1 },
    labels: 'projects',
    clear: 1.05,
    place: (i) => ({ m: mul(rotation(i * TURN), diag(0.88)), t: HERE }),
    art: (x) => ({
      lines: [
        { pts: drawOutline(), colour: INK, look: 'dashed' },
        { pts: drawOutline(x), colour: RED, look: 'bold' },
      ],
      dots: heart,
    }),
    read: (x) => {
      let worst = 0;
      for (let k = 0; k <= 200; k++) worst = Math.max(worst, Math.abs(outline((k * 2 * Math.PI) / N / 200) - outline((k * 2 * Math.PI) / N / 200, x)));
      return { name: '', note: `${x === 0 ? 'No waves: just a circle' : `${x} ${x === 1 ? 'wave' : 'waves'}`}. The furthest it’s off is ${fix((worst / LOBE) * 100, 0)}% of a petal’s bump.` };
    },
  },
  {
    id: 'quadratic',
    section: '7.3',
    idea: 'Quadratic forms',
    title: 'Drops on a pond',
    say: 'Petals fall on a pond and the ripples are ellipses: the places where one quadratic form has the same value. The dashed axes are the eigenvectors of its matrix, always at right angles.',
    knob: { label: 'the xy term, k', min: -2, max: 2, step: 0.05, start: 1.3 },
    labels: 'picked',
    place: (i, x) => {
      const A = form(x);
      const t = dropAt(i, A);
      // each drop points straight out of its ripple: that's the direction of Ax
      return { m: mul(rotation(direction(apply(A, t))), diag(0.25)), t };
    },
    art: (x) => {
      const A = form(x);
      const { values, P } = eigenSymmetric(A);
      const ring = (size: number): Vec[] => Array.from({ length: 97 }, (_, i) => onEllipse(A, size, i * 3.75));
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
    read: (x) => {
      const { values } = eigenSymmetric(form(x));
      return {
        name: 'A',
        matrix: form(x),
        note: `x² ${x < 0 ? '−' : '+'} ${fix(Math.abs(x))}xy + ${Y2}y². Eigenvalues ${fix(values[0])} and ${fix(values[1])}: both positive, so the ripples close up.`,
      };
    },
  },
];
