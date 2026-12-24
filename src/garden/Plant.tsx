import { memo } from 'react';
import type { CrayonPlan } from '../crayon/strokes.ts';
import { petals } from './beds.ts';
import { Lines } from './Drawing.tsx';
import type { Mat, Vec } from './linalg.ts';
import { PETAL, STAR } from './petal.ts';
import { views } from './views.ts';
import './Plant.css';

/*
 * A view of the garden as one small still picture: on its button, and in the paper. In lines instead of wax, so it's
 * sharp at any size. (memo: the page around these re-renders every frame while the flower turns.)
 */

const HUMSAYA = petals.findIndex((p) => p.project.id === 'humsaya');

const paths = (plan: CrayonPlan) =>
  plan.strokes.map(({ line }) => `M${Array.from({ length: line.length / 2 }, (_, i) => `${line[2 * i]!.toFixed(1)} ${line[2 * i + 1]!.toFixed(1)}`).join('L')}`);
const [scribble, outline, vein] = paths(PETAL);
/** The one petal and the one star that every picture uses. */
export const Seeds = memo(function Seeds() {
  return (
    <svg className="sr-only" aria-hidden="true">
      <defs>
        <g id="petal">
          <path className="plant__fill" d={outline} />
          <path strokeWidth="1.7" d={scribble} />
          <path strokeWidth="2.6" d={outline} />
          <path strokeWidth="1.4" d={vein} />
        </g>
        <g id="star">
          {paths(STAR).map((d, i) => (
            <path key={i} strokeWidth="9" transform="translate(-54 0)" d={d} />
          ))}
        </g>
      </defs>
    </svg>
  );
});

/** A matrix and a shift as SVG wants them: by columns, with y pointing down. */
export const placed = ([[a, b], [c, d]]: Mat, [x, y]: Vec) => `matrix(${[a, -c, -b, d, x * 100, -y * 100].map((n) => n.toFixed(4)).join(' ')})`;

/** One view of the garden, with the slider at `x` (or where the view starts). */
export const Plant = memo(function Plant({ id, x, free }: { id: string; x?: number; free?: readonly number[] }) {
  const view = views.find((v) => v.id === id)!;
  const now = { x: x ?? view.knob.start, free: free ?? view.free ?? [] };
  const places = petals.map((petal, i) => ({ petal, ...view.place(i, now, HUMSAYA) }));
  const solid = places[0]!.depth !== undefined;
  const put = (some: typeof places) =>
    some.map(({ petal, m, t }) => <use key={petal.project.id} href={view.shape === 'star' ? '#star' : '#petal'} transform={placed(m, t)} style={{ color: petal.colour }} />);
  places.sort((a, b) => (a.depth ?? 1) - (b.depth ?? 1));
  const art = view.art && <Lines art={view.art(now, HUMSAYA)} />;
  return (
    <svg className={`garden__art plant ${solid ? 'is-solid' : ''}`} viewBox="-150 -118 300 236" role="img" aria-label={`${view.title}, drawn by the garden`}>
      {solid && put(places.filter((p) => p.depth! < 0))}
      {id !== 'matrix' && art}
      {put(solid ? places.filter((p) => p.depth! >= 0) : places)}
      {/* here the grid and the arrows go over the flower */}
      {id === 'matrix' && art}
    </svg>
  );
});
