/**
 * Every project box on the site is generated from this list.
 * `theme` picks which themed interior the box renders (src/projects/themes/<theme>/).
 */
export type ProjectTheme =
  | 'stranger-things'
  | 'galaxy'
  | 'stocks'
  | 'crypto'
  | 'maps'
  | 'paint'
  | 'mun'
  | 'mission-control'
  | 'pixel'
  | 'vision'
  | 'dashboard'
  | 'mystery'
  | 'coast'
  | 'tanker'
  | 'tiny-campus'
  | 'neighbour';

/** Which flower in the garden (/garden) the project is a petal of. */
export type Bed = 'maps' | 'pictures' | 'people' | 'games' | 'markets' | 'secret';

export interface Project {
  id: string;
  name: string;
  tagline: string;
  description: string;
  stack: string[];
  /** Missing while the repo doesn't exist yet. */
  repo?: string;
  live?: string;
  /** A screenshot of the live site (made by scripts/project-shots.mjs), taped under the AI's answers about it. */
  shot?: string;
  /** Rubber stamp on the box for unfinished work, e.g. "in development". */
  stamp?: string;
  theme: ProjectTheme;
  bed: Bed;
}

export const projects: Project[] = [
  {
    id: 'mystery',
    name: 'Project ???',
    tagline: "Shh, it's a secret",
    description: "Something new is cooking. No hints yet, but you'll see it here first.",
    stack: [],
    stamp: 'in development',
    theme: 'mystery',
    bed: 'secret',
  },
  {
    id: 'tiny-fast',
    name: 'Tiny Fast',
    tagline: "Coders Cup '26 Game Dev winner: our campus, shrunk to a tiny world",
    description:
      "A 2.5D isometric mobile game, built with team Tafreeh, that won the Coders Cup '26 game dev competition (theme: Tiny World). Our real FAST Karachi campus floats in the sky as a tiny base: mine gold and elixir, upgrade the real buildings, then survive 90 seconds of skeletons in the arena to earn diamonds and forge better weapons.",
    stack: ['Unity 6', 'C#', 'URP', 'NavMesh', 'Blender'],
    repo: 'https://github.com/AbdulRahmanAzam/Tiny-Fast-Game',
    theme: 'tiny-campus',
    bed: 'games',
  },
  {
    id: 'humsaya',
    name: 'Humsaya',
    tagline: 'DevFest Pakistan 2026 Buildathon: ask in Urdu, by voice, before the NADRA queue',
    description:
      "An AI agent, built with a team of four for the DevFest Pakistan 2026 'Agents of Change' buildathon. Ask in Urdu by voice and it works out your government task (CNIC, B-form, passport), builds a checklist with the exact papers and fee, checks photos of your documents and finds the nearest offices open now. A second agent fact-checks every reply against a hand-checked knowledge base.",
    stack: ['Gemini', 'Vertex AI', 'Python', 'FastAPI', 'Firestore', 'React', 'TypeScript', 'Tailwind', 'Cloud Run'],
    repo: 'https://github.com/Zidarc/Humsaya',
    live: 'https://humsaya.onrender.com',
    shot: '/projects/humsaya.jpg',
    theme: 'neighbour',
    bed: 'people',
  },
  {
    id: 'ishara',
    name: 'Ishara',
    tagline: 'Fine-tuning vision models to help visually impaired students',
    description:
      'Fine-tuning compact object-detection (YOLO) and depth-estimation models so a phone camera can warn visually impaired students about obstacles around campus, then optimising them with OpenVINO to run fast on-device.',
    stack: ['Python', 'YOLO', 'Fine-tuning', 'Monocular depth', 'OpenVINO', 'Streamlit'],
    repo: 'https://github.com/Zidarc/Ishara',
    stamp: 'in development',
    theme: 'vision',
    bed: 'pictures',
  },
  {
    id: 'tankernow',
    name: 'TankerNow',
    tagline: 'Winner of Buildathon 02 (Road to DevFest Karachi 2026): water tankers, tracked live',
    description:
      'A mobile app, designed and built in one day by a team of six, that won a Google Design Sprint buildathon. Karachi property managers book water tankers by phone every day; TankerNow books them automatically, tracks each one from hydrant to building, warns the manager first when one is late and sends residents a status link.',
    stack: ['Google Design Sprint', 'FigJam', 'React', 'TypeScript', 'Tailwind', 'Vite'],
    repo: 'https://github.com/Zidarc/tankernow',
    live: 'https://tankernow.vercel.app',
    shot: '/projects/tankernow.jpg',
    theme: 'tanker',
    bed: 'maps',
  },
  {
    id: 'coastlens',
    name: 'CoastLens',
    tagline: "NASA Space Apps 2026 runner-up: Karachi's mangroves seen by radar",
    description:
      "A web map, placed local runner-up at Space Apps, that watches Karachi's mangroves through NISAR's radar, which sees through monsoon cloud. A year of passes flagged eight patches (63 of 18,000 hectares) where the forest's echo faded, so field teams know where to look first.",
    stack: ['Python', 'NISAR radar', 'Google Earth Engine', 'JavaScript', 'Leaflet', 'Vite', 'GSAP'],
    repo: 'https://github.com/AhmedMustafa-0817/CoastLens_NasaSpaceAppChallenge',
    live: 'https://coast-lens-nasa-space-app-challenge.vercel.app',
    shot: '/projects/coastlens.jpg',
    theme: 'coast',
    bed: 'maps',
  },
  {
    id: 'recursion-hell',
    name: 'Recursion Hell',
    tagline: "Real-time team puzzle game for DevDay '26",
    description:
      'A real-time, team-based puzzle game with auth, game logic and a live leaderboard. Teams race through puzzles that keep folding back into themselves.',
    stack: ['React', 'Vite', 'Tailwind', 'TypeScript', 'Express', 'SQLite', 'Supabase', 'JWT'],
    repo: 'https://github.com/Zidarc/Cyber-Loop',
    live: 'https://recursion-hell.vercel.app',
    shot: '/projects/recursion-hell.jpg',
    theme: 'stranger-things',
    bed: 'games',
  },
  {
    id: 'gcc',
    name: 'GitHub Campus Club',
    tagline: 'Website + community arcade for GCC at FAST NUCES',
    description:
      'The club site with learning paths, events, team directory, an arcade of mini-games (Commit Snake, Bug Bash) and a simulated Git terminal puzzle.',
    stack: ['Next.js', 'React', 'JavaScript'],
    repo: 'https://github.com/GCC-FAST-NUCES-Karachi/GCC',
    live: 'https://www.gccfast.tech/',
    shot: '/projects/gcc.jpg',
    theme: 'galaxy',
    bed: 'people',
  },
  {
    id: 'grand-debate',
    name: "The Grand Debate '26",
    tagline: 'MUN website + registration portal',
    description:
      'Event site and delegate portal for The Literary Club: registrations, receipt upload with OCR checks, status lookup, email notifications and an organiser dashboard for committee allocation.',
    stack: ['Next.js', 'React', 'TypeScript', 'Tailwind', 'MongoDB', 'Nodemailer', 'Tesseract OCR'],
    repo: 'https://github.com/mukhtar-x/GrandDebatePortal',
    live: 'https://www.tgd26.com/',
    shot: '/projects/grand-debate.jpg',
    theme: 'mun',
    bed: 'people',
  },
  {
    id: 'bmp-editor',
    name: 'BMP Image Editor',
    tagline: 'A bitmap editor written in C',
    description:
      'Loads, edits and saves 24-bit BMPs with a dozen hand-written filters (blur, sepia, emboss, pixelate, vignette…) behind a Raylib GUI and a CLI.',
    stack: ['C', 'Raylib', 'RayGui'],
    repo: 'https://github.com/Zidarc/BitMap_Image_Editor',
    theme: 'paint',
    bed: 'pictures',
  },
  {
    id: 'pixel-town',
    name: 'Pixel Town',
    tagline: 'A little pixel-game town',
    description: 'Something pixelated is on its way. The code lands on GitHub soon.',
    stack: [],
    stamp: 'on GitHub soon',
    theme: 'pixel',
    bed: 'games',
  },
  {
    id: 'synergy',
    name: 'Synergy',
    tagline: 'Stock-trading module for the Synergy competition',
    description:
      'Teams traded stocks in real time while an admin panel moved the market live. Serverless functions recalculated every holding and the leaderboard on each tick.',
    stack: ['JavaScript', 'Netlify Functions', 'Supabase', 'Postgres'],
    repo: 'https://github.com/Zidarc/SynergyIBA',
    live: 'https://synergy-iba.netlify.app/',
    theme: 'stocks',
    bed: 'markets',
  },
  {
    id: 'negotium',
    name: 'Negotium',
    tagline: 'Crypto-trading module for the Negotium competition at Cedar',
    description:
      'A real-time crypto-coin trading simulator for Negotium at Cedar College: 100+ traders buying and selling at once, with precise buy/sell controls and tuned MongoDB Atlas queries.',
    stack: ['React', 'Node.js', 'Express', 'MongoDB Atlas'],
    repo: 'https://github.com/Zidarc/Negotioum-ccx',
    theme: 'crypto',
    bed: 'markets',
  },
  {
    id: 'astralis-7',
    name: 'Astralis-7',
    tagline: 'NASA Space Apps 2023: a habitable exoplanet',
    description:
      'An interactive site for a fictional tidally-locked exoplanet, with 3D renders and an essay on how life could adapt to it.',
    stack: ['HTML', 'CSS', 'JavaScript', 'Spline'],
    repo: 'https://github.com/ismailsilat7/NasaSpaceApps',
    live: 'https://ismailsilat7.github.io/NasaSpaceApps/',
    shot: '/projects/astralis-7.jpg',
    theme: 'mission-control',
    bed: 'maps',
  },
  {
    id: 'geocode',
    name: 'GeoCode',
    tagline: 'Interactive geospatial mapping workshop',
    description:
      'Leaflet maps with multi-provider geocoding, distance/area measuring and pre-loaded datasets of schools and universities across Karachi.',
    stack: ['JavaScript', 'Leaflet', 'QGIS', 'GeoJSON'],
    repo: 'https://github.com/Zidarc/GEOCODE',
    live: 'https://zidarc.github.io/GEOCODE/',
    shot: '/projects/geocode.jpg',
    theme: 'maps',
    bed: 'maps',
  },
  {
    id: 'data-dash',
    name: 'Data-Dash',
    tagline: 'Power BI dashboards from messy multi-source data',
    description:
      'Cleaned and merged several Excel datasets, then built 5+ interactive Power BI dashboards comparing sales, music-genre performance and regional metrics, and presented the findings to 50+ people.',
    stack: ['Power BI', 'Excel'],
    repo: 'https://github.com/Zidarc/Data-Dash',
    theme: 'dashboard',
    bed: 'markets',
  },
];

/** The boxes on the landing page; the rest are in the garden. */
export const featured = projects.slice(0, 4);
