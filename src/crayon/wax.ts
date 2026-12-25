import { createNoise1D, createRng } from './random.ts';
import { handDrift, type CrayonPlan } from './strokes.ts';

/*
 * Works out where the wax goes, pixel by pixel. It runs once per drawing, in a worker (see useWax.ts); after
 * that the page only copies pixels, so showing a drawing, scrolling past it or watching it being drawn costs
 * next to nothing.
 *
 * Crayon only touches the tops of the paper's bumps. So every pixel has a paper height, every point of a stroke
 * presses with some strength, and the wax covers whatever that strength reaches. Pressing less towards a line's
 * edges makes them ragged, and a worn crayon tip, which presses harder here and softer there across the line,
 * leaves streaks along it.
 */

export interface WaxJob extends Pick<CrayonPlan, 'strokes' | 'messiness' | 'x' | 'y' | 'width' | 'height'> {
  /** Device px per plan unit. */
  scale: number;
  /** Device px per CSS px, so the paper's grain looks the same size on every screen. */
  dpr: number;
  /** Which patch of paper it's drawn on. */
  seed: number;
}

/** A drawing, as the dabs of wax it's made of, in the order the crayon leaves them. */
export interface Wax {
  /** Size in device px. */
  width: number;
  height: number;
  /** The pixel each dab lands on, counted row by row. */
  at: Uint32Array<ArrayBuffer>;
  /** How much of its pixel each dab covers, 0 to 255. */
  cover: Uint8Array<ArrayBuffer>;
  /** How many dabs are down after each TICK_MS of drawing. */
  laid: Uint32Array<ArrayBuffer>;
  /** How many dabs are down once each stroke is finished. */
  ends: number[];
}

export type Rgb = readonly [number, number, number];

/** How finely the drawing's timing is kept, in ms: well under one frame. */
export const TICK_MS = 4;

/** Side of the square of paper that repeats, in device px (a power of two, so `& MASK` wraps round it). */
const TILE = 256;
const MASK = TILE - 1;
const WRAP = TILE * TILE - 1;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

/** Blurs a tile with a bell curve `sigma` px wide: along its rows, then down its columns. */
function blur(tile: Float32Array, sigma: number): Float32Array {
  const r = Math.ceil(sigma * 2.5);
  const bell = Array.from({ length: r + 1 }, (_, i) => Math.exp((-i * i) / (2 * sigma * sigma)));
  for (const step of [1, TILE]) {
    const from = tile;
    tile = from.map((v, i) => {
      for (let k = 1; k <= r; k++) v += bell[k]! * (from[(i + k * step) & WRAP]! + from[(i - k * step) & WRAP]!);
      return v;
    });
  }
  return tile;
}

const papers = new Map<number, Float32Array>();

/** The paper's bumps: fine tooth, a little clumpy. Made once per screen density. */
function paper(dpr: number): Float32Array {
  let tooth = papers.get(dpr);
  if (!tooth) {
    const rng = createRng(11);
    const speckle = new Float32Array(TILE * TILE).map(() => rng() - 0.5);
    const clumps = blur(speckle, 1.4 * dpr);
    const heights = blur(speckle, Math.max(0.55, 0.46 * dpr)).map((v, i) => v + clumps[i]! * 0.13);
    // Heights like these follow a bell curve. This evens them out from 0 to 1, so that pressing with
    // strength 0.8 covers 80% of the paper.
    const spread = Math.sqrt(heights.reduce((sum, v) => sum + v * v, 0) / heights.length);
    tooth = heights.map((v) => 1 / (1 + Math.exp((-1.7 * v) / spread)));
    papers.set(dpr, tooth);
  }
  return tooth;
}

/** How far through a stroke's time (0 to 1) the crayon gets `p` of the way along it: a soft start and stop. */
const timeAt = (p: number) => 0.5 - Math.sin(Math.asin(1 - 2 * p) / 3);

export function layWax({ strokes, messiness, x: left, y: top, width, height, scale, dpr, seed }: WaxJob): Wax {
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const tooth = paper(dpr);
  const patch = Math.floor(createRng(seed)() * TILE * TILE);

  // for every pixel near the current stroke: how far from it (squared), and where along it (point number + fraction)
  const near = new Float32Array(w * h).fill(Infinity);
  const along = new Float32Array(w * h);
  // the current stroke's dabs as they're found, before they're sorted by time
  const foundAt = new Uint32Array(w * h);
  const foundCover = new Uint8Array(w * h);
  const foundTick = new Uint32Array(w * h);

  const last = strokes.at(-1);
  const laid = new Uint32Array(last ? Math.floor((last.delay + last.duration) / TICK_MS) + 1 : 1);
  const sorted: Pick<Wax, 'at' | 'cover'>[] = [];
  const ends: number[] = [];

  for (const stroke of strokes) {
    const rng = createRng(stroke.seed);
    const drift = handDrift(rng, messiness);
    const press = createNoise1D(rng);
    const edgeL = createNoise1D(rng);
    const edgeR = createNoise1D(rng);
    const tip = Math.floor(rng() * TILE);

    // the line as the hand really drew it, in px, and how far along it each point is
    const n = stroke.line.length / 2;
    const line = new Float32Array(n * 2);
    const arc = new Float32Array(n);
    for (let i = 0, s = 0; i < n; i++) {
      const x = stroke.line[i * 2]!;
      const y = stroke.line[i * 2 + 1]!;
      if (i) s += Math.hypot(x - stroke.line[i * 2 - 2]!, y - stroke.line[i * 2 - 1]!);
      const a = Math.max(0, i - 1) * 2;
      const b = Math.min(n - 1, i + 1) * 2;
      const dx = stroke.line[b]! - stroke.line[a]!;
      const dy = stroke.line[b + 1]! - stroke.line[a + 1]!;
      const off = drift(s) / (Math.hypot(dx, dy) || 1);
      line[i * 2] = (x - dy * off - left) * scale;
      line[i * 2 + 1] = (y + dx * off - top) * scale;
      arc[i] = s * scale;
    }
    const length = arc[n - 1] || 1;

    const radius = (stroke.width * scale) / 2;
    /** 0 for hairlines, 1 from 9 CSS px wide: how much texture the line can take before it falls apart. */
    const body = clamp01(((radius * 2) / dpr - 1.5) / 7.5);
    /** How far in from the edge the crayon hasn't reached full pressure yet: hardly at all on small, thin writing. */
    const soft = Math.min(radius * (0.2 + body * 0.35), 4 * dpr);
    const reach = radius * (1 + 0.12 * body) + soft * 0.35 + 1;

    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let i = 0; i < Math.max(1, n - 1); i++) {
      const ax = line[i * 2]!;
      const ay = line[i * 2 + 1]!;
      const j = Math.min(n - 1, i + 1);
      const dx = line[j * 2]! - ax;
      const dy = line[j * 2 + 1]! - ay;
      const len2 = dx * dx + dy * dy || 1e-6;
      const x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - reach));
      const x1 = Math.min(w - 1, Math.ceil(Math.max(ax, ax + dx) + reach));
      const y0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - reach));
      const y1 = Math.min(h - 1, Math.ceil(Math.max(ay, ay + dy) + reach));
      minX = Math.min(minX, x0);
      minY = Math.min(minY, y0);
      maxX = Math.max(maxX, x1);
      maxY = Math.max(maxY, y1);
      for (let y = y0; y <= y1; y++) {
        const vy = y + 0.5 - ay;
        for (let x = x0, k = y * w + x0; x <= x1; x++, k++) {
          const vx = x + 0.5 - ax;
          const t = clamp01((vx * dx + vy * dy) / len2);
          const ex = vx - t * dx;
          const ey = vy - t * dy;
          const d2 = ex * ex + ey * ey;
          if (d2 < near[k]!) {
            near[k] = d2;
            along[k] = i + t;
          }
        }
      }
    }

    const firstTick = Math.floor(stroke.delay / TICK_MS);
    const perTick = new Uint32Array(Math.floor((stroke.delay + stroke.duration) / TICK_MS) - firstTick + 1);
    let found = 0;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX, k = y * w + minX; x <= maxX; x++, k++) {
        const d2 = near[k]!;
        near[k] = Infinity;
        if (d2 > reach * reach) continue;
        const d = Math.sqrt(d2);
        const i = Math.floor(along[k]!);
        const j = Math.min(n - 1, i + 1);
        const s = arc[i]! + (arc[j]! - arc[i]!) * (along[k]! - i);
        const css = s / dpr;
        const px = x + 0.5 - line[i * 2]!;
        const py = y + 0.5 - line[i * 2 + 1]!;
        // which side of the line the pixel is on
        const side = (line[j * 2]! - line[i * 2]!) * py < (line[j * 2 + 1]! - line[i * 2 + 1]!) * px ? -1 : 1;

        // 0 at the (uneven) edge of the line, 1 well inside it
        const edge = radius * (1 + (side < 0 ? edgeL : edgeR)(css / 9) * 0.12 * body) + soft * 0.35;
        const inside = clamp01((edge - d) / (soft * 1.35));
        const pressure = press(css / 38);
        // the worn tip: the paper's bumps again, stretched out along the line
        const across = (Math.round(side * d) + TILE + tip) & MASK;
        const row = css / 26;
        const r0 = Math.floor(row);
        const streak =
          tooth[(r0 & MASK) * TILE + across]! * (1 - row + r0) + tooth[((r0 + 1) & MASK) * TILE + across]! * (row - r0) - 0.5;

        const strength = inside * (2 - inside) * (1.03 - body * 0.14 + (pressure * 0.1 + streak * 0.42) * body);
        const bump = tooth[(patch + (y & MASK) * TILE + (x & MASK)) & WRAP]!;
        const covered = clamp01((strength - bump) * 2.4 * dpr + 0.5) * clamp01(edge + 0.5 - d);
        const cover = Math.round(255 * covered * clamp01(0.95 - body * 0.08 + pressure * (0.05 + body * 0.07) + streak * 0.12 * body));
        if (!cover) continue;

        // when the crayon's round tip gets here: a little before its centre passes, and last at the very end
        let past = 0;
        if (i === n - 1 && i > 0) {
          const ux = line[i * 2]! - line[i * 2 - 2]!;
          const uy = line[i * 2 + 1]! - line[i * 2 - 1]!;
          past = (px * ux + py * uy) / (Math.hypot(ux, uy) || 1);
        }
        const touched = s + past - Math.sqrt(Math.max(0, reach * reach - d2 + past * past));
        const when = stroke.delay + stroke.duration * timeAt(clamp01(touched / length));
        const tick = Math.min(perTick.length - 1, Math.floor(when / TICK_MS) - firstTick);
        foundAt[found] = k;
        foundCover[found] = cover;
        foundTick[found++] = tick;
        perTick[tick]!++;
      }
    }

    // sort them by time: count the dabs of every tick, then each tick's dabs go after the ones before it
    const next = new Uint32Array(perTick.length);
    perTick.forEach((count, i) => {
      if (i) next[i] = next[i - 1]! + perTick[i - 1]!;
      laid[firstTick + i]! += count;
    });
    const at = new Uint32Array(found);
    const cover = new Uint8Array(found);
    for (let i = 0; i < found; i++) {
      const to = next[foundTick[i]!]!++;
      at[to] = foundAt[i]!;
      cover[to] = foundCover[i]!;
    }
    sorted.push({ at, cover });
    ends.push((ends.at(-1) ?? 0) + found);
  }

  for (let i = 1; i < laid.length; i++) laid[i]! += laid[i - 1]!;
  const at = new Uint32Array(ends.at(-1) ?? 0);
  const cover = new Uint8Array(at.length);
  sorted.forEach((dabs, i) => {
    at.set(dabs.at, i ? ends[i - 1] : 0);
    cover.set(dabs.cover, i ? ends[i - 1] : 0);
  });
  return { width: w, height: h, at, cover, laid, ends };
}

/** Puts dabs number `from` up to `to` on the paper (image data), each in its stroke's colour. */
export function layDabs(paper: Uint8ClampedArray, { at, cover, ends }: Wax, colours: readonly Rgb[], from: number, to: number) {
  let stroke = 0;
  // (most drawings are one colour: then only how dense the wax is can change, and that's a third of the work)
  const mixes = colours.some((c) => c.some((n, i) => n !== colours[0]![i]));
  for (let k = from; k < to; k++) {
    while (k >= ends[stroke]!) stroke++;
    const [r, g, b] = colours[stroke]!;
    const i = at[k]! * 4;
    if (!paper[i + 3]) {
      paper[i] = r;
      paper[i + 1] = g;
      paper[i + 2] = b;
      paper[i + 3] = cover[k]!;
      continue;
    }
    const over = cover[k]! / 255;
    // wax over wax: it gets denser, and where colours cross they mix
    const total = over + (paper[i + 3]! / 255) * (1 - over);
    paper[i + 3] = total * 255;
    if (!mixes) continue;
    const share = over / total;
    paper[i] = paper[i]! + (r - paper[i]!) * share;
    paper[i + 1] = paper[i + 1]! + (g - paper[i + 1]!) * share;
    paper[i + 2] = paper[i + 2]! + (b - paper[i + 2]!) * share;
  }
}
