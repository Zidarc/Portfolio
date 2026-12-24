/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import { projects } from '../src/data/projects.ts';
import { arc, flying, FLIGHT, FOLD, landed, parts } from '../src/garden/bee.ts';
import { petals } from '../src/garden/beds.ts';
import { angleBetween, apply, apply3, det, dot, eigenSymmetric, eigenvectors, norm, scale, type Mat, type Vec, type Vec3 } from '../src/garden/linalg.ts';
import { turn3 } from '../src/garden/lily.ts';
import { beeAfter, beeNow, beeRoute, hops, tries, views } from '../src/garden/views.ts';

const view = (id: string) => views.find((v) => v.id === id)!;
const E1: Vec = [1, 0];
const at = (x: number, free: readonly number[] = []) => ({ x, free });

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

  test('her parts are painted from the back to the front', () => {
    const depths = parts(landed([0, 0, 0], 200), turn3(30, 46)).map((p) => p.depth);
    expect(depths).toEqual([...depths].sort((x, y) => x - y));
  });

  test('turning the flower in 3D keeps lengths and right angles', () => {
    const R = turn3(77, 34);
    const [u, v]: Vec3[] = [apply3(R, [1, 2, 2]), apply3(R, [2, -2, 1])];
    expect(norm(u!)).toBeCloseTo(3);
    expect(dot(u!, v!)).toBeCloseTo(0);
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
    await page.locator('.garden__ideas button', { hasText: v.idea }).click();
    await expect(page.getByRole('heading', { name: v.title })).toBeVisible();
    const slider = page.getByRole('slider');
    await slider.press('End');
    await slider.press('Home');
    expect(await page.locator('.garden__petal').first().getAttribute('style')).not.toContain('NaN');
  }
  await page.locator('.garden__ideas button', { hasText: 'Rotation matrices' }).click();
  await page.locator('.garden__petal[aria-label="Ishara"]').click();
  await expect(page.locator('.garden__picked')).toContainText('Ishara');
  await page.getByRole('link', { name: /open its box/ }).click();
  await expect(page.locator('#box-ishara')).toBeInViewport();
  expect(errors).toEqual([]);
});

test('the drawing can be moved by hand, and a matrix typed in', async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/garden');
  const idea = (name: string) => page.locator('.garden__ideas button', { hasText: name }).click();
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

  await idea('Markov');
  const hops = Number(await slider.inputValue());
  await page.locator('.garden__tap').click();
  await expect(slider).toHaveValue(String(hops + 1));

  await idea('Determinants');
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
  await idea('Rotation matrices');
  const pickedBefore = await page.locator('.garden__picked h2').textContent();
  await drag(await middle('.garden__petal[aria-label="Tiny Fast"]'), 0, -120);
  expect(Number(await slider.inputValue())).toBeGreaterThan(10);
  await expect(page.locator('.garden__picked h2')).toHaveText(pickedBefore!);

  // the bee's flower turns without making her hop
  await idea('Markov');
  const place = await page.locator('.garden__petal').first().getAttribute('style');
  await drag(await middle('.garden__stage'), 80, 30);
  await expect(slider).toHaveValue(String(hops));
  expect(await page.locator('.garden__petal').first().getAttribute('style')).not.toBe(place);
});

test('the landing page has the four featured boxes, and a win links to its box in the garden', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#projects .project-card h3 .sr-only')).toHaveText(['Project ???', 'Tiny Fast', 'Humsaya', 'Ishara']);
  await expect(page.locator('#projects a[href="/garden"]')).toBeAttached();
  await page.locator('.wins__project', { hasText: 'CoastLens' }).click();
  await expect(page).toHaveURL(/\/garden#box-coastlens$/);
  await expect(page.locator('#box-coastlens')).toBeInViewport();
});
