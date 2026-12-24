import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../crayon/usePrefersReducedMotion.ts';
import { createRng } from '../crayon/random.ts';
import { useTheme } from '../theme.ts';
import { arc, FAR, FLIGHT, flying, FOLD, landed, LOOP, looping, parts, type Ink, type Part, type Pose } from './bee.ts';
import { flat, onBloom } from './lily.ts';
import { add, type Mat3, type Vec, type Vec3 } from './linalg.ts';
import { PETAL } from './petal.ts';
import { move } from './transform.ts';

/** The drawing is 3.4 by 2.5 petals, like the lines behind the petals (garden.css). */
const HIGH = 2.5;
/** Sharper than this doesn't show on something that moves, and costs more to fill. */
const MAX_DPR = 2;
/** The dotted line behind her shows this many flights, the oldest faintest. */
const TRAIL = 3;
/** Crayon strokes of her wing, as [x0, y0, x1, y1, …] in petals. */
const WING = PETAL.strokes.map(({ line }) => Array.from(line, (n) => n / 100));

/** Specks of paper that the wax skipped: rubbed out of the finished drawing. */
function specks(ctx: CanvasRenderingContext2D): CanvasPattern {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const on = tile.getContext('2d')!;
  const rng = createRng(4);
  for (let i = 0; i < 420; i++) {
    on.fillStyle = `rgba(0, 0, 0, ${0.25 + rng() * 0.6})`;
    on.fillRect(Math.floor(rng() * 64), Math.floor(rng() * 64), 1, 1);
  }
  return ctx.createPattern(tile, 'repeat')!;
}

type Colours = Record<Ink | 'line' | 'wing' | 'paper' | 'shadow', string>;

function coloursOf(el: Element): Colours {
  const css = getComputedStyle(el);
  const of = (name: string) => css.getPropertyValue(name).trim();
  return {
    yellow: of('--crayon-yellow'), dark: of('--bee-dark'), fur: of('--crayon-orange'), white: '#fffdf6',
    line: of('--crayon-graphite'), wing: of('--crayon-blue'), paper: of('--paper'), shadow: of('--bee-shadow'),
  };
}

/** Draws her, and rubs in under her: her paper (so nothing shows through), her trail and her shadow. */
function draw(ctx: CanvasRenderingContext2D, pose: Pose, trail: [Vec3, Vec3][], done: number, R: Mat3, at: Vec, ink: Colours, grain: CanvasPattern) {
  const { width, height } = ctx.canvas;
  const petal = height / HIGH;
  const x = (p: Vec) => width / 2 + (at[0] + p[0]) * petal;
  const y = (p: Vec) => height / 2 - (at[1] + p[1]) * petal;
  const disc = (p: Vec, r: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x(p), y(p), r * petal, 0, 2 * Math.PI);
    ctx.fill();
  };
  const wing = ({ at: root, m: [[a, b], [c, d]] }: Extract<Part, { is: 'wing' }>, stroke: number[]) => {
    ctx.beginPath();
    for (let i = 0; i < stroke.length; i += 2) {
      const [u, v] = [stroke[i]!, stroke[i + 1]!];
      const p: Vec = [root[0] + a * u + b * v, root[1] + c * u + d * v];
      ctx.lineTo(x(p), y(p));
    }
  };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);
  ctx.lineCap = ctx.lineJoin = 'round';

  const all = parts(pose, R);
  const edge = 0.011;
  // the outline: every round part a little bigger, first
  for (const p of all) if (p.is === 'ball' && p.ink !== 'white') disc(p.at, p.r + edge, ink.line);
  for (const p of all) {
    if (p.is === 'ball') disc(p.at, p.r, ink[p.ink]);
    else if (p.is === 'line') {
      ctx.strokeStyle = ink.line;
      ctx.lineWidth = 0.02 * petal;
      ctx.beginPath();
      p.pts.forEach((q) => ctx.lineTo(x(q), y(q)));
      ctx.stroke();
    } else {
      const [scribble, outline, vein] = WING;
      wing(p, outline!);
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = ink.paper;
      ctx.fill();
      ctx.strokeStyle = ink.wing;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 0.014 * petal;
      ctx.stroke();
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 0.009 * petal;
      for (const s of [scribble!, vein!]) {
        wing(p, s);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  // the grain goes with her, or it would swim over her as she flies
  const middle = flat(R, pose.at);
  const [cx, cy, r] = [x(middle), y(middle), 0.6 * petal];
  ctx.globalCompositeOperation = 'destination-out';
  grain.setTransform(new DOMMatrix().translate(cx, cy).scale(petal / 200));
  ctx.fillStyle = grain;
  ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);

  ctx.globalCompositeOperation = 'destination-over';
  for (const p of all) if (p.is === 'ball') disc(p.at, p.r + edge / 2, ink.paper);

  // her shadow on the flower: round, straight below her, and paler the higher she is
  const [px, py, pz] = pose.at;
  const ground = onBloom(px, py);
  if (ground !== null) {
    const high = Math.max(0, pz - ground);
    const size = 0.13 + 0.06 * high;
    ctx.globalAlpha = 0.34 / (1 + 2.6 * high);
    ctx.fillStyle = ink.shadow;
    ctx.beginPath();
    for (let k = 0; k < 24; k++) {
      const turn = (k / 24) * 2 * Math.PI;
      const p = flat(R, [px + size * Math.cos(turn), py + size * Math.sin(turn), ground]);
      ctx.lineTo(x(p), y(p));
    }
    ctx.fill();
  }

  // a dot every so often along the way she came
  trail.forEach(([from, to], i) => {
    const age = trail.length - 1 - i;
    ctx.globalAlpha = [0.75, 0.4, 0.2][age]!;
    const dots = Math.round(9 + 9 * Math.hypot(to[0] - from[0], to[1] - from[1]));
    for (let k = 1; k < dots; k++) {
      if (age === 0 && k / dots > done - 0.12) break;
      disc(flat(R, arc(from, to, k / dots)), 0.011, ink.line);
    }
  });
  ctx.globalAlpha = 1;
}

/**
 * The bee over the garden. She flies to `to` whenever it changes. Everything she does is drawn on this one canvas,
 * so nothing else on the page is touched while she's in the air, and nothing runs once she's sitting. Tapped while
 * she's flying, she loops the loop.
 */
export function Bee({ to, first, R, at, onTap, onLoop }: { to: Vec3; first: boolean; R: Mat3; at: Vec; onTap: () => void; onLoop: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const pose = useRef<Pose>(landed(FAR, 150));
  const trail = useRef<[Vec3, Vec3][]>([]);
  /** How far along the newest flight she is, 0 to 1. */
  const done = useRef(1);
  /** Seconds since she took off (null: she's sitting), and when in this flight she began a loop. */
  const air = useRef<number | null>(null);
  const loop = useRef<number | null>(null);
  const tools = useRef<{ ink: Colours; grain: CanvasPattern } | null>(null);

  const paint = useRef(() => {});
  paint.current = () => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    if (!tools.current || !el.width) return;
    draw(ctx, pose.current, trail.current, done.current, R, at, tools.current.ink, tools.current.grain);
  };

  // her colours, by day and at night
  useLayoutEffect(() => {
    const el = canvas.current!;
    tools.current = { ink: coloursOf(el), grain: tools.current?.grain ?? specks(el.getContext('2d')!) };
    paint.current();
  }, [theme]);

  useLayoutEffect(() => {
    const el = canvas.current!;
    const fit = new ResizeObserver(() => {
      const dpr = Math.min(MAX_DPR, devicePixelRatio);
      el.width = Math.round(el.clientWidth * dpr);
      el.height = Math.round(el.clientHeight * dpr);
      paint.current();
    });
    fit.observe(el);
    return () => fit.disconnect();
  }, []);

  // the flower was turned: she turns with it (in the air she's drawn every frame anyway)
  useLayoutEffect(() => paint.current(), [R, at]);

  const [x, y, z] = to;
  useEffect(() => {
    const goal: Vec3 = [x, y, z];
    const from = pose.current;
    if (Math.hypot(x - from.at[0], y - from.at[1], z - from.at[2]) < 1e-6) return;
    if (reducedMotion) {
      pose.current = landed(goal, from.heading);
      paint.current();
      return;
    }
    trail.current = first ? [] : [...trail.current.slice(1 - TRAIL), [from.at, goal]];
    let frame = 0;
    let start = 0;
    const fly = (now: number) => {
      start ||= now;
      const s = (now - start) / 1000;
      const straight = flying(from, goal, s);
      done.current = first ? 1 : progress(from.at, goal, straight.at);
      pose.current = loop.current === null ? straight : looping(straight, (s - loop.current) / LOOP);
      paint.current();
      const flown = s >= Math.max(FLIGHT + FOLD, (loop.current ?? 0) + LOOP);
      air.current = flown ? null : s;
      if (!flown) frame = requestAnimationFrame(fly);
    };
    air.current = 0;
    loop.current = null;
    frame = requestAnimationFrame(fly);
    return () => {
      cancelAnimationFrame(frame);
      air.current = null;
    };
  }, [x, y, z, first, reducedMotion]);

  const tap = () => {
    if (air.current === null) return onTap();
    loop.current ??= air.current;
    onLoop();
  };

  return (
    <div className="garden__bee" aria-hidden="true">
      <canvas ref={canvas} className="garden__art" />
      {/* where she lands, not where she is: moving anything but the canvas every frame would cost a style and layer check */}
      <span className="garden__tap" onClick={tap} style={{ transform: `${move(add(at, flat(R, to)))} translate(-50%, -50%)` }} />
    </div>
  );
}

/** How far along the way from `from` to `to` she is. */
function progress(from: Vec3, to: Vec3, at: Vec3): number {
  const whole = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return whole < 1e-6 ? 1 : Math.hypot(at[0] - from[0], at[1] - from[1]) / whole;
}
