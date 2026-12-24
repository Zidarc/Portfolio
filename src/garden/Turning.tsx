import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { grainTile } from '../scribble/brush.ts';
import { petals } from './beds.ts';
import type { Mat, Vec } from './linalg.ts';
import { PETAL_OUTLINE, PETAL_PAPER, PETAL_TOUCH } from './petal.ts';
import type { Art, Numbers, View } from './views.ts';

/** The stage is this many petals high (garden.css), and the drawing this wide. */
const HIGH = 2.5;
const WIDE = 3.4;
/** Sharper than this doesn't show on something that moves. */
const MAX_DPR = 2;
/** The picked petal is this much bigger (garden.css). */
const PICKED = 1.07;

const trace = (ctx: CanvasRenderingContext2D, points: readonly { x: number; y: number }[]) => {
  ctx.beginPath();
  points.forEach(({ x, y }) => ctx.lineTo(x, y));
  ctx.closePath();
};

/** A petal as one ready picture: its own paper, cut to its shape, with the wax that's already on the page on top. */
function stamp(button: HTMLElement, picked: boolean): HTMLCanvasElement {
  const wax = button.querySelector('canvas')!;
  const el = document.createElement('canvas');
  [el.width, el.height] = [wax.width, wax.height];
  const ctx = el.getContext('2d')!;
  // in hundredths of a petal, from the middle of the flower
  ctx.setTransform(wax.width / PETAL_PAPER.w, 0, 0, wax.height / PETAL_PAPER.h, 0, wax.height / 2);
  trace(ctx, PETAL_TOUCH);
  ctx.clip();
  trace(ctx, PETAL_OUTLINE);
  ctx.fillStyle = getComputedStyle(button, '::before').backgroundColor;
  ctx.fill();
  const big = picked ? PICKED : 1;
  ctx.drawImage(wax, 0, big * PETAL_PAPER.y, big * PETAL_PAPER.w, big * PETAL_PAPER.h);
  return el;
}

/** The lines and dots of a view (Drawing.tsx), for a canvas in hundredths of a petal with y pointing down. */
function drawArt(ctx: CanvasRenderingContext2D, { lines = [], dots = [] }: Art, ink: (colour: string) => string) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const { pts, colour, look } of lines) {
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x * 100, -y * 100));
    ctx.strokeStyle = ctx.fillStyle = ink(colour);
    ctx.lineWidth = look === 'bold' ? 2.4 : 1.5;
    ctx.stroke();
    if (look !== 'area') continue;
    ctx.globalAlpha = 0.3;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const { at, r, colour } of dots) {
    ctx.fillStyle = ink(colour);
    ctx.beginPath();
    ctx.arc(at[0] * 100, -at[1] * 100, r * 100, 0, 2 * Math.PI);
    ctx.fill();
  }
}

/**
 * The flower in 3D while it moves, on one canvas. The petals on the page are buttons, and moving sixteen of those every
 * frame is too much for a slow phone, so they're hidden meanwhile (`is-moving` in garden.css) and React sits it out.
 * The matrices are the same, so nobody sees the swap. `look`: changes when the petals' colours do.
 */
export function Turning({ on, view, picked, look, now, watch }: {
  on: boolean;
  view: View;
  picked: number;
  look: string;
  now: Numbers;
  watch: (see: (n: Numbers) => void) => () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stamps = useRef<{ of: string; all: HTMLCanvasElement[] }>({ of: '', all: [] });
  const grain = useGrain();

  useLayoutEffect(() => {
    if (!on) return;
    const el = canvas.current!;
    const stage = el.parentElement!;
    const ctx = el.getContext('2d')!;
    const dpr = Math.min(MAX_DPR, devicePixelRatio);
    const petal = (stage.clientHeight / HIGH) * dpr;
    const [w, h] = [Math.round(petal * WIDE), Math.round(petal * HIGH)];
    if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];

    const buttons = stage.querySelectorAll<HTMLElement>('.garden__petal');
    const of = `${look} ${picked} ${buttons[0]!.querySelector('canvas')!.width}`;
    if (stamps.current.of !== of) stamps.current = { of, all: Array.from(buttons, (b, i) => stamp(b, i === picked)) };
    const css = getComputedStyle(stage);
    const inks = new Map<string, string>();
    const ink = (colour: string) => {
      if (!inks.has(colour)) inks.set(colour, css.getPropertyValue(colour.slice(4, -1)).trim()); // "var(--crayon-green)"
      return inks.get(colour)!;
    };

    const put = (i: number, [[a, b], [c, d]]: Mat, [x, y]: Vec) => {
      ctx.setTransform(a, -c, -b, d, w / 2 + x * petal, h / 2 - y * petal);
      ctx.drawImage(stamps.current.all[i]!, 0, (PETAL_PAPER.y / 100) * petal, (PETAL_PAPER.w / 100) * petal, (PETAL_PAPER.h / 100) * petal);
    };
    const paint = (n: Numbers) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, w, h);
      // the stem and the seeds first, because the grain goes into them only
      const unit = petal / 100;
      ctx.setTransform(unit, 0, 0, unit, w / 2, h / 2);
      drawArt(ctx, view.art!(n, picked), ink);
      if (grain.current) {
        const pattern = ctx.createPattern(grain.current, 'repeat')!;
        pattern.setTransform(new DOMMatrix().scale(45 / grain.current.width));
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = pattern;
        ctx.fillRect(-WIDE * 50, -HIGH * 50, WIDE * 100, HIGH * 100);
      }
      const places = petals.map((_, i) => ({ i, ...view.place(i, n, picked) })).sort((p, q) => p.depth! - q.depth!);
      const front = places.findIndex((p) => p.depth! >= 0);
      // the petals behind the stem, nearest first, each under what's there already
      ctx.globalCompositeOperation = 'destination-over';
      for (const { i, m, t } of places.slice(0, front).reverse()) put(i, m, t);
      ctx.globalCompositeOperation = 'source-over';
      for (const { i, m, t } of places.slice(front)) put(i, m, t);
    };
    paint(now);
    return watch(paint);
  }, [on, view, picked, look]);

  return <canvas ref={canvas} className="garden__art garden__turning" aria-hidden="true" hidden={!on} />;
}

/** The grain the drawing on the page has. There it's a mask, where dark is see-through: here that has to be the alpha. */
function useGrain(): RefObject<HTMLCanvasElement | null> {
  const ready = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      const tile = document.createElement('canvas');
      [tile.width, tile.height] = [image.width, image.height];
      const ctx = tile.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, tile.width, tile.height);
      for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 3] = pixels.data[i]!;
      ctx.putImageData(pixels, 0, 0);
      ready.current = tile;
    };
    image.src = grainTile();
  }, []);
  return ready;
}
