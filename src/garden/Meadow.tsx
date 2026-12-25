import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { mixed, swapped } from './colour.ts';
import { AT, FAR, LAND, listed, ROW, type Land } from './land.ts';
import { turn3 } from './lily.ts';
import { det, type Mat } from './linalg.ts';
import { HEAD, groundFragment, groundVertex, plantFragment, plantVertex } from './meadow.glsl.ts';
import { PETAL, PETAL_OUTLINE, PETAL_PAPER, STAGE_HIGH, STAR } from './petal.ts';
import { INKS, plants, SHEET, type Ink, type Kind } from './plants.ts';
import { PLANT, plantAll } from './planting.ts';
import { inHops } from './useNumbers.ts';
import type { Numbers, View } from './views.ts';

/*
 * The garden behind the flower, drawn by the graphics card. The page hands it a view's numbers, the view says what
 * they do to the land (land.ts), and the shaders multiply every plant by that (meadow.glsl.ts).
 */

/** Seconds to glide from one idea's garden to the next, for the garden to grow, and for the camera to come down to the flower. */
const GLIDE = 1.5;
const GROW = 2.6;
const DIVE = 2.8;
/** How sharp it's drawn and how many far flowers there are, best first: the next one is used when this one is too slow. */
const LEVELS = [{ dpr: 1.5, dabs: 1 }, { dpr: 1.2, dabs: 0.55 }, { dpr: 1, dabs: 0.25 }];
/** A frame that takes longer than this, in ms, is slow. When most of them are, it's too much for this device. */
const SLOW = 23;

const TREES: Kind[] = ['oak', 'blossom', 'willow', 'pine', 'farOak', 'farPine', 'bush'];
const sort = (kind: Kind) => (TREES.includes(kind) ? 1 : kind === 'dab' ? 2 : kind === 'star' ? 3 : kind === 'loose' ? 4 : 0);

const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- the one picture with all the drawings ----------

/**
 * The petal, a crayon stroke, the seeds, a small flower and the star. Red is how much wax there is, green is seeds.
 * Every edge you see in the garden is an edge in here, and those are smooth: that's why WebGL's own smoothing, which
 * takes as long as everything else together, isn't needed.
 */
function sheet(): HTMLCanvasElement {
  const el = document.createElement('canvas');
  [el.width, el.height] = [1024, 512];
  const ctx = el.getContext('2d')!;
  ctx.lineCap = ctx.lineJoin = 'round';
  const path = (line: ArrayLike<number>) => {
    const p = new Path2D();
    for (let i = 0; i < line.length; i += 2) p.lineTo(line[i]!, line[i + 1]!);
    return p;
  };
  /** From here on, (0, 0) to (w, h) is this part of the sheet. */
  const on = (part: keyof typeof SHEET, w: number, h: number) => {
    const [x, y, width, height] = SHEET[part];
    ctx.setTransform((width * el.width) / w, 0, 0, (height * el.height) / h, x * el.width, y * el.height);
  };
  const outline = path(PETAL_OUTLINE.flatMap(({ x, y }) => [x, y]));
  const [scribble, edge, vein] = PETAL.strokes.map((s) => path(s.line)) as [Path2D, Path2D, Path2D];
  const petal = (bold = 1) => {
    ctx.fillStyle = '#000';
    ctx.fill(outline);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.stroke(outline);
    ctx.strokeStyle = 'rgb(255 0 0 / 0.62)';
    ctx.lineWidth = 2.2 * bold;
    ctx.stroke(scribble);
    ctx.strokeStyle = '#f00';
    ctx.lineWidth = 3.4 * bold;
    ctx.stroke(edge);
    ctx.lineWidth = 2;
    ctx.stroke(vein);
  };
  on('petal', PETAL_PAPER.w, PETAL_PAPER.h);
  ctx.translate(0, -PETAL_PAPER.y);
  petal();

  // (nothing is drawn at its very edges, so that they're soft)
  on('stroke', 100, 10);
  ctx.fillStyle = '#500';
  ctx.fillRect(0, 1.2, 100, 7.6);
  ctx.strokeStyle = '#f00';
  ctx.lineWidth = 0.9;
  for (let k = 0; k < 7; k++) {
    ctx.beginPath();
    for (let x = 0; x <= 100; x += 5) ctx.lineTo(x, 2 + k + 0.35 * Math.sin(x * 0.21 + 2.1 * k));
    ctx.stroke();
  }

  const dot = (x: number, y: number, r: number, colour: string) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  };
  on('heart', 2.1, 2.1);
  ctx.translate(1.05, 1.05);
  dot(0, 0, 0.98, '#400');
  for (let k = 0; k < 90; k++) dot(0.098 * Math.sqrt(k) * Math.cos(2.39996 * k), 0.098 * Math.sqrt(k) * Math.sin(2.39996 * k), 0.052, '#f00');

  on('flower', 216, 216);
  ctx.translate(108, 108);
  for (let k = 0; k < 8; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 4);
    ctx.scale(1, 1.35);
    petal(1.8);
    ctx.restore();
  }
  dot(0, 0, 19, '#0f0');

  on('star', PETAL_PAPER.w, PETAL_PAPER.w);
  ctx.translate(0, 54);
  ctx.strokeStyle = '#f00';
  ctx.lineWidth = 12;
  for (const { line } of STAR.strokes) ctx.stroke(path(line));
  return el;
}

// ---------- WebGL ----------

type GL = WebGL2RenderingContext;

function program(gl: GL, vertex: string, fragment: string) {
  const it = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(it, shader);
  }
  gl.linkProgram(it);
  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    it,
    /** What went wrong, if anything did. */
    wrong: () => (gl.getProgramParameter(it, gl.LINK_STATUS) ? null : [gl.getProgramInfoLog(it), ...gl.getAttachedShaders(it)!.map((s) => gl.getShaderInfoLog(s))].join('\n')),
    at: (name: string) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(it, name));
      return places.get(name)!;
    },
  };
}

function fill(gl: GL, target: number, data: Float32Array | Uint16Array) {
  gl.bindBuffer(target, gl.createBuffer());
  gl.bufferData(target, data, gl.STATIC_DRAW);
}
/** Numbers for the shader, `sizes` of them for each of its inputs, one after the other. */
function inputs(gl: GL, first: number, sizes: number[], each: number) {
  const stride = 4 * sizes.reduce((a, b) => a + b);
  let from = 0;
  sizes.forEach((size, i) => {
    gl.enableVertexAttribArray(first + i);
    gl.vertexAttribPointer(first + i, size, gl.FLOAT, false, stride, from);
    gl.vertexAttribDivisor(first + i, each);
    from += 4 * size;
  });
}

/** Rings of ground round the flower, wider and wider. */
function ground() {
  const [rings, round, reach] = [74, 110, 186];
  const at: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= round; j++) {
    const r = reach * (i / rings) ** 2.1;
    const a = (j / round) * 2 * Math.PI;
    at.push(r * Math.cos(a), r * Math.sin(a));
    const k = i * (round + 1) + j;
    if (i < rings && j < round) faces.push(k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2);
  }
  return { at: new Float32Array(at), faces: new Uint16Array(faces) };
}

/** Is it the processor pretending to be a graphics card? Not every browser admits it (setUp), but the card's name does. */
function imitated(gl: GL) {
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  return /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/** Everything on the graphics card, and how to draw it. Null if this device can't. */
function setUp(canvas: HTMLCanvasElement) {
  // (without a graphics card the browser would draw all this with the processor, and the whole page would crawl)
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
  if (!gl || imitated(gl)) return null;
  const [plant, land] = [program(gl, plantVertex, plantFragment), program(gl, groundVertex, groundFragment)];
  const wrong = land.wrong() ?? plant.wrong();
  if (wrong) {
    // (a lost context isn't a mistake in the shaders)
    if (!gl.isContextLost()) console.warn('The garden behind the flower can’t be drawn here:', wrong);
    return null;
  }

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // (fewer far flowers on a small screen: they'd be smaller than its pixels)
  const kinds = [...plantAll(Math.min(innerWidth, innerHeight) < 600 ? 9000 : 26000)].map(([kind, own]) => {
    const { corners, faces } = plants[kind];
    const all = gl.createVertexArray();
    gl.bindVertexArray(all);
    fill(gl, gl.ARRAY_BUFFER, new Float32Array(corners));
    inputs(gl, 0, [3, 3, 2, 3], 0);
    fill(gl, gl.ARRAY_BUFFER, own);
    inputs(gl, 4, [4, 4, 4], 1);
    fill(gl, gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces));
    return { kind, sort: sort(kind), all, faces: faces.length, many: own.length / PLANT };
  });
  const soil = ground();
  const all = gl.createVertexArray();
  gl.bindVertexArray(all);
  fill(gl, gl.ARRAY_BUFFER, soil.at);
  inputs(gl, 0, [2], 0);
  fill(gl, gl.ELEMENT_ARRAY_BUFFER, soil.faces);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { gl, plant, land, kinds, soil: { all, faces: soil.faces.length } };
}
type Kit = NonNullable<ReturnType<typeof setUp>>;

// ---------- colours ----------

type Rgb = [number, number, number];
interface Colours {
  paper: Rgb;
  inks: number[];
  grass: number[];
  water: number[];
  lines: number[];
  seed: Rgb;
  wax: [number, number];
}

/** The page's own crayons (or chalks), as numbers. `swaps`: how often the small cloud has swapped them round. */
function coloursOf(el: HTMLElement, swaps: number): Colours {
  const ctx = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
  const probe = el.parentElement!.appendChild(document.createElement('i'));
  const rgb = (css: string): Rgb => {
    probe.style.color = css;
    ctx.fillStyle = getComputedStyle(probe).color;
    ctx.fillRect(0, 0, 1, 1);
    return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3), (n) => n / 255) as Rgb;
  };
  const night = document.documentElement.dataset.theme === 'dark';
  const some = (share: number, a: string, b = 'var(--paper)') => rgb(`color-mix(in srgb, ${a} ${share}%, ${b})`);
  const crayon = (mix: readonly [number, number, number]) => rgb(mixed(swapped(mix, swaps)));
  const inks: Record<Ink, Rgb> = {
    own: [0, 0, 0],
    red: crayon([1, 0, 0]),
    yellow: crayon([0, 1, 0]),
    blue: crayon([0, 0, 1]),
    orange: crayon([0.5, 0.5, 0]),
    purple: crayon([0.5, 0, 0.5]),
    pink: rgb('var(--crayon-pink)'),
    white: night ? rgb('#f1eee4') : rgb('#f4eef6'),
    brown: rgb('var(--crayon-brown)'),
    leaf: night ? some(74, 'var(--crayon-green)', '#1b4a35') : some(86, 'var(--crayon-green)', '#d8d060'),
    moss: night ? some(50, 'var(--crayon-green)', '#17503f') : some(80, 'var(--crayon-green)', '#1f5a58'),
    bark: night ? some(60, 'var(--crayon-brown)', '#3a3044') : some(72, 'var(--crayon-brown)', '#43302a'),
  };
  const colours: Colours = {
    paper: rgb('var(--paper)'),
    inks: INKS.flatMap((ink) => inks[ink]),
    grass: night ? [...some(17, 'var(--crayon-green)', '#16291f'), ...some(34, 'var(--crayon-green)', '#1b3a2b')] : [...some(40, 'var(--crayon-green)', '#eef0c4'), ...some(66, 'var(--crayon-green)', '#dfe39a')],
    water: night ? [...some(34, 'var(--crayon-blue)', '#16242c'), ...some(78, 'var(--crayon-blue)')] : [...some(42, 'var(--crayon-blue)'), ...some(88, 'var(--crayon-blue)')],
    lines: [...rgb('var(--crayon-red)'), ...rgb('var(--crayon-blue)')],
    seed: rgb('var(--crayon-yellow)'),
    wax: night ? [0.6, 1] : [0.7, 0.9],
  };
  probe.remove();
  return colours;
}

/** Undoes `by` times M (column by column). */
const undone = ([[a, b], [c, d]]: Mat, by: number): number[] => {
  const size = det([[a, b], [c, d]]) * by;
  return [d / size, -c / size, -b / size, a / size];
};

/**
 * The garden behind the big flower. It keeps up with the flower by itself, one frame at a time, so the page isn't
 * rendered for it. `look`: changes when the colours do.
 */
export default function Meadow({ view, picked, latest, watch, moving, stage, look, swaps, on, still }: {
  view: View;
  picked: number;
  latest: () => Numbers;
  watch: (see: (n: Numbers) => void) => () => void;
  moving: boolean;
  stage: RefObject<HTMLDivElement | null>;
  look: string;
  swaps: number;
  /** Somebody can see it. */
  on: boolean;
  /** It only moves when somebody moves it. */
  still: boolean;
}): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const kit = useRef<Kit | null>(null);
  const colours = useRef<Colours | null>(null);
  /** The page's side of it, for the frames in between. */
  const now = useRef({ view, picked, still });
  now.current = { view, picked, still };
  /** Draws it again, if it isn't moving by itself. */
  const again = useRef(() => {});

  useEffect(() => {
    colours.current = coloursOf(canvas.current!, swaps);
    again.current();
  }, [look]);

  useEffect(() => {
    const el = canvas.current!;
    kit.current = setUp(el);
    if (!kit.current) el.hidden = true;
    const lost = (e: Event) => {
      e.preventDefault();
      kit.current = null;
    };
    const back = () => {
      kit.current = setUp(el);
      again.current();
    };
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', back);
    return () => {
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', back);
    };
  }, []);

  // without a loop of its own, it's drawn when the page is, and for every step of a hand
  useEffect(() => again.current());
  useEffect(() => {
    if (still && moving) return watch(() => again.current());
  }, [still, moving]);

  /** What carries on when it's been out of sight. */
  const state = useRef({ age: 0, time: 0, level: 0, shown: null as number[] | null, from: null as number[] | null, glide: 1, of: '' });

  useEffect(() => {
    if (!on || !kit.current) return;
    const el = canvas.current!;
    const s = state.current;
    let mid = { x: 0, y: 0, petal: 1, w: 1, h: 1 };
    const measure = () => {
      const own = el.getBoundingClientRect();
      const box = stage.current!.getBoundingClientRect();
      const dpr = Math.min(LEVELS[s.level]!.dpr, devicePixelRatio);
      mid = { x: (box.left + box.right) / 2 - own.left, y: (box.top + box.bottom) / 2 - own.top, petal: stage.current!.clientHeight / STAGE_HIGH, w: own.width, h: own.height };
      const [w, h] = [Math.round(own.width * dpr), Math.round(own.height * dpr)];
      if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h];
    };

    /** Where the land is on its way to: `s.shown` glides there. */
    const step = (seconds: number) => {
      const { view, picked, still } = now.current;
      const n = latest();
      const land: Land = { ...LAND, ...view.land(n, picked) };
      const to = listed(land);
      // (whole hops glide too, like the petals do)
      const of = inHops(view.knob) ? `${view.id} ${n.x} ${picked}` : view.id;
      if (s.shown && of !== s.of && !still) {
        s.from = s.shown;
        s.glide = 0;
        s.from[AT.yaw] = to[AT.yaw]! + ((((s.from[AT.yaw]! - to[AT.yaw]!) % 360) + 540) % 360) - 180;
      }
      s.of = of;
      s.glide = Math.min(1, s.glide + seconds / GLIDE);
      const t = ease(s.glide);
      const { from } = s;
      s.shown = from && s.glide < 1 ? to.map((n, i) => mix(from[i]!, n, t)) : to;
      // the spiral's turn never glides: every plant would whirl round the garden
      if (land.spiral === 0) s.shown[AT.turn] = from && s.glide < 1 ? from[AT.turn]! : LAND.turn;
      else s.shown[AT.turn] = land.turn;
      return s.shown;
    };

    const draw = (l: number[]) => {
      const { current: it } = kit;
      if (!it) return;
      const { gl, plant, land, kinds, soil } = it;
      const c = colours.current!;
      const get = (at: number) => l[at]!;
      const { still } = now.current;
      const grown = still ? 9 : (s.age / GROW) * 2.4;
      // it starts high above the garden, and comes down to the flower
      const high = still ? 0 : (1 - clamp(s.age / DIVE)) ** 3;
      const R = turn3(get(AT.yaw) - 34 * high, Math.min(86, get(AT.pitch) + 16 * high));
      const scale = el.width / mid.w;
      gl.viewport(0, 0, el.width, el.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const pair = (at: number): Mat => [[get(at), get(at + 1)], [get(at + 2), get(at + 3)]];
      /** (WebGL wants matrices column by column) */
      const byColumns = ([[a, b], [c, d]]: Mat) => [a, c, b, d];
      for (const p of [land, plant]) {
        gl.useProgram(p.it);
        gl.uniform3f(p.at('u_hills'), get(AT.hills), get(AT.ripples), get(AT.waves));
        gl.uniformMatrix3fv(p.at('u_turn'), true, R.flat());
        gl.uniform4f(p.at('u_eye'), (2 * mid.x) / mid.w - 1, 1 - (2 * mid.y) / mid.h, (2 * mid.petal) / mid.w, (2 * mid.petal) / mid.h);
        gl.uniform1f(p.at('u_back'), get(AT.away) + 2.6 * FAR * high);
        // (from further away it looks at the ground under the flower, so what's drawn there is round it)
        gl.uniform1f(p.at('u_head'), HEAD * (1 - clamp(get(AT.away) / 6)));
        gl.uniform3fv(p.at('u_paper'), c.paper);
        gl.uniform2f(p.at('u_size'), el.width, el.height);
        gl.uniform3f(p.at('u_mid'), mid.x * scale, mid.y * scale, mid.petal * scale);
        gl.uniform1f(p.at('u_mist'), get(AT.mist));
        gl.uniformMatrix2fv(p.at('u_S'), false, byColumns(pair(AT.S)));
        gl.uniform1f(p.at('u_time'), s.time);
      }

      gl.uniformMatrix2fv(plant.at('u_A'), false, byColumns(pair(AT.A)));
      gl.uniformMatrix2fv(plant.at('u_B'), false, byColumns(pair(AT.B)));
      gl.uniform4f(plant.at('u_mode'), get(AT.rows), get(AT.spiral), (get(AT.turn) / 360) % 1, get(AT.pond));
      gl.uniform1f(plant.at('u_wind'), get(AT.wind));
      gl.uniform1f(plant.at('u_stars'), get(AT.stars));
      gl.uniform1f(plant.at('u_grow'), grown);
      gl.uniform1fv(plant.at('u_often'), l.slice(AT.often));
      gl.uniform3fv(plant.at('u_inks'), c.inks);
      gl.uniform3fv(plant.at('u_seed'), c.seed);
      gl.uniform2fv(plant.at('u_wax'), c.wax);

      gl.useProgram(land.it);
      gl.uniform3fv(land.at('u_grass'), c.grass);
      gl.uniform3fv(land.at('u_water'), c.water);
      gl.uniform3fv(land.at('u_lines'), c.lines);
      const inRows = get(AT.rows) > 0.5;
      const net = pair(inRows ? AT.B : AT.A);
      // the flatter the grid, the fainter: at determinant 0 there's no grid left, and nothing undoes the matrix
      const open = clamp((Math.abs(det(net)) - 0.03) / 0.2);
      if (open) gl.uniformMatrix2fv(land.at('u_net'), false, undone(net, inRows ? 1 : ROW));
      gl.uniform1f(land.at('u_grid'), get(AT.grid) * open);
      gl.uniform1f(land.at('u_pond'), get(AT.pond));
      gl.uniform1f(land.at('u_grown'), clamp(grown * 1.6));
      gl.bindVertexArray(soil.all);
      gl.drawElements(gl.TRIANGLES, soil.faces, gl.UNSIGNED_SHORT, 0);

      gl.useProgram(plant.it);
      for (const { kind, sort, all, faces, many } of kinds) {
        if ((kind === 'star' && get(AT.stars) < 0.01) || (kind === 'loose' && get(AT.wind) < 0.06)) continue;
        gl.uniform1i(plant.at('u_kind'), sort);
        gl.bindVertexArray(all);
        gl.drawElementsInstanced(gl.TRIANGLES, faces, gl.UNSIGNED_SHORT, 0, Math.round(many * (kind === 'dab' ? LEVELS[s.level]!.dabs : 1)));
      }
    };

    measure();
    const size = new ResizeObserver(() => {
      measure();
      again.current();
    });
    size.observe(el);
    size.observe(stage.current!);

    let frame = 0;
    let last = 0;
    let [slow, counted] = [0, 0];
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      const ms = last ? time - last : 16;
      // (60 frames a second are enough on any screen)
      if (ms < 11) return;
      last = time;
      const seconds = Math.min(0.05, ms / 1000);
      s.age += seconds;
      s.time += seconds;
      draw(step(seconds));
      if (s.age < 1.5 || ms > 250) return;
      if (ms > SLOW) slow++;
      if (++counted < 60) return;
      if (slow > 40 && s.level < LEVELS.length - 1) {
        s.level++;
        measure();
      }
      [slow, counted] = [0, 0];
    };
    again.current = () => {
      if (now.current.still) draw(step(0));
    };
    if (still) again.current();
    else frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      again.current = () => {};
    };
  }, [on, still]);

  return <canvas ref={canvas} className="garden__meadow" aria-hidden="true" />;
}
