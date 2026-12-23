import type { CSSProperties } from 'react';
import { CrayonShape } from '../crayon/CrayonShape.tsx';
import { MarginDoodles } from '../components/MarginDoodles.tsx';
import { SectionHeading } from '../components/SectionHeading.tsx';
import { featured, projects } from '../data/projects.ts';
import { wins } from '../data/wins.ts';
// the cards share the role cards' look
import './Hats.css';
import './Wins.css';

const nameOf = (id: string) => projects.find((p) => p.id === id)?.name ?? id;

export function Wins() {
  return (
    <section id="wins" className="section wins" aria-labelledby="wins-heading">
      <MarginDoodles set="wins" />
      <SectionHeading id="wins-heading" text="Hackathon wins" color="var(--crayon-orange)" />
      <p className="wins__intro">What my teams took home. Each project has its own box.</p>

      <ul className="hats__grid">
        {wins.map((win, i) => {
          const style = {
            '--card-colour': `var(--crayon-${win.colour})`,
            '--card-ink': `var(--ink-${win.colour})`,
          } as CSSProperties;
          return (
            <li key={win.event} className="hat-card" style={style}>
              <CrayonShape shape="box" delay={i * 200} tempo={1.6} color={`var(--crayon-${win.colour})`} />
              <span className="hat-card__dates">{win.when}</span>
              <h3 className="hat-card__title">🏆 {win.place}</h3>
              <span className="hat-card__org">{win.event}</span>
              <a className="wins__project" href={`${featured.some((p) => p.id === win.project) ? '' : '/garden'}#box-${win.project}`}>
                {nameOf(win.project)} ↓
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
