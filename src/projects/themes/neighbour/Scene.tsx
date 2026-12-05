import type { ThemeSceneProps } from '../../theme.ts';
import { createRng } from '../../../crayon/random.ts';
import { at, wobbly, wobblyEllipse, wobblyRect, wobblyShape } from '../../sketch.ts';
import './neighbour.css';

const rng = createRng(412);

/** the ground everything stands on */
const GROUND = 172;

/** the two papers on the checklist, top to bottom */
const ROW_Y = [84, 106];
const PAPERS = ['CNIC (original)', 'Old passport'];

const ART = (
  <svg className="nb-art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" focusable="false">
    <rect width="320" height="200" fill="#f3ede3" />
    <rect x="0" y={GROUND} width="320" height="28" fill="#e4dccf" />
    <path d={wobbly([[0, GROUND], [160, GROUND + 0.6], [320, GROUND]], rng, 0.5)} className="nb-line" />

    {/* Humsaya: the neighbour's house, with a face */}
    <path d={wobblyRect(26, 100, 58, GROUND - 100, rng, 0.5)} className="nb-house" />
    <path d={wobblyShape([[18, 102], [55, 68], [92, 102]], rng, 0.5)} className="nb-roof" />
    <path d={wobblyEllipse(45, 124, 4.2, 4.6, rng, 0.06)} className="nb-eye" />
    <path d={wobblyEllipse(65, 124, 4.2, 4.6, rng, 0.06)} className="nb-eye" />
    <circle cx="45.6" cy="125" r="1.8" fill="#1c2420" />
    <circle cx="65.6" cy="125" r="1.8" fill="#1c2420" />
    <path d="M44 140q11 9 22 0" className="nb-smile" />
    <text x="55" y="186" className="nb-text nb-text--name">
      Humsaya
    </text>
    <text x="55" y="195" className="nb-text nb-text--urdu">
      ہمسایہ
    </text>

    {/* a SAMPLE card, checked with a photo; never a real-looking ID */}
    <path d={wobblyRect(110, 122, 72, 44, rng, 0.4)} className="nb-card" />
    <rect x="110.5" y="122.5" width="71" height="8" fill="#e3efea" />
    <path d={wobblyRect(116, 135, 17, 21, rng, 0.3)} className="nb-card-photo" />
    <path d="M139 138h34M139 145h28M139 152h31" className="nb-card-line" />
    <g transform="rotate(-14 152 146)">
      <rect x="128" y="140" width="48" height="11" rx="1.5" fill="#e8a317" />
      <text x="152" y="148" className="nb-text nb-text--stamp">
        SAMPLE · نمونہ
      </text>
    </g>

    {/* the phone */}
    <path d={wobblyRect(214, 6, 94, 186, rng, 0.5)} fill="#1c2420" />
    <rect x="219" y="14" width="84" height="170" rx="3" fill="#fbf7f0" />
    {/* the one night panel: what you need, and how far you've got */}
    <rect x="219" y="14" width="84" height="50" rx="3" fill="#0b3d35" />
    <text x="224" y="27" className="nb-text nb-text--eyebrow">
      Your checklist
    </text>
    <text x="224" y="39" className="nb-text nb-text--night">
      Passport
    </text>
    <text x="224" y="47.5" className="nb-text nb-text--night-small">
      renewal, adult
    </text>
    <circle cx="288" cy="38" r="10" className="nb-ring-track" />
    <circle cx="288" cy="38" r="10" className="nb-ring" />
    <text x="288" y="41" className="nb-text nb-text--ring">
      2/2
    </text>
    <path d={wobblyRect(224, 68, 62, 10, rng, 0.3)} className="nb-fee" />
    <text x="228" y="75.5" className="nb-text nb-text--fee">
      Rs 9,000 · 14 days
    </text>
    {PAPERS.map((label, i) => (
      <g key={label}>
        <rect x="224" y={ROW_Y[i]} width="12" height="9" rx="1" fill="#f3ede3" stroke="#c9bfae" strokeWidth="0.6" />
        <text x="240" y={ROW_Y[i]! + 5} className="nb-text nb-text--row">
          {label}
        </text>
      </g>
    ))}
    <text x="224" y="134" className="nb-text nb-text--small">
      Fact-checked
    </text>
    <text x="224" y="141" className="nb-text nb-text--small">
      confirm at the office
    </text>
    {/* the speak dock */}
    <rect x="219" y="150" width="84" height="34" rx="3" fill="#0b3d35" />
    <circle cx="261" cy="166" r="10" fill="#f5b83d" stroke="#8a5a00" strokeWidth="0.8" />
    <path d="M258.5 160.5a2.5 2.5 0 015 0v5a2.5 2.5 0 01-5 0zM256 165a5 5 0 0010 0M261 170v3" className="nb-mic" />
  </svg>
);

const ASK = (
  <svg viewBox="0 0 96 22" focusable="false">
    <path d="M3 1h90q2 0 2 2v12q0 2-2 2H86l4 5-9-5H3q-2 0-2-2V3q0-2 2-2z" fill="#fbf7f0" stroke="#1c2420" strokeWidth="0.8" />
    <text x="47" y="11.5" className="nb-text nb-text--ask">
      Passport ke liye kya chahiye?
    </text>
  </svg>
);

const ANSWER = (
  <svg viewBox="0 0 100 30" focusable="false">
    <path d="M13 1h84q2 0 2 2v20q0 2-2 2H15l-12 4 8-5q-1-1-1-2V3q0-2 3-2z" fill="#e3efea" stroke="#0f5c4d" strokeWidth="0.9" />
    <text x="55" y="11" className="nb-text nb-text--answer">
      Rs 9,000 · 2 papers
    </text>
    <text x="55" y="20" className="nb-text nb-text--checked">
      ✓ Fact-checked
    </text>
  </svg>
);

const THINKING = (
  <svg viewBox="0 0 24 10" focusable="false">
    <circle cx="5" cy="5" r="2" fill="#0f5c4d" />
    <circle cx="12" cy="5" r="2" fill="#0f5c4d" />
    <circle cx="19" cy="5" r="2" fill="#0f5c4d" />
  </svg>
);

const TICK = (
  <svg viewBox="0 0 10 10" focusable="false">
    <circle cx="5" cy="5" r="4.4" fill="#e4f2e8" stroke="#1d6b3f" strokeWidth="0.8" />
    <path d="M2.8 5.2l1.5 1.5 3-3.2" fill="none" stroke="#1d6b3f" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const HAVE_IT = (
  <svg viewBox="0 0 40 12" focusable="false">
    <rect x="0.5" y="0.5" width="39" height="11" rx="5.5" fill="#e4f2e8" stroke="#1d6b3f" strokeWidth="0.8" />
    <text x="20" y="8.4" className="nb-text nb-text--have">
      ✓ Have it
    </text>
  </svg>
);

/** camera corners around the card while its photo is taken */
const FINDER = (
  <svg viewBox="0 0 80 52" focusable="false">
    <path d="M1 9V1h9M70 1h9v8M79 43v8h-9M10 51H1v-8" fill="none" stroke="#0f5c4d" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * Humsaya (DevFest Pakistan 2026 Buildathon): the neighbour you ask before the NADRA queue. A house with
 * a face, a phone with your checklist, and a SAMPLE card. Idle, the answer is in: the fee, both papers
 * ticked and the card checked. Active, it plays a visit: the mic listens, the question pops up in Roman
 * Urdu, Humsaya thinks and answers, each paper ticks, then the card's photo is taken and checked.
 * Only transforms and opacity move.
 */
export default function Scene({ active, visible, reducedMotion }: ThemeSceneProps) {
  const live = active && visible && !reducedMotion;

  return (
    <div className={`nb-scene${live ? ' nb-live' : ''}`}>
      {ART}
      <span className="nb-at nb-pulse" style={at(247, 152, 28, 28)} />
      {[0, 1, 2].map((i) => (
        <span key={i} className={`nb-at nb-wave nb-wave--${i + 1}`} style={at(276 + i * 5, 160, 2.4, 12)} />
      ))}
      <div className="nb-at nb-ask" style={at(112, 12, 96, 22)}>
        {ASK}
      </div>
      <div className="nb-at nb-thinking" style={at(118, 54, 24, 10)}>
        {THINKING}
      </div>
      <div className="nb-at nb-answer" style={at(90, 42, 100, 30)}>
        {ANSWER}
      </div>
      {ROW_Y.map((y, i) => (
        <div key={y} className={`nb-at nb-tick nb-tick--${i + 1}`} style={at(291, y - 0.5, 10, 10)}>
          {TICK}
        </div>
      ))}
      <div className="nb-at nb-finder" style={at(106, 118, 80, 52)}>
        {FINDER}
      </div>
      <span className="nb-at nb-flash" style={at(110, 122, 72, 44)} />
      <div className="nb-at nb-have" style={at(152, 110, 40, 12)}>
        {HAVE_IT}
      </div>
    </div>
  );
}
