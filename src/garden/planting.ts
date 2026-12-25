import { createRng } from '../crayon/random.ts';
import { petals } from './beds.ts';
import { CLEARING, ROOM, ROW } from './land.ts';
import { inkOf, type Ink, type Kind } from './plants.ts';

/* What stands where round the big flower. (Only Meadow.tsx needs it: making all the plants takes a moment.) */

/** Further out than this a flower is a dab of crayon. */
const NEAR = 23;
/** The way seeds do it: how far out the k-th is, and that it's turned by the golden angle, k times. */
const outOf = (k: number) => Math.sqrt(CLEARING ** 2 + (k * ROOM) / Math.PI);
const GOLDEN = (137.508 * Math.PI) / 180;

/** Numbers for one plant: its place (2), its place in the rows (2), which one it is, size, way round, chance, ink, light, project, and whether it's too rooted to join the spiral. */
export const PLANT = 12;

const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
/** Slow waves bent by other waves: patches, as wild flowers grow. */
const drift = (x: number, y: number) => 0.5 + 0.28 * Math.sin(0.23 * x + 1.9 * Math.sin(0.14 * y + 0.6)) + 0.22 * Math.sin(0.27 * y + 1.7 * Math.sin(0.17 * x + 2));
const thick = (x: number, y: number) => clamp(0.5 + 0.3 * Math.sin(0.62 * x + 1.6 * Math.sin(0.33 * y)) + 0.2 * Math.sin(0.47 * y + 1.8 * Math.sin(0.4 * x + 1)));

/** What grows in a patch, from one kind of patch to the next, and in which colours. */
const PATCHES: { kind: Kind; inks: Ink[]; size?: number }[] = [
  { kind: 'tulip', inks: ['red', 'yellow', 'pink', 'orange'] },
  { kind: 'daisy', inks: ['white', 'white', 'pink'] },
  { kind: 'lupin', inks: ['purple', 'blue', 'pink'] },
  { kind: 'poppy', inks: ['red', 'red', 'orange'] },
  { kind: 'cushion', inks: ['blue', 'purple', 'white'], size: 1.25 },
  { kind: 'lily', inks: ['pink', 'orange', 'blue', 'yellow', 'purple'] },
  { kind: 'sunflower', inks: ['yellow'] },
];
const FAR_INKS: Ink[] = ['red', 'orange', 'yellow', 'blue', 'purple', 'pink', 'white'];

/** How many of a kind there are, as one list of numbers each. `dabs`: flowers too far away to have petals. */
export function plantAll(dabs: number): Map<Kind, Float32Array> {
  const rng = createRng(91);
  const lists = new Map<Kind, number[]>();
  const put = (kind: Kind, at: readonly [number, number], cell: readonly [number, number], k: number, size: number, ink: Ink, light: number, rooted: boolean) => {
    if (!lists.has(kind)) lists.set(kind, []);
    lists.get(kind)!.push(...at, ...cell, k, size, rng() * Math.PI * 2, rng(), inkOf(ink), light, k % petals.length, Number(rooted));
  };
  const some = <T,>(all: readonly T[], n = rng()) => all[Math.min(all.length - 1, Math.floor(n * all.length))]!;

  /** Places in the rows, each for one plant: the free one nearest to where it stands. */
  const taken = new Set(['0,0']);
  const cellFor = (x: number, y: number, every = 1): [number, number] => {
    const [cx, cy] = [Math.round(x / ROW / every), Math.round(y / ROW / every)];
    for (let r = 0; ; r++) {
      let best: [number, number] | null = null;
      let near = Infinity;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const [u, v] = [(cx + i) * every, (cy + j) * every];
        const d = (u * ROW - x) ** 2 + (v * ROW - y) ** 2;
        if (d < near && !taken.has(`${u},${v}`)) [best, near] = [[u, v], d];
      }
      if (!best) continue;
      taken.add(best.join());
      return best;
    }
  };

  // -- trees: a few near ones with every twig, in groves, and more of them towards the hills --
  const trees: [number, number][] = [];
  for (let k = 0; trees.length < 74 && k < 900; k++) {
    const r = 11.5 + 95 * (trees.length / 74) ** 1.5 + 3 * rng();
    const a = rng() * 2 * Math.PI;
    const at: [number, number] = [r * Math.cos(a), r * Math.sin(a)];
    const [x, y] = at;
    // (in groves: there are places with none)
    if (drift(1.7 * x + 9, 1.7 * y) < 0.42 || trees.some(([u, v]) => Math.hypot(u - x, v - y) < 3.4 + r * 0.04)) continue;
    trees.push(at);
    const far = r > 34;
    const kind = some(far ? (['farOak', 'farOak', 'farPine'] as const) : (['oak', 'blossom', 'willow', 'pine', 'oak', 'blossom'] as const), (trees.length * 0.618) % 1);
    const ink: Ink = kind === 'blossom' ? some(['pink', 'white', 'pink']) : kind === 'pine' || kind === 'farPine' ? 'moss' : rng() < 0.22 ? some(['orange', 'yellow', 'pink']) : some(['leaf', 'moss', 'leaf']);
    const size = { oak: 1.15, blossom: 1.05, willow: 1.4, pine: 1.2, farOak: 1.6, farPine: 1.7 }[kind] * (0.8 + 0.45 * rng());
    put(kind, at, cellFor(x, y, 5), k, size, ink, 0.94 + 0.12 * rng(), true);
  }
  for (let k = 0; k < 46; k++) {
    const r = 5 + 26 * rng() ** 0.7;
    const a = 2.4 * k + rng();
    const at = [r * Math.cos(a), r * Math.sin(a)] as const;
    put('bush', at, cellFor(...at, 2), k, 0.7 + 0.6 * rng(), some(['pink', 'white', 'yellow', 'red']), 0.95, true);
  }

  // -- flowers --
  let k = 1;
  for (; outOf(k) < NEAR; k++) {
    const r = outOf(k);
    const bend = 0.6 * clamp((r - 3) / 8);
    let [x, y] = [r * Math.cos(k * GOLDEN) + (rng() - 0.5) * 0.95, r * Math.sin(k * GOLDEN) + (rng() - 0.5) * 0.95];
    x += bend * Math.sin(0.9 * y + 1.3 * Math.sin(0.37 * x));
    y += bend * Math.sin(0.8 * x + 1.7 * Math.sin(0.41 * y));
    const out = Math.max(1, CLEARING / Math.hypot(x, y));
    [x, y] = [x * out, y * out];
    const patch = rng() < 0.24 ? some(PATCHES) : some(PATCHES, clamp(drift(x, y), 0, 0.999));
    // (nothing tall right in front of the big one)
    const tall = r < 5 && (patch.kind === 'sunflower' || patch.kind === 'lupin');
    const kind = tall ? 'daisy' : rng() < 0.03 ? 'mushroom' : patch.kind;
    const ink = kind === 'mushroom' ? 'red' : kind === 'daisy' ? some(['white', 'white', 'pink'] as const) : some(patch.inks, rng() < 0.7 ? clamp(drift(y + 40, x), 0, 0.999) : rng());
    const size = (patch.size ?? 1) * (0.78 + 0.5 * rng()) * (0.66 + 0.48 * thick(x, y));
    put(kind, [x, y], cellFor(x, y), k, size, ink, 0.88 + 0.22 * rng(), false);
  }
  for (const last = k + dabs; k < last; k++) {
    const r = outOf(k);
    const [x, y] = [r * Math.cos(k * GOLDEN) + rng() - 0.5, r * Math.sin(k * GOLDEN) + rng() - 0.5];
    const ink = rng() < 0.3 ? some(FAR_INKS) : some(FAR_INKS, clamp(drift(0.6 * x, 0.6 * y), 0, 0.999));
    put('dab', [x, y], [Math.round(x / ROW), Math.round(y / ROW)], k, (0.34 + 0.2 * rng()) * (0.5 + 0.6 * thick(x, y)), ink, 0.86 + 0.26 * rng(), true);
  }

  // -- grass, everywhere near --
  for (let i = 0; i < 2200; i++) {
    const r = 0.25 + 17 * rng() ** 0.62;
    const a = rng() * 2 * Math.PI;
    const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
    put(r < 5.5 ? 'grass' : 'farGrass', [x, y], [x / ROW, y / ROW], i, 0.5 + 0.6 * rng(), 'leaf', 0.94 + 0.24 * rng(), true);
  }
  for (let i = 0; i < 160; i++) {
    const r = 5 + 60 * rng();
    const a = rng() * 2 * Math.PI;
    const at = [r * Math.cos(a), r * Math.sin(a)] as const;
    put('star', at, [at[0] / ROW, at[1] / ROW], i, 0.12 + 0.012 * r * (0.5 + rng()), some(['yellow', 'yellow', 'white', 'blue', 'orange']), 1, true);
    put('loose', [30 * rng() - 15, 30 * rng() - 15], [0, 0], i, 0.17 + 0.16 * rng(), some(['pink', 'red', 'orange', 'yellow', 'white']), 1, true);
  }
  return new Map([...lists].map(([kind, numbers]) => [kind, new Float32Array(numbers)]));
}
