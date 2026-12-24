import { useCallback, useEffect, useRef, useState } from 'react';
import type { Knob, Numbers } from './views.ts';

/** How long the petals take to fly to a new view (garden.css), and then its opening run, in seconds. */
const FLY = 1;
const OPENING = 1.9;
/** Playing: degrees a second for a view that goes round, else seconds there and back. */
const SPIN = 24;
const THERE_AND_BACK = 7;
/** A flick dies out over about this many seconds. */
const FLICK = 0.7;

/** Only whole hops or waves: the petals glide from one to the next instead of following every frame. */
const inHops = ({ step, max, min }: Knob) => step === 1 && max - min <= 20;
export const snap = ({ step }: Knob, x: number) => Number((Math.round(x / step) * step).toFixed(2));
const wrap = (x: number) => ((x % 360) + 360) % 360;

/** The view's numbers, and everything that moves them: the opening run, the play button, a flick of the hand. */
export function useNumbers(first: Numbers) {
  const [now, setNow] = useState(first);
  /** Following the numbers frame by frame, so the petals' own transitions are off. */
  const [live, setLive] = useState(false);
  const [playing, setPlaying] = useState(false);
  const frame = useRef(0);
  const latest = useRef(now);
  latest.current = now;

  const stop = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setPlaying(false);
  }, []);
  useEffect(() => stop, [stop]);

  /** Sets x to `at(seconds)` every frame, until it's null. */
  const run = (knob: Knob, delay: number, at: (seconds: number) => number | null) => {
    stop();
    setPlaying(true);
    const start = performance.now() + delay * 1000;
    const tick = (time: number) => {
      if (time >= start) {
        const x = at((time - start) / 1000);
        if (x === null) return setPlaying(false);
        setLive(!inHops(knob));
        setNow((n) => ({ ...n, x: inHops(knob) ? snap(knob, x) : x }));
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };

  const play = (knob: Knob, delay = 0, from = latest.current.x) => {
    const { min, max, round } = knob;
    if (round) return run(knob, delay, (s) => wrap(from + SPIN * s));
    const phase = Math.acos(1 - (2 * (from - min)) / (max - min));
    // hops need time to be seen
    const period = inHops(knob) ? (max - min) * 1.5 : THERE_AND_BACK;
    run(knob, delay, (s) => min + ((max - min) * (1 - Math.cos(phase + (s * 2 * Math.PI) / period))) / 2);
  };

  return {
    now,
    live,
    playing,
    stop,
    play,
    /** Set by hand. `follow`: the petals keep up with it, instead of gliding there. */
    set: (knob: Knob, change: (n: Numbers) => Partial<Numbers>, follow = true) => {
      stop();
      setLive(follow && !inHops(knob));
      setNow((n) => {
        const next = { ...n, ...change(n) };
        // (the slider may stand at either end of the circle)
        return { ...next, x: knob.round && (next.x < 0 || next.x > 360) ? wrap(next.x) : next.x };
      });
    },
    /** Glide to a new view, then run it from `from` to `start`. */
    open: (knob: Knob, free: readonly number[], still: boolean) => {
      stop();
      setLive(false);
      setNow({ x: still ? knob.start : knob.from, free });
      if (still || knob.from === knob.start) return;
      const ease = (t: number) => t * t * (3 - 2 * t);
      run(knob, FLY, (s) => (s > OPENING + 0.1 ? null : knob.from + (knob.start - knob.from) * ease(Math.min(1, s / OPENING))));
    },
    /** Let go while moving at `speed` a second. */
    flick: (knob: Knob, speed: number) => {
      const from = latest.current.x;
      run(knob, 0, (s) => (s > FLICK * 5 ? null : wrap(from + speed * FLICK * (1 - Math.exp(-s / FLICK)))));
    },
  };
}
