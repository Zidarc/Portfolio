import { useEffect, useRef, useState, type RefObject } from 'react';
import { useInView } from '../hooks/useInView.ts';
import type { CrayonPlan } from './strokes.ts';
import { layWax, type Wax, type WaxJob } from './wax.ts';

/*
 * Laying the wax is nearly all the work of a drawing, so it happens in a worker: a screenful of lettering never
 * holds up scrolling or taps. If the worker can't start, it's done here instead.
 */

let worker: Worker | null | undefined;
let nextId = 0;
const waiting = new Map<number, { job: WaxJob; resolve: (wax: Wax) => void }>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./wax.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; wax: Wax }>) => {
      waiting.get(e.data.id)?.resolve(e.data.wax);
      waiting.delete(e.data.id);
    };
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      for (const [id, w] of waiting) {
        waiting.delete(id);
        w.resolve(layWax(w.job));
      }
    };
  } catch {
    worker = null;
  }
  return worker;
}

function requestWax(job: WaxJob): Promise<Wax> {
  const w = getWorker();
  if (!w) return Promise.resolve().then(() => layWax(job));
  return new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, { job, resolve });
    w.postMessage({ id, job });
  });
}

/** The last wax of each plan. The garden's sixteen petals are one drawing, so they can share it. */
const latest = new WeakMap<CrayonPlan, { key: string; wax: Promise<Wax> }>();
function waxFor(plan: CrayonPlan, scale: number, dpr: number, seed: number): Promise<Wax> {
  const key = `${scale} ${dpr} ${seed}`;
  const had = latest.get(plan);
  if (had?.key === key) return had.wax;
  const { strokes, messiness, x, y, width, height } = plan;
  const wax = requestWax({ strokes, messiness, x, y, width, height, scale, dpr, seed });
  latest.set(plan, { key, wax });
  return wax;
}

/** Crayon doesn't look any finer past this many device px per CSS px, and there'd be over twice as many to fill. */
const MAX_DPR = 2;
/** Zooming, or moving to a sharper screen, changes a drawing's device px but not its CSS px (Safari can't tell us). */
const WATCH: ResizeObserverOptions =
  'devicePixelContentBoxSize' in ResizeObserverEntry.prototype ? { box: 'device-pixel-content-box' } : {};
/** How long a size must hold before a drawing is redone for it, in ms (a window being dragged changes it nonstop). */
const RESIZE_MS = 150;

/**
 * The wax for `plan` at the canvas's size on screen, once the canvas comes near the screen. Until then it's the
 * last plan's wax (so a resized outline doesn't blink), or null.
 */
export function useWax(ref: RefObject<HTMLCanvasElement | null>, plan: CrayonPlan, seed: number) {
  const near = useInView(ref, { rootMargin: '600px 0px' });
  const [shown, setShown] = useState<{ plan: CrayonPlan; wax: Wax } | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !near) return;
    let live = true;
    let dpr = 0;
    let scale = 0;
    let timer = 0;
    const ask = () => {
      asked.current = true;
      void waxFor(plan, scale, dpr, seed).then((wax) => live && setShown({ plan, wax }));
    };
    const ro = new ResizeObserver(([entry]) => {
      const { width = 0, height = 0 } = entry?.contentRect ?? {};
      dpr = Math.min(MAX_DPR, window.devicePixelRatio);
      const fit = Math.min(width / plan.width, height / plan.height) * dpr;
      if (!fit || Math.abs(fit - scale) < scale * 0.01) return;
      scale = fit;
      clearTimeout(timer);
      if (asked.current) timer = window.setTimeout(ask, RESIZE_MS);
      else ask();
    });
    ro.observe(canvas, WATCH);
    return () => {
      live = false;
      clearTimeout(timer);
      ro.disconnect();
    };
  }, [ref, near, plan, seed]);

  return shown;
}
