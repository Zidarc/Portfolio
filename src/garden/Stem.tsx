import { useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react';
import { clamp, type Knob, type Numbers } from './views.ts';

/** The ladybird's height, in px (garden.css). */
const TALL = 44;

/** Smaller steps than this can't be seen, in climbs: a third of a percent is about a pixel. */
const STEP = 0.003;

/**
 * The slider: a ladybird on a stem. The browser's own one waits for the page before its handle moves (and on some phones
 * can only be pulled by the handle), so here a finger moves her directly. The real slider is still there, unseen, for
 * the keyboard and for screen readers.
 */
export function Stem({ knob, x, live, moving, watch, onGrab, onSlide, onLetGo, onStep }: {
  knob: Knob;
  x: number;
  live: boolean;
  /** The flower is on its canvas (Moving.tsx), and `x` stays behind. */
  moving: boolean;
  watch: (see: (n: Numbers) => void) => () => void;
  onGrab: () => void;
  /** Every step of the way, whole or not, and then the end of it. */
  onSlide: (x: number) => void;
  onLetGo: () => void;
  /** From the keyboard. */
  onStep: (x: number) => void;
}) {
  const bird = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** Which finger has her, how far (px) above or below her middle, and where the stem is: measured once, not every move. */
  const grab = useRef<{ id: number; off: number; top: number; height: number } | null>(null);
  /** How far up she is, 0 to 1. */
  const at = useRef(0);
  const climb = (to: number) => (to - knob.min) / (knob.max - knob.min);
  const put = (to: number, glide = false) => {
    at.current = climb(to);
    bird.current!.style.transition = glide ? '' : 'none';
    // (her box is as high as her whole climb)
    bird.current!.style.transform = `translateY(${((1 - at.current) * 100).toFixed(2)}%)`;
  };

  // (not in `style`: under a finger she's ahead of what the page last heard)
  useLayoutEffect(() => {
    if (!grab.current) put(x, !live);
  }, [knob, x, live]);
  useEffect(() => (moving ? watch((n) => !grab.current && Math.abs(climb(n.x) - at.current) > STEP && put(n.x)) : undefined), [knob, moving, watch]);

  const slide = (e: PointerEvent) => {
    const { off, top, height } = grab.current!;
    const up = 1 - (e.clientY - off - top - TALL / 2) / (height - TALL);
    const to = knob.min + (knob.max - knob.min) * clamp(up);
    put(to);
    onSlide(to);
  };
  const letGo = (e: PointerEvent) => {
    if (grab.current?.id !== e.pointerId) return;
    grab.current = null;
    if (e.pointerType === 'mouse') input.current!.focus({ preventScroll: true }); // (so the arrow keys go on from here)
    onLetGo();
  };

  return (
    <div
      className="garden__stem"
      onPointerDown={(e) => {
        if (e.button !== 0 || grab.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const { top, height } = e.currentTarget.getBoundingClientRect();
        const off = e.clientY - bird.current!.getBoundingClientRect().top - TALL / 2;
        const onHer = Math.abs(off) <= TALL / 2;
        grab.current = { id: e.pointerId, off: onHer ? off : 0, top, height };
        onGrab();
        if (!onHer) slide(e);
      }}
      onPointerMove={(e) => grab.current?.id === e.pointerId && slide(e)}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    >
      <input
        ref={input}
        id="garden-knob"
        type="range"
        aria-label={knob.label}
        aria-orientation="vertical"
        min={knob.min}
        max={knob.max}
        step={knob.step}
        value={x}
        onChange={(e) => onStep(Number(e.target.value))}
      />
      <span ref={bird} className="garden__ladybird" aria-hidden="true" />
    </div>
  );
}
