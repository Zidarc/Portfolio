import { about, add3, apply3, scale3, sized, times, type Mat3, type Vec3 } from './linalg.ts';
import { toward } from './lily.ts';

/*
 * Everything that grows in the garden behind the flower. Each plant is a list of matrices: every petal, leaf and blade
 * of grass is the one petal drawing (petal.ts) times its own, and a tree is the same three matrices multiplied with
 * each other again and again. Lengths are in petals, z points up, and the plant stands at (0, 0, 0).
 */

/** Which crayon a part is coloured with. 0 is the plant's own. */
export const INKS = ['own', 'red', 'orange', 'yellow', 'blue', 'purple', 'pink', 'white', 'brown', 'leaf', 'moss', 'bark'] as const;
export type Ink = (typeof INKS)[number];
export const inkOf = (ink: Ink) => INKS.indexOf(ink);

/** Where each drawing is in the picture they're all in (Meadow.tsx): left, top, width and height, from 0 to 1. */
export const SHEET = {
  petal: [0, 0, 0.5, 0.46],
  stroke: [0.52, 0.04, 0.46, 0.08],
  heart: [0, 0.5, 0.25, 0.5],
  flower: [0.25, 0.5, 0.25, 0.5],
  star: [0.5, 0.5, 0.25, 0.5],
} as const;
type Drawn = keyof typeof SHEET;

/** Numbers for one corner: where it is (3), the way its stroke goes (3), its place in the picture (2), half its stroke's width, ink, light. */
export const CORNER = 11;

export interface Mesh {
  corners: number[];
  faces: number[];
}

const uv = (drawn: Drawn, u: number, v: number) => {
  const [x, y, w, h] = SHEET[drawn];
  return [x + u * w, y + v * h];
};

/** The way up. */
const UP: Vec3 = [0, 0, 1];
const FLAT: Mat3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/** Builds one plant. */
function grow(build: (put: ReturnType<typeof tools>) => void): Mesh {
  const mesh: Mesh = { corners: [], faces: [] };
  build(tools(mesh));
  return mesh;
}

interface PetalLook {
  ink?: Ink;
  /** How much its tip bends towards `to` (up, unless said otherwise). */
  bend?: number;
  to?: Vec3;
  /** 1 is as bright as its crayon. */
  light?: number;
}

function tools({ corners, faces }: Mesh) {
  const strip = (rows: { l: number[]; r: number[] }[]) => {
    const first = corners.length / CORNER;
    rows.forEach(({ l, r }, i) => {
      corners.push(...l, ...r);
      const at = first + 2 * i;
      if (i) faces.push(at - 2, at - 1, at, at - 1, at + 1, at);
    });
  };

  /** The petal drawing times the matrix with these two columns, moved to `at`: (1, 0) goes to `along`, (0, 1) to `across`. */
  const petal = (at: Vec3, along: Vec3, across: Vec3, { ink = 'own', bend = 0, to = UP, light = 1 }: PetalLook = {}) => {
    const row = (u: number) => {
      const x = 1.08 * u;
      const middle = add3(add3(at, scale3(x, along)), scale3(bend * x * x, to));
      const corner = (side: number) => [...add3(middle, scale3(0.25 * side, across)), 0, 0, 0, ...uv('petal', u, (side + 1) / 2), 0, inkOf(ink), light * (0.86 + 0.14 * u)];
      return { l: corner(-1), r: corner(1) };
    };
    strip((bend ? [0, 0.4, 0.72, 1] : [0, 1]).map(row));
  };

  /** A crayon stroke through these points. It's as wide from every side, like a stem is. */
  const stroke = (points: Vec3[], wide: number, ink: Ink, end = wide, light = 1) =>
    strip(points.map((p, i) => {
      const t = i / (points.length - 1);
      const way = add3(points[Math.min(i + 1, points.length - 1)]!, scale3(-1, points[Math.max(0, i - 1)]!));
      const corner = (side: number) => [...p, ...way, ...uv('stroke', t, (side + 1) / 2), side * (wide + (end - wide) * t), inkOf(ink), light];
      return { l: corner(-1), r: corner(1) };
    }));

  /** The seeds in a flower, lying flat in the plane of F. */
  const heart = (at: Vec3, F: Mat3, r: number, ink: Ink) => {
    const corner = (x: number, y: number) => [...add3(at, apply3(F, [x * r, y * r, 0.12 * r])), 0, 0, 0, ...uv('heart', (x + 1) / 2, (y + 1) / 2), 0, inkOf(ink), 1];
    strip([{ l: corner(-1, -1), r: corner(1, -1) }, { l: corner(-1, 1), r: corner(1, 1) }]);
  };

  return { petal, stroke, heart };
}
type Tools = ReturnType<typeof tools>;

interface Ring {
  petals: number;
  /** How steeply they stand, in degrees. */
  up: number;
  size: number;
  wide?: number;
  bend?: number;
  ink?: Ink;
  light?: number;
}

/** Petals in rings, each turned a bit further than the one before it. F turns the whole head. */
function head({ petal, heart }: Tools, at: Vec3, F: Mat3, rings: Ring[], seeds?: { r: number; ink: Ink }) {
  rings.forEach(({ petals, up, size, wide = 1, bend = 0, ink, light }, ring) => {
    for (let k = 0; k < petals; k++) {
      const round = (k / petals) * 360 + ring * 25;
      petal(at, apply3(F, scale3(size, toward(round, up))), apply3(F, scale3(size * wide, toward(round + 90, 0))), { ink, light, bend: bend * size, to: apply3(F, UP) });
    }
  });
  if (seeds) heart(at, F, seeds.r, seeds.ink);
}

/** A stem that bends a little, with leaves on it. Returns where it ends. */
function stalk({ petal, stroke }: Tools, high: number, { bend = 0.08, wide = 0.018, leaves = 2, leaf = 0.3, up = 35 } = {}): Vec3 {
  const at = (t: number): Vec3 => [bend * t * t, 0, high * t];
  stroke(Array.from({ length: 5 }, (_, i) => at(i / 4)), wide, 'leaf', wide * 0.8, 0.86);
  for (let k = 0; k < leaves; k++) {
    const round = 200 * k + 30;
    petal(at(0.12 + (0.5 * k) / Math.max(1, leaves)), scale3(leaf, toward(round, up)), scale3(leaf * 0.8, toward(round + 90, 0)), { ink: 'leaf', bend: -0.35 * leaf, light: 0.88 });
  }
  return at(1);
}

const daisy = grow((put) => {
  const top = stalk(put, 0.62, { leaves: 2 });
  head(put, top, about(0, 34), [{ petals: 13, up: 6, size: 0.27, wide: 0.72, bend: -0.12 }], { r: 0.085, ink: 'yellow' });
  put.stroke([[0, 0, 0.1], [-0.12, 0.05, 0.34], [-0.2, 0.08, 0.44]], 0.013, 'leaf', 0.01, 0.86);
  head(put, [-0.2, 0.08, 0.44], times(about(1, -38), about(0, 14)), [{ petals: 11, up: 14, size: 0.19, wide: 0.75 }], { r: 0.06, ink: 'yellow' });
});

const poppy = grow((put) => {
  const top = stalk(put, 0.72, { leaves: 3, leaf: 0.24, bend: 0.14, wide: 0.014 });
  head(put, top, about(0, 24), [{ petals: 3, up: 46, size: 0.3, wide: 2.5, bend: -0.1, light: 0.94 }, { petals: 4, up: 18, size: 0.36, wide: 2.3, bend: 0.12 }], { r: 0.07, ink: 'bark' });
});

const tulip = grow((put) => {
  const top = stalk(put, 0.72, { leaves: 0, bend: 0.03, wide: 0.022 });
  head(put, add3(top, [0, 0, -0.02]), FLAT, [{ petals: 3, up: 72, size: 0.38, wide: 1.7, light: 0.86 }, { petals: 4, up: 58, size: 0.4, wide: 1.9, bend: 0.3 }]);
  for (const [round, size] of [[20, 0.62], [160, 0.54], [265, 0.48]] as const) {
    put.petal([0, 0, 0], scale3(size, toward(round, 66)), scale3(size * 0.62, toward(round + 90, 0)), { ink: 'leaf', bend: -0.22, light: 0.9 });
  }
});

/** The big flower's own kind (lily.ts), with a petal for every one of its petals. */
const lily = grow((put) => {
  const top = stalk(put, 0.66, { leaves: 2, leaf: 0.34, wide: 0.022 });
  head(put, top, about(0, 8), [{ petals: 8, up: 9, size: 0.38, wide: 1.45, light: 0.9 }, { petals: 5, up: 37, size: 0.34, wide: 1.45 }, { petals: 3, up: 64, size: 0.29, wide: 1.45, light: 1.08 }], { r: 0.06, ink: 'yellow' });
});

/** Up the stem, turn and shrink, up the stem, turn and shrink: one matrix, used 34 times. */
const lupin = grow((put) => {
  const top = stalk(put, 1.2, { leaves: 4, leaf: 0.26, bend: 0.06, up: 20 });
  for (let k = 0; k < 34; k++) {
    const t = k / 33;
    const size = 0.17 * (1 - 0.68 * t);
    put.petal([top[0] * (0.36 + 0.64 * t) ** 2, 0, 0.42 + 0.8 * t], scale3(size, toward(137.5 * k, 28 + 30 * t)), scale3(size * 1.5, toward(137.5 * k + 90, 0)), { light: 0.84 + 0.26 * t });
  }
});

const sunflower = grow((put) => {
  const top = stalk(put, 1.65, { leaves: 5, leaf: 0.5, bend: 0.12, wide: 0.032, up: 24 });
  head(put, top, about(0, 58), [{ petals: 15, up: 4, size: 0.44, wide: 0.95, light: 0.9 }, { petals: 13, up: 14, size: 0.38, wide: 0.95 }], { r: 0.17, ink: 'brown' });
});

/** Low and many: a cushion of small flowers with five petals each. */
const cushion = grow((put) => {
  for (let k = 0; k < 9; k++) {
    const out = 0.11 * Math.sqrt(k + 0.2);
    const at: Vec3 = scale3(1, [out * Math.cos(2.4 * k), out * Math.sin(2.4 * k), 0.24 - 0.9 * out * out]);
    head(put, at, times(about(2, 137.5 * k), about(0, 60 * out + 12)), [{ petals: 5, up: 12, size: 0.105, wide: 2 }], { r: 0.022, ink: 'yellow' });
    put.petal([0, 0, 0], scale3(0.26, toward(137.5 * k + 40, 22)), scale3(0.22, toward(137.5 * k + 130, 0)), { ink: 'leaf', light: 0.8 });
  }
});

const mushroom = grow((put) => {
  for (const [x, y, high, size] of [[0, 0, 0.3, 0.24], [0.2, 0.1, 0.19, 0.16], [-0.13, 0.16, 0.14, 0.13]] as const) {
    put.stroke([[x, y, 0], [x + 0.01, y, high]], size * 0.2, 'white', size * 0.15);
    head(put, [x + 0.01, y, high + 0.05 + size * 0.2], FLAT, [{ petals: 8, up: -4, size, wide: 2, bend: -0.55, light: 0.9 }, { petals: 6, up: 14, size: size * 0.62, wide: 2.1, bend: -0.5 }]);
  }
});

/** Blades of grass: the petal again, made very narrow by a diagonal matrix. */
const tuft = (blades: number, bent: number, wide: number) => grow((put) => {
  for (let k = 0; k < blades; k++) {
    const round = 137.5 * k;
    const size = 0.28 + 0.26 * ((k * 0.618) % 1);
    put.petal(scale3(0.05 + 0.012 * k, toward(round, 0)), scale3(size, toward(round, 72 - 3 * k)), scale3(wide, toward(round + 90, 0)), { ink: k % 3 ? 'leaf' : 'moss', bend: bent * size, to: toward(round, -30), light: 0.9 + 0.02 * k });
  }
});

const bush = grow((put) => {
  for (let k = 0; k < 74; k++) {
    // points spread over half a ball, by the golden angle
    const z = (k + 0.5) / 74;
    const at: Vec3 = scale3(0.62, apply3(about(2, 137.5 * k), [Math.sqrt(1 - z * z), 0, 0.95 * z]));
    const blossom = k % 6 === 0;
    put.petal(at, scale3(0.34, toward(137.5 * k + 20, 70 * z + 5)), scale3(0.42, toward(137.5 * k + 110, 0)), { ink: k % 3 ? 'leaf' : 'moss', light: 0.68 + 0.42 * z });
    if (blossom) head(put, scale3(1.32, at), times(about(2, 137.5 * k), about(1, 80 * (1 - z))), [{ petals: 5, up: 14, size: 0.13, wide: 2 }], { r: 0.03, ink: 'yellow' });
  }
});

// ---------- trees ----------

/**
 * A tree is a few matrices, K1, K2, K3: each shrinks a branch, leans it over and turns it round. The trunk times K1 is
 * the first branch, times K2 the second, and a twig is a product like trunk K1 K3 K2 K1.
 */
interface TreePlan {
  kids: Mat3[];
  /** How often they're multiplied. */
  depth: number;
  wide: number;
  bark: Ink;
  /** What grows at the end of every twig. */
  twig: (put: Tools, at: Vec3, nth: number) => void;
}

const kid = (round: number, lean: number, shrink: number) => sized(shrink, times(about(2, round), about(0, lean)));

function tree({ kids, depth, wide, bark, twig }: TreePlan): Mesh {
  return grow((put) => {
    let nth = 0;
    const branch = (at: Vec3, F: Mat3, left: number, thick: number) => {
      const end = add3(at, apply3(F, UP));
      put.stroke([at, end], thick, bark, thick * 0.7, 0.9);
      if (left === 0) return twig(put, end, nth++);
      kids.forEach((K) => branch(end, times(F, K), left - 1, thick * 0.62));
    };
    branch([0, 0, 0], FLAT, depth, wide);
  });
}

/** Leaves round the end of a twig. */
const leafy = (many: number, size: number, wide: number, ink?: Ink) => ({ petal }: Tools, at: Vec3, nth: number) => {
  for (let k = 0; k < many; k++) {
    const round = 137.5 * k + 71 * nth;
    const up = 62 * Math.sin(1.7 * k + nth);
    const light = Math.min(1.12, 0.62 + 0.15 * at[2] + 0.12 * Math.sin(nth));
    petal(add3(at, scale3(-0.16 * size, toward(round, up))), scale3(size, toward(round, up)), scale3(size * wide, toward(round + 90, 0)), { ink, light });
  }
};

const KIDS = [kid(20, 33, 0.74), kid(140, 40, 0.7), kid(262, 27, 0.78)];
const broad = (depth: number, many: number, size: number) => tree({ kids: KIDS, depth, wide: 0.11, bark: 'brown', twig: leafy(many, size, 1.5) });
/** A blossom tree: finer, wider, and at the end of every twig there's a flower. */
const blossoming = (depth: number, size: number) =>
  tree({
    kids: [kid(0, 44, 0.76), kid(125, 38, 0.72), kid(235, 48, 0.7)],
    depth,
    wide: 0.09,
    bark: 'bark',
    twig: (put, at, nth) => {
      const light = Math.min(1.1, 0.74 + 0.13 * at[2]);
      head(put, at, times(about(2, 71 * nth), about(0, 40 + 30 * Math.sin(nth))), [{ petals: 5, up: 16, size, wide: 1.9, light }], { r: size * 0.2, ink: 'yellow' });
    },
  });
const willow = tree({
  kids: [kid(10, 48, 0.72), kid(130, 42, 0.7), kid(250, 52, 0.74), kid(70, 12, 0.6)],
  depth: 2,
  wide: 0.13,
  bark: 'brown',
  twig: ({ petal }, at, nth) => {
    // strings of leaves, straight down
    for (let s = 0; s < 4; s++) {
      const start = add3(at, scale3(0.22 + 0.1 * s, toward(97 * s + 51 * nth, 0)));
      const long = 4 + ((nth + s) % 3);
      for (let k = 0; k < long; k++) petal(add3(start, [0.03 * Math.sin(2 * k), 0, 0.12 - 0.27 * k]), scale3(0.38, toward(80 * k + 40 * nth, -74)), scale3(0.3, toward(80 * k + 40 * nth + 90, 0)), { light: 1.04 - 0.08 * k });
    }
  },
});
/** Rings of petals, each lower one bigger: the same ring times 1, 2, 3… */
const pine = (rings: number, petals: number) =>
  grow((put) => {
    put.stroke([[0, 0, 0], [0, 0, 1.6], [0, 0, 3.2]], 0.1, 'brown', 0.02, 0.85);
    for (let ring = 0; ring < rings; ring++) {
      const t = ring / (rings - 1);
      const size = 1.18 * (1 - t) + 0.16;
      for (let k = 0; k < petals; k++) {
        const round = (k / petals) * 360 + 53 * ring;
        put.petal([0, 0, 0.62 + 2.75 * t], scale3(size, toward(round, -24)), scale3(size * 1.5, toward(round + 90, 0)), { light: 0.7 + 0.36 * t + 0.08 * (k % 2), bend: -0.12 * size });
      }
    }
  });

/** One drawing on a card that always faces you: flowers too far away to have petals, and the stars. */
const card = (drawn: Drawn): Mesh => ({
  corners: [[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, y]) => [x!, y!, 0, 0, 0, 0, ...uv(drawn, (x! + 1) / 2, (1 - y!) / 2), 0, 0, 1]),
  faces: [0, 1, 2, 1, 3, 2],
});

/** One petal, blown about by the wind. */
const loose = grow((put) => put.petal([-0.57, 0, 0], [1, 0, 0], [0, 1.1, 0], { bend: 0.25 }));

export const plants = {
  daisy, poppy, tulip, lily, lupin, sunflower, cushion, mushroom, bush,
  grass: tuft(11, 0.3, 0.085),
  oak: broad(4, 7, 0.42),
  blossom: blossoming(4, 0.36),
  willow,
  pine: pine(9, 11),
  // the same from far away: fewer blades, fewer products, bigger leaves
  farGrass: tuft(6, 0, 0.13),
  farOak: broad(2, 6, 1.05),
  farPine: pine(5, 7),
  dab: card('flower'),
  star: card('star'),
  loose,
} satisfies Record<string, Mesh>;
export type Kind = keyof typeof plants;
