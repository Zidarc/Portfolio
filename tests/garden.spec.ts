/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import { projects } from '../src/data/projects.ts';
import { angleBetween, apply, dot, eigenSymmetric, norm, scale, type Vec } from '../src/garden/linalg.ts';
import { beeAfter, hops, petals, views } from '../src/garden/views.ts';

const view = (id: string) => views.find((v) => v.id === id)!;
const E1: Vec = [1, 0];

test.describe('the maths the garden claims', () => {
  test.skip(({ isMobile }) => isMobile, 'no page needed: once is enough');

  test('every project is one petal', () => {
    expect(petals.map((p) => p.project.id).sort()).toEqual(projects.map((p) => p.id).sort());
  });

  test('rotating a petal keeps its length', () => {
    for (let i = 0; i < petals.length; i++) expect(norm(apply(view('rotation').place(i, 33, 0).m, E1))).toBeCloseTo(1);
  });

  test('the wind turns every petal but the four on an eigenvector', () => {
    const turned = petals.map((_, i) => angleBetween(apply(view('rotation').place(i, 0, 0).m, E1), apply(view('eigen').place(i, 1, 0).m, E1))!);
    expect(turned.filter((deg) => deg < 1e-4)).toHaveLength(4);
    petals.forEach((_, i) => expect(view('eigen').read(1, i).note.includes('is on an eigenvector')).toBe(turned[i]! < 1e-4));
  });

  test('the bee ends up in the same steady state wherever she starts', () => {
    for (const column of hops) expect(column.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    const settled = beeAfter(200, 0);
    petals.forEach((_, start) => beeAfter(200, start).forEach((p, i) => expect(p).toBeCloseTo(settled[i]!, 6)));
    // and the slider goes far enough to show it
    petals.forEach((_, start) => beeAfter(12, start).forEach((p, i) => expect(Math.abs(p - settled[i]!)).toBeLessThan(0.05)));
  });

  test('Gram-Schmidt ends at a right angle', () => {
    expect(view('gram-schmidt').read(100, 0).note).toContain('orthogonal');
    expect(view('gram-schmidt').read(99, 0).note).toContain('has to reach 0');
  });

  test('eigenvectors of a symmetric matrix: Av = λv, at right angles', () => {
    for (const k of [-2, -0.4, 0, 1.3, 2]) {
      const A = view('quadratic').read(k, 0).matrix!;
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
  await page.locator('.garden__ideas button', { hasText: 'Rotation' }).click();
  await page.locator('.garden__petal[aria-label="Ishara"]').click();
  await expect(page.locator('.garden__picked')).toContainText('Ishara');
  await page.getByRole('link', { name: /open its box/ }).click();
  await expect(page.locator('#box-ishara')).toBeInViewport();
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
