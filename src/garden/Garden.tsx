import { useEffect, useId, useState, type CSSProperties } from 'react';
import { Footer } from '../components/Footer.tsx';
import { ThemeButton } from '../components/ThemeButton.tsx';
import { CrayonDrawing } from '../crayon/CrayonDrawing.tsx';
import { CrayonText } from '../crayon/CrayonText.tsx';
import { projects } from '../data/projects.ts';
import { useMediaQuery } from '../hooks/useMediaQuery.ts';
import { ProjectGrid } from '../projects/ProjectGrid.tsx';
import { startWarmup } from '../projects/warmup.ts';
import { grainTile } from '../scribble/brush.ts';
import { add, apply, diag, norm, scale, type Mat, type Vec } from './linalg.ts';
import { PETAL, PETAL_SEED, STAR } from './petal.ts';
import { beds, petals, views, type Art, type View } from './views.ts';
import './garden.css';

/** How long the first petal is alone before the rest turn out of it, in ms. */
const OPEN_MS = 900;

/** On screen y points down, so a matrix is flipped on both sides on its way into CSS (which lists it by columns). */
const css = ([[a, b], [c, d]]: Mat) => `matrix(${[a, -c, -b, d].map((n) => n.toFixed(4)).join(',')},0,0)`;
const move = ([x, y]: Vec) => `translate(calc(var(--petal) * ${x.toFixed(4)}), calc(var(--petal) * ${(-y).toFixed(4)}))`;
const point = ([x, y]: Vec) => `${(x * 100).toFixed(1)} ${(-y * 100).toFixed(1)}`;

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
          <path key={i} className={look && `is-${look}`} d={`M${pts.map(point).join('L')}`} style={{ stroke: colour }} />
        ))}
        {art.dots?.map(({ at, r, colour }, i) => (
          <circle key={i} cx={at[0] * 100} cy={-at[1] * 100} r={r * 100} style={{ fill: colour }} />
        ))}
      </g>
    </svg>
  );
}

function Matrix({ name, rows }: { name: string; rows: Mat }) {
  return (
    <p className="garden__matrix" role="img" aria-label={`${name} = ${rows.map((r) => r.map((n) => n.toFixed(2)).join(', ')).join('; ')}`}>
      <i>{name}</i> =
      <span className="garden__cells">
        {rows.flat().map((n, i) => (
          <span key={i}>{(Math.abs(n) < 0.005 ? 0 : n).toFixed(2).replace('-', '−')}</span>
        ))}
      </span>
    </p>
  );
}

/** What's written beside each petal: on the far side of its tip, so it never covers the petal. */
function Labels({ view, x, picked, hovered }: { view: View; x: number; picked: number; hovered: number | null }) {
  if (view.labels === 'beds') {
    return beds.map((bed) => {
      const first = petals.findIndex((p) => p.bed === bed);
      const at = add(view.place(first, x, picked).t, [0, -0.33]);
      return (
        <span key={bed.id} className={`garden__label is-bed ${petals[picked]!.bed === bed ? 'is-picked' : ''}`} style={{ transform: `${move(at)} translate(-50%, -50%)` }}>
          {bed.name}
        </span>
      );
    });
  }
  return petals.map(({ project }, i) => {
    if (view.labels === 'picked' && i !== picked && i !== hovered) return null;
    const { m, t } = view.place(i, x, picked);
    const tip = apply(m, [1, 0]);
    const out: Vec = view.shape === 'star' ? [0, -1] : scale(1 / norm(tip), tip);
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

/**
 * /garden: every project, as a petal. The petals are re-planted with one idea from linear algebra at a time
 * (views.ts), and the matrices shown are the very ones that place them.
 */
export function Garden() {
  const narrow = useMediaQuery('(max-width: 600px)');
  const [view, setView] = useState(views[0]!);
  const [x, setX] = useState(view.knob.start);
  const [picked, setPicked] = useState(() => petals.findIndex((p) => p.project.id === 'humsaya'));
  const [hovered, setHovered] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [turning, setTurning] = useState(false);

  useEffect(() => {
    startWarmup(projects);
    // a link to one box (/garden#box-coastlens): it wasn't in the page yet when the browser looked for it
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    const t = setTimeout(() => setOpen(true), OPEN_MS);
    return () => clearTimeout(t);
  }, []);

  const show = (next: View) => {
    setTurning(false);
    setOpen(true);
    setView(next);
    setX(next.knob.start);
  };

  const { project, bed, colour } = petals[picked]!;
  const { name, matrix, note } = view.read(x, picked);
  const { knob } = view;

  return (
    <>
      <main className="garden">
        <header className="garden__top">
          <a className="garden__back" href="/#projects">
            ← back to Ali's site
          </a>
          <ThemeButton className="garden__theme" />
        </header>
        <h1 className="garden__title">
          <span className="sr-only">The project garden</span>
          <CrayonText text="The project garden" decorative tempo={3} capHeight={narrow ? 30 : 52} color="var(--crayon-green)" />
        </h1>
        <p className="garden__lead">
          Every petal is a project. I took linear algebra this semester and wanted to see it do something, so each idea
          here plants the same {petals.length} petals its own way. Pick one, then move the slider.
        </p>

        <div className="garden__plot">
          <nav className="garden__ideas" aria-label="Linear algebra ideas">
            <ul>
              {views.map((v) => (
                <li key={v.id}>
                  <button type="button" aria-pressed={v === view} onClick={() => show(v)}>
                    <b>{v.section}</b> {v.idea}
                    {v.extra && <small>extra</small>}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="garden__frame">
            <div className={`garden__stage ${turning ? 'is-turning' : ''} ${open ? 'is-open' : ''} ${view.shape === 'star' ? 'is-stars' : ''}`}>
              <div key={view.id} className="garden__behind">
                {open && view.art && <Drawing art={view.art(x, picked)} />}
              </div>
              {petals.map((p, i) => {
                const { m, t } = open ? view.place(i, x, picked) : { m: diag(1), t: [0, 0] as Vec };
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
                      setTurning(false);
                      setPicked(i);
                    }}
                    style={{ transform: `${move(t)} ${css(m)}`, '--i': i } as CSSProperties}
                  >
                    <CrayonDrawing className="garden__leaf" plan={PETAL} seed={PETAL_SEED} label="" decorative color={p.colour} />
                    {view.shape === 'star' && <CrayonDrawing className="garden__star" plan={STAR} seed={PETAL_SEED} label="" decorative delay={i * 60} color={p.colour} />}
                  </button>
                );
              })}
              <div className="garden__labels" aria-hidden="true">
                <Labels view={view} x={x} picked={picked} hovered={hovered} />
              </div>
              {view.id === 'markov' && (
                <span className="garden__bee" aria-hidden="true" style={{ transform: `${move(apply(view.place(picked, x, picked).m, [0.7, 0]))} translate(-50%, -50%)` }}>
                  🐝
                </span>
              )}
            </div>
          </div>

          <section className="garden__about" aria-label={view.idea}>
            <h2>{view.title}</h2>
            <p>{view.say}</p>
            <label className="garden__knob">
              <span>
                {knob.label}
                <output>
                  {x}
                  {knob.unit}
                </output>
              </span>
              <input
                type="range"
                min={knob.min}
                max={knob.max}
                step={knob.step}
                value={x}
                onChange={(e) => {
                  // hops are jumps, so they glide; everything else follows the slider directly
                  setTurning(knob.step < 1 || knob.max - knob.min > 20);
                  setX(Number(e.target.value));
                }}
              />
            </label>
            {matrix && <Matrix name={name} rows={matrix} />}
            <p className="garden__note" aria-live="polite">
              {note}
            </p>
            {view.extra && <p className="garden__extra">Extra: this one wasn't in my course. I'm reading up on it because it looked too good to leave out.</p>}
          </section>

          <section className="garden__picked" aria-label="Picked project" style={{ '--petal-colour': colour } as CSSProperties}>
            <h2>{project.name}</h2>
            <p>{project.tagline}</p>
            <p className="garden__mix">
              its colour = {bed.mix[0]} red + {bed.mix[1]} yellow + {bed.mix[2]} blue <span>(4.3, linear combinations)</span>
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
