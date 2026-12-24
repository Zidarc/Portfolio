import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { idle } from '../idle.ts';
import { useTheme } from '../theme.ts';
import type { CrayonPlan } from './strokes.ts';
import { usePrefersReducedMotion } from './usePrefersReducedMotion.ts';
import { useWax } from './useWax.ts';
import { layDabs, TICK_MS, type Rgb, type Wax } from './wax.ts';
import './crayon.css';

/** Props shared by everything drawn in crayon. */
export interface CrayonCommonProps {
  /** Any CSS colour; defaults to the current text colour. Strokes with their own colour keep it. */
  color?: string;
  /** ms to wait before the crayon touches the paper. */
  delay?: number;
  /** true = start now, false = stay blank and wait. Left out, it starts when it scrolls into view. */
  play?: boolean;
  /** Show the finished drawing straight away (skip button, reduced motion). */
  instant?: boolean;
  /** Multiplies the hand's speed, e.g. 2 = draw twice as fast. */
  tempo?: number;
  /** Hide from screen readers (when the same text is already there, e.g. a link's sr-only label). */
  decorative?: boolean;
  onDone?: () => void;
  className?: string;
  style?: CSSProperties;
}

interface CrayonDrawingProps extends CrayonCommonProps {
  plan: CrayonPlan;
  /** Accessible description of what's drawn. */
  label: string;
  /** Picks the patch of paper, so each drawing's grain differs. */
  seed: number;
}

/** Red, green and blue of "#d6453d", "rgb(214, 69, 61)" or "color(srgb 0.84 0.27 0.24)", the ways a browser says it. */
function rgbOf(ctx: CanvasRenderingContext2D, css: string): Rgb {
  // the canvas knows every way to write one: the build may have shortened "#ffcc33" to "#fc3"
  ctx.fillStyle = css;
  css = ctx.fillStyle;
  if (css.startsWith('#')) return [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16)) as unknown as Rgb;
  const [r = 0, g = 0, b = 0] = (css.match(/[\d.]+/g) ?? []).map((n) => Number(n) * (css.startsWith('rgb') ? 1 : 255));
  return [r, g, b];
}

/**
 * Each stroke's colour in the theme that's on. Only reads: setting a style first would make the browser work out
 * the page's styles all over again for every drawing.
 */
function shownColours(ctx: CanvasRenderingContext2D, plan: CrayonPlan): Rgb[] {
  const css = getComputedStyle(ctx.canvas);
  const main = rgbOf(ctx, css.color);
  return plan.strokes.map(({ colour }) => (colour ? rgbOf(ctx, css.getPropertyValue(colour)) : main));
}

const offScreen = (canvas: HTMLCanvasElement) => {
  const { top, bottom } = canvas.getBoundingClientRect();
  return bottom < 0 || top > window.innerHeight;
};

/** Draws a crayon plan stroke by stroke: lays its wax on a canvas, dab by dab in the order the hand would. */
// memo: the garden moves sixteen of these every frame, and only their boxes change
export const CrayonDrawing = memo(function CrayonDrawing({
  plan,
  label,
  seed,
  color = 'currentColor',
  delay = 0,
  play,
  instant = false,
  decorative = false,
  onDone,
  className,
  style,
}: CrayonDrawingProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const theme = useTheme();
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  // the canvas (and so its space on the page) is there straight away; the wax arrives from the worker
  const shown = useWax(ref, plan, seed);
  const progress = useRef<{ wax?: Wax; startedAt?: number; finished?: boolean }>({});

  // before the browser paints, so a drawing that's already there never blinks when it's recoloured or resized
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true }); // (kept off the GPU: a layer each would be hundreds)
    if (!canvas || !ctx || !shown) return;
    const { plan, wax } = shown;
    const at = progress.current;
    const painted = at.wax === wax && at.finished;
    if (at.wax !== wax) {
      canvas.width = wax.width;
      canvas.height = wax.height;
      at.wax = wax;
      at.startedAt = undefined;
    }

    let paper: ImageData | null = null;
    let colours: Rgb[];
    let down = 0;
    const layTo = (dabs: number) => {
      if (dabs === down) return;
      if (!paper) {
        paper = ctx.createImageData(wax.width, wax.height);
        colours = shownColours(ctx, plan);
      }
      layDabs(paper.data, wax, colours, down, dabs);
      ctx.putImageData(paper, 0, 0);
      down = dabs;
    };
    const finish = () => {
      layTo(wax.at.length);
      paper = null; // the canvas keeps the picture
      if (at.finished) return;
      at.finished = true;
      onDoneRef.current?.();
    };

    // it's there already and only changes colour: if it can't be seen that can wait, so the theme switches at once
    if (painted && offScreen(canvas)) return idle(finish, 300);
    // (once drawn it stays drawn: a resized box, or a title on a phone being turned, isn't done all over again)
    if (instant || reducedMotion || at.finished) {
      finish();
      return;
    }
    if (play === false) return;

    let frame = 0;
    const draw = () => {
      // (recoloured halfway through, because the theme changed, it carries on from where it was)
      at.startedAt ??= performance.now();
      const tick = Math.floor((performance.now() - at.startedAt - delay) / TICK_MS);
      // done, or out of sight: nobody sees the rest being drawn, so don't spend frames on it
      if (tick >= wax.laid.length || (tick >= 0 && offScreen(canvas))) {
        finish();
        return;
      }
      if (tick >= 0) layTo(wax.laid[tick]!);
      frame = requestAnimationFrame(draw);
    };
    let seen: IntersectionObserver | undefined;
    if (play || at.startedAt !== undefined) draw();
    else {
      seen = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) return;
        seen?.disconnect();
        draw();
      });
      seen.observe(canvas);
    }
    return () => {
      seen?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [shown, play, instant, delay, reducedMotion, color, theme]);

  return (
    <canvas
      ref={ref}
      className={['crayon', className].filter(Boolean).join(' ')}
      style={{ ...style, color, aspectRatio: `${plan.width} / ${plan.height}` }}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    />
  );
});
