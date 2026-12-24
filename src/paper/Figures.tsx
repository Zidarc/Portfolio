import type { ReactNode } from 'react';
import type { CrayonPlan } from '../crayon/strokes.ts';
import { landed, parts, type Ink } from '../garden/bee.ts';
import { petals } from '../garden/beds.ts';
import { NIGHT, toNight } from '../garden/colour.ts';
import { Lines } from '../garden/Drawing.tsx';
import { turn3 } from '../garden/lily.ts';
import type { Mat, Vec } from '../garden/linalg.ts';
import { PETAL, STAR } from '../garden/petal.ts';
import { views } from '../garden/views.ts';
import { CRAYONS } from '../scribble/brush.ts';

/* The paper's figures, drawn by the garden's own code (views.ts, bee.ts), but as lines instead of wax: sharp in print. */

const HUMSAYA = petals.findIndex((p) => p.project.id === 'humsaya');

const paths = (plan: CrayonPlan) =>
  plan.strokes.map(({ line }) => `M${Array.from({ length: line.length / 2 }, (_, i) => `${line[2 * i]!.toFixed(1)} ${line[2 * i + 1]!.toFixed(1)}`).join('L')}`);
const [scribble, outline, vein] = paths(PETAL);
/** The one petal and the one star that every figure uses. */
export const Seeds = () => (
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

/** A matrix and a shift as SVG wants them: by columns, with y pointing down. */
const placed = ([[a, b], [c, d]]: Mat, [x, y]: Vec) => `matrix(${[a, -c, -b, d, x * 100, -y * 100].map((n) => n.toFixed(4)).join(' ')})`;

export function Figure({ children, caption, wide, id }: { children: ReactNode; caption: ReactNode; wide?: boolean; id?: string }) {
  return (
    <figure className={wide ? 'is-wide' : undefined}>
      {children}
      <figcaption>
        {caption}{' '}
        {id && (
          <a className="paper__try" href={`/garden#${id}`}>
            try it →
          </a>
        )}
      </figcaption>
    </figure>
  );
}

/** One view of the garden, with the slider at `x` (or where the view starts). */
export function Plant({ id, x, free }: { id: string; x?: number; free?: readonly number[] }) {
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
}

const INKS: Record<Ink, string> = { yellow: 'var(--crayon-yellow)', dark: '#3a3836', fur: 'var(--crayon-orange)', white: '#fffdf6' };

/** The bee, big, as she stands or flies. */
export function BeeFigure({ heading, tilt, wings, folded = 0 }: { heading: number; tilt: number; wings: number; folded?: number }) {
  return (
    <svg className="garden__art plant plant--bee" viewBox="-41 -34 82 64.5" role="img" aria-label="The bee">
      {parts({ ...landed([0, 0, 0], heading), wings, folded }, turn3(0, tilt)).map((part, i) => {
        if (part.is === 'ball') return <circle key={i} cx={part.at[0] * 100} cy={-part.at[1] * 100} r={part.r * 100} style={{ fill: INKS[part.ink], stroke: part.ink === 'white' ? 'none' : '#3a3836' }} strokeWidth="0.8" />;
        if (part.is === 'line') return <path key={i} d={`M${part.pts.map(([x, y]) => `${x * 100} ${-y * 100}`).join('L')}`} style={{ strokeWidth: 1.8 }} />;
        return <use key={i} href="#petal" className="plant__wing" transform={placed(part.m, part.at)} style={{ color: 'var(--crayon-blue)' }} />;
      })}
    </svg>
  );
}

/** How far a pixel is from a crayon stroke: the smallest least-squares problem there is. */
export const WaxFigure = () => (
  <svg className="garden__art plant" viewBox="-10 -70 240 100" role="img" aria-label="A pixel, its projection onto a crayon stroke, and the error at right angles to it">
    <path d="M0 0L210 0" style={{ color: 'var(--crayon-red)', strokeWidth: 26, opacity: 0.3 }} />
    <path className="is-bold" d="M0 0L210 0M202 -5L210 0L202 5" style={{ color: 'var(--crayon-red)' }} />
    <path className="is-bold" d="M0 0L140 -52M130.500 -53.800L140 -52L134.300 -44" style={{ color: 'var(--crayon-blue)' }} />
    <path className="is-dashed" d="M140 -52L140 0M132 0L132 -8L140 -8" />
    <rect x="135" y="-57" width="10" height="10" style={{ fill: 'var(--ink)' }} />
    <text x="196" y="24">d</text>
    <text x="58" y="-32">v</text>
    <text x="147" y="-20">e = v − td</text>
    <text x="106" y="24">td</text>
  </svg>
);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Every crayon, and the chalk the matrix makes of it. */
export const ChalkFigure = () => (
  <svg className="garden__art plant" viewBox="0 0 330 96" role="img" aria-label="Eight crayons above, and the eight chalks the matrix turns them into below">
    <rect x="0" y="50" width="330" height="46" rx="5" style={{ fill: '#1f2b26' }} />
    {CRAYONS.filter((c) => c.name !== 'graphite').map((c, i) => (
      <g key={c.name}>
        <circle cx={24 + i * 40} cy="22" r="14" style={{ fill: c.value }} />
        <circle cx={24 + i * 40} cy="73" r="14" style={{ fill: `rgb(${toNight(rgb(c.value)).join(' ')})` }} />
      </g>
    ))}
  </svg>
);
export { NIGHT };
