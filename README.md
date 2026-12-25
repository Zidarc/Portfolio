# Ali Hussain · Portfolio

A portfolio drawn in crayon. Every heading, doodle and outline on the page is drawn stroke by stroke as you
scroll to it, the whole site is paper you can scribble on, and a sketchpad lets you ask an AI about me by
writing questions on the sheet.

**Live:** https://alihussain.codes · **Project garden:** [/garden](https://alihussain.codes/garden) · **Paper:** [/paper](https://alihussain.codes/paper) · **Sketchpad:** [/draw](https://alihussain.codes/draw) · **Blog:** [/blog](https://alihussain.codes/blog)

Built with React 19, TypeScript and Vite. There's no UI library, no canvas library and no animation library:
the crayon is a small engine written from scratch that works out, pixel by pixel, where the wax goes.

---

## What's on the site

### The landing page
About, Roles, Hackathon wins, Skills, Projects and Contact, each written in crayon handwriting the moment it scrolls into view.

- **Project boxes:** four featured projects here, the rest in the garden. Each one gets its own small animated
  scene (a galaxy, a stock ticker, a pixel room…). A scene only moves while you're looking at it.
- **Scribble mode:** press "scribble" and draw right over the page, with nine crayons, four sizes and an
  eraser.
- **Day and night:** paper and crayon by day, blackboard and chalk by night. The switch wipes across the
  page from where you clicked, and moving between pages turns the sheet.
- **Billo:** the black pixel cat from my [GitHub profile](https://github.com/Zidarc). The hero shows her
  live mood, and visitors feed her through GitHub issues. She also hides somewhere on this site.
- **Contact form:** messages go to my inbox through the Gmail API.

### The project garden (`/garden`)
Every project is a petal, and linear algebra does the planting. The first screen is the flower and its bee: the flower
turns in 3D, and the bee visits the projects. Pick an idea by its picture and the same 16 petals rearrange. Each idea
plays by itself, has a slider (a ladybird on a stem), and moves under a finger: spin the flower, pull an arrow, stretch a
ripple. A tour goes through all of them. The matrices shown are the ones that place the petals on the page.

**The garden behind it** is a whole meadow in 3D: tulips, daisies, poppies, lupins, sunflowers, mushrooms, bushes and four
kinds of tree, all made from the same one petal, and a tree is three matrices multiplied with each other again and again.
Whatever an idea does to the flower, it does to the garden: a matrix bends the ground (determinant 0 puts every tree on one
line), a basis plants it in rows, the wind bends it, the sunflower winds it into a spiral, and a quadratic form digs a pond.

**The words** are all at the end of the page: a small paper that goes through everything above it, from the crayon's wax to
the bee's wings, and gives the matrix behind each thing. The garden's own code draws its figures. It's also a page of its
own (`/paper`) and a [PDF](public/a-garden-planted-with-matrices.pdf).

**The secrets:** the garden and the paper hide 16, each a piece of linear algebra (a cat map with Billo in it, a matrix that
behaves like *i*, a petal storm that ends in a projection…). The ones you've found are the 1s on the diagonal of a 16 × 16
matrix, so its determinant stays 0 until you have them all.

| Idea | What it does |
|---|---|
| rotation matrices | one petal is drawn, the rest are rotations of it |
| rotation in 3D | the petals stand up in space: a 3 × 3 rotation, then a projection onto the screen |
| determinants | type or drag any 2 × 2 matrix, and the whole garden goes through it |
| linear combinations | every petal's colour is a mix of three crayons, and one matrix turns all of them into chalk at night |
| basis and coordinates | flower beds on a grid you can lean |
| Gram–Schmidt | the leaning beds straighten to right angles |
| eigenvectors | wind turns every petal except those on two lines |
| complex eigenvalues | one matrix, applied again and again, grows a sunflower |
| Markov chains | a bee in 3D flies between projects that share tools, and the flower settles into a steady state |
| angle and orthogonality | projects become stars, joined when their tools are alike |
| Fourier series | the flower's outline, built from waves |
| quadratic forms | petals on a pond, where the ripples are ellipses |

### The sketchpad (`/draw`)
An endless sheet of paper: pan, zoom, draw, and type with **Aa type**. Press **✨ ask** and an AI reads the
sheet, answers questions about me in crayon handwriting next to each question, and draws an arrow to the
answer if there's no room nearby. An empty sheet offers a few questions to start with, a crayon doodles
while it reads, follow-ups ("what about the other one?") make sense, and an answer about a project or post
has a link under it. **Save image** downloads the whole sheet as a PNG.

### The blog (`/blog`)
Posts are Markdown files in `content/blog/`, turned into pages at build time. The AI reads them too.

---

## How the crayon works

`src/crayon/` turns text and shapes into crayon strokes:

- **Handwriting:** a single-line Hershey font, wobbled per letter, so no two letters come out quite alike.
  Each letter is written in stroke order, every stroke timed by its length with a little human unevenness.
- **Wax:** the paper has bumps, and the crayon only marks the ones it presses hard enough to reach. Working that
  out for every pixel along a stroke gives the ragged edges, the specks of bare paper and the streaks a worn tip
  leaves. On the blackboard the same marks read as chalk.
- **Doodles and shapes:** arrows, hearts and boxes are hand-tuned paths, drawn with the same engine.
- **Smoothness:**
  - The wax is worked out once per drawing, in a Web Worker, as a list of dabs in the order the hand leaves them.
    Drawing is then only copying pixels onto a `<canvas>`, and a finished drawing costs nothing to scroll past.
  - A drawing is worked out when it comes near the screen, not before.
  - Switching day and night recolours what you can see at once, and the rest in idle moments.
  - Project scenes far off screen aren't rendered.
  - The garden's flower is 16 buttons at rest, and one canvas with the same matrices while it moves. React sits that out.
  - The meadow behind the flower is drawn by the graphics card (WebGL 2): the shaders do all the multiplying. It loads after
    the flower, gets coarser on a slow device, stops when it's out of sight, and without WebGL the page works without it.
  - The garden's slider follows the finger directly, and the flower comes up before the rest of the page is built.
  - Changes are measured on the production build with the CPU slowed down.

Add `?lab` to the URL for the crayon test bench.

---

## The AI system

The sketchpad's **✨ ask** sends the sheet to `POST /api/ask`, which answers in a few seconds:

```
sketchpad  ──►  /api/ask  ──►  cache? ──► Groq ──► Gemini ──► Cloudflare Workers AI ──► FAQ fallback
 (typed notes +         (system prompt: rules + what the AI knows about me)
  a picture of the                     │
  handwriting)                         ▼
      ◄─────────── answers, placed on the sheet in crayon handwriting
```

**1. Reading the sheet** (`src/scribble/ai.ts`)
- Typed notes are sent as text.
- Handwritten strokes are grouped into pieces of writing by how close together they are; words on one
  line join up.
- The pieces go as a single picture, with a numbered box drawn round each one so the model can say which
  answer belongs where.
- The picture is always thin dark lines on white, whatever the crayon or theme, and wide enough that a long
  line keeps readable letters. Drawings get a short reaction too.
- Anything already answered isn't sent again.
- The last few questions and answers on the sheet go along too, so follow-ups make sense.

**2. What it knows** (`server/ask-material.ts`), a small retrieval step with no database:
- **Sent with every question:** my CV, an about-me page, and the site's own data (roles, projects, skills).
- **Looked up per question:** each project's GitHub README and the blog posts. Sections are ranked by the
  words they share with the question (rarer words count more) and by meaning (stored embeddings, made with a
  free Cloudflare model), and the best ones are added until the budget is full.
- **The rules** in `content/ai/rules.md`: only answer about me, keep it short, say so when it doesn't know.

**3. The models** (`server/ask.ts`)
- Each provider with a key set is tried in turn: Groq's free tier (Qwen for handwriting, plus two gpt-oss
  models for typed questions; very fast, about one question a minute each), xAI Grok, Google Gemini, then Cloudflare Workers AI (Mistral Small 3.1). Handwriting goes only to the ones that read images.
- A provider that refuses the key or runs out of allowance is skipped for 10 minutes, or for as long as its
  per-minute limit says.
- The whole request has a 9-second deadline. Visitors are limited to 6 questions a minute and 60 a day,
  counted in Netlify Blobs so every serverless instance shares the count.
- Replies are strict JSON, checked and clipped before they reach the page. Answers are matched to questions
  by the text the model copies back, since small models sometimes swap them, and links are only kept to
  pages that exist.
- An answer about a project with a live site gets its screenshot taped under it, like a photo (made by
  `scripts/project-shots.mjs`; the server attaches it, the model never picks a picture). The model may
  also pick a small crayon doodle from a fixed list to draw beside an answer.
- A typed question asked before is answered from a cache straight away. If every provider is down, common
  questions get an answer from `content/ai/faq.md`.
- Questions and answers are logged by day with nothing about the visitor, readable with
  `scripts/ask-log.mjs`.
- `scripts/ask-eval.mjs` checks 30 questions (facts, made-up facts, off-topic, private details, prompt
  injection, follow-ups) after any change to the rules, notes or model.

**4. Writing the answer** (`src/scribble/answers.ts`)
- Answers are wrapped to fit and written in the crayon handwriting.
- Each one is placed in the nearest free space beside its question.
- If there's no room nearby, it goes further out with a curved arrow pointing to it.
- An answer and its arrow are one undo step.

It runs on free tiers. When the daily allowance runs out, visitors see "out of crayons" instead of a bill.
Setup: [docs/ai-setup.md](docs/ai-setup.md).

---

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type-check + production build into dist/
npm run preview   # serve the production build
```

Copy `.env.example` to `.env.local` for the optional parts:
- **The contact form:** see [docs/email-setup.md](docs/email-setup.md). Without it, messages print to the
  terminal.
- **The AI:** see [docs/ai-setup.md](docs/ai-setup.md). With `AI_PRACTICE=1`, the sketchpad gives practice
  answers, so you can try it without any key.

To try the AI endpoint on its own: `node scripts/ask-test.mjs` (with `npm run dev` running).

```bash
node scripts/paper-pdf.mjs   # print /paper to its PDF again after changing it (with `npm run dev` running)
npm test          # Playwright smoke tests (desktop and phone), with practice AI answers; also run in CI
```

## Deploy

- **Netlify** (the live site): `netlify/functions/` serves `/api/ask` and `/api/contact`, and the keys are
  Netlify environment variables.
- **Docker:** `server/index.ts` is a small Node server for the site and both APIs. CI builds and pushes
  `ghcr.io/zidarc/portfolio:latest` on every push to `main`.

```bash
docker build -t portfolio .
docker run -p 8080:8080 --env-file .env.local portfolio   # http://localhost:8080
```

## Where things live

| Path | What |
|---|---|
| `src/crayon/` | the crayon engine: handwriting, doodles, shapes, wax |
| `src/sections/` | the landing page sections |
| `src/projects/` | the project boxes and their animated scenes |
| `src/garden/` | the project garden: the linear algebra (`linalg.ts`), each idea (`views.ts`), the secrets (`secrets.ts`), the meadow (`land.ts`, `plants.ts`, `planting.ts`, `meadow.glsl.ts`, `Meadow.tsx`), the page |
| `src/paper/` | the paper at the end of the garden (and on `/paper`), and its figures |
| `src/scribble/` | scribble mode and the sketchpad, including the AI client (`ai.ts`, `answers.ts`) |
| `src/blog/`, `content/blog/` | the blog pages and posts |
| `src/data/` | roles, wins, projects, skills and links: one source for the page and the AI |
| `server/` | the AI endpoint, its knowledge, the contact form, the blog build step, the Docker server |
| `content/ai/` | what the AI knows: CV, about-me, rules, repo notes, fallback answers, embeddings |
| `tests/` | the Playwright tests: the pages work, and the garden's maths is right |
| `netlify/functions/` | the same endpoints as Netlify Functions |
| `legacy/` | the previous HTML/CSS/jQuery version, kept for reference |

---

Made by Ali Hussain, in Karachi.

## License

[MIT](LICENSE): free to use, copy and change, as long as the copyright notice stays.
