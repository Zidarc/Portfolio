import type { ThemeSceneProps } from '../../theme.ts';
import { createRng } from '../../../crayon/random.ts';
import { at, wobbly, wobblyEllipse, wobblyRect, type Pt } from '../../sketch.ts';
import './coast.css';

const rng = createRng(2026);

/** The map window is (10, 10) to (212, 190); the moving layers live inside it, in its own units. */
const MAP = { x: 10, y: 10, w: 202, h: 180 };

const COAST: Pt[] = [
  [10, 104],
  [42, 96],
  [64, 100],
  [86, 88],
  [108, 92],
  [128, 80],
  [150, 84],
  [172, 72],
  [190, 78],
  [212, 70],
];
const COASTLINE = wobbly(COAST, rng, 1.2);
const LAND = `${COASTLINE}L212 10L10 10Z`;
const ROADS = [
  wobbly([[24, 10], [34, 52], [46, 94]], rng, 0.6),
  wobbly([[10, 46], [80, 40], [150, 34], [212, 30]], rng, 0.6),
  wobbly([[150, 34], [168, 70]], rng, 0.6),
].join('');
const GRID = [40, 80, 120, 160, 200].map((x) => `M${x} 10V190`).join('') + [50, 100, 150].map((y) => `M10 ${y}H212`).join('');

/** mangrove islands between the creeks: [cx, cy, rx, ry] */
const ISLANDS = [
  [60, 128, 24, 11],
  [118, 120, 27, 11],
  [170, 110, 21, 9],
  [98, 152, 19, 8],
  [150, 150, 25, 9],
  [192, 140, 14, 7],
  [36, 158, 14, 6],
].map(([cx, cy, rx, ry]) => wobblyEllipse(cx!, cy!, rx!, ry!, rng, 0.12));
/** the fringe of mangrove along the shore */
const FRINGE = wobbly(COAST.map(([x, y]) => [x, y + 3.5] as Pt), rng, 0.8);
/** the places that kept shrinking (pink dashed) */
const DECLINE = [wobblyEllipse(61, 128, 17, 8, rng, 0.08), wobblyEllipse(122, 120, 15, 7, rng, 0.08)];

/** the eight NISAR alerts, in sheet units */
const ALERTS: Pt[] = [
  [52, 126],
  [70, 131],
  [112, 117],
  [130, 123],
  [166, 109],
  [144, 151],
  [100, 153],
  [190, 139],
];

const ART = (
  <svg className="cl-art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" focusable="false">
    <defs>
      <clipPath id="cl-map">
        <rect x={MAP.x} y={MAP.y} width={MAP.w} height={MAP.h} rx="5" />
      </clipPath>
    </defs>

    <rect width="320" height="200" fill="#163c55" />

    {/* the map */}
    <g clipPath="url(#cl-map)">
      <rect x={MAP.x} y={MAP.y} width={MAP.w} height={MAP.h} fill="#1d4e6e" />
      <path d={LAND} fill="#d9c79a" />
      <path d={ROADS} className="cl-road" />
      <path d={FRINGE} className="cl-fringe" />
      <path d={COASTLINE} className="cl-coast" />
      <path d={ISLANDS.join('')} className="cl-mangrove" />
      <path d={DECLINE.join('')} className="cl-decline" />
      <path d={GRID} className="cl-grid" />
      <text x="20" y="88" className="cl-text cl-text--place">
        Rehri Goth
      </text>
      <text x="156" y="56" className="cl-text cl-text--place">
        Port Qasim
      </text>
      <text x="22" y="24" className="cl-text cl-text--place">
        Karachi
      </text>
      <text x="74" y="182" className="cl-text cl-text--sea">
        Arabian Sea
      </text>
      <path d="M170 182h30" className="cl-scale" />
      <text x="185" y="178" className="cl-text cl-text--tiny">
        5 km
      </text>
      <path d="M199 18l4 12-4-3-4 3z" fill="#2b2a28" />
      <text x="199" y="38" className="cl-text cl-text--tiny">
        N
      </text>
    </g>
    <path d={wobblyRect(MAP.x, MAP.y, MAP.w, MAP.h, rng, 0.6)} className="cl-frame" />

    {/* field notes */}
    <path d={wobblyRect(220, 10, 92, 122, rng, 0.6)} fill="#f4ecd8" stroke="#2b2a28" strokeWidth="1.1" />
    <path d="M228 8l8 6M296 8l8 6" stroke="#e8b931" strokeWidth="5" opacity="0.8" />
    <text x="228" y="30" className="cl-text cl-text--title">
      COASTLENS
    </text>
    <path d={wobbly([[228, 34], [292, 34]], rng, 0.5)} className="cl-underline" />
    <text x="228" y="48" className="cl-text cl-text--note">
      NISAR · L-band radar
    </text>
    <text x="228" y="60" className="cl-text cl-text--note">
      sees through clouds
    </text>
    <text x="228" y="72" className="cl-text cl-text--note">
      new pass: every 12 days
    </text>
    <circle cx="232" cy="86" r="3" className="cl-legend-dot" />
    <text x="239" y="89" className="cl-text cl-text--note">
      8 alerts
    </text>
    <path d="M227 99h10" className="cl-decline" />
    <text x="239" y="102" className="cl-text cl-text--note">
      kept shrinking
    </text>
    <text x="228" y="121" className="cl-text cl-text--small">
      ~63 ha of 18,000 to check
    </text>

    {/* the runner-up rosette */}
    <path d="M258 168l-8 28 7-4 4 7 6-28z" fill="#3a6fc4" stroke="#1b2a4a" strokeWidth="0.8" />
    <path d="M274 168l8 28-7-4-4 7-6-28z" fill="#3a6fc4" stroke="#1b2a4a" strokeWidth="0.8" />
    <path d={wobblyEllipse(266, 160, 19, 19, rng, 0.07)} fill="#e8b931" stroke="#8a5a32" strokeWidth="1" />
    <circle cx="266" cy="160" r="13.5" fill="#f6d36b" stroke="#8a5a32" strokeWidth="0.7" strokeDasharray="1.6 1.4" />
    <text x="266" y="156" className="cl-text cl-text--medal">
      RUNNER
    </text>
    <text x="266" y="163" className="cl-text cl-text--medal">
      UP
    </text>
    <text x="266" y="169.5" className="cl-text cl-text--medal-small">
      Space Apps '26
    </text>
  </svg>
);

const SATELLITE = (
  <svg viewBox="0 0 22 10" focusable="false">
    <rect x="0" y="3" width="7" height="4" fill="#6fa8ff" stroke="#e8eef8" strokeWidth="0.6" />
    <rect x="15" y="3" width="7" height="4" fill="#6fa8ff" stroke="#e8eef8" strokeWidth="0.6" />
    <rect x="7" y="2" width="8" height="6" rx="1.2" fill="#f2c94c" stroke="#8a5a32" strokeWidth="0.6" />
    <circle cx="11" cy="9" r="2.2" fill="#e8eef8" stroke="#9aa4b8" strokeWidth="0.5" />
  </svg>
);

const CLOUD = (
  <svg viewBox="0 0 60 26" focusable="false">
    <path d="M8 24q-8 0-7-7t9-5q1-10 13-9 9 1 11 8 4-6 12-3t5 8q8 1 7 8z" className="cl-cloud" />
  </svg>
);

/** where the satellite's beam is centred at the start of the pass, and how far it travels (map units) */
const PASS_FROM = -12;
const PASS_RUN = 240;
/** the pass takes the first 60% of the 6 s loop */
const PASS_SECONDS = 3.6;

/**
 * CoastLens (NASA Space Apps 2026, runner-up): a crayon map of Karachi's coast from Rehri Goth to Port
 * Qasim. Idle, monsoon clouds hang over the creeks and the eight alerts sit marked on the mangroves.
 * Active, NISAR flies over: its radar beam sweeps the map, the clouds thin as it sees through them, and
 * each alert pings as the beam crosses it. Only transforms and opacity move, on a handful of layers.
 */
export default function Scene({ active, visible, reducedMotion }: ThemeSceneProps) {
  const live = active && visible && !reducedMotion;

  return (
    <div className={`cl-scene${live ? ' cl-live' : ''}`}>
      {ART}
      <div className="cl-at cl-window" style={at(MAP.x, MAP.y, MAP.w, MAP.h)}>
        <div className="cl-at cl-cloud-box cl-cloud-box--1" style={at(30, 100, 60, 26)}>
          {CLOUD}
        </div>
        <div className="cl-at cl-cloud-box cl-cloud-box--2" style={at(120, 118, 54, 23)}>
          {CLOUD}
        </div>
        <div className="cl-at cl-cloud-box cl-cloud-box--3" style={at(70, 54, 46, 20)}>
          {CLOUD}
        </div>
        {ALERTS.map(([x, y], i) => (
          <span
            key={i}
            className="cl-at cl-alert"
            style={at(x - MAP.x - 4, y - MAP.y - 4, 8, 8, {
              '--d': `${(((x - MAP.x - PASS_FROM) / PASS_RUN) * PASS_SECONDS).toFixed(2)}s`,
            })}
          />
        ))}
        <div className="cl-at cl-pass" style={at(PASS_FROM - 22, 0, 44, MAP.h)}>
          <div className="cl-beam" />
          <div className="cl-sat">{SATELLITE}</div>
        </div>
      </div>
    </div>
  );
}
