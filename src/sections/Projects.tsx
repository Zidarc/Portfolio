import { useEffect } from 'react';
import { MarginDoodles } from '../components/MarginDoodles.tsx';
import { SectionHeading } from '../components/SectionHeading.tsx';
import { featured, projects } from '../data/projects.ts';
import { ProjectGrid } from '../projects/ProjectGrid.tsx';
import { startWarmup } from '../projects/warmup.ts';

/** If the visitor scrolls away before the landing drawing finishes, start warming up anyway. */
const WARMUP_FALLBACK_MS = 8000;
import './Projects.css';

export function Projects() {
  useEffect(() => {
    const t = setTimeout(startWarmup, WARMUP_FALLBACK_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <section id="projects" className="section projects" aria-labelledby="projects-heading">
      <MarginDoodles set="projects" />
      <SectionHeading id="projects-heading" text="Projects" color="var(--crayon-orange)" />
      <p className="projects__intro">
        My favourites, one box each, and every box is decorated to match. Hover over one (or scroll it to the middle on
        your phone) to wake it up.
      </p>
      <ProjectGrid projects={featured} />
      <p className="projects__more">
        <a href="/garden">🌼 see all {projects.length} in the project garden →</a>
      </p>
    </section>
  );
}
