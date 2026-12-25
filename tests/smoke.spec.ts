/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from '@playwright/test';

/** Fails the test on any uncaught error in the page. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

const savedStrokes = (page: Page) =>
  page.evaluate(() => (JSON.parse(sessionStorage.getItem('scribbles-sketchpad') ?? '[]') as unknown[]).length);
const savedNotes = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem('scribbles-sketchpad-notes') ?? '[]') as { t: string; ai?: { link?: unknown } }[]);

/** A short scribble across the middle of the sheet. */
async function scribble(page: Page) {
  const box = (await page.locator('.sketchpad__sheet').boundingBox())!;
  const x = box.x + box.width * 0.3;
  const y = box.y + box.height * 0.7;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + i * 12, y + (i % 2) * 14);
  await page.mouse.up();
}

/** The share of a crayon drawing that has wax on it, and how light that wax is (0 to 255). */
const waxOn = (drawing: Locator) =>
  drawing.evaluate((el) => {
    const canvas = el as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let waxed = 0;
    let light = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! < 128) continue;
      waxed++;
      light += (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
    }
    return { covered: waxed / (canvas.width * canvas.height), light: light / waxed };
  });

test('the landing page loads, with the garden and the sketchpad in the menu', async ({ page, isMobile }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page).toHaveTitle(/Ali Hussain/);
  await expect(page.locator('#projects')).toBeAttached();
  await expect(page.getByRole('link', { name: 'my project garden' })).toBeInViewport();
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu.getByRole('link', { name: 'Sketchpad' })).toBeVisible();
    await menu.getByRole('link', { name: 'Garden' }).click();
  } else {
    await expect(page.locator('.nav__sketchpad')).toBeVisible();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Garden' }).click();
  }
  await expect(page).toHaveURL(/\/garden$/);
  expect(errors).toEqual([]);
});

test('the name is drawn in crayon, and turns to chalk on the blackboard', async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' }); // (no intro: it's there straight away)
  await page.goto('/');
  const wax = () => waxOn(page.locator('.hero__title canvas'));
  await expect.poll(async () => (await wax()).covered).toBeGreaterThan(0.02);
  const day = await wax();
  await page.getByRole('button', { name: /blackboard/i }).click();
  await expect.poll(async () => (await wax()).light).toBeGreaterThan(day.light + 30);
  expect((await wax()).covered).toBeCloseTo(day.covered, 2);
  expect(errors).toEqual([]);
});

test('a title writes itself once you scroll to it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const title = page.locator('#skills-heading canvas');
  await title.waitFor({ state: 'attached' });
  expect((await waxOn(title)).covered).toBe(0);
  await title.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await waxOn(title)).covered).toBeGreaterThan(0.02);
  expect(errors).toEqual([]);
});

test('the blog loads', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/blog');
  await expect(page).toHaveTitle(/Blog/);
  expect(errors).toEqual([]);
});

test('the sketchpad answers a starter question, with a link, a picture and a doodle', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/draw');
  await page.locator('.sketchpad__starters button').first().click();
  // (practice answers: AI_PRACTICE=1, about Recursion Hell, with its picture and a sparkle)
  await expect(page.locator('.scribble-surface__link')).toBeVisible();
  await expect(page.locator('.scribble-surface__picture img')).toHaveJSProperty('complete', true);
  expect(await page.locator('.scribble-surface__picture img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const notes = await savedNotes(page);
  expect(notes.filter((n) => !n.ai)).toHaveLength(1);
  expect(notes.filter((n) => n.ai?.link)).toHaveLength(1);
  // the doodle: strokes drawn by the AI
  await expect.poll(() => page.evaluate(() => (JSON.parse(sessionStorage.getItem('scribbles-sketchpad') ?? '[]') as { a?: 1 }[]).filter((s) => s.a).length)).toBeGreaterThan(0);
  await expect(page.locator('.sketchpad__starters')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the sketchpad draws, types, and draws again after typing', async ({ page, isMobile }) => {
  test.skip(isMobile, 'drawn with a mouse');
  const errors = watchErrors(page);
  await page.goto('/draw');
  await scribble(page);
  await expect.poll(() => savedStrokes(page)).toBe(1);

  // type a note
  await page.getByRole('button', { name: 'type', exact: true }).click();
  const box = (await page.locator('.sketchpad__sheet').boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.3, box.y + box.height * 0.3);
  await page.keyboard.type('hello there');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await savedNotes(page)).map((n) => n.t)).toContain('hello there');
  // after typing, picking a crayon goes back to drawing (this once broke)
  await page.getByRole('radio', { name: /blue/i }).click();
  await scribble(page);
  await expect.poll(() => savedStrokes(page)).toBe(2);
  expect(errors).toEqual([]);
});

test('dragging with the right mouse button moves the page, and skips the menu', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a mouse thing');
  await page.goto('/');
  await page.locator('#about').waitFor({ state: 'attached' });
  // note each right-click menu event: whether the site cancelled it, and whether the button was still down
  // (Windows asks for the menu as the button comes up; Linux and macOS as it goes down, before any drag,
  // and there the site leaves the menu alone)
  await page.evaluate(() => {
    const w = window as unknown as { menus: { cancelled: boolean; pressed: boolean }[]; pressed: boolean };
    w.menus = [];
    w.pressed = false;
    window.addEventListener('pointerdown', (e) => e.button === 2 && (w.pressed = true), true);
    window.addEventListener('pointerup', (e) => e.button === 2 && (w.pressed = false), true);
    window.addEventListener('contextmenu', (e) => w.menus.push({ cancelled: e.defaultPrevented, pressed: w.pressed }));
  });
  const menus = () => page.evaluate(() => (window as unknown as { menus: { cancelled: boolean; pressed: boolean }[] }).menus);

  const before = await page.evaluate(() => scrollY);
  await page.mouse.move(600, 600);
  await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 10; i++) await page.mouse.move(600, 600 - i * 30);
  await page.mouse.up({ button: 'right' });
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 200);
  const [dragMenu] = await menus();
  expect(dragMenu).toBeDefined();
  // after a drag, a menu asked for as the button came up is skipped
  if (!dragMenu!.pressed) expect(dragMenu!.cancelled).toBe(true);

  // a plain right-click (no drag) keeps its menu, on every system
  await page.mouse.down({ button: 'right' });
  await page.mouse.up({ button: 'right' });
  expect((await menus()).at(-1)?.cancelled).toBe(false);
});

test('dragging with the right mouse button moves the sketchpad', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a mouse thing');
  await page.goto('/draw');
  const box = (await page.locator('.sketchpad__sheet').boundingBox())!;
  // (away from the middle, where an empty sheet has its starter questions)
  const x = box.x + box.width * 0.2;
  const y = box.y + box.height * 0.2;
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'right' });
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + i * 20, y + i * 10);
  await page.mouse.up({ button: 'right' });
  // (the moved view is saved once the drag ends)
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('scribbles-sketchpad-view'))).not.toBeNull();
  expect(await savedStrokes(page)).toBe(0); // it moved the sheet, it didn't draw
});

test('the privacy page loads, and the footer links to it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/privacy');
  await expect(page).toHaveTitle(/Privacy/);
  await expect(page.getByRole('heading', { name: 'The contact form' })).toBeVisible();
  await page.goto('/');
  await expect(page.locator('footer a[href="/privacy"]')).toBeAttached();
  expect(errors).toEqual([]);
});
