import { startTransition, useEffect, useState } from 'react';
import { idle } from '../idle.ts';
import { featured, type Project } from '../data/projects.ts';
import { loadScene } from './registry.ts';

/**
 * Gets the project scenes ready in the background while the visitor is still on the landing page,
 * so scrolling into Projects never has to download, parse and build a scene on the spot.
 * Everything happens in idle time, one piece per slot, so the landing animation keeps its frames.
 */

const listeners = new Set<() => void>();
const queue: string[] = [];
const ready = new Set<string>();
let started = false;

/** Building the scenes waits this long for their fonts, at most. */
const FONT_WAIT_MS = 3000;

/** Something on the screen needs every frame it can get, so this waits. */
let busy = false;
export const holdWarmup = (on: boolean) => {
  busy = on;
};
/** How often it looks whether that's over, in ms. */
const LOOK_MS = 300;

async function nextIdle() {
  while (busy) await new Promise((resolve) => setTimeout(resolve, LOOK_MS));
  await new Promise<void>((resolve) => idle(resolve));
}

async function warm(projects: Project[]) {
  for (const { theme } of projects) {
    await nextIdle();
    await loadScene(theme)?.catch(() => {}); // a failed chunk just loads again when its box scrolls in
  }
  // the fonts those scenes brought with them: laying out text whose web font hadn't loaded yet was the
  // biggest part of the freeze when Projects scrolled in (waited for, but not long on a slow network)
  await nextIdle();
  if ('fonts' in document) {
    const loads = [...document.fonts].filter((font) => font.status === 'unloaded').map((font) => font.load());
    await Promise.race([Promise.allSettled(loads), new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS))]);
  }
  // then build the boxes' scenes, top to bottom, one per idle slot
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
    await nextIdle();
    ready.add(id);
    listeners.forEach((notify) => notify());
  }
}

/** Start warming up the boxes this page shows (the landing page's, unless told otherwise). Safe to call more than once; only the first call does anything. */
export function startWarmup(projects = featured) {
  if (started) return;
  started = true;
  void warm(projects);
}

/** True once this box's scene has had its turn to be built in the background. */
export function useWarm(id: string): boolean {
  const [warm, setWarm] = useState(() => ready.has(id));

  useEffect(() => {
    if (ready.has(id)) return;
    if (!queue.includes(id)) queue.push(id);
    const notify = () => {
      // a transition lets React build the scene in small slices instead of one long freeze
      if (ready.has(id)) startTransition(() => setWarm(true));
    };
    listeners.add(notify);
    return () => {
      listeners.delete(notify);
    };
  }, [id]);

  return warm;
}
