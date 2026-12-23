import { memo } from 'react';
import type { Project } from '../data/projects.ts';
import { ProjectCard } from './ProjectCard.tsx';
import './ProjectGrid.css';

// memo: moving a slider in the garden re-renders the page around it, sixteen boxes included
export const ProjectGrid = memo(function ProjectGrid({ projects }: { projects: Project[] }) {
  return (
    <ul className="projects__grid">
      {projects.map((project) => (
        <li key={project.id}>
          <ProjectCard project={project} />
        </li>
      ))}
    </ul>
  );
});
