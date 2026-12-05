import type { ThemeSceneProps } from '../../theme.ts';
import { createRng } from '../../../crayon/random.ts';
import { at, wobblyEllipse, wobblyShape, type Pt, type Vars } from '../../sketch.ts';
import './tiny-campus.css';

const rng = createRng(2612);

/** An isometric block standing on the island: base centred on (cx, cy), half-width w, height h. */
function isoBox(cx: number, cy: number, w: number, h: number) {
  const d = w / 2;
  const L: Pt = [cx - w, cy];
  const F: Pt = [cx, cy + d];
  const R: Pt = [cx + w, cy];
  const B: Pt = [cx, cy - d];
  const up = ([x, y]: Pt): Pt => [x, y - h];
  return {
    left: wobblyShape([L, F, up(F), up(L)], rng, 0.3),
    right: wobblyShape([F, R, up(R), up(F)], rng, 0.3),
    top: wobblyShape([up(L), up(B), up(R), up(F)], rng, 0.3),
  };
}

/** back to front, so nearer blocks overlap farther ones */
const EE = isoBox(138, 74, 14, 22);
const MOSQUE = isoBox(182, 86, 12, 12);
const CS = isoBox(100, 88, 20, 34);
const MINE = isoBox(68, 106, 8, 8);
const BLOCKS = [EE, MOSQUE, CS, MINE];

const ISLAND_TOP = wobblyShape([[40, 100], [140, 55], [240, 100], [140, 145]], rng, 0.6);
const ISLAND_EDGE = wobblyShape([[40, 100], [140, 145], [240, 100], [240, 107], [140, 152], [40, 107]], rng, 0.4);
const ISLAND_ROCK = wobblyShape(
  [[40, 104], [140, 149], [240, 104], [222, 132], [186, 156], [140, 192], [100, 160], [60, 132]],
  rng,
  1.2,
);
const COURT = wobblyShape([[114, 120], [150, 102], [186, 120], [150, 138]], rng, 0.3);

/** the knight's feet at the start of the dash, and how far the dash goes */
const KNIGHT_X = 118;
const DASH = 54;
/** where the skeletons stand on the court; the knight reaches each about 0.24 s after the last */
const SKELETONS: Pt[] = [
  [136, 124],
  [152, 119],
  [168, 125],
];

const ART = (
  <svg className="tc-art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" focusable="false">
    <rect width="320" height="200" fill="#cfe8f3" />
    <path d={wobblyEllipse(222, 26, 22, 7, rng, 0.08)} className="tc-cloud" />
    <path d={wobblyEllipse(292, 60, 18, 6, rng, 0.08)} className="tc-cloud" />
    <text x="14" y="28" className="tc-text tc-text--title">
      Bone Dash
    </text>
    <text x="14" y="38" className="tc-text tc-text--small">
      a tiny FAST campus in the sky
    </text>

    {/* the winner's rosette */}
    <path d="M276 156l-8 26 7-4 4 6 6-26z" fill="#3b8f4f" stroke="#24582c" strokeWidth="0.8" />
    <path d="M292 156l8 26-7-4-4 6-6-26z" fill="#3b8f4f" stroke="#24582c" strokeWidth="0.8" />
    <path d={wobblyEllipse(284, 150, 20, 20, rng, 0.07)} fill="#e8b931" stroke="#8a5a32" strokeWidth="1" />
    <circle cx="284" cy="150" r="14.5" fill="#f6d36b" stroke="#8a5a32" strokeWidth="0.7" strokeDasharray="1.6 1.4" />
    <text x="284" y="148" className="tc-text tc-text--medal">
      WIN
    </text>
    <text x="284" y="154.5" className="tc-text tc-text--medal-small">
      Coders Cup
    </text>
    <text x="284" y="160" className="tc-text tc-text--medal-small">
      Game Dev '26
    </text>
  </svg>
);

const ISLAND = (
  <svg viewBox="0 0 320 200" focusable="false">
    <path d={ISLAND_ROCK} className="tc-rock" />
    <path d={ISLAND_EDGE} className="tc-dirt" />
    <path d={ISLAND_TOP} className="tc-grass" />

    {/* the futsal court, where the fights happen */}
    <path d={COURT} className="tc-court" />
    <path d="M132 111L168 129" className="tc-court-line" />
    <ellipse cx="150" cy="120" rx="8" ry="4" className="tc-court-line" />

    {BLOCKS.map((b, i) => (
      <g key={i} className={b === MINE ? 'tc-mine' : 'tc-block'}>
        <path d={b.left} className="tc-face--left" />
        <path d={b.right} className="tc-face--right" />
        <path d={b.top} className="tc-face--top" />
      </g>
    ))}
    <text x="88" y="80" className="tc-text tc-text--label">
      CS
    </text>
    <text x="130" y="72" className="tc-text tc-text--label">
      EE
    </text>
    {/* the CS building's level flag, the mosque's dome and minaret, gold in the mine */}
    <path d="M100 54V42" className="tc-pole" />
    <path d="M100 42l8 3-8 3z" fill="#e0533c" stroke="#8a2a1c" strokeWidth="0.5" />
    <path d="M174 74a8 8 0 0 1 16 0z" fill="#7fb3a0" stroke="#2b2a28" strokeWidth="0.8" />
    <path d="M198 88V60h3v28" fill="#f4ecd8" stroke="#2b2a28" strokeWidth="0.7" />
    <circle cx="65" cy="96.5" r="1.6" fill="#f2c230" />
    <circle cx="70" cy="97.5" r="1.4" fill="#f2c230" />
  </svg>
);

const KNIGHT = (
  <svg viewBox="0 0 16 18" focusable="false">
    <path d="M5 13v5M9 13v5" stroke="#3a3a46" strokeWidth="2" />
    <rect x="3" y="7" width="8" height="7" rx="1" fill="#2f6fb0" stroke="#1d3f66" strokeWidth="0.6" />
    <rect x="0.6" y="8" width="3.4" height="5" rx="1.2" fill="#e8b931" stroke="#8a5a32" strokeWidth="0.5" />
    <circle cx="7" cy="4.4" r="3.4" fill="#c9ccd4" stroke="#55565e" strokeWidth="0.6" />
    <path d="M5 4.6h4" stroke="#2b2a28" strokeWidth="0.8" />
    <path d="M11 10L15.4 2" stroke="#eceef3" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M10 8.6l2.6 1.6" stroke="#8a5a32" strokeWidth="1" />
  </svg>
);

const SKELETON = (
  <svg viewBox="0 0 10 14" focusable="false">
    <path d="M5 6.5v4.5M3 8h4M3.4 9.6h3.2M3 8L1 10.4M7 8l2-2.6M5 11l-1.6 3M5 11l1.6 3" className="tc-bone-outline" />
    <path d="M5 6.5v4.5M3 8h4M3.4 9.6h3.2M3 8L1 10.4M7 8l2-2.6M5 11l-1.6 3M5 11l1.6 3" className="tc-bone" />
    <circle cx="5" cy="3.6" r="3" fill="#f4f1e8" stroke="#2b2a28" strokeWidth="0.6" />
    <circle cx="4" cy="3.4" r="0.7" fill="#2b2a28" />
    <circle cx="6" cy="3.4" r="0.7" fill="#2b2a28" />
  </svg>
);

const DIAMOND = (
  <svg viewBox="0 0 8 10" focusable="false">
    <path d="M4 0L8 4 4 10 0 4z" fill="#5ad1e6" stroke="#1f6f8a" strokeWidth="0.6" />
  </svg>
);

const COIN = (
  <svg viewBox="0 0 8 8" focusable="false">
    <circle cx="4" cy="4" r="3.4" fill="#f2c230" stroke="#8a5a32" strokeWidth="0.7" />
  </svg>
);

/**
 * Bone Dash: Tiny FAST (winner, Coders Cup '26 Game Dev): the FAST Karachi campus shrunk to a tiny island
 * floating in the sky, with the CS and EE blocks, the mosque, a gold mine and the futsal court. Idle, the
 * knight waits on the court facing three skeletons. Active, the island bobs, gold floats up from the mine,
 * and the knight dashes across the court, smashing each skeleton into a diamond; then they all reset.
 * Only transforms and opacity move.
 */
export default function Scene({ active, visible, reducedMotion }: ThemeSceneProps) {
  const live = active && visible && !reducedMotion;

  return (
    <div className={`tc-scene${live ? ' tc-live' : ''}`}>
      {ART}
      {/* the island and everything on it bob together */}
      <div className="tc-at tc-island" style={at(0, 0, 320, 200)}>
        {ISLAND}
        <div className="tc-at tc-coin" style={at(64, 86, 7, 7)}>
          {COIN}
        </div>
        {SKELETONS.map(([x, y], i) => (
          <div key={x} style={{ '--i': i } as Vars}>
            <div className="tc-at tc-skeleton" style={at(x - 5, y - 14, 10, 14)}>
              {SKELETON}
            </div>
            <div className="tc-at tc-diamond" style={at(x - 4, y - 22, 8, 10)}>
              {DIAMOND}
            </div>
          </div>
        ))}
        <div className="tc-at tc-knight" style={at(KNIGHT_X - 7, 104, 16, 18, { '--dash': DASH })}>
          {KNIGHT}
        </div>
      </div>
    </div>
  );
}
