// Prints /paper to public/a-garden-planted-with-matrices.pdf. Run it again whenever the paper or a figure changes.
//
// Usage: node scripts/paper-pdf.mjs [url]     (with `npm run dev` running)

import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173';
const browser = await chromium.launch({ channel: process.platform === 'win32' ? 'msedge' : undefined });
const page = await browser.newPage({ colorScheme: 'light', deviceScaleFactor: 2, viewport: { width: 760, height: 1000 } });
await page.goto(`${url}/paper`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500); // the title's wax
await page.pdf({
  path: 'public/a-garden-planted-with-matrices.pdf',
  preferCSSPageSize: true,
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="width:100%;font:8pt Cambria,serif;text-align:center;color:#6b6660"><span class="pageNumber"></span></div>',
});
await browser.close();
