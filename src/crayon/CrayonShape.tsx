import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useInView } from '../hooks/useInView.ts';
import { CrayonDrawing, type CrayonCommonProps } from './CrayonDrawing.tsx';
import { randomSeed } from './random.ts';
import { planShape, type ShapeName } from './shapes.ts';
import { resolveStyle, type CrayonStyle } from './style.ts';

export interface CrayonShapeProps extends CrayonCommonProps, Partial<Omit<CrayonStyle, 'weight'>> {
  shape: ShapeName;
  /** Crayon line width in px. */
  lineWidth?: number;
  seed?: number;
}

/**
 * Draws a crayon shape (box, line…) sized to its parent element.
 * The parent must be `position: relative`; the drawing overlays it and ignores the pointer.
 */
// memo: a parent re-rendering (say, a box waking up) shouldn't re-render a finished drawing
export const CrayonShape = memo(function CrayonShape({
  shape,
  lineWidth = 3.5,
  seed: fixedSeed,
  messiness,
  speed,
  tempo = 1,
  delay = 0,
  play,
  onDone,
  instant,
  ...common
}: CrayonShapeProps) {
  const [mountSeed] = useState(randomSeed);
  const seed = fixedSeed ?? mountSeed;
  const weight = lineWidth / 100;

  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const drawnRef = useRef(false);
  // Planning a long outline is real work, and a page of boxes adds up on a slow phone, so a shape is only
  // planned once it comes near the screen. It's an overlay, so waiting never moves anything on the page.
  const near = useInView(wrapRef, { rootMargin: '600px 0px', background: true });
  // the shape as a whole, not line by line: a tall box's bottom edge is then there by the time you reach it
  const seen = useInView(wrapRef, { rootMargin: '0px' });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const w = Math.round(entry.contentRect.width);
      const h = Math.round(entry.contentRect.height);
      if (w <= 0 || h <= 0) return;
      // ignore sub-pixel jitter so the drawing doesn't re-plan constantly
      setSize((s) => (s && Math.abs(s.w - w) < 3 && Math.abs(s.h - h) < 3 ? s : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const lines = useMemo(() => {
    if (!size || !near) return [];
    const style = resolveStyle(seed, { messiness, speed, weight });
    let start = 0;
    return planShape(shape, size.w, size.h, { seed, ...style, speed: style.speed * tempo }).map((plan) => {
      const line = { plan, start, place: { left: plan.x, top: plan.y, width: plan.width } };
      start += plan.totalDuration;
      return line;
    });
  }, [shape, size, near, seed, messiness, speed, weight, tempo]);

  return (
    <div ref={wrapRef} className="crayon-shape" aria-hidden="true">
      {lines.map(({ plan, start, place }, i) => (
        <CrayonDrawing
          key={i}
          plan={plan}
          seed={seed + i}
          label=""
          decorative
          delay={delay + start}
          play={play ?? seen}
          style={place}
          // once drawn, a resize just re-plans and shows the new outline straight away
          instant={instant || drawnRef.current}
          onDone={() => {
            if (i < lines.length - 1) return;
            drawnRef.current = true;
            onDone?.();
          }}
          {...common}
        />
      ))}
    </div>
  );
});
