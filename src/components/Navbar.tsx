import { useEffect, useRef, useState } from 'react';
import { CrayonDoodle } from '../crayon/CrayonDoodle.tsx';
import { CrayonText } from '../crayon/CrayonText.tsx';
import { useActiveSection } from '../hooks/useActiveSection.ts';
import { ThemeButton } from './ThemeButton.tsx';
import './Navbar.css';

const LINKS = [
  { id: 'home', label: 'Home', colour: 'red' },
  { id: 'about', label: 'About', colour: 'blue' },
  { id: 'roles', label: 'Roles', colour: 'red' },
  { id: 'wins', label: 'Wins', colour: 'orange' },
  { id: 'skills', label: 'Skills', colour: 'green' },
  { id: 'projects', label: 'Garden', colour: 'orange' },
  { id: 'contact', label: 'Contact', colour: 'purple' },
] as const;

type LinkId = (typeof LINKS)[number]['id'];
const IDS = LINKS.map((l) => l.id);
/** All the projects are in the garden, a page of its own. (Its arrow still shows at the favourites on this page.) */
const hrefOf = (id: LinkId) => (id === 'projects' ? '/garden' : `#${id}`);

/** `sectionsReady`: the sections under the hero are in the page (they render just after the first paint). */
export function Navbar({ sectionsReady = true }: { sectionsReady?: boolean }) {
  const active = useActiveSection(IDS, sectionsReady) as LinkId;
  const [hovered, setHovered] = useState<LinkId | null>(null);
  /** Bumping an id's counter remounts its arrow, so every reveal is a freshly drawn one. */
  const [drawCount, setDrawCount] = useState<Partial<Record<LinkId, number>>>({});
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuOpenCount, setMenuOpenCount] = useState(0);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const redraw = (id: LinkId) => setDrawCount((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }));

  useEffect(() => redraw(active), [active]);

  // "scrolled" = the top 12px of the page are out of view. Watched with an observer rather than a scroll
  // listener: reading scrollY on every scroll event made the browser finish its layout mid-scroll.
  useEffect(() => {
    const marker = document.createElement('div');
    marker.setAttribute('aria-hidden', 'true');
    marker.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:13px;pointer-events:none;visibility:hidden';
    document.body.append(marker);
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry?.isIntersecting));
    observer.observe(marker);
    return () => {
      observer.disconnect();
      marker.remove();
    };
  }, []);

  // mobile sheet: lock page scroll, close on Escape, move focus in and back out
  useEffect(() => {
    if (!menuOpen) return;
    const toggle = toggleRef.current;
    document.body.style.overflow = 'hidden';
    sheetRef.current?.querySelector('a')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      toggle?.focus();
    };
  }, [menuOpen]);

  const openMenu = () => {
    setMenuOpenCount((n) => n + 1);
    setMenuOpen(true);
  };

  const showArrow = (id: LinkId) => hovered === id || active === id;
  const hoverProps = (id: LinkId) => ({
    onMouseEnter: () => {
      setHovered(id);
      if (id !== hovered) redraw(id);
    },
    onMouseLeave: () => setHovered(null),
    onFocus: () => {
      setHovered(id);
      if (id !== hovered) redraw(id);
    },
    onBlur: () => setHovered(null),
  });

  return (
    <>
      <header className={`nav ${scrolled ? 'nav--scrolled' : ''}`}>
        <div className="nav__inner">
          <a href="#home" className="nav__logo">
            <span className="sr-only">Ali Hussain, back to top</span>
            <CrayonText text="AH" instant decorative capHeight={24} weight={0.13} color="var(--crayon-red)" />
          </a>

          <nav aria-label="Main">
            <ul className="nav__list">
              {LINKS.map(({ id, label, colour }) => (
                <li key={id}>
                  <a
                    href={hrefOf(id)}
                    className="nav__link"
                    aria-current={active === id ? 'location' : undefined}
                    {...hoverProps(id)}
                  >
                    <span className={`nav__arrow ${showArrow(id) ? 'is-shown' : ''}`}>
                      {drawCount[id] !== undefined && (
                        <CrayonDoodle
                          key={drawCount[id]}
                          name="arrow"
                          tempo={2.2}
                          decorative
                          color={`var(--crayon-${colour})`}
                        />
                      )}
                    </span>
                    <span className="sr-only">{label}</span>
                    <CrayonText
                      text={label}
                      instant
                      decorative
                      capHeight={18}
                      weight={0.12}
                      color={active === id ? `var(--crayon-${colour})` : 'var(--crayon-graphite)'}
                    />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="nav__tools">
            {/* its own page, not a section: so a button beside the tools, not one of the links */}
            <a className="nav__sketchpad" href="/draw" title="An endless sheet to draw and type on, with an AI that answers about Ali">
              <span aria-hidden="true">✨</span> Sketchpad
            </a>
            <ThemeButton className="nav__theme" />
            <button
              ref={toggleRef}
              type="button"
              className="nav__toggle"
              aria-expanded={menuOpen}
              aria-controls="nav-sheet"
              onClick={openMenu}
            >
              <span className="sr-only">Open menu</span>
              <CrayonDoodle name="menu" instant decorative weight={0.15} color="var(--crayon-graphite)" />
            </button>
          </div>
        </div>

        <div className="nav__underline" aria-hidden="true">
          {scrolled && <CrayonDoodle name="underline" weight={0.035} tempo={1.4} decorative color="var(--crayon-graphite)" />}
        </div>
      </header>

      {menuOpen && (
        <div
          ref={sheetRef}
          id="nav-sheet"
          className="nav-sheet"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          key={menuOpenCount}
        >
          <button type="button" className="nav-sheet__close" onClick={() => setMenuOpen(false)}>
            <span className="sr-only">Close menu</span>
            <CrayonDoodle name="cross" tempo={2} decorative color="var(--crayon-graphite)" />
          </button>
          <ul className="nav-sheet__list">
            {LINKS.map(({ id, label, colour }, i) => (
              <li key={id}>
                <a href={hrefOf(id)} className="nav-sheet__link" onClick={() => setMenuOpen(false)}>
                  <span className="nav-sheet__arrow">
                    <CrayonDoodle name="arrow" tempo={2} delay={150 + i * 260} decorative color={`var(--crayon-${colour})`} />
                  </span>
                  <span className="sr-only">{label}</span>
                  <CrayonText
                    text={label}
                    instant
                    decorative
                    capHeight={30}
                    weight={0.11}
                    color={active === id ? `var(--crayon-${colour})` : 'var(--crayon-graphite)'}
                  />
                </a>
              </li>
            ))}
            <li>
              <a href="/draw" className="nav-sheet__link nav-sheet__link--page">
                <span className="nav-sheet__arrow">
                  <CrayonDoodle name="arrow" tempo={2} delay={150 + LINKS.length * 260} decorative color="var(--crayon-purple)" />
                </span>
                <span className="sr-only">Sketchpad</span>
                <CrayonText text="Sketchpad" instant decorative capHeight={30} weight={0.11} color="var(--crayon-purple)" />
              </a>
            </li>
          </ul>
        </div>
      )}
    </>
  );
}
