import { useId, useState } from 'react';
import { grainTile } from '../scribble/brush.ts';
import { point } from './transform.ts';
import type { Art, Dot } from './views.ts';

/** Dots that are alike, one after the other, as one path: the seeds move every frame, and one element is quicker than forty. */
function alike(dots: readonly Dot[]): Dot[][] {
  const groups: Dot[][] = [];
  for (const dot of dots) {
    const last = groups.at(-1)?.[0];
    if (last?.r === dot.r && last.colour === dot.colour) groups.at(-1)!.push(dot);
    else groups.push([dot]);
  }
  return groups;
}

/** The lines and dots of a view, in hundredths of a petal. */
export const Lines = ({ art }: { art: Art }) => (
  <>
    {art.lines?.map(({ pts, colour, look }, i) => (
      <path key={i} className={look && `is-${look}`} d={`M${pts.map(point).join('L')}`} style={{ color: colour }} />
    ))}
    {/* (a line of no length with round ends is a dot) */}
    {alike(art.dots ?? []).map((dots, i) => (
      <path key={i} d={dots.map(({ at }) => `M${point(at)}h0`).join('')} style={{ color: dots[0]!.colour, strokeWidth: dots[0]!.r * 200 }} />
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
