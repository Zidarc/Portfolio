import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { flushSync } from 'react-dom';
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
import { useTheme } from '../theme.ts';
import { Bee } from './Bee.tsx';
import { beds, petals } from './beds.ts';
import { Cat } from './Cat.tsx';
import { mixed, swapped } from './colour.ts';
import { Drawing } from './Drawing.tsx';
import { add, apply, diag, norm, scale, type Vec } from './linalg.ts';
import { PETAL, PETAL_SEED, PETAL_SHAPE, PETAL_TOUCH_SHAPE, STAR } from './petal.ts';
import { Plant, Seeds } from './Plant.tsx';
import { find, isCat, secretIn } from './secrets.ts';
import { Found, SecretMatrix } from './Secrets.tsx';
import { Shower } from './Shower.tsx';
import { css, move, point, shift } from './transform.ts';
import { Turning } from './Turning.tsx';
import { useNumbers } from './useNumbers.ts';
import { beeAfter, beeOn, entry, fix, hopFrom, tries, views, type Knob, type Numbers, type Place, type View } from './views.ts';
import './garden.css';

// (if it doesn't arrive, the garden goes on without it)
const Paper = lazy(() =>
  import('../paper/Paper.tsx').catch(() => ({
    default: () => (
      <p>
        The words that go with all this didn’t load. They’re <a href="/paper">on a page of their own</a>, too.
      </p>
    ),
  })),
);

/** How long the first petal is alone before the rest turn out of it, in ms. */
const OPEN_MS = 900;
/** How long "show me around" stays on each idea, in ms. */
const TOUR_MS = 7500;
/** How long the bee stays on each project while everything moves by itself, in ms. */
const VISIT_MS = 4200;
/** How far (px) a press moves before it's a drag and not a tap. */
const DRAG = 5;
/** The stage is this many petals high (garden.css). */
const STAGE_HEIGHT = 2.5;
/** The flower in 3D is seen from between the side and the top. */
const TILT = { min: 4, max: 86 };
/** How long the numbers have to stay on a secret, in ms: sliding past it doesn't count. */
const SETTLE = 500;
/** Views with nothing but seeds in the middle, so the middle can be tapped. */
const SEEDED = ['rotation', 'eigen', 'waves'];

/** The boxes in the order of the bee's steady state: how often she'd visit each if she never stopped. */
const visits = beeAfter(200, 0);
const favourites = petals.map((p, i) => ({ project: p.project, often: visits[i]! })).sort((a, b) => b.often - a.often).map((p) => p.project);

/** Does the link go into the paper? */
const toWords = () => /^#(about-|clues)/.test(location.hash);
/** The idea a link asks for: /garden#eigen */
const linked = () => views.find((v) => location.hash === `#${v.id}`);

type Rows = readonly (readonly number[])[];
const cell = (n: number) => fix(n).replace('-', '−');
const reading = ({ step, unit = '' }: Knob, x: number) => fix(x, step < 0.1 ? 2 : step < 1 ? 1 : 0) + unit;
/** While the flower turns, its numbers are written this many frames apart: they can't be read any faster. */
const READ_EVERY = 4;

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
            <span key={i}>{cell(n)}</span>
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
    // (the bee is on the picked one, right where its name would be)
    if (view.labels === 'hovered' && i !== hovered) return null;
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

/** What a matrix does, as a picture: the unit square before and after, with its first side in red and its second in blue. */
function Square({ free: [a = 1, b = 0, c = 0, d = 1] }: { free: readonly number[] }) {
  const middle: Vec = [-(a + b) / 2, -(c + d) / 2];
  const line = (...vs: Vec[]) => `M${vs.map((v) => point(add(v, middle))).join('L')}`;
  return (
    <svg viewBox="-110 -80 220 160" aria-hidden="true">
      <path className="is-faint" d="M-50 -50H50V50H-50Z" />
      <path className="is-area" d={`${line([0, 0], [a, c], [a + b, c + d], [b, d])}Z`} />
      <path d={line([0, 0], [a, c])} style={{ color: 'var(--crayon-red)' }} />
      <path d={line([0, 0], [b, d])} style={{ color: 'var(--crayon-blue)' }} />
    </svg>
  );
}

/**
 * /garden: every project, as a petal, and a bee that visits them. The petals are re-planted with one idea from linear
 * algebra at a time (views.ts), and the matrices shown are the very ones that place them. There's as little to read
 * as possible up here: all the words are in the paper at the end.
 */
export function Garden() {
  const narrow = useMediaQuery('(max-width: 600px)');
  /** The buttons are a row under the flower instead of a block beside it (garden.css). */
  const small = useMediaQuery('(max-width: 900px)');
  const reducedMotion = usePrefersReducedMotion();
  const [view, setView] = useState(() => linked() ?? views.find((v) => v.id === 'lily')!);
  const { now, live, moving, playing, stop, play, set, look, open: openAt, flick, watch } = useNumbers({ x: view.knob.start, free: view.free ?? [] });
  const [picked, setPicked] = useState(() => petals.findIndex((p) => p.project.id === 'humsaya'));
  const [hovered, setHovered] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [touring, setTouring] = useState(false);
  /** While things move by themselves the bee visits the projects one by one, until somebody picks one. */
  const [guided, setGuided] = useState(true);
  /** Touches of the title, the rainbow and the clouds. */
  const [leaning, setLeaning] = useState(false);
  const [swaps, setSwaps] = useState(0);
  const [raining, setRaining] = useState(false);
  const [byVisits, setByVisits] = useState(false);
  const tabs = useRef<HTMLUListElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const inView = useInView(stage, { once: false, rootMargin: '0px' });
  const words = useRef<HTMLDivElement>(null);
  /** The paper is long: it's only put on the page when somebody comes near it, or follows a link into it. */
  const nearWords = useInView(words, { rootMargin: '900px', background: true });
  const [wanted, setWanted] = useState(() => toWords());
  const drag = useRef<{ id: number; at: Vec; px: Vec; grip: number; time: number; speed: number; moved: boolean; turning: boolean } | null>(null);
  /** A drag that ends on a petal isn't a tap on it. */
  const dragged = useRef(false);
  /** When a tap on the turning flower was last dealt with (onPointerEnd). */
  const tapped = useRef(-Infinity);

  useEffect(() => {
    startWarmup(projects);
    // a link to one box (/garden#box-coastlens): it wasn't in the page yet when the browser looked for it
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    const t = setTimeout(() => setOpen(true), OPEN_MS);
    return () => clearTimeout(t);
  }, []);
  // it starts to turn once its petals are coloured in, so a slow phone isn't doing both at once
  const whenDrawn = useCallback(() => setDrawn(true), []);
  useEffect(() => {
    if (open && drawn && view.knob.round && now.x === view.knob.start && !playing && !reducedMotion) play(view.knob, 1);
  }, [open, drawn]);

  const show = (next: View, tour = false) => {
    setOpen(true);
    setTouring(tour);
    setView(next);
    openAt(next.knob, next.free ?? [], reducedMotion && !tour);
    if (next.knob.round && (tour || !reducedMotion)) play(next.knob, 1, next.knob.start);
  };

  /** Everything that moves by itself stops. */
  const halt = () => {
    stop();
    setTouring(false);
  };

  // "try it" in the paper below: that idea, up here
  const showLinked = useRef(() => {});
  showLinked.current = () => {
    const next = linked();
    if (!next) return setWanted((was) => was || toWords());
    show(next);
    hero.current!.scrollIntoView();
    // (without the # the same link works a second time)
    history.replaceState(null, '', location.pathname);
  };
  useEffect(() => {
    const go = () => showLinked.current();
    addEventListener('hashchange', go);
    return () => removeEventListener('hashchange', go);
  }, []);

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

  const { knob } = view;
  const places = petals.map((_, i): Place => (open ? view.place(i, now, picked) : { m: diag(1), t: [0, 0] }));
  const solid = places[0]!.depth !== undefined;
  /** It's in 3D and moving, so it's on one canvas now (Turning.tsx) and this page isn't rendered for every step. */
  const turning = solid && moving && drawn;
  useEffect(() => {
    if (!turning) return;
    const reads = hero.current!.querySelector('output')!.firstChild!;
    const slider = hero.current!.querySelector<HTMLInputElement>('.garden__knob input')!;
    const cells = hero.current!.querySelectorAll('.garden__cells span');
    const write = (n: Numbers) => {
      reads.nodeValue = reading(knob, n.x);
      slider.value = String(n.x);
      view.read(n, 0).matrix?.flat().forEach((entry, i) => (cells[i]!.firstChild!.nodeValue = cell(entry)));
    };
    let steps = 0;
    let last = now;
    const leave = watch((n) => {
      last = n;
      if (steps++ % READ_EVERY === 0) write(n);
    });
    return () => {
      leave();
      // (what React believes is there has to be there. Another idea has already written its own.)
      if (stage.current?.dataset.view === view.id) write(last);
    };
  }, [turning]);
  const hopping = view.id === 'markov';

  // nobody's watching once they've scrolled down to the boxes. A flower that was turning goes on when they're back.
  const wasTurning = useRef(false);
  useEffect(() => {
    if (inView) {
      if (wasTurning.current) play(knob);
      wasTurning.current = false;
    } else {
      wasTurning.current = open && playing && !!knob.round;
      halt();
    }
  }, [inView]);

  /** The next project, by the bee's own odds (views.ts). */
  const visitNext = () => setPicked((i) => hopFrom(i, Math.random()));
  useEffect(() => {
    if (!guided || !playing || hopping) return;
    const t = setInterval(visitNext, VISIT_MS);
    return () => clearInterval(t);
  }, [guided, playing, hopping]);

  // ---------- secrets (secrets.ts) ----------

  const still = !playing && !touring;
  useEffect(() => {
    const id = secretIn(view.id, now, still);
    if (!id) return;
    const t = setTimeout(() => find(id), SETTLE);
    return () => clearTimeout(t);
  }, [view, now, still]);

  const theme = useTheme();
  const themes = useRef([theme]);
  useEffect(() => {
    if (themes.current.at(-1) !== theme) themes.current.push(theme);
    if (themes.current.length > 2) find('inverse');
  }, [theme]);

  const rain = () => {
    setRaining(true);
    find('projection');
  };
  const goRound = () => {
    if (dragged.current) return;
    if (!reducedMotion) stage.current!.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 1500, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' });
    find('origin');
  };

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
    // the petals are buttons again, right where they were seen
    if (turning) flushSync(stop);
    drag.current = { id: e.pointerId, at: under(e), px: [e.clientX, e.clientY], grip, time: e.timeStamp, speed: 0, moved: false, turning: turning && playing };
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
    if (!d.moved) {
      if (!d.turning) return;
      // the press began on the canvas, so the browser doesn't know which petal the tap is on
      if (e.type === 'pointerup') document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.garden__petal, .garden__tap')?.click();
      tapped.current = performance.now();
      return play(knob);
    }
    dragged.current = true;
    setTimeout(() => (dragged.current = false));
    if (d.grip < 0 && !reducedMotion && e.timeStamp - d.time < 80 && Math.abs(d.speed) > 30) flick(knob, d.speed);
  };

  // ---------- what's shown ----------

  const { project, bed } = petals[picked]!;
  const { name, matrix, note } = view.read(now, picked);

  return (
    <>
      <Seeds />
      <main className="garden">
        <div ref={hero} className="garden__hero">
          <header className="garden__top">
            <a className="garden__back" href="/#projects">
              ← Ali's site
            </a>
            <div className="garden__sky">
              <button type="button" aria-label="A cloud" onClick={rain}>
                <CrayonDoodle name="cloud" decorative seed={5} delay={700} tempo={1.8} color="var(--crayon-blue)" />
              </button>
              <button
                type="button"
                aria-label="The rainbow"
                onClick={() => {
                  setSwaps((n) => n + 1);
                  find('permutation');
                }}
              >
                <CrayonDoodle name="rainbow" decorative seed={8} delay={1100} tempo={1.8} />
              </button>
              {/* the first cloud again, times a matrix (garden.css) */}
              <button type="button" aria-label="A small cloud" onClick={rain}>
                <CrayonDoodle name="cloud" decorative seed={5} delay={1900} tempo={1.8} color="var(--crayon-blue)" />
              </button>
            </div>
            <ThemeButton className="garden__theme" />
          </header>
          <h1 className="garden__title">
            <button
              type="button"
              className={`garden__lean ${leaning ? 'is-leaning' : ''}`}
              onClick={() => {
                setLeaning(!leaning);
                find('shear');
              }}
            >
              <span className="sr-only">The project garden</span>
              <CrayonText text={small ? 'The project garden' : 'The project\ngarden'} align="left" decorative tempo={3} capHeight={small ? 27 : 36} color="var(--crayon-green)" />
            </button>
          </h1>

          <nav className="garden__ideas" aria-label="Linear algebra ideas">
            <ul ref={tabs}>
              <li>
                <button type="button" className="garden__tour" aria-pressed={touring} title="Show me all of them" onClick={() => (touring ? halt() : show(views[0]!, true))}>
                  tour
                </button>
              </li>
              {views.map((v) => (
                <li key={v.id}>
                  <button type="button" aria-pressed={v === view} aria-label={v.idea} title={v.idea} onClick={() => show(v)}>
                    {/* (after the flower has come up: that goes first) */}
                    {open && <Plant id={v.id} />}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="garden__frame">
            <div
              ref={stage}
              data-view={view.id}
              style={{ '--petal-shape': PETAL_SHAPE, '--petal-touch': PETAL_TOUCH_SHAPE } as CSSProperties}
              className={['garden__stage', live && 'is-live', open && 'is-open', view.shape === 'star' && 'is-stars', view.spin && 'is-loose', solid && 'is-solid', turning && 'is-moving'].filter(Boolean).join(' ')}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
              // (if the browser does find the petal, that tap has been dealt with)
              onClickCapture={(e) => e.nativeEvent.isTrusted && performance.now() - tapped.current < 500 && e.stopPropagation()}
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
                      if (dragged.current) return;
                      setPicked(i);
                      setGuided(false);
                    }}
                    style={
                      {
                        translate: shift(t),
                        transform: css(m),
                        // (the stem is at 100: petals at the back go behind it)
                        zIndex: depth === undefined ? undefined : Math.round(100 + depth * 50),
                        '--i': i,
                        '--petal-colour': mixed(swapped(p.bed.mix, swaps)),
                      } as CSSProperties
                    }
                  >
                    <CrayonDrawing className="garden__leaf" plan={PETAL} seed={PETAL_SEED} label="" decorative color={mixed(swapped(p.bed.mix, swaps))} onDone={i ? undefined : whenDrawn} />
                    {view.shape === 'star' && <CrayonDrawing className="garden__star" plan={STAR} seed={PETAL_SEED} label="" decorative delay={i * 60} color={mixed(swapped(p.bed.mix, swaps))} />}
                  </button>
                );
              })}
              {solid && <Turning on={turning} view={view} picked={picked} look={`${theme} ${swaps}`} now={now} watch={watch} />}
              <div className="garden__labels" aria-hidden="true">
                <Labels view={view} places={places} picked={picked} hovered={hovered} />
              </div>
              {SEEDED.includes(view.id) && <button type="button" className="garden__origin" aria-label="The middle of the flower" onClick={goRound} />}
              {open && view.id === 'matrix' && now.x === 1 && isCat(now.free) && <Cat />}
              {open && (
                <Bee
                  view={view.id}
                  perch={beeOn(view, now, picked, places[picked]!)}
                  perchAt={(n) => beeOn(view, n, picked, view.place(picked, n, picked))}
                  watch={watch}
                  turning={turning}
                  carried={live && !hopping}
                  hopping={hopping}
                  first={hopping && now.x === 0}
                  onTap={() => {
                    if (dragged.current) return;
                    setTouring(false);
                    if (hopping) set(knob, ({ x }) => ({ x: x === knob.max ? 0 : x + 1 }));
                    else visitNext();
                  }}
                  onLoop={() => find('loop')}
                />
              )}
              {open &&
                view.grips?.(now).map((at, i) => (
                  <span key={`${view.id}${i}`} className="garden__grip" data-grip={i} style={{ transform: `${move(at)} translate(-50%, -50%)` }} />
                ))}
            </div>
          </div>

          <section className="garden__about" aria-label={view.idea}>
            <h2>
              <a href={`#about-${view.id}`} title="What is this?">
                {view.idea}
              </a>
            </h2>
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
              <div className="garden__tries">
                {tries.map(({ name, free }) => (
                  <button key={name} type="button" aria-label={name} title={name} onClick={() => (setTouring(false), openAt(knob, free, reducedMotion))}>
                    <Square free={free} />
                  </button>
                ))}
              </div>
            )}
            {/* (what the drawing shows, for anyone who can't see it) */}
            <p className="garden__note sr-only" aria-live={playing ? 'off' : 'polite'}>
              {note}
            </p>
          </section>

          <div className="garden__knob">
            <output htmlFor="garden-knob">
              {reading(knob, now.x)}
            </output>
            <input
              id="garden-knob"
              type="range"
              aria-label={knob.label}
              aria-orientation="vertical"
              title={knob.label}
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
            <button
              type="button"
              className="garden__play"
              aria-label={playing ? 'Pause' : 'Play'}
              onClick={() => {
                if (playing) return halt();
                setTouring(false);
                setGuided(true);
                play(knob);
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d={playing ? 'M6 4 L6.4 16 M13.6 4 L14 16' : 'M6 3.5 L16.5 10 L6.4 16.8 Z'} />
              </svg>
            </button>
          </div>

          <a
            className="garden__picked"
            href={`#box-${project.id}`}
            style={{ '--petal-colour': mixed(swapped(bed.mix, swaps)) } as CSSProperties}
            // (or it could change under the mouse)
            onPointerEnter={() => setGuided(false)}
            onFocus={() => setGuided(false)}
          >
            {project.name} <span aria-hidden="true">↓</span>
          </a>
        </div>

        <div className="garden__heading">
          <h2 className="garden__title">
            <span className="sr-only">Every project up close</span>
            <CrayonText text="Up close" decorative tempo={2.6} capHeight={narrow ? 30 : 42} color="var(--crayon-orange)" />
          </h2>
          <p className="garden__order" role="group" aria-label="In what order?">
            <button type="button" aria-pressed={!byVisits} onClick={() => setByVisits(false)}>
              my order
            </button>
            <button type="button" aria-pressed={byVisits} onClick={() => setByVisits(true)}>
              the bee’s
            </button>
          </p>
        </div>
        <ProjectGrid projects={byVisits ? favourites : projects} />

        <h2 className="garden__title garden__title--small">
          <span className="sr-only">The secret matrix</span>
          <CrayonText text="The secret matrix" decorative tempo={2.6} capHeight={narrow ? 28 : 42} color="var(--crayon-purple)" />
        </h2>
        <SecretMatrix />

        {/* everything there is to read: the paper, at the very end */}
        <div ref={words} className="garden__words">
          {(nearWords || wanted) && (
            <Suspense>
              <Paper inGarden />
            </Suspense>
          )}
        </div>
      </main>
      <Footer />
      <Found />
      {raining && <Shower onDone={() => setRaining(false)} />}
    </>
  );
}
