import { useEffect, useRef } from 'react';
import { createRng, range, randomSeed } from '../crayon/random.ts';
import { usePrefersReducedMotion } from '../crayon/usePrefersReducedMotion.ts';
import { diag, mul, rotation, type Mat } from './linalg.ts';
import { PETAL } from './petal.ts';

const CRAYONS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'];
/** Seconds: how long they lie there, then how long they take to fade. */
const LIE = 2.6;
const FADE = 0.8;

/** The petal's drawing goes from 15 to 100 along x, and it tumbles round its middle. */
const MIDDLE = 57;
const HALF = 0.43;

/** The petal in one colour, once: every petal of that colour is this picture times a matrix. `px` is its length. */
function stamp(colour: string, px: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px / 2;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(px / 100, 0, 0, px / 100, px / 2 - (MIDDLE * px) / 100, px / 4);
  ctx.strokeStyle = ctx.fillStyle = colour;
  ctx.lineJoin = 'round';
  const [scribble, outline] = PETAL.strokes.map(({ line }) => {
    const path = new Path2D();
    for (let i = 0; i < line.length; i += 2) path.lineTo(line[i]!, line[i + 1]!);
    return path;
  }) as [Path2D, Path2D];
  ctx.globalAlpha = 0.35;
  ctx.fill(outline);
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2.6;
  ctx.stroke(scribble);
  ctx.lineWidth = 3.8;
  ctx.stroke(outline);
  return canvas;
}

/**
 * Petals raining down the whole screen. Each is the one petal drawing times its own matrix, and when it lands it's
 * multiplied by a projection onto the ground.
 */
export function Shower({ many = 60, onDone }: { many?: number; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(2, devicePixelRatio);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.4 * dpr;
    const css = getComputedStyle(canvas);
    const colours = CRAYONS.map((name) => css.getPropertyValue(`--crayon-${name}`).trim());
    const stamps = colours.map((colour) => stamp(colour, 80 * dpr));

    const rng = createRng(randomSeed());
    const petals = Array.from({ length: many }, (_, i) => {
      const size = range(rng, 38, 74) * dpr;
      const ground = canvas.height - range(rng, 4, 34) * dpr;
      const speed = canvas.height / range(rng, 1.7, 2.8);
      return {
        size, ground, speed, start: range(rng, 0, 1.7), x: rng() * canvas.width, sway: range(rng, 10, 40) * dpr,
        turn: range(rng, 0, 360), spin: range(rng, -110, 110), tumble: range(rng, 1.5, 4), colour: i % colours.length,
      };
    });
    const last = Math.max(...petals.map((p) => p.start + (p.ground + p.size) / p.speed));
    const end = last + LIE + FADE;

    const draw = (t: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = Math.min(1, Math.max(0, (end - t) / FADE));
      for (const p of petals) {
        const falling = Math.min(t - p.start, (p.ground + p.size) / p.speed);
        if (falling < 0) continue;
        const down = Math.min(1, Math.max(0, (t - p.start - falling) / 0.22));
        // tumbling squeezes it across: that's a turn in space, seen from the front
        const M: Mat = mul(rotation(p.turn + p.spin * falling), diag(p.size, p.size * Math.cos(p.tumble * falling)));
        const [[a, b], [c, d]] = mul(diag(1, 1 - down), M);
        const [x, y] = [p.x + p.sway * Math.sin(2 * falling), p.speed * falling - p.size];
        if (down < 1) {
          ctx.setTransform(a, c, b, d, x, y);
          ctx.drawImage(stamps[p.colour]!, -0.5, -0.25, 1, 0.5);
        } else {
          // projected: all that's left of it is a line on the ground
          ctx.setTransform(1, 0, 0, 1, x, y);
          ctx.strokeStyle = colours[p.colour]!;
          ctx.beginPath();
          ctx.moveTo(-HALF * a, 0);
          ctx.lineTo(HALF * a, 0);
          ctx.stroke();
        }
      }
    };

    // with less motion, they're simply on the ground for a while
    if (reducedMotion) {
      draw(last + 1);
      const t = setTimeout(() => done.current(), LIE * 1000);
      return () => clearTimeout(t);
    }
    let frame = 0;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const t = (now - start) / 1000;
      if (t > end) return done.current();
      draw(t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [many, reducedMotion]);

  return <canvas ref={ref} className="shower" aria-hidden="true" />;
}
