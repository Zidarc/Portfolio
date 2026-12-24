import { useEffect, useLayoutEffect, useRef } from 'react';
import { idle } from '../idle.ts';
import { grainTile } from '../scribble/brush.ts';
import { petals } from './beds.ts';
import type { Mat, Vec } from './linalg.ts';
import { PETAL_OUTLINE, PETAL_PAPER, PETAL_TOUCH, STAGE_HIGH } from './petal.ts';
import type { Art, Line, Numbers, View } from './views.ts';

/** The drawing on the stage is this many petals wide (garden.css), and as high as the stage. */
const WIDE = 3.4;
/** Sharper than this doesn't show on something that moves. */
const MAX_DPR = 2;
/** Petals and the stage can still be changing size this long after a new idea was picked, in ms. */
const SETTLED = 700;
/** The picked petal is this much bigger, and in the flat views the others are this faint (garden.css). */
const PICKED = 1.07;
const FAINT = 0.86;

const trace = (ctx: CanvasRenderingContext2D, points: readonly { x: number; y: number }[]) => {
  ctx.beginPath();
  points.forEach(({ x, y }) => ctx.lineTo(x, y));
  ctx.closePath();
};

/** A petal as one ready picture: the wax that's on the page, and in 3D the petal's own paper under it. */
function stamp(button: HTMLElement, solid: boolean): HTMLCanvasElement {
  const wax = button.querySelector('canvas')!;
  const el = document.createElement('canvas');
  [el.width, el.height] = [wax.width, wax.height];
  const ctx = el.getContext('2d')!;
  // in hundredths of a petal, from the middle of the flower
  ctx.setTransform(wax.width / PETAL_PAPER.w, 0, 0, wax.height / PETAL_PAPER.h, 0, wax.height / 2);
  trace(ctx, PETAL_TOUCH);
  ctx.clip();
  if (solid) {
    trace(ctx, PETAL_OUTLINE);
    ctx.fillStyle = getComputedStyle(button, '::before').backgroundColor;
    ctx.fill();
  }
  ctx.drawImage(wax, 0, PETAL_PAPER.y, PETAL_PAPER.w, PETAL_PAPER.h);
  return el;
}

/** How the lines look, as in garden.css. */
const LOOKS: Record<NonNullable<Line['look']> | 'plain', { width: number; alpha?: number; dash?: number[] }> = {
  plain: { width: 1.5 },
  faint: { width: 0.8, alpha: 0.35 },
  dashed: { width: 1.3, dash: [4, 4] },
  bold: { width: 2.4 },
  area: { width: 1.5 },
};

/** The lines and dots of a view (Drawing.tsx), for a canvas in hundredths of a petal with y pointing down. */
function drawArt(ctx: CanvasRenderingContext2D, { lines = [], dots = [] }: Art, ink: (colour: string) => string) {
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const { pts, colour, look = 'plain' } of lines) {
    const { width, alpha = 1, dash = [] } = LOOKS[look];
    ctx.beginPath();
    pts.forEach(([x, y]) => ctx.lineTo(x * 100, -y * 100));
    ctx.strokeStyle = ctx.fillStyle = ink(colour);
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.setLineDash(dash);
    ctx.stroke();
    if (look !== 'area') continue;
    ctx.globalAlpha = 0.3;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // (one path for all of a colour: filling a sunflower's seeds one by one is slow)
  for (const colour of new Set(dots.map((d) => d.colour))) {
    ctx.fillStyle = ink(colour);
    ctx.beginPath();
    for (const { at: [x, y], r } of dots.filter((d) => d.colour === colour)) {
      ctx.moveTo((x + r) * 100, -y * 100);
      ctx.arc(x * 100, -y * 100, r * 100, 0, 2 * Math.PI);
    }
    ctx.fill();
  }
}

/** What's rubbed out of the lines: the paper's grain, and in some views everything near the edges (the masks in garden.css). */
function maskFor(id: string, w: number, h: number, unit: number, grain: HTMLCanvasElement | null): HTMLCanvasElement {
  const el = document.createElement('canvas');
  [el.width, el.height] = [w, h];
  const ctx = el.getContext('2d')!;
  ctx.setTransform(unit, 0, 0, unit, w / 2, h / 2);
  const fill = (style: string | CanvasGradient | CanvasPattern) => {
    ctx.fillStyle = style;
    ctx.fillRect(-w / unit, -h / unit, (2 * w) / unit, (2 * h) / unit);
    ctx.globalCompositeOperation = 'destination-in';
  };
  fill('#000');
  if (grain) {
    const pattern = ctx.createPattern(grain, 'repeat')!;
    pattern.setTransform(new DOMMatrix().scale(45 / grain.width));
    fill(pattern);
  }
  const fade = (gradient: CanvasGradient, stops: [number, string][]) => {
    stops.forEach(([at, colour]) => gradient.addColorStop(at, colour));
    fill(gradient);
  };
  if (id === 'basis' || id === 'gram-schmidt') {
    fade(ctx.createLinearGradient(-WIDE * 50, 0, WIDE * 50, 0), [[0.04, '#0000'], [0.2, '#000'], [0.8, '#000'], [0.96, '#0000']]);
  }
  if (id === 'matrix') {
    ctx.scale(WIDE / STAGE_HIGH, 1);
    fade(ctx.createRadialGradient(0, 0, 0, 0, 0, STAGE_HIGH * 50), [[0.72, '#000'], [1, '#0000']]);
  }
  return el;
}

/**
 * The flower while it moves, on one canvas. The petals on the page are buttons, and moving sixteen of those every
 * frame is too much for a phone, so they're hidden meanwhile (`is-moving` in garden.css) and React sits it out.
 * The matrices are the same, so nobody sees the swap. `look`: changes when the petals' colours do.
 */
export function Moving({ on, ready, view, picked, look, now, watch }: {
  on: boolean;
  /** The petals are coloured in, so they can be copied. */
  ready: boolean;
  view: View;
  picked: number;
  look: string;
  now: Numbers;
  watch: (see: (n: Numbers) => void) => () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stamps = useRef<{ of: string; all: HTMLCanvasElement[] }>({ of: '', all: [] });
  const kit = useRef<{ of: string; w: number; h: number; petal: number; mask: HTMLCanvasElement } | null>(null);
  const inks = useRef<{ of: string; all: Map<string, string> }>({ of: '', all: new Map() });
  const grain = useGrain();
  const solid = view.place(0, now, picked).depth !== undefined;
  const reach = view.reach ?? STAGE_HIGH / 2;
  const across = Math.max(WIDE, 2 * reach);

  /** Everything that can be ready before the first frame. What's still right is kept. */
  const prepare = () => {
    const el = canvas.current!;
    const stage = el.parentElement!;
    const petal = (stage.clientHeight / STAGE_HIGH) * Math.min(MAX_DPR, devicePixelRatio);
    const of = `${view.id} ${petal} ${!!grain.current}`;
    if (kit.current?.of !== of) {
      const [w, h] = [Math.round(petal * across), Math.round(petal * 2 * reach)];
      if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
      kit.current = { of, w, h, petal, mask: maskFor(view.id, w, h, petal / 100, grain.current) };
    }
    // (the stars don't move, only the lines between them do: those stay on the page)
    if (view.shape !== 'star') {
      const buttons = stage.querySelectorAll<HTMLElement>('.garden__petal');
      const of = `${look} ${solid} ${buttons[0]!.querySelector('canvas')!.width}`;
      if (stamps.current.of !== of) stamps.current = { of, all: Array.from(buttons, (b) => stamp(b, solid)) };
    }
    return kit.current;
  };
  // in a quiet moment, so the first touch doesn't have to wait for it
  useEffect(() => {
    if (!ready) return;
    let cancel: (() => void) | undefined;
    const t = setTimeout(() => (cancel = idle(prepare)), SETTLED);
    return () => {
      clearTimeout(t);
      cancel?.();
    };
  }, [ready, view, look]);

  useLayoutEffect(() => {
    if (!on) return;
    const { w, h, petal, mask } = prepare();
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const unit = petal / 100;
    if (inks.current.of !== look) inks.current = { of: look, all: new Map() };
    const css = getComputedStyle(el);
    const ink = (colour: string) => {
      const { all } = inks.current;
      if (!all.has(colour)) all.set(colour, css.getPropertyValue(colour.slice(4, -1)).trim()); // "var(--crayon-green)"
      return all.get(colour)!;
    };

    const put = (i: number, [[a, b], [c, d]]: Mat, [x, y]: Vec) => {
      const isPicked = i === picked;
      const size = petal * (isPicked ? PICKED : 1);
      ctx.globalAlpha = solid || isPicked ? 1 : FAINT;
      ctx.setTransform(a, -c, -b, d, w / 2 + x * petal, h / 2 - y * petal);
      ctx.drawImage(stamps.current.all[i]!, 0, (PETAL_PAPER.y / 100) * size, (PETAL_PAPER.w / 100) * size, (PETAL_PAPER.h / 100) * size);
    };
    const paint = (n: Numbers) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      // the lines and the seeds first, because the mask goes over them only
      const art = view.art?.(n, picked);
      if (art) {
        ctx.setTransform(unit, 0, 0, unit, w / 2, h / 2);
        drawArt(ctx, art, ink);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(mask, 0, 0);
      }
      if (view.shape === 'star') return;
      const places = petals.map((_, i) => ({ i, ...view.place(i, n, picked) }));
      if (solid) places.sort((p, q) => p.depth! - q.depth!);
      const front = solid ? places.findIndex((p) => p.depth! >= 0) : view.over ? places.length : 0;
      // the petals behind the lines, nearest first, each under what's there already
      ctx.globalCompositeOperation = 'destination-over';
      for (const { i, m, t } of places.slice(0, front).reverse()) put(i, m, t);
      ctx.globalCompositeOperation = 'source-over';
      for (const { i, m, t } of places.slice(front)) put(i, m, t);
    };
    paint(now);
    return watch(paint);
  }, [on, view, look, picked]);

  return (
    <canvas
      ref={canvas}
      className="garden__moving"
      style={{ width: `calc(var(--petal) * ${across})`, height: `calc(var(--petal) * ${2 * reach})` }}
      aria-hidden="true"
      hidden={!on}
    />
  );
}

/** The grain the drawing on the page has. There it's a mask, where dark is see-through: here that has to be the alpha. */
function useGrain() {
  const ready = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const image = new Image();
    image.onload = () => {
      const tile = document.createElement('canvas');
      [tile.width, tile.height] = [image.width, image.height];
      const ctx = tile.getContext('2d', { willReadFrequently: true })!;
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
