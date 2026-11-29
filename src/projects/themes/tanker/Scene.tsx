import type { ThemeSceneProps } from '../../theme.ts';
import { createRng } from '../../../crayon/random.ts';
import { at, wobbly, wobblyEllipse, wobblyRect, type Pt } from '../../sketch.ts';
import './tanker.css';

const rng = createRng(2811);

/** the street: kerb at y 160, road below it */
const GROUND = 160;

/** [x, top, width] of each building; they all stand on GROUND */
const BUILDINGS = [
  [116, 74, 30],
  [150, 52, 32],
  [186, 88, 26],
] as const;

const BLOCKS = BUILDINGS.map(([x, top, w]) => wobblyRect(x, top, w, GROUND - top, rng, 0.5)).join('');
const WINDOWS = BUILDINGS.flatMap(([x, top, w]) => {
  const out: string[] = [];
  for (let y = top + 8; y < GROUND - 12; y += 12)
    for (let wx = x + 5; wx < x + w - 6; wx += 9) out.push(`M${wx} ${y}h5v6h-5z`);
  return out;
}).join('');
/** the black plastic tank on every Karachi roof */
const ROOF_TANKS = BUILDINGS.map(([x, top, w]) => wobblyRect(x + w / 2 - 7, top - 12, 14, 12, rng, 0.3)).join('');
const KERB = wobbly([[0, GROUND], [160, GROUND + 0.5], [320, GROUND]], rng, 0.5);
const LANE = wobbly([[0, 180], [320, 180]], rng, 0.4);

/** where the steps sit on the phone, top to bottom */
const STEP_Y = [52, 70, 88, 106];
const STEPS = ['Confirmed 7:00', 'Filled at hydrant', 'On the way', 'Arrived'];

const ART = (
  <svg className="tk-art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" focusable="false">
    <rect width="320" height="200" fill="#f6dfb0" />
    <path d={wobblyEllipse(44, 38, 13, 13, rng, 0.06)} className="tk-sun" />

    {/* the street */}
    <path d={BLOCKS} className="tk-block" />
    <path d={WINDOWS} className="tk-window" />
    <path d={ROOF_TANKS} className="tk-roof-tank" />
    <rect x="0" y={GROUND} width="320" height="40" fill="#8f8a80" />
    <rect x="0" y={GROUND} width="320" height="6" fill="#d8c49a" />
    <path d={KERB} className="tk-line" />
    <path d={LANE} className="tk-lane" />

    {/* the hydrant: a standpipe and its sign */}
    <path d="M14 160V128h10v6h-6v26" className="tk-pipe" />
    <path d={wobblyRect(4, 108, 34, 12, rng, 0.4)} fill="#fbf7ee" stroke="#2b2a28" strokeWidth="0.8" />
    <path d="M21 120v8" className="tk-line" />
    <text x="21" y="116.5" className="tk-text tk-text--sign">
      HYDRANT
    </text>

    {/* the phone */}
    <path d={wobblyRect(222, 8, 88, 134, rng, 0.5)} fill="#2b2a28" />
    <rect x="227" y="16" width="78" height="118" rx="3" fill="#fbf7ee" />
    <text x="233" y="30" className="tk-text tk-text--title">
      TankerNow
    </text>
    <text x="233" y="40" className="tk-text tk-text--small">
      auto-booked · 3 buildings
    </text>
    <path d={`M235 ${STEP_Y[0]}V${STEP_Y[3]}`} className="tk-track" />
    {STEPS.map((label, i) => (
      <g key={label}>
        <circle cx="235" cy={STEP_Y[i]} r="3.6" className="tk-step-ring" />
        <text x="243" y={STEP_Y[i]! + 2.6} className="tk-text tk-text--note">
          {label}
        </text>
      </g>
    ))}
    <text x="233" y="126" className="tk-text tk-text--small tk-text--green">
      link sent to residents
    </text>

    {/* the 1st place rosette */}
    <path d="M258 172l-8 26 7-4 4 6 6-26z" fill="#1f6fae" stroke="#123f63" strokeWidth="0.8" />
    <path d="M274 172l8 26-7-4-4 6-6-26z" fill="#1f6fae" stroke="#123f63" strokeWidth="0.8" />
    <path d={wobblyEllipse(266, 166, 20, 20, rng, 0.07)} fill="#e8b931" stroke="#8a5a32" strokeWidth="1" />
    <circle cx="266" cy="166" r="14.5" fill="#f6d36b" stroke="#8a5a32" strokeWidth="0.7" strokeDasharray="1.6 1.4" />
    <text x="266" y="164" className="tk-text tk-text--medal">
      1ST
    </text>
    <text x="266" y="170.5" className="tk-text tk-text--medal-small">
      Buildathon 02
    </text>
    <text x="266" y="176" className="tk-text tk-text--medal-small">
      DevFest '26
    </text>
  </svg>
);

const TRUCK = (
  <svg viewBox="0 0 56 24" focusable="false">
    <rect x="1" y="3" width="37" height="15" rx="7" fill="#1f6fae" stroke="#123f63" strokeWidth="1" />
    <path d="M6 7h27" stroke="#8fc3ec" strokeWidth="1.2" strokeLinecap="round" />
    <text x="19.5" y="15" className="tk-text tk-text--truck">
      WATER
    </text>
    <path d="M39 6h9l6 7v7H39z" fill="#e8b931" stroke="#8a5a32" strokeWidth="1" />
    <path d="M42 8h5l4 5h-9z" fill="#cfe6f7" stroke="#8a5a32" strokeWidth="0.6" />
    <path d="M0 19h56" stroke="#2b2a28" strokeWidth="1.6" />
  </svg>
);

const WHEEL = (
  <svg viewBox="0 0 10 10" focusable="false">
    <circle cx="5" cy="5" r="4.4" fill="#2b2a28" />
    <circle cx="5" cy="5" r="2" fill="#bdb6a8" />
    <path d="M5 1.5v7M1.5 5h7" stroke="#bdb6a8" strokeWidth="0.7" />
  </svg>
);

const BUBBLE = (
  <svg viewBox="0 0 50 18" focusable="false">
    <path d="M3 1h44q2 0 2 2v9q0 2-2 2H12l-6 4 1-4H3q-2 0-2-2V3q0-2 2-2z" fill="#dff5d0" stroke="#3b7d2c" strokeWidth="0.9" />
    <text x="25" y="10" className="tk-text tk-text--bubble">
      water's here!
    </text>
  </svg>
);

/** the truck's left edge at the hydrant, and how far it drives to park by the buildings */
const TRUCK_AT: Pt = [24, 141];
const DRIVE = 58;

/**
 * TankerNow (1st place, Buildathon 02, Road to DevFest Karachi 2026): a Karachi street at afternoon,
 * a water tanker and the app on a phone. Idle, the tanker is parked by the buildings, every step on the
 * phone is ticked and the roof tank is full. Active, it plays the delivery: the tanker fills at the
 * hydrant, drives over, each status lights as it happens, the roof tank fills and a resident's message
 * pops up. Only transforms and opacity move.
 */
export default function Scene({ active, visible, reducedMotion }: ThemeSceneProps) {
  const live = active && visible && !reducedMotion;
  const [tx, ty] = TRUCK_AT;
  const [, top, w] = BUILDINGS[1];
  const bx = BUILDINGS[1][0] + w / 2 - 6;

  return (
    <div className={`tk-scene${live ? ' tk-live' : ''}`}>
      {ART}
      {/* water level in the middle building's roof tank */}
      <div className="tk-at tk-level" style={at(bx, top - 10.5, 12, 9.5)}>
        <div className="tk-water" />
      </div>
      <div className="tk-at tk-drip" style={at(19, 134, 2.5, 7)} />
      <div className="tk-at tk-truck" style={at(tx, ty, 56, 24, { '--drive': DRIVE })}>
        {TRUCK}
        <div className="tk-at tk-wheel" style={at(6, 15, 9, 9)}>
          {WHEEL}
        </div>
        <div className="tk-at tk-wheel" style={at(42, 15, 9, 9)}>
          {WHEEL}
        </div>
      </div>
      <div className="tk-at tk-bubble" style={at(124, 18, 50, 18)}>
        {BUBBLE}
      </div>
      {STEP_Y.map((y, i) => (
        <span key={i} className={`tk-at tk-step tk-step--${i + 1}`} style={at(232, y - 3, 6, 6)} />
      ))}
    </div>
  );
}
