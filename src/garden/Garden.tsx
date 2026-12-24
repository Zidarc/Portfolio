import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Footer } from '../components/Footer.tsx';
import { ThemeButton } from '../components/ThemeButton.tsx';
import { CrayonDoodle } from '../crayon/CrayonDoodle.tsx';
import { CrayonDrawing } from '../crayon/CrayonDrawing.tsx';
import { CrayonText } from '../crayon/CrayonText.tsx';
import { usePrefersReducedMotion } from '../crayon/usePrefersReducedMotion.ts';
import { projects } from '../data/projects.ts';
import { useInView } from '../hooks/useInView.ts';
import { useMediaQuery } from '../hooks/useMediaQuery.ts';
import { ProjectGrid } from '../projects/ProjectGrid.tsx';
import { startWarmup } from '../projects/warmup.ts';
import { grainTile } from '../scribble/brush.ts';
import { Bee } from './Bee.tsx';
import { beds, petals } from './beds.ts';
import { add, apply, diag, norm, scale, type Vec } from './linalg.ts';
import { PETAL, PETAL_SEED, PETAL_SHAPE, STAR } from './petal.ts';
import { css, move, point } from './transform.ts';
import { useNumbers } from './useNumbers.ts';
import { beeNow, entry, fix, tries, views, type Art, type Place, type View } from './views.ts';
import './garden.css';

/** How long the first petal is alone before the rest turn out of it, in ms. */
const OPEN_MS = 900;
/** How long "show me around" stays on each idea, in ms. */
const TOUR_MS = 7500;
/** How far (px) a press moves before it's a drag and not a tap. */
const DRAG = 5;
/** The stage is this many petals high (garden.css). */
const STAGE_HEIGHT = 2.5;
/** The flower in 3D is seen from between the side and the top. */
const TILT = { min: 4, max: 86 };

/** The lines and seeds behind the petals. */
function Drawing({ art }: { art: Art }) {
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
        {art.lines?.map(({ pts, colour, look }, i) => (
          <path key={i} className={look && `is-${look}`} d={`M${pts.map(point).join('L')}`} style={{ color: colour }} />
        ))}
        {art.dots?.map(({ at, r, colour }, i) => (
          <circle key={i} cx={at[0] * 100} cy={-at[1] * 100} r={r * 100} style={{ fill: colour }} />
        ))}
      </g>
    </svg>
  );
}

type Rows = readonly (readonly number[])[];

function Matrix({ name, rows, onEdit }: { name: string; rows: Rows; onEdit?: (entries: number[]) => void }) {
  const cells = rows.flat();
  const columns = rows[0]!.length;
  return (
    <div
      className="garden__matrix"
      {...(onEdit
        ? { role: 'group', 'aria-label': `The matrix ${name}` }
        : { role: 'img', 'aria-label': `${name} = ${rows.map((r) => r.map((n) => n.toFixed(2)).join(', ')).join('; ')}` })}
    >
      <i>{name}</i> =
      <span className="garden__cells" style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
        {cells.map((n, i) =>
          onEdit ? (
            <Cell key={i} label={`row ${Math.floor(i / columns) + 1}, column ${(i % columns) + 1}`} value={n} onChange={(to) => onEdit(cells.map((was, j) => (j === i ? to : was)))} />
          ) : (
            <span key={i}>{fix(n).replace('-', '−')}</span>
          ),
        )}
      </span>
    </div>
  );
}

/** One number of a matrix you can type in. While typing it may be half a number ("-", "0."), so that's kept aside. */
function Cell({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <input
      type="number"
      aria-label={label}
      min={-2}
      max={2}
      step={0.05}
      value={typed ?? String(value)}
      onChange={(e) => {
        setTyped(e.target.value);
        if (!Number.isNaN(e.target.valueAsNumber)) onChange(entry(e.target.valueAsNumber));
      }}
      onBlur={() => setTyped(null)}
    />
  );
}

/** What's written beside each petal: on the far side of its tip, so it never covers the petal. */
function Labels({ view, places, picked, hovered }: { view: View; places: Place[]; picked: number; hovered: number | null }) {
  if (view.labels === 'beds') {
    return beds.map((bed) => {
      const first = petals.findIndex((p) => p.bed === bed);
      const at = add(places[first]!.t, [0, -0.33]);
      return (
        <span key={bed.id} className={`garden__label is-bed ${petals[picked]!.bed === bed ? 'is-picked' : ''}`} style={{ transform: `${move(at)} translate(-50%, -50%)` }}>
          {bed.name}
        </span>
      );
    });
  }
  return petals.map(({ project }, i) => {
    if (view.labels === 'picked' && i !== picked && i !== hovered) return null;
    const { m, t, name } = places[i]!;
    const tip = name ?? apply(m, [1, 0]);
    const out: Vec = view.shape === 'star' ? [0, -1] : scale(1 / (norm(tip) || 1), tip);
    // names near the top and bottom of a flower sit side by side, so every other one steps back
    const gap = 0.05 + (view.labels === 'projects' && i % 2 ? 0.1 * out[1] ** 6 : 0);
    const at = view.shape === 'star' ? add(t, [0, -0.17]) : add(t, scale(Math.max(norm(tip), view.clear ?? 0) + gap, out));
    return (
      <span
        key={project.id}
        className={`garden__label ${i === picked ? 'is-picked' : ''}`}
        style={{ transform: `${move(at)} translate(${(out[0] * 50 - 50).toFixed(1)}%, ${(-out[1] * 50 - 50).toFixed(1)}%)` }}
      >
        {project.name}
      </span>
    );
  });
}

/** How the view can be moved by hand, in words. */
const handHint = (view: View) => (view.id === 'markov' ? 'Or tap the bee. You can grab the flower and turn it, too.' : view.grips ? `Or pull the round handle${view.id === 'matrix' ? 's' : ''} in the drawing.` : view.spin ? 'Or grab the flower and turn it.' : null);

/**
 * /garden: every project, as a petal. The petals are re-planted with one idea from linear algebra at a time
 * (views.ts), and the matrices shown are the very ones that place them.
 */
export function Garden() {
  const narrow = useMediaQuery('(max-width: 600px)');
  const reducedMotion = usePrefersReducedMotion();
  const [view, setView] = useState(views[0]!);
  const { now, live, playing, stop, play, set, look, open: openAt, flick } = useNumbers({ x: view.knob.start, free: [] });
  const [picked, setPicked] = useState(() => petals.findIndex((p) => p.project.id === 'humsaya'));
  const [hovered, setHovered] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [touring, setTouring] = useState(false);
  const tabs = useRef<HTMLUListElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const inView = useInView(stage, { once: false, rootMargin: '0px' });
  const drag = useRef<{ id: number; at: Vec; px: Vec; grip: number; time: number; speed: number; moved: boolean } | null>(null);
  /** A drag that ends on a petal isn't a tap on it. */
  const dragged = useRef(false);

  useEffect(() => {
    startWarmup(projects);
    // a link to one box (/garden#box-coastlens): it wasn't in the page yet when the browser looked for it
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    const t = setTimeout(() => setOpen(true), OPEN_MS);
    return () => clearTimeout(t);
  }, []);

  const show = (next: View, tour = false) => {
    setOpen(true);
    setTouring(tour);
    setView(next);
    openAt(next.knob, next.free ?? [], reducedMotion && !tour);
    if (next.knob.round && (tour || !reducedMotion)) play(next.knob, 1, next.knob.start);
  };

  useEffect(() => {
    if (!touring) return;
    const t = setTimeout(() => {
      const next = views[views.indexOf(view) + 1];
      if (next) show(next, true);
      else setTouring(false);
    }, TOUR_MS);
    return () => clearTimeout(t);
  }, [touring, view]);

  // on phones the ideas are a row to swipe: keep the one that's on in sight
  useEffect(() => {
    const row = tabs.current!;
    const tab = row.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    row.scrollTo({ left: tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
  }, [view]);

  // nobody's watching once they've scrolled down to the boxes
  useEffect(() => {
    if (inView) return;
    stop();
    setTouring(false);
  }, [inView, stop]);

  const { knob } = view;

  // ---------- by hand ----------

  /** The point under the pointer, in petals from the middle. */
  const under = (e: PointerEvent): Vec => {
    const { left, top, width, height } = stage.current!.getBoundingClientRect();
    const petal = height / STAGE_HEIGHT;
    return [(e.clientX - left - width / 2) / petal, (top + height / 2 - e.clientY) / petal];
  };
  const onPointerDown = (e: PointerEvent) => {
    const grip = Number((e.target as Element).closest<HTMLElement>('[data-grip]')?.dataset.grip ?? -1);
    if (e.button !== 0 || (grip < 0 && !view.spin)) return;
    drag.current = { id: e.pointerId, at: under(e), px: [e.clientX, e.clientY], grip, time: e.timeStamp, speed: 0, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.px[0], e.clientY - d.px[1]) < DRAG) return;
      d.moved = true;
      setTouring(false);
      stage.current!.setPointerCapture(e.pointerId);
    }
    const from = d.at;
    const to = under(e);
    d.at = to;
    if (d.grip >= 0) return set(knob, (n) => view.pull!(to, d.grip, n));
    const [turned = 0, ...rest] = view.spin!(from, to);
    const tip = (free: readonly number[]) =>
      free.map((n, k) => (k === 0 ? Math.min(TILT.max, Math.max(TILT.min, n + rest[k]!)) : n + rest[k]!));
    if (!knob.round) return look(tip);
    const seconds = Math.max(1, e.timeStamp - d.time) / 1000;
    d.time = e.timeStamp;
    d.speed += (turned / seconds - d.speed) * 0.4; // (evened out: one shaky move shouldn't decide the flick)
    set(knob, ({ x, free }) => ({ x: x + turned, free: tip(free) }));
  };
  const onPointerEnd = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    dragged.current = true;
    setTimeout(() => (dragged.current = false));
    if (d.grip < 0 && !reducedMotion && e.timeStamp - d.time < 80 && Math.abs(d.speed) > 30) flick(knob, d.speed);
  };

  // ---------- what's shown ----------

  const places = petals.map((_, i): Place => (open ? view.place(i, now, picked) : { m: diag(1), t: [0, 0] }));
  const { project, bed, colour } = petals[picked]!;
  const { name, matrix, note } = view.read(now, picked);
  const solid = places[0]!.depth !== undefined;
  const hint = handHint(view);

  return (
    <>
      <main className="garden">
        <header className="garden__top">
          <a className="garden__back" href="/#projects">
            ← back to Ali's site
          </a>
          <ThemeButton className="garden__theme" />
        </header>
        <div className="garden__sky" aria-hidden="true">
          <CrayonDoodle name="cloud" decorative seed={5} delay={700} tempo={1.8} color="var(--crayon-blue)" />
          <CrayonDoodle name="rainbow" decorative seed={8} delay={1100} tempo={1.8} />
          <CrayonDoodle name="cloud" decorative seed={12} delay={1900} tempo={1.8} color="var(--crayon-blue)" />
        </div>
        <h1 className="garden__title">
          <span className="sr-only">The project garden</span>
          <CrayonText text="The project garden" decorative tempo={3} capHeight={narrow ? 30 : 52} color="var(--crayon-green)" />
        </h1>
        <p className="garden__lead">
          Every petal is a project, and linear algebra does the planting. Each idea arranges the same {petals.length} petals
          its own way. Pick one and play with it, or{' '}
          <button type="button" className="garden__tour" onClick={() => (touring ? (stop(), setTouring(false)) : show(views[0]!, true))}>
            {touring ? 'stop the tour' : 'let it show you around'}
          </button>
          .
        </p>

        <div className="garden__plot">
          <nav className="garden__ideas" aria-label="Linear algebra ideas">
            <ul ref={tabs}>
              {views.map((v) => (
                <li key={v.id}>
                  <button type="button" aria-pressed={v === view} onClick={() => show(v)}>
                    {v.idea}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="garden__frame">
            <div
              ref={stage}
              data-view={view.id}
              style={{ '--petal-shape': PETAL_SHAPE } as CSSProperties}
              className={['garden__stage', live && 'is-live', open && 'is-open', view.shape === 'star' && 'is-stars', view.spin && 'is-loose', solid && 'is-solid'].filter(Boolean).join(' ')}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
            >
              <div key={view.id} className="garden__behind">
                {open && view.art && <Drawing art={view.art(now, picked)} />}
              </div>
              {petals.map((p, i) => {
                const { m, t, depth } = places[i]!;
                return (
                  <button
                    key={p.project.id}
                    type="button"
                    className="garden__petal"
                    aria-pressed={i === picked}
                    aria-label={p.project.name}
                    title={p.project.name}
                    onPointerEnter={() => setHovered(i)}
                    onPointerLeave={() => setHovered(null)}
                    onClick={() => {
                      if (!dragged.current) setPicked(i);
                    }}
                    style={
                      {
                        transform: `${move(t)} ${css(m)}`,
                        // (the stem is at 100: petals at the back go behind it)
                        zIndex: depth === undefined ? undefined : Math.round(100 + depth * 50),
                        '--i': i,
                        '--petal-colour': p.colour,
                      } as CSSProperties
                    }
                  >
                    <CrayonDrawing className="garden__leaf" plan={PETAL} seed={PETAL_SEED} label="" decorative color={p.colour} />
                    {view.shape === 'star' && <CrayonDrawing className="garden__star" plan={STAR} seed={PETAL_SEED} label="" decorative delay={i * 60} color={p.colour} />}
                  </button>
                );
              })}
              <div className="garden__labels" aria-hidden="true">
                <Labels view={view} places={places} picked={picked} hovered={hovered} />
              </div>
              {open && view.id === 'markov' && (
                <Bee
                  {...beeNow(now, picked)}
                  first={now.x === 0}
                  onTap={() => {
                    if (dragged.current) return;
                    setTouring(false);
                    set(knob, ({ x }) => ({ x: x === knob.max ? 0 : x + 1 }));
                  }}
                />
              )}
              {open &&
                view.grips?.(now).map((at, i) => (
                  <span key={`${view.id}${i}`} className="garden__grip" data-grip={i} style={{ transform: `${move(at)} translate(-50%, -50%)` }} />
                ))}
            </div>
          </div>

          <section className="garden__about" aria-label={view.idea}>
            <h2>{view.title}</h2>
            <p>{view.say}</p>
            <div className="garden__knob">
              <label htmlFor="garden-knob">{knob.label}</label>
              <output htmlFor="garden-knob">
                {fix(now.x, knob.step < 0.1 ? 2 : knob.step < 1 ? 1 : 0)}
                {knob.unit}
              </output>
              <button
                type="button"
                className="garden__play"
                aria-label={playing ? 'Pause' : 'Play'}
                onClick={() => {
                  setTouring(false);
                  if (playing) stop();
                  else play(knob);
                }}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d={playing ? 'M6 4 L6.4 16 M13.6 4 L14 16' : 'M6 3.5 L16.5 10 L6.4 16.8 Z'} />
                </svg>
              </button>
              <input
                id="garden-knob"
                type="range"
                min={knob.min}
                max={knob.max}
                step={knob.step}
                value={now.x}
                onChange={(e) => {
                  const x = Number(e.target.value);
                  setTouring(false);
                  set(knob, () => ({ x }));
                }}
              />
            </div>
            {hint && <p className="garden__hint">{hint}</p>}
            {matrix && (
              <Matrix
                key={view.id}
                name={name}
                rows={matrix}
                {...(view.id === 'matrix' && {
                  onEdit: (free: number[]) => {
                    setTouring(false);
                    set(knob, () => ({ x: 1, free }), false);
                  },
                })}
              />
            )}
            {view.id === 'matrix' && (
              <p className="garden__tries">
                {tries.map(({ name, free }) => (
                  <button key={name} type="button" onClick={() => (setTouring(false), openAt(knob, free, reducedMotion))}>
                    {name}
                  </button>
                ))}
              </p>
            )}
            <p className="garden__note" aria-live={playing ? 'off' : 'polite'}>
              {note}
            </p>
          </section>

          <section className="garden__picked" aria-label="Picked project" style={{ '--petal-colour': colour } as CSSProperties}>
            <h2>{project.name}</h2>
            <p>{project.tagline}</p>
            <p className="garden__mix">
              its colour is a linear combination: {bed.mix[0]} red + {bed.mix[1]} yellow + {bed.mix[2]} blue
            </p>
            <a href={`#box-${project.id}`}>open its box ↓</a>
          </section>
        </div>

        <h2 className="garden__title garden__title--small">
          <span className="sr-only">Every project up close</span>
          <CrayonText text="Up close" decorative tempo={2.6} capHeight={narrow ? 30 : 42} color="var(--crayon-orange)" />
        </h2>
        <ProjectGrid projects={projects} />
      </main>
      <Footer />
    </>
  );
}
