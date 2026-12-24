import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Knob, Numbers } from './views.ts';

/** How long the petals take to fly to a new view (garden.css), and then its opening run, in seconds. */
const FLY = 1;
const OPENING = 1.9;
/** Playing: degrees a second for a view that goes round, else seconds there and back. */
const SPIN = 24;
const THERE_AND_BACK = 7;
/** Seconds between hops: time for the bee to land and look about. */
const HOP = 1.35;
/** A flick dies out over about this many seconds. */
const FLICK = 0.7;

/** Only whole hops or waves: the petals glide from one to the next instead of following every frame. */
export const inHops = ({ step, max, min }: Knob) => step === 1 && max - min <= 20;
export const snap = ({ step }: Knob, x: number) => Number((Math.round(x / step) * step).toFixed(2));
const wrap = (x: number) => ((x % 360) + 360) % 360;

/** This long without a change and they're at rest, in ms. */
const REST = 200;

/**
 * The view's numbers, and everything that moves them: the opening run, the play button, a flick of the hand. While they
 * move, whoever is watching (Moving.tsx) is told about every step instead of React, which catches up when they rest.
 */
export function useNumbers(first: Numbers) {
  const numbers = useRef(first);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  /** Following the numbers frame by frame, so the petals' own transitions are off. */
  const [live, setLive] = useState(false);
  /** Like `live`, but over when they come to rest. */
  const [moving, setMoving] = useState(false);
  const [playing, setPlaying] = useState(false);
  const frame = useRef(0);
  const rest = useRef(0);
  const watchers = useRef(new Set<(n: Numbers) => void>());
  const telling = useRef(0);
  /** A finger is down. It may keep still for a while without that being the end of it. */
  const held = useRef(false);
  /** Like `moving`, but known at once: a quick finger is gone again before the page has been rendered. */
  const following = useRef(false);

  const tell = useCallback(() => {
    telling.current = 0;
    watchers.current.forEach((see) => see(numbers.current));
  }, []);
  /** Once a frame is enough: a finger can report more often than the screen can show. */
  const tellSoon = () => {
    telling.current ||= requestAnimationFrame(tell);
  };
  const settle = useCallback(() => {
    clearTimeout(rest.current);
    // (what they've been told has to be what React is about to show)
    if (telling.current) {
      cancelAnimationFrame(telling.current);
      tell();
    }
    following.current = false;
    setMoving(false);
    refresh();
  }, []);
  const cancel = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setPlaying(false);
  }, []);
  const stop = useCallback(() => {
    cancel();
    settle();
  }, [cancel, settle]);
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(telling.current);
      clearTimeout(rest.current);
    },
    [],
  );

  /** `follow`: the petals keep up with it frame by frame, instead of gliding there. */
  const put = (next: Partial<Numbers>, follow: boolean) => {
    numbers.current = { ...numbers.current, ...next };
    following.current = follow;
    setLive(follow);
    setMoving(follow);
    clearTimeout(rest.current);
    if (follow && !held.current) rest.current = window.setTimeout(settle, REST);
    if (follow && watchers.current.size) tellSoon();
    else refresh();
  };

  /** One hop or wave further. With the flower in somebody's hand it stays as it's drawn, or it would blink. */
  const hop = (x: number) => {
    if (!held.current || !watchers.current.size) return put({ x }, false);
    numbers.current = { ...numbers.current, x };
    flushSync(refresh); // (the bee has to have left before she's told where she's going)
    tell();
  };

  /** Sets x to `at(seconds)` every frame, until it's null. */
  const run = (knob: Knob, delay: number, at: (seconds: number) => number | null) => {
    cancel();
    setPlaying(true);
    const start = performance.now() + delay * 1000;
    const tick = (time: number) => {
      if (time >= start) {
        const x = at((time - start) / 1000);
        if (x === null) return stop();
        // (nothing to do between hops, so nothing on the page is asked to change)
        if (x !== numbers.current.x) {
          if (inHops(knob)) hop(x);
          else put({ x }, true);
        }
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const play = (knob: Knob, delay = 0, from = numbers.current.x) => {
    const { min, max, round } = knob;
    if (round) return run(knob, delay, (s) => wrap(from + SPIN * s));
    // hops only go forwards, and after the last one start again
    if (inHops(knob)) return run(knob, delay, (s) => min + ((from - min + 1 + Math.floor(s / HOP)) % (max - min + 1)));
    const phase = Math.acos(1 - (2 * (from - min)) / (max - min));
    run(knob, delay, (s) => min + ((max - min) * (1 - Math.cos(phase + (s * 2 * Math.PI) / THERE_AND_BACK))) / 2);
  };

  return {
    /** As React last knew them. */
    now: numbers.current,
    /** As they are, halfway through a move too. */
    latest: useCallback(() => numbers.current, []),
    live,
    moving,
    playing,
    stop,
    settle,
    play,
    /** Are the numbers ahead of what React has shown? */
    ahead: useCallback(() => following.current, []),
    /** A finger came down, and perhaps everything stops under it. */
    hold: (still: boolean) => {
      held.current = true;
      clearTimeout(rest.current);
      if (still) cancel();
    },
    release: () => {
      held.current = false;
      if (following.current) rest.current = window.setTimeout(settle, REST);
    },
    /** Tells `see` about every step while the numbers move. Returns how to stop that. */
    watch: useCallback((see: (n: Numbers) => void) => {
      watchers.current.add(see);
      return () => void watchers.current.delete(see);
    }, []),
    /** Set by hand. Whole hops and waves glide there. */
    set: (knob: Knob, change: (n: Numbers) => Partial<Numbers>, follow = !inHops(knob)) => {
      cancel();
      const next = change(numbers.current);
      // (the slider may stand at either end of the circle)
      const over = knob.round && next.x !== undefined && (next.x < 0 || next.x > 360);
      put(over ? { ...next, x: wrap(next.x!) } : next, follow);
    },
    /** Look at it from somewhere else. It can carry on playing meanwhile. */
    look: (change: (free: readonly number[]) => readonly number[]) => put({ free: change(numbers.current.free) }, true),
    /** Glide to a new view, then run it from `from` to `start`. */
    open: (knob: Knob, free: readonly number[], still: boolean) => {
      cancel();
      put({ x: still ? knob.start : knob.from, free }, false);
      if (still || knob.from === knob.start) return;
      if (inHops(knob)) {
        // (it's over as soon as the last hop is made, so the play button is ready again)
        return run(knob, FLY, (s) => {
          const x = knob.from + 1 + Math.floor(s / HOP);
          return numbers.current.x === knob.start ? null : Math.min(x, knob.start);
        });
      }
      const ease = (t: number) => t * t * (3 - 2 * t);
      run(knob, FLY, (s) => (s > OPENING + 0.1 ? null : knob.from + (knob.start - knob.from) * ease(Math.min(1, s / OPENING))));
    },
    /** Let go while moving at `speed` a second. */
    flick: (knob: Knob, speed: number) => {
      const from = numbers.current.x;
      run(knob, 0, (s) => (s > FLICK * 5 ? null : wrap(from + speed * FLICK * (1 - Math.exp(-s / FLICK)))));
    },
  };
}
