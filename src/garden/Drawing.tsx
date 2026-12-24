import { useId, useState } from 'react';
import { grainTile } from '../scribble/brush.ts';
import { point } from './transform.ts';
import type { Art } from './views.ts';

/** The lines and dots of a view, in hundredths of a petal. */
export const Lines = ({ art }: { art: Art }) => (
  <>
    {art.lines?.map(({ pts, colour, look }, i) => (
      <path key={i} className={look && `is-${look}`} d={`M${pts.map(point).join('L')}`} style={{ color: colour }} />
    ))}
    {art.dots?.map(({ at, r, colour }, i) => (
      <circle key={i} cx={at[0] * 100} cy={-at[1] * 100} r={r * 100} style={{ fill: colour }} />
    ))}
  </>
);

/** The lines and seeds behind the petals, with the paper's grain in them. */
export function Drawing({ art }: { art: Art }) {
  const id = useId();
  const [tile] = useState(grainTile);
  return (
    <svg className="garden__art" viewBox="-170 -125 340 250" aria-hidden="true">
      <defs>
        <pattern id={`${id}g`} width="45" height="45" patternUnits="userSpaceOnUse">
          <image href={tile} width="45" height="45" />
        </pattern>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="-170" y="-150" width="340" height="300">
          <rect x="-170" y="-150" width="340" height="300" fill={`url(#${id}g)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}m)`}>
        <Lines art={art} />
      </g>
    </svg>
  );
}
