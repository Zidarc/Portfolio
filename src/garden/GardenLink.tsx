import { useEffect, useRef, type CSSProperties } from 'react';
import { CrayonDoodle } from '../crayon/CrayonDoodle.tsx';
import { CrayonDrawing } from '../crayon/CrayonDrawing.tsx';
import { usePrefersReducedMotion } from '../crayon/usePrefersReducedMotion.ts';
import { petals } from './beds.ts';
import { lily, turn3 } from './lily.ts';
import { PETAL, PETAL_SEED, PETAL_SHAPE } from './petal.ts';
import { css } from './transform.ts';
import './GardenLink.css';

/** Degrees it turns while it scrolls from the bottom of the screen to the top, and how far it tips over. */
const TURN = 200;
const TILT = { from: 14, by: 52 };
/** Degrees it turns to follow the mouse from one side to the other. */
const FOLLOW = 90;

/**
 * The way into the garden from the landing page: the flower in 3D, one petal for every project. It opens towards
 * you as you scroll past, and follows the mouse. Nothing runs while the page is still.
 */
export function GardenLink() {
  const link = useRef<HTMLAnchorElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = link.current!;
    const leaves = el.querySelectorAll<HTMLElement>('.garden-link__petal');
    const heart = el.querySelector<HTMLElement>('.garden-link__heart')!;
    let frame = 0;
    let mouse = 0;
    const turn = () => {
      frame = 0;
      const { top, bottom, height } = el.getBoundingClientRect();
      if (bottom < 0 || top > innerHeight) return;
      const up = reducedMotion ? 0.45 : Math.min(1, Math.max(0, 1 - (top + height / 2) / innerHeight));
      const tilt = TILT.from + TILT.by * up;
      const R = turn3(up * TURN + mouse, tilt);
      heart.style.scale = `1 ${Math.sin((tilt * Math.PI) / 180).toFixed(3)}`;
      leaves.forEach((leaf, i) => {
        const { m, depth } = lily(i, R);
        leaf.style.transform = css(m);
        leaf.style.zIndex = String(Math.round(100 + depth * 50));
      });
    };
    const ask = () => {
      frame ||= requestAnimationFrame(turn);
    };
    const follow = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      mouse = FOLLOW * ((e.clientX - el.getBoundingClientRect().left) / el.offsetWidth - 0.5);
      ask();
    };
    turn();
    addEventListener('resize', ask);
    if (!reducedMotion) {
      addEventListener('scroll', ask, { passive: true });
      el.addEventListener('pointermove', follow);
    }
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', ask);
      removeEventListener('scroll', ask);
      el.removeEventListener('pointermove', follow);
    };
  }, [reducedMotion]);

  return (
    <a ref={link} href="/garden" className="garden-link" style={{ '--petal-shape': PETAL_SHAPE } as CSSProperties}>
      <span className="garden-link__flower" aria-hidden="true">
        {petals.map(({ project, colour }) => (
          <span key={project.id} className="garden-link__petal" style={{ '--petal-colour': colour } as CSSProperties}>
            <CrayonDrawing plan={PETAL} seed={PETAL_SEED} label="" decorative color={colour} />
          </span>
        ))}
        <CrayonDoodle name="dot" decorative seed={3} color="var(--crayon-brown)" className="garden-link__heart" />
      </span>
      <span className="garden-link__words">
        <b>The project garden →</b>
        <span>
          All {petals.length} projects, one petal each. Linear algebra does the planting, you can play with it, and it’s full of secrets.
        </span>
      </span>
    </a>
  );
}
