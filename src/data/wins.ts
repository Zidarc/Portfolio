/** Hackathon wins, newest first. `project` is the id of the box in data/projects.ts that it links to. */
export interface Win {
  place: string;
  event: string;
  when: string;
  project: string;
  /** Crayon colour token name, e.g. 'blue' → var(--crayon-blue). */
  colour: string;
}

export const wins: Win[] = [
  {
    place: 'Winner',
    event: 'Buildathon 02 (Designers), Road to DevFest Karachi',
    when: 'Nov 2026',
    project: 'tankernow',
    colour: 'blue',
  },
  {
    place: 'Winner',
    event: "Coders Cup '26: Game Dev",
    when: 'Nov 2026',
    project: 'tiny-fast',
    colour: 'green',
  },
  {
    place: 'Runner-up',
    event: 'NASA Space Apps Challenge, Karachi',
    when: 'Oct 2026',
    project: 'coastlens',
    colour: 'purple',
  },
];
