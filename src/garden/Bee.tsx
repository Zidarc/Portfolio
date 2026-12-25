import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../crayon/usePrefersReducedMotion.ts';
import { createRng } from '../crayon/random.ts';
import { useTheme } from '../theme.ts';
import { arc, FAR, FLIGHT, flying, FOLD, landed, LOOP, looping, parts, type Ink, type Pose } from './bee.ts';
import { behind, flat, hidden } from './lily.ts';
import { add, apply3, diag, mul, unturn, type Mat, type Vec, type Vec3 } from './linalg.ts';
import { PETAL, STAGE_HIGH } from './petal.ts';
import { move } from './transform.ts';
import type { Numbers, Perch } from './views.ts';

/** Her drawing goes this many petals past the top of the stage, or her wings would be cut off up there (garden.css). */
const ABOVE = 0.6;
/** Sharper than this doesn't show on something that moves, and costs more to fill. */
const MAX_DPR = 2;
/** The dotted line behind her shows this many flights, the oldest faintest. */
const TRAIL = 3;
/** After a new idea was picked the petals need this long to be about where they belong, in ms (garden.css). Until then none hides her. */
const GLIDE = 500;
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

/** Draws her on her own bit of paper (so nothing shows through), with her shadow and her trail, except what a petal hides. */
function draw(ctx: CanvasRenderingContext2D, pose: Pose, trail: [Vec3, Vec3][], done: number, { R, at, ground, petals }: Perch, ink: Colours, grain: CanvasPattern) {
  const { width, height } = ctx.canvas;
  const petal = height / (STAGE_HIGH + ABOVE);
  const { size } = pose;
  const x = (p: Vec) => width / 2 + (at[0] + p[0]) * petal;
  const y = (p: Vec) => (STAGE_HIGH / 2 + ABOVE - at[1] - p[1]) * petal;
  const disc = (p: Vec, r: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x(p), y(p), r * petal, 0, 2 * Math.PI);
    ctx.fill();
  };
  const wing = ({ at: root, m: [[a, b], [c, d]] }: { at: Vec; m: Mat }, stroke: number[]) => {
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
  const edge = 0.011 * size;
  // the outline: every round part a little bigger, first
  for (const p of all) if (p.is === 'ball' && p.ink !== 'white') disc(p.at, p.r + edge, ink.line);
  for (const p of all) {
    if (p.is === 'ball') disc(p.at, p.r, ink[p.ink]);
    else if (p.is === 'line') {
      ctx.strokeStyle = ink.line;
      ctx.lineWidth = 0.02 * size * petal;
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
      ctx.lineWidth = 0.014 * size * petal;
      ctx.stroke();
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 0.009 * size * petal;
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

  // her shadow: round, straight below her, and paler the higher she is
  const [px, py, pz] = pose.at;
  const under = ground(px, py);
  if (under !== null) {
    const high = Math.max(0, pz - under);
    const wide = (0.13 + 0.06 * high) * size;
    ctx.globalAlpha = 0.34 / (1 + 2.6 * high);
    ctx.fillStyle = ink.shadow;
    ctx.beginPath();
    for (let k = 0; k < 24; k++) {
      const turn = (k / 24) * 2 * Math.PI;
      const p = flat(R, [px + wide * Math.cos(turn), py + wide * Math.sin(turn), under]);
      ctx.lineTo(x(p), y(p));
    }
    ctx.fill();
  }

  // a petal between you and her hides her: this canvas is over all of them, so its shape is cut out of her
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  for (const p of petals) {
    if (!behind(p, pose.at)) continue;
    wing({ at: [0, 0], m: mul(p.m, diag(1, -1)) }, WING[1]!); // (on paper y points down)
    ctx.fill();
  }

  // a dot every so often along the way she came
  ctx.globalCompositeOperation = 'destination-over';
  trail.forEach(([from, to], i) => {
    const age = trail.length - 1 - i;
    ctx.globalAlpha = [0.75, 0.4, 0.2][age]!;
    const dots = Math.round(9 + 9 * Math.hypot(to[0] - from[0], to[1] - from[1]));
    for (let k = 1; k < dots; k++) {
      if (age === 0 && k / dots > done - 0.12) break;
      const dot = arc(from, to, k / dots);
      if (!hidden(petals, R, dot)) disc(flat(R, dot), 0.011, ink.line);
    }
  });
  ctx.globalAlpha = 1;
}

/**
 * The bee over the garden. She flies to where `perch` says whenever that changes, or if it's just the petal under her
 * that's being moved (`carried`, and `on` is still the same), she goes along with it. Everything she does is drawn on this one canvas, so nothing else on the
 * page is touched while she's in the air, and nothing runs once she's sitting. Tapped while she's flying, she loops
 * the loop.
 */
export function Bee({ view, on, perch, perchAt, watch, moving, carried, hopping, first, onTap, onLoop }: {
  view: string;
  /** What she's on: a new one is something to fly to. */
  on: string;
  perch: Perch;
  /** Where she is for other numbers, for while the flower under her moves (useNumbers.ts). */
  perchAt: (n: Numbers) => Perch;
  watch: (see: (n: Numbers) => void) => () => void;
  /** The flower is moving on its own canvas (Moving.tsx), and she has to keep up without React. */
  moving: boolean;
  carried: boolean;
  /** Following her dice from petal to petal: her last few flights stay dotted in, and `first` starts them again. */
  hopping: boolean;
  first: boolean;
  onTap: () => void;
  onLoop: () => void;
}) {
  const { to, R, at, size, petals } = perch;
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
  /** Where this flight ends. It can move while she's on her way. */
  const goal = useRef({ to, size });
  const frame = useRef(0);
  const seen = useRef({ view, R, at });
  const held = useRef(perch);
  held.current = perch;
  /** When the petals set off for where they are in this view. */
  const planted = useRef(performance.now());
  const tools = useRef<{ ink: Colours; grain: CanvasPattern } | null>(null);

  const paint = useRef(() => {});
  paint.current = () => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    if (!tools.current || !el.width) return;
    const gliding = !reducedMotion && performance.now() - planted.current < GLIDE;
    draw(ctx, pose.current, trail.current, done.current, gliding ? { ...held.current, petals: [] } : held.current, tools.current.ink, tools.current.grain);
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

  // each view has its own coordinates: on the way to the next one, the same spot on the screen gets new numbers
  useLayoutEffect(() => {
    const was = seen.current;
    seen.current = { view, R, at };
    if (was.view === view) return;
    planted.current = performance.now();
    const [here, turn] = [apply3(was.R, pose.current.at), (pose.current.heading * Math.PI) / 180];
    const ahead = unturn(R, apply3(was.R, [Math.cos(turn), Math.sin(turn), 0]));
    pose.current = {
      ...pose.current,
      at: unturn(R, [here[0] + was.at[0] - at[0], here[1] + was.at[1] - at[1], here[2]]),
      heading: (Math.atan2(ahead[1], ahead[0]) * 180) / Math.PI,
    };
    trail.current = [];
  });

  /** Puts her where she belongs without a flight of her own: her petal is being moved, or the slider flies her. */
  const carry = useRef(() => {});
  carry.current = () => {
    const { to, midway, size } = held.current;
    if (midway) {
      cancelAnimationFrame(frame.current);
      air.current = null;
      pose.current = flying(midway.from, to, midway.t * FLIGHT, size);
      trail.current = [[midway.from.at, to]];
      done.current = progress(midway.from.at, to, pose.current.at);
    } else if (air.current === null) {
      pose.current = landed(to, pose.current.heading, size);
    } else return; // she's on her way, to wherever it is by then
    paint.current();
  };

  // the flower was turned: she turns with it (in the air she's drawn every frame anyway)
  useLayoutEffect(() => paint.current(), [R, at]);
  const turned = useRef(perchAt);
  turned.current = perchAt;
  useEffect(() => {
    if (!moving) return;
    return watch((n) => {
      const was = held.current;
      const { to, R, at, size, midway } = (held.current = turned.current(n));
      // (in some views nothing under her moves)
      if (!midway && R === was.R && size === was.size && `${at}` === `${was.at}` && `${to}` === `${was.to}`) return;
      seen.current = { ...seen.current, R, at };
      goal.current = { to, size };
      carry.current();
    });
  }, [moving, watch]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const [x, y, z] = to;
  const was = useRef(on);
  useLayoutEffect(() => {
    goal.current = { to: [x, y, z], size };
    const from = pose.current;
    const taken = hopping ? !!held.current.midway : carried && was.current === on;
    was.current = on;
    if (taken) return carry.current();
    if (reducedMotion) {
      pose.current = landed([x, y, z], from.heading, size);
      paint.current();
      return;
    }
    if (Math.hypot(x - from.at[0], y - from.at[1], z - from.at[2]) < 1e-6) return;
    trail.current = first ? [] : [...(hopping ? trail.current.slice(1 - TRAIL) : []), [from.at, [x, y, z]]];
    let start = 0;
    const fly = (now: number) => {
      start ||= now;
      const s = (now - start) / 1000;
      const straight = flying(from, goal.current.to, s, goal.current.size);
      done.current = first ? 1 : progress(from.at, goal.current.to, straight.at);
      pose.current = loop.current === null ? straight : looping(straight, (s - loop.current) / LOOP);
      const flown = s >= Math.max(FLIGHT + FOLD, (loop.current ?? 0) + LOOP);
      if (flown && !hopping) trail.current = [];
      paint.current();
      air.current = flown ? null : s;
      if (!flown) frame.current = requestAnimationFrame(fly);
    };
    air.current = 0;
    loop.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(fly);
  }, [on, x, y, z, size, first, !perch.midway, reducedMotion]);

  const tap = () => {
    if (air.current === null) return onTap();
    loop.current ??= air.current;
    onLoop();
  };

  return (
    <div className="garden__bee" aria-hidden="true">
      <canvas ref={canvas} />
      {/* where she lands, not where she is: moving anything but the canvas every frame would cost a style and layer check */}
      <span className="garden__tap" hidden={hidden(petals, R, to)} onClick={tap} style={{ transform: `${move(add(at, flat(R, to)))} translate(-50%, -50%)` }} />
    </div>
  );
}

/** How far along the way from `from` to `to` she is. */
function progress(from: Vec3, to: Vec3, at: Vec3): number {
  const whole = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return whole < 1e-6 ? 1 : Math.hypot(at[0] - from[0], at[1] - from[1]) / whole;
}
