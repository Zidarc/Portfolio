import type { ReactNode } from 'react';
import { landed, parts, type Ink } from '../garden/bee.ts';
import { toNight } from '../garden/colour.ts';
import { add, apply, diag, mul, rotation, scale, type Mat, type Vec } from '../garden/linalg.ts';
import { turn3 } from '../garden/lily.ts';
import { placed } from '../garden/Plant.tsx';
import { CRAYONS } from '../scribble/brush.ts';

/* The paper's figures that aren't a view of the garden (those are Plant.tsx). */

export function Figure({ children, caption, id }: { children: ReactNode; caption: ReactNode; id?: string }) {
  return (
    <figure>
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

const KIDS = [mul(rotation(38), diag(0.74)), mul(rotation(-6), diag(0.7)), mul(rotation(-44), diag(0.72))];
/** The same three matrices, multiplied once, twice, three and four times. */
export const TreeFigure = () => (
  <svg className="garden__art plant" viewBox="-80 -140 740 146" role="img" aria-label="Four trees, each with one more generation of branches than the one before">
    {[1, 2, 3, 4].map((depth) => {
      const branches: ReactNode[] = [];
      const grow = (at: Vec, F: Mat, left: number) => {
        const end = add(at, apply(F, [0.42, 0]));
        const key = branches.length;
        branches.push(<path key={key} d={`M${at[0] * 100} ${-at[1] * 100}L${end[0] * 100} ${-end[1] * 100}`} style={{ color: 'var(--crayon-brown)', strokeWidth: 1.4 + 1.3 * left }} />);
        if (left) KIDS.forEach((K) => grow(end, mul(F, K), left - 1));
        else branches.push(<use key={key + 0.5} href="#petal" transform={placed(mul(F, diag(0.22 + 0.1 * depth)), add(end, scale(-0.02, [1, 0])))} style={{ color: 'var(--crayon-green)' }} />);
      };
      grow([0, 0], rotation(90), depth);
      return (
        <g key={depth} transform={`translate(${(depth - 1) * 184} 0)`}>
          {branches}
        </g>
      );
    })}
  </svg>
);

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
