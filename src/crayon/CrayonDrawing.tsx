import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { CrayonFilter } from './CrayonFilter.tsx';
import type { CrayonPlan } from './strokes.ts';
import { whenScrollSettles } from './scrollIdle.ts';
import { usePasses } from './usePasses.ts';
import { usePrefersReducedMotion } from './usePrefersReducedMotion.ts';
import './crayon.css';

/** Props shared by everything drawn in crayon. */
export interface CrayonCommonProps {
  /** Any CSS colour; defaults to the current text colour. Strokes with their own colour keep it. */
  color?: string;
  /** ms to wait before the crayon touches the paper. */
  delay?: number;
  /** false = stay blank and wait (e.g. until scrolled into view). */
  play?: boolean;
  /** Show the finished drawing straight away (skip button, reduced motion). */
  instant?: boolean;
  /** Multiplies the hand's speed, e.g. 2 = draw twice as fast. */
  tempo?: number;
  /** Hide from screen readers (when the same text is already there, e.g. a link's sr-only label). */
  decorative?: boolean;
  /** Turn the wax texture filter off (debugging / low-power devices). */
  texture?: boolean;
  onDone?: () => void;
  className?: string;
  style?: CSSProperties;
}

interface CrayonDrawingProps extends CrayonCommonProps {
  plan: CrayonPlan;
  /** Accessible description of what's drawn. */
  label: string;
  /** Seeds the texture so each drawing's grain differs. */
  seed: number;
}

/** Renders a crayon plan and animates it stroke by stroke. */
export function CrayonDrawing({
  plan,
  label,
  seed,
  color = 'currentColor',
  delay = 0,
  play = true,
  instant = false,
  decorative = false,
  texture = true,
  onDone,
  className,
  style,
}: CrayonDrawingProps) {
  const filterId = `crayon-${useId().replace(/:/g, '')}`;
  const svgRef = useRef<SVGSVGElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  // the svg (and so its space on the page) is there straight away; the lines arrive from the worker
  const { shown, ready } = usePasses(plan);

  // the texture filter works in viewBox units; track how big one unit is on screen
  const [pxPerUnit, setPxPerUnit] = useState(1);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const ro = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width ?? 0;
      if (width > 0) setPxPerUnit(width / plan.width);
    });
    ro.observe(svg);
    return () => ro.disconnect();
  }, [plan.width]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !play || !ready) return;

    const showFinished = () => {
      svg.classList.add('crayon--static');
      onDoneRef.current?.();
    };
    if (reducedMotion || instant) {
      showFinished();
      return;
    }
    svg.classList.remove('crayon--static');

    const animations: Animation[] = [];
    let cancelled = false;

    const draw = () => {
      // already scrolled past: nobody would see it being drawn, so don't spend frames on it
      const box = svg.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) {
        showFinished();
        return;
      }
      svg.querySelectorAll<SVGGElement>('[data-stroke]').forEach((g, i) => {
        const stroke = plan.strokes[i];
        if (!stroke) return;
        g.querySelectorAll('path').forEach((path) => {
          // a previous run baked its end state in; start hidden again
          path.style.removeProperty('visibility');
          path.style.removeProperty('stroke-dashoffset');
          // visibility, not opacity: an opacity animation puts every stroke on its own GPU layer,
          // and a screenful of strokes drawing at once is hundreds of layers
          const animation = path.animate(
            [
              { strokeDashoffset: 1, visibility: 'visible' },
              { strokeDashoffset: 0, visibility: 'visible' },
            ],
            {
              delay: delay + stroke.delay,
              duration: stroke.duration,
              // slow push-off, quick middle, slight slow-down at the end
              easing: 'cubic-bezier(0.4, 0.05, 0.55, 0.95)',
              fill: 'forwards',
            },
          );
          // bake the end state in and let the animation go, so finished drawings cost nothing
          // (commitStyles() sometimes commits the starting offset, so it's written by hand)
          animation.finished
            .then(() => {
              path.style.strokeDashoffset = '0';
              path.style.visibility = 'visible';
              animation.cancel();
            })
            .catch(() => {});
          animations.push(animation);
        });
      });

      Promise.all(animations.map((a) => a.finished))
        .then(() => !cancelled && onDoneRef.current?.())
        .catch(() => {}); // cancelled on unmount/replay
    };

    // don't draw while the page is scrolling: start once it settles, so scrolling never competes with it
    const stopWaiting = whenScrollSettles(draw);
    return () => {
      cancelled = true;
      stopWaiting();
      animations.forEach((a) => a.cancel());
    };
  }, [plan, ready, play, instant, delay, reducedMotion]);

  return (
    <svg
      ref={svgRef}
      // instant drawings are finished from the first paint, not one frame later
      className={['crayon', instant && 'crayon--static', className].filter(Boolean).join(' ')}
      viewBox={plan.viewBox}
      style={{ ...style, aspectRatio: `${plan.width} / ${plan.height}` }}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      {texture && (
        <defs>
          <CrayonFilter id={filterId} seed={seed % 1000} pxPerUnit={pxPerUnit} strokePx={plan.lineWidth * pxPerUnit} />
        </defs>
      )}
      <g filter={texture ? `url(#${filterId})` : undefined} stroke={color}>
        {shown?.plan.strokes.map((stroke, i) => (
          <g key={i} data-stroke="" stroke={stroke.colour}>
            {shown.passes[i]?.map((pass, j) => (
              <path key={j} d={pass.d} pathLength={1} strokeWidth={pass.width} strokeOpacity={pass.opacity} />
            ))}
          </g>
        ))}
      </g>
    </svg>
  );
}
