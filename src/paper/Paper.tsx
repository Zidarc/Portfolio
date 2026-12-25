import { useEffect, type ReactNode } from 'react';
import { CrayonText } from '../crayon/CrayonText.tsx';
import { useMediaQuery } from '../hooks/useMediaQuery.ts';
import { beds, petals } from '../garden/beds.ts';
import { NIGHT } from '../garden/colour.ts';
import { jumpToLinked } from '../garden/jump.ts';
import { rotation } from '../garden/linalg.ts';
import { Plant } from '../garden/Plant.tsx';
import { find, secrets } from '../garden/secrets.ts';
import { Clues } from '../garden/Secrets.tsx';
import { beeAfter, fix, tools, views } from '../garden/views.ts';
import { BeeFigure, ChalkFigure, Figure, TreeFigure, WaxFigure } from './Figures.tsx';
import './paper.css';

const N = petals.length;
const PDF = '/a-garden-planted-with-matrices.pdf';
/** Numbers upright, letters slanted. */
const entry = (n: number | string) => (typeof n === 'number' ? String(n).replace('-', '−') : <i>{n}</i>);

/** A matrix (or a column vector) in brackets. */
const M = ({ rows }: { rows: readonly (readonly (number | string)[])[] }) => (
  <span className="mx" style={{ gridTemplateColumns: `repeat(${rows[0]!.length}, auto)` }} role="img" aria-label={`matrix ${rows.map((r) => r.join(', ')).join('; ')}`}>
    {rows.flat().map((n, i) => (
      <span key={i}>{entry(n)}</span>
    ))}
  </span>
);
const Frac = ({ over, under }: { over: ReactNode; under: ReactNode }) => (
  <span className="frac">
    <span>{over}</span>
    <span>{under}</span>
  </span>
);
const Eq = ({ children }: { children: ReactNode }) => <div className="eq">{children}</div>;

const settled = beeAfter(200, 0);
const often = petals.map((p, i) => ({ name: p.project.name, p: settled[i]! })).sort((a, b) => b.p - a.p);
const R1 = rotation(360 / N).map((row) => row.map((n) => Number(fix(n))));
const spiral = views.find((v) => v.id === 'spiral')!.knob.start;

/** One idea: its picture, and the words that go with it. The garden links here (#about-eigen), and the picture links back. */
function Idea({ id, x, children }: { id: string; x?: number; children: ReactNode }) {
  const view = views.find((v) => v.id === id)!;
  return (
    <section className="paper__idea" id={`about-${id}`}>
      <h3>{view.idea}</h3>
      <Figure id={id} caption={`${view.title}.`}>
        <Plant id={id} x={x} />
      </Figure>
      {children}
    </section>
  );
}

/**
 * How linear algebra draws, plants, colours and moves everything in the garden. It's the last thing on /garden, so the
 * garden itself can do without words, and a page of its own (/paper), which is what the PDF is printed from
 * (scripts/paper-pdf.mjs). Kept true: every figure and most numbers come from the garden's code, and if that code
 * changes its mind, this has to as well.
 */
export default function Paper({ inGarden }: { inGarden?: boolean }) {
  const narrow = useMediaQuery('(max-width: 600px)');
  const Title = inGarden ? 'h2' : 'h1';
  // it arrives late: a link into it had nowhere to go yet
  useEffect(jumpToLinked, []);
  return (
    <article className="paper">
      <header>
        <Title className="paper__title">
          <span className="sr-only">A Garden Planted with Matrices</span>
          <CrayonText text={narrow ? 'A Garden Planted\nwith Matrices' : 'A Garden Planted with Matrices'} align="center" decorative instant capHeight={narrow ? 25 : 32} color="var(--crayon-green)" />
        </Title>
        {!inGarden && (
          <p className="paper__by">
            Ali Hussain
            <br />
            Karachi, December 2026 · <a href="https://alihussain.codes/garden">alihussain.codes/garden</a>
          </p>
        )}
        <p className="paper__get">
          <a href={PDF}>Get it as a PDF</a>
        </p>
        <section className="paper__abstract" aria-label="Abstract">
          <b>Abstract.</b> The project garden shows my {N} projects as the petals of one flower, and says almost nothing
          about it. This is the reference to everything in it, from the wax of the crayon to the wings of the bee, with
          the matrix behind each thing. The matrices are the ones the garden runs on, and its own code drew the figures. A few
          things in it are not linear. They have a section too, because knowing where linear algebra stops is part of
          knowing linear algebra.
        </section>
      </header>

      <h2>Everything, in one table</h2>
      <table>
        <thead>
          <tr>
            <th>What you see</th>
            <th>What it is</th>
          </tr>
        </thead>
        <tbody>
          {TABLE.map(([what, is]) => (
            <tr key={what}>
              <td>{what}</td>
              <td>{is}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>One petal</h2>
      <p>
        Lengths are measured in petals. The first petal is the vector <b>e</b><sub>1</sub>, from (0, 0) to (1, 0), and{' '}
        <i>y</i> points up. There is only one drawing of a petal. Petal number <i>i</i> is that same drawing, with every point{' '}
        <b>x</b> of it sent to
      </p>
      <Eq>
        <b>x</b> ↦ <i>M<sub>i</sub></i> <b>x</b> + <b>t</b><sub><i>i</i></sub>,
      </Eq>
      <p>
        where <i>M<sub>i</sub></i> is a 2 × 2 matrix and <b>t</b><sub><i>i</i></sub> is a shift. So every idea in the garden is a
        rule that gives each project its own <i>M<sub>i</sub></i> and <b>t</b><sub><i>i</i></sub>, and Section 4 is a list of{' '}
        {views.length} such rules.
      </p>
      <p>
        The screen disagrees about which way is up: its <i>y</i>-axis points down. The flip <i>F</i> = <M rows={[[1, 0], [0, -1]]} />{' '}
        changes from one basis to the other, so the browser is given <i>FM<sub>i</sub>F</i><sup>−1</sup>, the same map in the
        screen’s basis. <i>F</i> is its own inverse, and all it does here is change the sign of the two numbers off the diagonal.
      </p>

      <h2>The crayon</h2>
      <p>
        Everything that looks drawn really is drawn, while you watch, by a small crayon engine.
      </p>
      <p>
        <b>Letters and shapes.</b> Each letter is stored once, as an upright skeleton. A point <b>s</b> of it is written at{' '}
        <i>R</i>(<i>θ</i>) <M rows={[['a', 0], [0, 'b']]} /> <b>s</b> + <b>t</b>, with a slightly different tilt <i>θ</i> and
        sizes <i>a</i>, <i>b</i> every time, which is why no two letters come out quite alike. A bump of a cloud is a Bézier
        curve, and every point on it is a linear combination (1 − <i>t</i>)² <b>a</b> + 2<i>t</i>(1 − <i>t</i>) <b>b</b> +{' '}
        <i>t</i>² <b>c</b> of three control points, with weights that add up to 1. The small cloud is the big one
        times{' '}
        <M rows={[[-0.73, 0], [0, 0.73]]} />, which shrinks it and turns it round.
      </p>
      <p>
        <b>Wax.</b> A stroke is a chain of short straight pieces. To know how much wax a pixel gets, the page has to know how
        far it is from the stroke. Take one piece with direction <b>d</b>, and let <b>v</b> go from its start to the pixel.
        Then
      </p>
      <Eq>
        <i>t</i> = <Frac over={<><b>v</b> · <b>d</b></>} under={<><b>d</b> · <b>d</b></>} />, &ensp; <b>e</b> = <b>v</b> − <i>t</i>
        <b>d</b>, &ensp; <b>e</b> · <b>d</b> = 0.
      </Eq>
      <p>
        The point <i>t</i><b>d</b> is the projection of <b>v</b> onto the piece (with <i>t</i> kept between 0 and 1, so it
        doesn’t run off the end), and the length of <b>e</b> is the distance: the longer it is, the less wax. The sign of
        det [<b>d</b> <b>v</b>] says which side of the stroke the pixel is on. This is a least-squares problem with a single
        unknown, and the page solves one for every pixel near every piece of every stroke.
      </p>
      <Figure caption="The wax on one pixel. The crayon’s line is red, and e is at right angles to it.">
        <WaxFigure />
      </Figure>
      <p>
        <b>Paper.</b> The paper’s bumps begin as random numbers, blurred with a bell curve. The weights of a round bell
        curve make a matrix <i>K</i> = <b>g</b><b>g</b><sup>T</sup>, and a matrix like that has rank 1. So instead of
        multiplying by all <i>n</i>² weights at every pixel, the page can blur along the rows with <b>g</b> and then down the columns
        with <b>g</b>: 2<i>n</i> multiplications, and exactly the same paper.
      </p>

      <h2>Eleven ways to plant a flower</h2>
      <Idea id="rotation">
        <p>
          Only one petal is drawn. With {N} of them, each is the first one turned by a multiple of {360 / N}°: <i>M<sub>i</sub></i> ={' '}
          <i>R</i><sup><i>i</i></sup> with <i>R</i> = <M rows={R1} />. A rotation has <i>R</i><sup>T</sup><i>R</i> = <i>I</i> and determinant 1, so
          no petal changes its length, its shape or its area.
        </p>
      </Idea>
      <Idea id="lily" x={20}>
        <p>
          Now the petals stand up. Petal <i>i</i> gets two vectors in space, <b>a</b><sub><i>i</i></sub>{' '}
          along it and <b>b</b><sub><i>i</i></sub> across it, and one 3 × 3 rotation <i>R</i> turns them all. A screen
          has no depth, so a projection drops it:
        </p>
        <Eq>
          <i>M<sub>i</sub></i> = <M rows={[[1, 0, 0], [0, 1, 0]]} /> <i>R</i> [ <b>a</b><sub><i>i</i></sub> <b>b</b><sub><i>i</i></sub> ].
        </Eq>
        <p>
          The sizes are (2 × 3)(3 × 3)(3 × 2), so what’s left is 2 × 2 again, and the 3D flower is still {N} flat drawings. The
          depth that was dropped isn’t wasted: it decides which petal is painted in front.
        </p>
      </Idea>
      <Idea id="matrix">
        <p>
          Here you choose <i>A</i>. Its columns, the red arrow and the blue one, are the places where <b>e</b><sub>1</sub> and{' '}
          <b>e</b><sub>2</sub> land, which is why pulling the two arrows is the same as typing the four numbers. The unit square
          becomes a parallelogram of area |det <i>A</i>|, and if the determinant is negative the whole garden has been flipped
          over. The slider goes through (1 − <i>s</i>)<i>I</i> + <i>sA</i>, and dashed lines mark the eigenvectors, when there are
          any.
        </p>
      </Idea>
      <Idea id="basis">
        <p>
          My projects come in {beds.length} kinds, and each kind is one flower. Its spot is <i>B</i><b>c</b>, where the
          coordinates <b>c</b> are whole numbers and the columns of <i>B</i> are the red and the blue arrow. Lean the blue
          arrow, and <i>B</i> changes and every flower moves, but nobody’s coordinates do. The secret project has{' '}
          <b>c</b> = <b>0</b>, so it stays put in every basis.
        </p>
      </Idea>
      <Idea id="gram-schmidt">
        <p>
          The leaning beds straighten up when the blue arrow gives up its projection onto the red one:{' '}
          <b>b</b><sub>2</sub> − <Frac over={<><b>b</b><sub>2</sub> · <b>b</b><sub>1</sub></>} under={<><b>b</b><sub>1</sub> · <b>b</b><sub>1</sub></>} />{' '}
          <b>b</b><sub>1</sub>. The slider takes away only a share of it, so you can watch the dot product go down to 0.
        </p>
      </Idea>
      <Idea id="eigen">
        <p>
          The wind is a symmetric matrix <i>A</i> = <i>QDQ</i><sup>T</sup>. In words: turn the flower so the
          wind blows along the axes, stretch with the diagonal matrix <i>D</i>, and turn it back. The columns of <i>Q</i> are the
          eigenvectors. They’re at right angles and line up with petals, so exactly four of the {N} petals keep their direction,
          and only get longer or shorter. The wind turns all the others.
        </p>
      </Idea>
      <Idea id="spiral">
        <p>
          The sunflower is a single matrix <i>A</i> = 0.985 <i>R</i>(<i>θ</i>), and seed number{' '}
          <i>k</i> sits at <i>A<sup>k</sup></i> <b>x</b><sub>0</sub>. Its eigenvalues are 0.985 (cos <i>θ</i> ± <i>i</i> sin <i>θ</i>). They
          aren’t real, because no direction survives a turn, and their size is less than 1, so the seeds spiral inwards. At {spiral}°
          the seeds never line up, and that’s the angle real sunflowers use [1]: 360°(1 − 1/<i>φ</i>), where <i>φ</i> is the golden
          ratio. Try 120° or 90° to see them line up.
        </p>
      </Idea>
      <Idea id="markov">
        <p>
          Here the bee follows her dice, and the likelier it is that she’s on a petal, the bigger it gets. Let <i>W<sub>ij</sub></i> be the number of tools that projects <i>i</i> and <i>j</i> share, plus 0.15 so
          that every hop is possible, with zeros on the diagonal. Divide each column by its sum. That’s{' '}
          <i>P</i> = <i>WD</i><sup>−1</sup>, where <i>D</i> is diagonal and holds the column sums, and the bee’s chances after{' '}
          <i>k</i> hops are <i>P<sup>k</sup></i> <b>x</b><sub>0</sub>. Where does she end up? <i>W</i> is symmetric, so its row sums are its
          column sums, <i>W</i><b>1</b> = <i>D</i><b>1</b>, and
        </p>
        <Eq>
          <i>P</i> (<i>D</i><b>1</b>) = <i>WD</i><sup>−1</sup><i>D</i><b>1</b> = <i>W</i><b>1</b> = <i>D</i><b>1</b>.
        </Eq>
        <p>
          So <i>D</i><b>1</b>, scaled to add up to 1, is an eigenvector with eigenvalue 1: her steady state. How often she visits a
          project is simply its share of all the connections. Her favourites are {often[0]!.name} ({fix(often[0]!.p * 100, 0)}%) and
          then {often[1]!.name} and {often[2]!.name} ({fix(often[1]!.p * 100, 0)}% each). The next eigenvalue is 0.48, so every hop roughly halves the
          distance to the steady state, and twelve are plenty. Google first ranked the web with the same idea [2].
        </p>
      </Idea>
      <Idea id="angle">
        <p>
          All my projects together use {tools.length} tools. Write each project as a vector in <b>R</b><sup>{tools.length}</sup> with a 1 for
          every tool it uses. Then <b>u</b> · <b>v</b> counts the tools two projects share, and cos <i>θ</i> = <b>u</b> · <b>v</b> /
          (‖<b>u</b>‖ ‖<b>v</b>‖) says how alike they are. A line joins two stars when their angle is small. At 90° they share nothing. The secret project is the zero
          vector, which has no angle with anything.
        </p>
      </Idea>
      <Idea id="waves">
        <p>
          The dashed line is the outline I want, and the red one is what a few waves make of it. Functions are vectors too, with ⟨<i>f</i>, <i>g</i>⟩ = ∫ <i>f g</i> as their dot product. For that product
          the waves 1, cos {N}<i>φ</i>, cos {2 * N}<i>φ</i>, … are orthogonal, so the best way to build the flower’s outline from them is to
          project it onto each one separately. That gives
        </p>
        <Eq>
          |cos {N / 2}<i>φ</i>| = <Frac over="2" under="π" /> + <Frac over="4" under="π" />{' '}
          <span className="sum">
            <span>∞</span>
            <span>Σ</span>
            <span>
              <i>k</i>=1
            </span>
          </span>{' '}
          <Frac over={<>(−1)<sup><i>k</i>+1</sup></>} under={<>4<i>k</i>² − 1</>} /> cos {N}<i>kφ</i>,
        </Eq>
        <p>and adding a new wave never changes the ones already there.</p>
      </Idea>
      <Idea id="quadratic">
        <p>
          The petals are drops on a pond. Every ripple is a curve where <b>x</b><sup>T</sup><i>A</i><b>x</b> = <i>x</i>² + <i>kxy</i> + 2.2<i>y</i>² keeps
          the same value <i>s</i>², with <i>A</i> = <M rows={[[1, 'k/2'], ['k/2', 2.2]]} />. As long as det <i>A</i> = 2.2 − <i>k</i>²/4 is
          positive, and the slider keeps it so, the curve closes up into an ellipse. Its axes are the eigenvectors of <i>A</i>, and
          half their lengths are <i>s</i>/√<i>λ</i>. Each petal points along <i>A</i><b>x</b>, which is straight out of its ripple.
        </p>
      </Idea>

      <h2>The bee</h2>
      <Figure caption="17 balls, 9 lines and 4 petals for wings.">
        <BeeFigure heading={-38} tilt={50} wings={16} />
      </Figure>
      <p>
        The bee lives in three dimensions, in coordinates of her own: <i>x</i> forward, <i>y</i> to her left, <i>z</i> up. One
        matrix takes all of her to the screen,
      </p>
      <Eq>
        0.4 <i>R</i> <i>R<sub>z</sub></i>(heading) <i>R<sub>y</sub></i>(−pitch).
      </Eq>
      <p>
        Read it from right to left: lift her nose, turn her to where she’s going, look at her from where you’re looking at the
        flower, and make her 0.4 petals long (or less, where the petals are small). A ball stays round whichever way it’s turned, so only its middle goes through the
        matrix. The order matters, because these matrices don’t commute.
      </p>
      <p>
        <b>Wings.</b> A wing has a direction <b>u</b> along it. The direction across it comes from Gram–Schmidt: take “forward”,{' '}
        <b>f</b>, and subtract its projection, <b>f</b> − (<b>f</b> · <b>u</b>)<b>u</b>. Those two vectors, turned and projected, are the
        columns of a 2 × 2 matrix, and the wing is the petal drawing times that matrix. So her wings are the {N + 1}th to the{' '}
        {N + 4}th petal of the garden.
      </p>
      <p>
        <b>Flying.</b> On her way from <b>p</b> to <b>q</b> she is at (1 − <i>t</i>)<b>p</b> + <i>t</i><b>q</b>, plus an arc straight up. Her shadow is
        her position with the height projected away. Her parts are painted from back to front, in the order of their dot
        products with the direction you’re looking from.
      </p>
      <p>
        <b>Visiting.</b> She sits on the project that’s picked. While the garden moves by itself she picks the next one, with
        the odds from <i>P</i> in “Markov chains”. Each idea has coordinates of its own, so when it changes, her
        place is carried over from one basis to the other with a rotation and the transpose of another.
      </p>

      <h2>The garden behind it</h2>
      <p>
        Around the flower there’s a garden of almost 30,000 plants (fewer on a small screen), and it’s made of the petal too.
        A blade of grass is the petal times a diagonal matrix that leaves it hardly any width. A tulip is seven petals
        standing up, a daisy thirteen lying down, a pine is rings of them. In three dimensions a petal needs a 3 × 2 matrix:
        one column says where its tip goes, the other where its side goes.
      </p>
      <p>
        <b>Trees</b> are products. A tree has three matrices <i>K</i><sub>1</sub>, <i>K</i><sub>2</sub>, <i>K</i>
        <sub>3</sub>, each a rotation times a number below 1, and a branch with the matrix <i>F</i> has the three children{' '}
        <i>FK</i><sub>1</sub>, <i>FK</i><sub>2</sub>, <i>FK</i><sub>3</sub>. After four generations every twig is a product like{' '}
        <i>K</i><sub>2</sub><i>K</i><sub>1</sub><i>K</i><sub>1</sub><i>K</i><sub>3</sub>, and there are 3⁴ = 81 of them. The order
        matters: <i>K</i><sub>1</sub><i>K</i><sub>2</sub> and <i>K</i><sub>2</sub><i>K</i><sub>1</sub> are different twigs.
      </p>
      <Figure caption="Three matrices, multiplied once, twice, three and four times.">
        <TreeFigure />
      </Figure>
      <p>
        <b>Seeing it.</b> A shift isn’t linear, but it is in one dimension more. Give every point a 1 as its fourth number, and
        turning the garden, stepping back from it and looking at it are one 4 × 4 matrix. The last row of it makes a number{' '}
        <i>w</i>, how far away the point is, and dividing by <i>w</i> makes far things small. The turn in it is the flower’s own{' '}
        <i>R</i>, so when you spin the flower, the garden comes along.
      </p>
      <p>
        <b>What the ideas do to it.</b> A plant is planted once, at a point <b>p</b>. After that, whatever happens to the
        flower happens to the ground:
      </p>
      <ul>
        <li>with a matrix <i>A</i>, every plant stands at <i>A</i><b>p</b>. If det <i>A</i> = 0, the whole garden, trees too, stands on one line;</li>
        <li>with a basis <i>B</i>, it stands at <i>B</i><b>k</b>, where both numbers in <b>k</b> are whole. That’s what rows of plants are;</li>
        <li>the wind’s symmetric matrix pushes it along its eigenvector, and everything that grows bends the same way;</li>
        <li>on the spiral, plant <i>k</i> is turned by the <i>k</i>-th power of one rotation;</li>
        <li>in the Markov chain, a flower is as big as the bee’s chance of being on its project;</li>
        <li>with the waves, the height of the ground is the same sum of cosines as the outline of the flower;</li>
        <li>
          the pond is <b>x</b><sup>T</sup><i>S</i><b>x</b> &lt; 1, and the plants make room for it with <i>S</i><sup>−1/2</sup>, the
          matrix that turns a circle into exactly that ellipse.
        </li>
      </ul>
      <p>
        All of this is a list of 42 numbers. From one idea to the next the garden goes through the linear combinations (1 −{' '}
        <i>s</i>) <b>a</b> + <i>s</i> <b>b</b> of two such lists, while <i>s</i> goes from 0 to 1, and a graphics card does the
        multiplying, for every corner of every petal, sixty times a second.
      </p>

      <h2>Colour</h2>
      <p>
        A colour is a vector in <b>R</b>³: so much red, green and blue light. Every petal is a linear combination of three crayons,{' '}
        <i>C</i><b>w</b>, where the columns of <i>C</i> are the red, the yellow and the blue crayon and the weights in <b>w</b> add up to 1.
        They say what kind of project it is: (½, ½, 0) is a game, (0, 0, 1) is a map, and the secret one has a bit of each.
      </p>
      <p>
        At night the paper turns into a blackboard and every crayon into chalk. I first picked eight chalks by eye. Then I
        looked for one map <b>c</b> ↦ <i>N</i><b>c</b> + <b>b</b> that does all eight at once: 24 equations for 12 unknowns, so the best to
        hope for is a least-squares solution. It’s
      </p>
      <Eq>
        <i>N</i> = <M rows={NIGHT.map((r) => r.slice(0, 3))} />, &ensp; <b>b</b> = <M rows={NIGHT.map((r) => [r[3]])} />,
      </Eq>
      <p>
        for colours from 0 to 1. It came so close to what I’d picked (at most 13 steps out of 255) that the garden now uses
        the matrix’s chalks instead of mine.
      </p>
      <Figure caption="Eight crayons, and the same eight after one matrix.">
        <ChalkFigure />
      </Figure>
      <p>
        The petals need no night colours of their own, and that’s a small theorem. Because the weights add up to 1,
      </p>
      <Eq>
        <i>N</i>(<i>C</i><b>w</b>) + <b>b</b> = Σ <i>w<sub>j</sub></i> (<i>N</i><b>c</b><sub><i>j</i></sub> + <b>b</b>).
      </Eq>
      <p>
        Mixing the crayons first and turning them to chalk after gives the same colour as the other way round. So
        the page changes the three crayons, and every mixture follows by itself.
      </p>

      <h2>Moving it by hand</h2>
      <p>
        A finger on the screen is at a point <b>q</b> in pixels. To know what it’s touching, the page undoes its own map: <b>p</b> ={' '}
        <i>F</i>(<b>q</b> − <b>q</b><sub>0</sub>)/<i>s</i>, where <b>q</b><sub>0</sub> is the middle of the flower and <i>s</i> is a petal’s length in
        pixels. When you pull an arrow, <b>p</b> plus the small gap you first took hold with is (up to its scale) a column of
        the matrix. Where there’s nothing to take hold of, the page takes the dot product of your drag and (1, 1), so up and to
        the right are both more.
      </p>
      <p>
        The ladybird on the side climbs from <i>a</i> to <i>b</i>, and part of the way up, at <i>s</i>, the number she stands
        for is the linear combination (1 − <i>s</i>)<i>a</i> + <i>sb</i>. Halfway between two hops, the bee’s odds are the same
        kind of combination, of the odds before and after.
      </p>
      <p>
        Flick the flower and it coasts to a stop. Its angle <i>θ</i> and speed <i>ω</i> follow a linear system,
      </p>
      <Eq>
        <M rows={[['θ′'], ['ω′']]} /> = <M rows={[[0, 1], [0, '−1/τ']]} /> <M rows={[['θ'], ['ω']]} />, &ensp; <i>τ</i> = 0.7 s,
      </Eq>
      <p>
        and the page uses its exact solution <i>θ</i> = <i>θ</i><sub>0</sub> + <i>ω</i><sub>0</sub><i>τ</i>(1 − <i>e</i><sup>−<i>t</i>/<i>τ</i></sup>).
      </p>
      <p>
        When the garden changes from one idea to the next, each petal glides from its old matrix to its new one. Blending the
        entries would be a mistake: halfway to a half turn is ½(<i>I</i> − <i>I</i>) = 0, and the petal would vanish. So the browser
        first takes each matrix apart into a turn, a stretch and a skew, and blends those [3].
      </p>
      <p>
        Even the list of project boxes has its matrix. Putting a list in another order is multiplying it by a permutation
        matrix: the identity for my order, and another one for the bee’s. Hers is her steady state, biggest number first, which
        is how search engines began to order web pages.
      </p>

      <h2>What isn’t linear</h2>
      <p>
        Not everything can be. The angles go through sines and cosines before they become entries of a matrix. Lengths need
        a square root. Whether the wax reaches the bottom of a bump is a threshold, and a threshold is as far from linear as it
        gets. Dividing by <i>w</i>, which makes far trees small, is a division by one of the coordinates. The hills are sines, and
        where things grow is chance. The bee throws dice. Her take-off and landing are eased by a polynomial, so she doesn’t jerk, and how long a petal
        grows for its probability was chosen by eye. The words are only words.
      </p>
      <p>
        What the matrices do is hold all of this together. Each of those numbers ends up as an entry in a matrix, and from
        there on it’s only multiplying and adding.
      </p>

      <h2>One more matrix</h2>
      <p>
        The garden hides {secrets.length} secrets, each of them a piece of linear algebra, and one finger is enough to find
        them. Which ones you have is a diagonal matrix <i>S</i>, {secrets.length} × {secrets.length}, with a 1 for each. Its rank is
        your score. Its determinant is the product of the diagonal, so it stays 0 until you’ve found them all, and only
        then does <i>S</i> have an inverse.
      </p>
      <Clues />
      <p>
        Fifteen of them are up there with the flower.{' '}
        <button type="button" className="paper__qed" aria-label="End of proof" onClick={() => find('proof')}>
          ∎
        </button>
      </p>

      <h2 className="is-plain">References</h2>
      <ol className="paper__refs">
        <li>H. Vogel, “A better way to construct the sunflower head”, <i>Mathematical Biosciences</i> 44, 1979.</li>
        <li>L. Page, S. Brin, R. Motwani, T. Winograd, “The PageRank citation ranking: Bringing order to the Web”, Stanford InfoLab, 1999.</li>
        <li>W3C, <i>CSS Transforms Module Level 1</i>, “Interpolation of matrices”.</li>
      </ol>
    </article>
  );
}

const TABLE: [string, ReactNode][] = [
  ['A petal', <><i>M</i><b>x</b> + <b>t</b>, one drawing for all {N}</>],
  ['A letter', 'a rotation times a diagonal matrix, and a shift'],
  ['The clouds', 'linear combinations of control points; the small one is the big one times a diagonal matrix'],
  ['Wax on a pixel', 'projection onto a line, and the length of what’s left'],
  ['The paper’s grain', <>a blur with a rank 1 matrix, <b>g</b><b>g</b><sup>T</sup></>],
  ['The 3D flower', 'a 3 × 3 rotation, then a projection'],
  ['What’s in front', 'a dot product with the direction you look from'],
  ['The flower beds', 'coordinates in a basis; Gram–Schmidt'],
  ['The wind', <>a symmetric matrix, <i>QDQ</i><sup>T</sup></>],
  ['The sunflower', 'powers of a matrix with complex eigenvalues'],
  ['Where the bee goes', 'a Markov chain and its steady state'],
  ['The bee', 'a product of three rotations'],
  ['Her wings', 'Gram–Schmidt, then the petal again'],
  ['The stars', <>angles in <b>R</b><sup>{tools.length}</sup></>],
  ['The wavy outline', 'projections onto orthogonal functions'],
  ['The pond', 'level curves of a quadratic form'],
  ['The garden behind it', '4 × 4: one matrix shows all the plants'],
  ['A tree', 'products of three matrices'],
  ['A petal’s colour', 'a linear combination of three crayons'],
  ['Night', 'a 3 × 3 matrix and a shift, by least squares'],
  ['Your finger', 'the inverse of the map to the screen'],
  ['The ladybird’s climb', <>a linear combination, (1 − <i>s</i>)<i>a</i> + <i>sb</i></>],
  ['A flick', 'a linear system of differential equations'],
  ['The order of the boxes', 'a permutation matrix'],
];
