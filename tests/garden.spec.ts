/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { projects } from '../src/data/projects.ts';
import { arc, flying, FLIGHT, FOLD, landed, looping, parts } from '../src/garden/bee.ts';
import { petals } from '../src/garden/beds.ts';
import { add, angleBetween, apply, apply3, det, dot, eigenSymmetric, eigenvectors, mul, norm, scale, unturn, type Mat, type Vec, type Vec3 } from '../src/garden/linalg.ts';
import { HOME, hop, SIDE, stir } from '../src/garden/cat.ts';
import { swapped, toNight } from '../src/garden/colour.ts';
import { AT, CLEARING, LAND, listed } from '../src/garden/land.ts';
import { behind, flat, hidden, lily, perch, turn3 } from '../src/garden/lily.ts';
import { CORNER, INKS, plants, type Kind } from '../src/garden/plants.ts';
import { PLANT, plantAll } from '../src/garden/planting.ts';
import { secretIn, secrets } from '../src/garden/secrets.ts';
import { beeAfter, beeNow, beeOn, beeRoute, hopFrom, hops, tries, views } from '../src/garden/views.ts';

const view = (id: string) => views.find((v) => v.id === id)!;
const E1: Vec = [1, 0];
const at = (x: number, free: readonly number[] = []) => ({ x, free });
/** Picks an idea by its picture. */
const idea = (page: Page, id: string) => page.locator(`.garden__ideas button[aria-label="${view(id).idea}"]`).click();

test.describe('the maths the garden claims', () => {
  test.skip(({ isMobile }) => isMobile, 'no page needed: once is enough');

  test('every project is one petal', () => {
    expect(petals.map((p) => p.project.id).sort()).toEqual(projects.map((p) => p.id).sort());
  });

  test('rotating a petal keeps its length', () => {
    for (let i = 0; i < petals.length; i++) expect(norm(apply(view('rotation').place(i, at(33), 0).m, E1))).toBeCloseTo(1);
  });

  test('the wind turns every petal but the four on an eigenvector', () => {
    const turned = petals.map((_, i) => angleBetween(apply(view('rotation').place(i, at(0), 0).m, E1), apply(view('eigen').place(i, at(1), 0).m, E1))!);
    expect(turned.filter((deg) => deg < 1e-4)).toHaveLength(4);
    petals.forEach((_, i) => expect(view('eigen').read(at(1), i).note.includes('is on an eigenvector')).toBe(turned[i]! < 1e-4));
  });

  test('the bee ends up in the same steady state wherever she starts', () => {
    for (const column of hops) expect(column.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    const settled = beeAfter(200, 0);
    petals.forEach((_, start) => beeAfter(200, start).forEach((p, i) => expect(p).toBeCloseTo(settled[i]!, 6)));
    // and the slider goes far enough to show it
    petals.forEach((_, start) => beeAfter(12, start).forEach((p, i) => expect(Math.abs(p - settled[i]!)).toBeLessThan(0.05)));
  });

  test('the bee never stays put, and only makes flights the odds allow', () => {
    beeRoute.forEach((route, start) => {
      expect(route[0]).toBe(start);
      for (let k = 1; k < route.length; k++) expect(hops[route[k - 1]!]![route[k]!]).toBeGreaterThan(0);
      expect(route).toHaveLength(view('markov').knob.max + 1);
    });
  });

  test('every plant is a drawing the graphics card can take, and has a place of its own', () => {
    for (const [kind, { corners, faces }] of Object.entries(plants)) {
      expect(corners.length % CORNER, kind).toBe(0);
      expect(corners.every(Number.isFinite), kind).toBe(true);
      expect(Math.max(...faces), kind).toBeLessThan(corners.length / CORNER);
      expect(corners.length / CORNER, kind).toBeLessThan(2 ** 16);
    }
    const rows = new Set<string>();
    for (const [kind, own] of plantAll(50)) for (let k = 0; k < own.length; k += PLANT) {
      const [x, y, i, j, , , , , ink, , project] = own.subarray(k, k + PLANT) as unknown as number[];
      expect(ink!, kind).toBeLessThan(INKS.length);
      expect(project!, kind).toBeLessThan(petals.length);
      if ((['farGrass', 'grass', 'star', 'loose', 'dab'] as Kind[]).includes(kind)) continue;
      expect(Math.hypot(x!, y!), kind).toBeGreaterThanOrEqual(CLEARING - 0.4);
      // in rows, it's a whole number of steps along each vector, and nobody else stands there
      expect([i, j].every(Number.isInteger), kind).toBe(true);
      expect(rows.has(`${i} ${j}`), `${kind} at ${i} ${j}`).toBe(false);
      rows.add(`${i} ${j}`);
    }
  });

  test('what an idea does to its flower, it does to the garden', () => {
    const land = (id: string, x: number, free = view(id).free ?? []) => ({ ...LAND, ...view(id).land(at(x, free), 3) });
    // (the shader finds everything by its place in this list)
    const l = listed({ ...LAND, yaw: 1, pitch: 2, away: 3, A: [[4, 5], [6, 7]], rows: 8, B: [[9, 10], [11, 12]], spiral: 13, turn: 14, hills: 15, ripples: 16, waves: 17, wind: 18, stars: 19, pond: 20, S: [[21, 22], [23, 24]], grid: 25, mist: 26 });
    expect(l.slice(0, AT.often)).toEqual(l.slice(0, AT.often).map((_, i) => i + 1));
    expect([AT.A, AT.rows, AT.B, AT.S, AT.grid].map((i) => l[i])).toEqual([4, 8, 9, 21, 25]);
    for (const v of views) expect(listed(land(v.id, v.knob.start)), v.id).toHaveLength(l.length);

    // determinant 0: everything that grows stands on one line
    const { A } = land('matrix', 1, [1, 2, 0.5, 1]);
    expect(det([apply(A, [3, 1]), apply(A, [-2, 7])])).toBeCloseTo(0);
    // the pond never reaches what stands round the clearing
    const { min, max } = view('quadratic').knob;
    for (const x of [min, (min + max) / 2, max]) for (let deg = 0; deg < 360; deg += 20) {
      const { A, S } = land('quadratic', x);
      const p = apply(A, scale(CLEARING, [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]));
      expect(dot(p, apply(S, p)), `${x} ${deg}`).toBeCloseTo(0.94 ** -2);
    }
  });

  test('the bee flies from petal to petal, over the flower, without a jump', () => {
    const [a, b] = [beeNow(at(0, [46, 0]), 3).to, beeNow(at(1, [46, 0]), 3).to];
    expect(arc(a, b, 0.5)[2]).toBeGreaterThan(Math.max(a[2], b[2]) + 0.2);
    let last = landed(a, 0);
    for (let s = 0; s <= FLIGHT + FOLD; s += 1 / 60) {
      const now = flying(landed(a, 0), b, s);
      expect(Math.hypot(...now.at.map((n, k) => n - last.at[k]!)), `${s} s`).toBeLessThan(0.12);
      expect(Math.abs(now.heading - last.heading), `${s} s`).toBeLessThan(25);
      last = now;
    }
    last.at.forEach((n, k) => expect(n).toBeCloseTo(b[k]!, 5));
    expect(last.folded).toBeCloseTo(1, 2);
  });

  test('in 3D a petal hides what is right behind it, and nothing in front of it', () => {
    for (const [spin, tilt] of [[0, 34], [77, 12], [200, 60], [310, 5]] as const) {
      const R = turn3(spin, tilt);
      const you = unturn(R, [0, 0, 1]);
      petals.forEach((_, i) => {
        const petal = lily(i, R);
        if (Math.abs(det(petal.m)) < 0.02) return; // (seen from the edge there's nothing to hide behind)
        const on = perch(i).map((n) => 0.7 * n);
        const off = (far: number) => on.map((n, k) => n + far * you[k]!) as unknown as Vec3;
        expect(hidden([petal], R, off(-0.1)), `behind ${i} at ${spin}, ${tilt}`).toBe(true);
        expect(hidden([petal], R, off(0.1)), `in front of ${i} at ${spin}, ${tilt}`).toBe(false);
        // on its far side, but past its tip: there you see it
        const past = perch(i).map((n, k) => 1.3 * n - 0.1 * you[k]!) as unknown as Vec3;
        expect(behind(petal, past)).toBe(true);
        expect(hidden([petal], R, past)).toBe(false);
      });
    }
  });

  test('in every flat view the bee stands on the picked project', () => {
    for (const v of views.filter((v) => !['lily', 'markov'].includes(v.id))) {
      const now = at(v.knob.start, v.free);
      petals.forEach((_, i) => {
        const place = v.place(i, now, i);
        const { to, R, at: shift } = beeOn(v, now, i, place);
        const feet = add(shift, flat(R, [to[0], to[1], 0]));
        const on = v.shape === 'star' ? place.t : add(place.t, apply(place.m, [0.66, 0]));
        feet.forEach((n, k) => expect(n, `${v.id} ${i}`).toBeCloseTo(on[k]!));
      });
    }
  });

  test('between two hops her odds are a mix, and the slider flies her from one petal to the next', () => {
    for (const x of [0.5, 3.25, 11.9]) {
      const k = Math.floor(x);
      const p = beeAfter(x, 2);
      expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      p.forEach((n, i) => expect(n).toBeCloseTo((k + 1 - x) * beeAfter(k, 2)[i]! + (x - k) * beeAfter(k + 1, 2)[i]!));
      const { to, midway } = beeNow(at(x, [46, 0]), 2);
      expect(midway!.t).toBeCloseTo(x - k);
      // almost there, she's nearly where she lands
      const after = beeNow(at(k + 1, [46, 0]), 2);
      expect(after.midway).toBeUndefined();
      if (x === 11.9) to.forEach((n, i) => expect(Math.abs(n - after.to[i]!)).toBeLessThan(0.02));
    }
  });

  test('she visits other projects with the odds of her matrix', () => {
    const n = 4000;
    const visits = petals.map(() => 0);
    for (let k = 0; k < n; k++) visits[hopFrom(3, (k + 0.5) / n)]!++;
    visits.forEach((v, i) => expect(v / n).toBeCloseTo(hops[3]![i]!, 2));
  });

  test('her parts are painted from the back to the front', () => {
    const depths = parts(landed([0, 0, 0], 200), turn3(30, 46)).map((p) => p.depth);
    expect(depths).toEqual([...depths].sort((x, y) => x - y));
  });

  test('turning the flower in 3D keeps lengths and right angles', () => {
    const R = turn3(77, 34);
    const [u, v]: Vec3[] = [apply3(R, [1, 2, 2]), apply3(R, [2, -2, 1])];
    expect(norm(u!)).toBeCloseTo(3);
    expect(dot(u!, v!)).toBeCloseTo(0);
    unturn(R, u!).forEach((n, k) => expect(n).toBeCloseTo([1, 2, 2][k]!));
  });

  test('any matrix: Av = λv for the eigenvectors drawn, and the determinant said is the one used', () => {
    for (const { name, free } of [...tries, { name: 'start', free: view('matrix').free! }, { name: 'nothing', free: [1, 0, 0, 1] }]) {
      const [a, b, c, d] = free as [number, number, number, number];
      const A: Mat = [[a, b], [c, d]];
      const vs = eigenvectors(A);
      expect(vs, name).toHaveLength({ turn: 0, nothing: 0, shear: 1 }[name] ?? 2);
      for (const v of vs) expect(apply(A, v)[0] * v[1] - apply(A, v)[1] * v[0], name).toBeCloseTo(0);
      expect(view('matrix').read(at(1, free), 0).note).toContain(`Determinant ${det(A).toFixed(2).replace('-0.00', '0.00')}`);
    }
  });

  test('pulling a handle to where it is changes nothing', () => {
    for (const v of views.filter((v) => v.grips)) {
      const now = at(v.knob.start, v.free);
      v.grips!(now).forEach((grip, i) => {
        const next = { ...now, ...v.pull!(grip, i, now) };
        expect(next.x, v.id).toBeCloseTo(now.x, 5);
        next.free.forEach((n, k) => expect(n, v.id).toBeCloseTo(now.free[k]!, 5));
      });
    }
  });

  test('a loop-the-loop ends exactly as it began', () => {
    const pose = landed([0.3, 0.2, 0.1], 200);
    looping(pose, 1).at.forEach((n, k) => expect(n).toBeCloseTo(pose.at[k]!));
    expect(looping(pose, 1).pitch).toBeCloseTo(pose.pitch + 360);
    expect(looping(pose, 0.5).at[2]).toBeGreaterThan(pose.at[2] + 0.4);
  });

  test('the steady state is each project’s share of all the connections (the paper’s proof)', () => {
    // P = W D^-1 with W symmetric: so P_ij d_j = P_ji d_i for the steady state d
    const d = beeAfter(200, 0);
    hops.forEach((column, j) => column.forEach((p, i) => expect(p * d[j]!).toBeCloseTo(hops[i]![j]! * d[i]!, 8)));
    expect(secretIn('markov', at(view('markov').knob.max), true)).toBe('steady');
  });

  test('the matrices among the secrets do what their notes say', () => {
    const near = (A: Mat, B: number[]) => A.flat().forEach((n, k) => expect(n).toBeCloseTo(B[k]!));
    const found = (A: Mat) => secretIn('matrix', at(1, A.flat()), true);
    const [N, J, F]: [Mat, Mat, Mat] = [[[0, 1], [0, 0]], [[0, -1], [1, 0]], [[1, 1], [1, 0]]];
    expect([N, [[1, -1], [1, -1]] as Mat].map(found)).toEqual(['nilpotent', 'nilpotent']);
    near(mul(N, N), [0, 0, 0, 0]);
    expect([J, [[1, -2], [1, -1]] as Mat].map(found)).toEqual(['i', 'i']);
    near(mul(J, J), [-1, 0, 0, -1]);
    expect(found(F)).toBe('fibonacci');
    near(mul(F, F), [2, 1, 1, 1]);
    expect(found(mul(F, F))).toBe('cat');
    expect([[[1, 0], [0, 1]] as Mat, [[0, 0], [0, 0]] as Mat].map(found)).toEqual(['identity', 'zero']);
    // and the matrices on the buttons don't give one away
    for (const { free } of tries) expect(secretIn('matrix', at(1, free), true)).toBeNull();
    expect(new Set(secrets.map((s) => s.id)).size).toBe(secrets.length);
  });

  test('the cat map loses no pixel, and brings the picture back after 12 times but not before', () => {
    const picture = Uint32Array.from({ length: SIDE * SIDE }, (_, i) => i);
    expect(new Set(Array.from(picture, (i) => hop(i % SIDE, Math.floor(i / SIDE)).join())).size).toBe(picture.length);
    let now = picture;
    for (let k = 1; k <= HOME; k++) {
      now = stir(now);
      expect(now.every((p, i) => p === i), `${k} times`).toBe(k === HOME);
    }
  });

  test('night is one matrix, and three swaps of the crayons are none', () => {
    const css = (file: string, name: string) => readFileSync(file, 'utf8').match(new RegExp(`--crayon-${name}: #(\\w{6})`))![1]!;
    const rgb = (hex: string) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    for (const name of ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown']) {
      expect(rgb(css('src/garden/garden.css', name)), name).toEqual(toNight(rgb(css('src/styles/tokens.css', name))));
    }
    expect(swapped([0.5, 0.3, 0.2], 1)).toEqual([0.2, 0.5, 0.3]);
    expect(swapped([0.5, 0.3, 0.2], 3)).toEqual([0.5, 0.3, 0.2]);
  });

  test('Gram-Schmidt ends at a right angle', () => {
    expect(view('gram-schmidt').read(at(100), 0).note).toContain('orthogonal');
    expect(view('gram-schmidt').read(at(99), 0).note).toContain('has to reach 0');
  });

  test('eigenvectors of a symmetric matrix: Av = λv, at right angles', () => {
    for (const k of [-2, -0.4, 0, 1.3, 2]) {
      const A = view('quadratic').read(at(k), 0).matrix as Mat;
      const { values, P } = eigenSymmetric(A);
      const vs: Vec[] = [[P[0][0], P[1][0]], [P[0][1], P[1][1]]];
      expect(dot(vs[0]!, vs[1]!)).toBeCloseTo(0);
      vs.forEach((v, i) => apply(A, v).forEach((n, j) => expect(n).toBeCloseTo(scale(values[i]!, v)[j]!)));
      expect(values[0]).toBeGreaterThan(0); // positive definite for the whole slider
    }
  });
});

test('every idea plants the garden, and a petal can be picked and turned', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  await expect(page).toHaveTitle(/garden/);
  await expect(page.locator('.garden__petal')).toHaveCount(projects.length);
  for (const v of views) {
    await idea(page, v.id);
    await expect(page.locator('.garden__about').getByRole('heading', { name: v.idea })).toBeVisible();
    const slider = page.getByRole('slider');
    await slider.press('End');
    await slider.press('Home');
    expect(await page.locator('.garden__petal').first().getAttribute('style')).not.toContain('NaN');
  }
  await idea(page, 'rotation');
  await page.locator('.garden__petal[aria-label="Ishara"]').click();
  await expect(page.locator('.garden__picked')).toContainText('Ishara');
  await page.locator('.garden__picked').click();
  await expect(page.locator('#box-ishara')).toBeInViewport();
  expect(errors).toEqual([]);
});

/** How green the lower left of the first screen is, where only the garden can be: from 0 to 1. */
const green = async (page: Page) => {
  const png = (await page.screenshot({ clip: { x: 0, y: 560, width: 40, height: 80 } })).toString('base64');
  return page.evaluate(async (png) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const ctx = Object.assign(document.createElement('canvas'), { width: 40, height: 80 }).getContext('2d')!;
    ctx.drawImage(image, 0, 0, 40, 80);
    const { data } = ctx.getImageData(0, 0, 40, 80);
    let many = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > data[i]! + 12 && data[i + 1]! > data[i + 2]! + 12) many++;
    return many / (data.length / 4);
  }, png);
};

test('a whole garden grows behind the flower', async ({ page }) => {
  test.skip(!!process.env.CI, 'no graphics card there, so no garden (Meadow.tsx)');
  const wrong: string[] = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && m.text().includes('garden') && wrong.push(m.text()));
  await page.goto('/garden');
  await expect.poll(() => green(page), { timeout: 15_000 }).toBeGreaterThan(0.4);
  expect(wrong).toEqual([]);
  // it's only something to look at: a hand goes through it
  await expect(page.locator('.garden__meadow')).toHaveCSS('pointer-events', 'none');
});

test('with less motion the garden keeps still, and still follows the ideas', async ({ page }) => {
  test.skip(!!process.env.CI, 'no graphics card there, so no garden (Meadow.tsx)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden#rotation');
  await expect.poll(() => green(page), { timeout: 15_000 }).toBeGreaterThan(0.4);
  const clip = { x: 0, y: 560, width: 40, height: 80 };
  const before = await page.screenshot({ clip });
  await page.waitForTimeout(500);
  expect(before.equals(await page.screenshot({ clip }))).toBe(true);
  await idea(page, 'quadratic');
  await expect.poll(async () => before.equals(await page.screenshot({ clip }))).toBe(false);
});

test('without 3D graphics there is just the flower', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...more: unknown[]) {
      return kind === 'webgl2' ? null : (get as (...a: unknown[]) => unknown).call(this, kind, ...more);
    } as typeof get;
  });
  await page.goto('/garden');
  await expect(page.locator('.garden__meadow')).toBeAttached({ timeout: 15_000 });
  await expect(page.locator('.garden__meadow')).toBeHidden();
  await idea(page, 'matrix');
  await expect(page.locator('.garden__stage')).toHaveAttribute('data-view', 'matrix');
  expect(await green(page)).toBeLessThan(0.05);
  expect(errors).toEqual([]);
});

test('the drawing can be moved by hand, and a matrix typed in', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  const drag = async (from: { x: number; y: number }, dx: number, dy: number) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 4 });
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 4 });
    await page.mouse.up();
  };
  const middle = async (selector: string) => {
    const box = (await page.locator(selector).first().boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const slider = page.getByRole('slider');

  await idea(page, 'markov');
  const hops = Number(await slider.inputValue());
  await page.locator('.garden__tap').click();
  await expect(slider).toHaveValue(String(hops + 1));

  await idea(page, 'matrix');
  const cell = page.getByLabel('row 1, column 1');
  await cell.fill('0');
  await page.getByLabel('row 2, column 1').fill('0');
  await expect(page.locator('.garden__note')).toContainText('squashed');
  await page.getByRole('button', { name: 'turn', exact: true }).click();
  await expect(cell).toHaveValue('0.6');

  if (isMobile) return; // (the rest is the same code with a finger, which page.mouse isn't)
  await page.locator('.garden__stage').scrollIntoViewIfNeeded();
  await drag(await middle('.garden__grip'), 60, 0);
  expect(Number(await cell.inputValue())).toBeGreaterThan(0.8);

  // turning the flower, starting on a petal, isn't picking that petal
  await idea(page, 'rotation');
  const pickedBefore = await page.locator('.garden__picked').textContent();
  await drag(await middle('.garden__petal[aria-label="Tiny Fast"]'), 0, -120);
  expect(Number(await slider.inputValue())).toBeGreaterThan(10);
  await expect(page.locator('.garden__picked')).toHaveText(pickedBefore!);

  // the bee's flower turns without making her hop
  await idea(page, 'markov');
  const place = await page.locator('.garden__petal').first().getAttribute('style');
  await drag(await middle('.garden__stage'), 80, 30);
  await expect(slider).toHaveValue(String(hops));
  expect(await page.locator('.garden__petal').first().getAttribute('style')).not.toBe(place);
});

test('the flower turns by itself, and a tap on it picks a petal without stopping it', async ({ page, isMobile }) => {
  await page.goto('/garden');
  const stage = page.locator('.garden__stage');
  await expect(stage).toHaveClass(/is-moving/, { timeout: 15_000 });
  await expect(page.locator('.garden__moving')).toBeVisible();
  const box = (await stage.boundingBox())!;
  const petal = box.height / 2.5;
  // whichever petal gets the click once letting go has made them buttons again
  await page.evaluate(() =>
    addEventListener('click', (e) => {
      const petal = (e.target as Element).closest('.garden__petal');
      if (petal) document.body.dataset.pressed = petal.getAttribute('aria-label')!;
    }, true),
  );
  let pressed = '';
  for (let k = 0; k < 6 && !pressed; k++) {
    const spot = [box.x + box.width / 2 + (k % 2 ? 0.7 : -0.7) * petal, box.y + box.height / 2 + (0.05 + 0.06 * k) * petal] as const;
    await (isMobile ? page.touchscreen.tap(...spot) : page.mouse.click(...spot));
    // (on a busy computer the click comes a little after the tap, and the next tap would pick another petal)
    pressed = await page.waitForFunction(() => document.body.dataset.pressed, null, { timeout: 700 }).then((p) => p.jsonValue() as Promise<string>, () => '');
  }
  expect(pressed).not.toBe('');
  await expect(page.locator('.garden__picked')).toContainText(pressed);
  await expect(stage).toHaveClass(/is-moving/);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(stage).not.toHaveClass(/is-moving/);
  await expect(page.locator('.garden__petal').first()).toBeVisible();
});

/** A real finger, which the browser may take for scrolling (a mouse never is). */
async function swipe(page: Page, from: readonly [number, number], to: readonly [number, number], whileDown?: () => Promise<void>) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: string, x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', ...from);
  for (let i = 1; i <= 20; i++) {
    await touch('touchMove', from[0] + ((to[0] - from[0]) * i) / 20, from[1] + ((to[1] - from[1]) * i) / 20);
    await page.waitForTimeout(12);
  }
  await whileDown?.();
  await touch('touchEnd', ...to);
}

test('a finger on the flower moves the flower, and next to it the page', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'fingers only');
  test.slow(); // (all eleven ideas)
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  await expect(page.locator('.garden__stage')).toHaveClass(/is-open/);
  const scrolled = () => page.evaluate(() => scrollY);
  for (const v of views) {
    await idea(page, v.id);
    await page.waitForTimeout(400); // (the matrix above it can change how much room it has)
    const box = (await page.locator('.garden__stage').boundingBox())!;
    const [x, y, petal] = [box.x + box.width / 2, box.y + box.height / 2, box.height / 2.5];
    await swipe(page, [x - petal * 0.3, y + petal * 0.5], [x + petal * 0.3, y - petal * 0.4], async () => {
      await expect(page.locator('.garden__stage'), v.id).toHaveClass(/is-moving/);
    });
    expect(await scrolled(), v.id).toBe(0);
    await expect(page.locator('.garden__stage')).not.toHaveClass(/is-moving/);
  }
  const title = (await page.locator('.garden__title').first().boundingBox())!;
  await swipe(page, [title.x + 60, title.y + title.height], [title.x + 60, 5]);
  await expect.poll(scrolled).toBeGreaterThan(10);
  // held sideways the flower is as high as the screen, but not as wide
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(400);
  await swipe(page, [120, 300], [120, 60]);
  await expect.poll(scrolled).toBeGreaterThan(10);
});

test('nothing on the first screen covers a button or runs off the side, whatever the window', async ({ page, isMobile }) => {
  test.skip(isMobile, 'it brings its own sizes');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  const boxes = (selector: string) =>
    page.locator(selector).evaluateAll((all) => all.map((el) => el.getBoundingClientRect()).filter((r) => r.width).map(({ left, right, top, bottom }) => ({ left, right, top, bottom })));
  for (const [width, height] of [[360, 612], [820, 1394], [950, 900], [1366, 641], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    for (const id of ['matrix', 'gram-schmidt', 'basis', 'rotation', 'spiral', 'waves']) {
      await idea(page, id);
      await page.waitForTimeout(300);
      const [names, tries, others] = [await boxes('.garden__label'), await boxes('.garden__tries button'), await boxes('.garden__play, .garden__picked' + (width > 900 ? ', .garden__ideas button' : ''))];
      for (const r of [...names, ...tries]) {
        expect(r.left, `${id} at ${width}`).toBeGreaterThanOrEqual(0);
        // (4: the bit of paper round a name)
        for (const o of others) expect(r.right - 4 <= o.left || r.left >= o.right || r.bottom <= o.top || r.top >= o.bottom, `${id} at ${width}`).toBe(true);
      }
    }
  }
});

test('the first screen is exactly as high as the window, and the flower stays clear of the buttons', async ({ page, isMobile }) => {
  test.skip(isMobile, 'it brings its own sizes');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  await expect(page.locator('.garden__stage')).toHaveAttribute('data-view', 'lily');
  for (const [width, height] of [[1024, 600], [950, 900], [1366, 641], [1536, 730], [2560, 1300], [390, 664]] as const) {
    await page.setViewportSize({ width, height });
    const box = async (selector: string) => (await page.locator(selector).last().boundingBox())!;
    const hero = await box('.garden__hero');
    expect([hero.y, hero.height], `${width} x ${height}`).toEqual([0, height]);
    const [ideas, picked, stage] = [await box('.garden__ideas'), await box('.garden__picked'), await box('.garden__stage')];
    for (const b of [ideas, picked]) expect(b.y + b.height, `${width} x ${height}`).toBeLessThanOrEqual(height);
    if (width > 900) expect(stage.x, `${width} x ${height}`).toBeGreaterThanOrEqual(ideas.x + ideas.width);
  }
});

test('a link into the paper lands where it points, the first time too', async ({ page }) => {
  // (72: the space the sections keep above them)
  const off = (id: string, from: number) => page.evaluate(([i, f]) => Math.abs((document.getElementById(i)?.getBoundingClientRect().top ?? NaN) - f), [id, from] as const);
  await page.goto('/garden');
  for (const again of [false, true]) {
    await page.locator('.garden__about h2 a').click();
    await expect.poll(() => off('about-lily', 72), { message: `again: ${again}` }).toBeLessThan(3);
    await page.waitForTimeout(800);
    expect(await off('about-lily', 72)).toBeLessThan(3);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  }
  await page.goto('/');
  await page.goto('/garden#clues');
  await expect.poll(() => off('clues', 0)).toBeLessThan(3);
  await page.waitForTimeout(800);
  expect(await off('clues', 0)).toBeLessThan(3);
});

test('a mouse let go outside the flower has let go', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse only');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  await idea(page, 'eigen');
  const box = (await page.locator('.garden__stage').boundingBox())!;
  const [x, value] = [box.x + box.width / 2, await page.getByRole('slider').inputValue()];
  await page.mouse.move(x, box.y + 4);
  await page.mouse.down();
  await page.mouse.move(x, box.y - 30);
  await page.mouse.up();
  await page.mouse.move(x, box.y + 200, { steps: 8 });
  await expect(page.getByRole('slider')).toHaveValue(value);
  await expect(page.locator('.garden__stage')).not.toHaveClass(/is-moving/);
});

test('the link to the picked project works before its box is there', async ({ page }) => {
  await page.goto('/garden', { waitUntil: 'commit' });
  await page.waitForSelector('.garden__later', { state: 'attached' });
  const early = await page.evaluate(() => {
    const boxes = document.querySelectorAll('[id^="box-"]').length;
    document.querySelector<HTMLElement>('.garden__picked')!.click();
    return boxes === 0;
  });
  expect(early).toBe(true);
  await expect(page.locator('[id^="box-"]').and(page.locator(':target'))).toBeInViewport();
});

test('the ladybird goes where the finger goes, and ends on a whole number', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  await idea(page, 'markov');
  await page.waitForTimeout(400);
  const stem = (await page.locator('.garden__stem').boundingBox())!;
  const x = stem.x + stem.width / 2;
  const middle = async () => {
    const top = await page.locator('.garden__ladybird').evaluate((el) => el.getBoundingClientRect().top);
    return top + 22;
  };
  const [low, high] = [stem.y + stem.height * 0.8, stem.y + stem.height * 0.33];
  const check = async () => {
    expect(Math.abs((await middle()) - high)).toBeLessThan(1);
    // halfway through a hop the flower is there too, not only at the end
    await expect(page.locator('.garden__stage')).toHaveClass(/is-moving/);
  };
  if (isMobile) await swipe(page, [x, low], [x, high], check);
  else {
    await page.mouse.move(x, low);
    await page.mouse.down();
    await page.mouse.move(x, high, { steps: 12 });
    await check();
    await page.mouse.up();
  }
  await expect(page.locator('.garden__stage')).not.toHaveClass(/is-moving/);
  const hops = Number(await page.locator('output').textContent());
  expect(hops).toBeGreaterThan(6);
  await expect(page.getByRole('slider')).toHaveValue(String(hops));
  // the ring round her is for the keyboard
  expect(await page.locator('.garden__ladybird').evaluate((el) => getComputedStyle(el, '::before').outlineStyle)).toBe('none');
  if (!isMobile) {
    await page.keyboard.press('ArrowDown'); // the keyboard goes on from there
    await expect(page.getByRole('slider')).toHaveValue(String(hops - 1));
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('output')).toHaveText(String(hops));
  }
  // where a whole number of hops is, not where the finger was
  await expect.poll(async () => Math.abs((await middle()) - (stem.y + 22 + (1 - hops / 12) * (stem.height - 44)))).toBeLessThan(1);
});

test('the words are at the end, one link away from the flower and back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  await idea(page, 'spiral');
  await page.locator('.garden__about a').click();
  const words = page.locator('#about-spiral');
  await expect(words).toBeInViewport();
  await expect(words).toContainText('golden');
  await page.locator('#about-eigen').getByRole('link', { name: /try it/ }).click();
  await expect(page.locator('.garden__stage')).toHaveAttribute('data-view', 'eigen');
  await expect(page.locator('.garden__stage')).toBeInViewport();
  // they're the last thing on the page
  expect(await page.evaluate(() => document.querySelector('main')!.lastElementChild!.matches('.garden__words'))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test('secrets are found by touch, kept, and undone once the matrix is full', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
  await page.goto('/garden');
  const score = page.locator('.secrets__score');
  await expect(score).toHaveText('rank 0 · determinant 0');
  await page.locator('.garden__lean').click();
  await expect(page.locator('.found')).toContainText('A shear');
  // the note fits on the screen, because the page is no wider than it
  const note = (await page.locator('.found__note').boundingBox())!;
  expect(note.x + note.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(note.y + note.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  // Humsaya's petal is pure red, and red turns yellow
  const petal = page.locator('.garden__petal[aria-label="Humsaya"]');
  await expect(petal).toHaveAttribute('style', /crayon-red\) 100%/);
  await page.getByRole('button', { name: 'A small cloud' }).click();
  await expect(petal).toHaveAttribute('style', /crayon-red\) 0%.*crayon-yellow\) 100%/);
  await page.getByRole('button', { name: 'A cloud', exact: true }).click();
  await idea(page, 'rotation');
  await page.getByRole('button', { name: 'The middle of the flower' }).click();
  await page.locator('.garden__theme').click();
  await page.locator('.garden__theme').click();
  await expect(score).toHaveText('rank 5 · determinant 0');
  await idea(page, 'spiral');
  await page.getByRole('slider').fill('144');
  await expect(score).toHaveText('rank 6 · determinant 0');

  // the last one is in the paper, and then S can be inverted
  await page.evaluate((ids) => localStorage.setItem('garden-secrets', JSON.stringify(ids)), secrets.map((s) => s.id).filter((id) => id !== 'proof'));
  await page.goto('/paper');
  await page.getByRole('button', { name: 'End of proof' }).click();
  await expect(page.locator('.found')).toContainText('determinant 1');
  await page.goto('/garden');
  await expect(score).toHaveText('rank 16 · determinant 1');
  await page.getByRole('link', { name: /clues/ }).click();
  await page.getByRole('button', { name: 'undo it all' }).click();
  await expect(score).toHaveText('rank 0 · determinant 0');
});

test('the paper has every figure, and its PDF is there', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto('/paper');
  await expect(page).toHaveTitle(/Matrices/);
  await expect(page.locator('figure .plant')).toHaveCount(views.length + 4);
  expect(await page.locator('main').innerHTML()).not.toContain('NaN');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const pdf = await request.get((await page.getByRole('link', { name: 'Get it as a PDF' }).getAttribute('href'))!);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');
  await page.locator('a[href="/garden#eigen"]').click();
  await expect(page.locator('.garden__stage')).toHaveAttribute('data-view', 'eigen');
  expect(errors).toEqual([]);
});

test('the landing page has the four featured boxes, and a win links to its box in the garden', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#projects .project-card h3 .sr-only')).toHaveText(['Project ???', 'Tiny Fast', 'Humsaya', 'Ishara']);
  await expect(page.locator('#projects a[href="/garden"]')).toBeAttached();
  await page.locator('.wins__project', { hasText: 'CoastLens' }).click();
  await expect(page).toHaveURL(/\/garden#box-coastlens$/);
  await expect(page.locator('#box-coastlens')).toBeInViewport();
});
