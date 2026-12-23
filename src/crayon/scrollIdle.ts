/**
 * Crayon drawings wait for the page to stop scrolling before they start: while the visitor is moving
 * nothing animates (scrolling stays smooth), and when they stop to look, things draw in front of them.
 * One passive scroll listener for the whole page; nothing runs while nobody is waiting.
 */

/** How long the page must be still before drawings start, in ms. */
const SETTLE_MS = 160;
/** How much of each frame starting them may take, in ms. */
const BUDGET_MS = 4;

let lastScroll = -Infinity;
let timer = 0;
let frame = 0;
let listening = false;
const waiting = new Set<() => void>();

/** A long scroll leaves dozens waiting, and starting them all at once was a freeze: a few per frame instead. */
function startSome() {
  const from = performance.now();
  for (const start of waiting) {
    waiting.delete(start);
    start();
    if (performance.now() - from > BUDGET_MS) break;
  }
  if (waiting.size) frame = requestAnimationFrame(startSome);
}

function startIn(ms: number) {
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  timer = window.setTimeout(startSome, ms);
}

function onScroll() {
  lastScroll = performance.now();
  if (waiting.size) startIn(SETTLE_MS);
}

/** Run `start` as soon as the page isn't scrolling. Returns a function that cancels the wait. */
export function whenScrollSettles(start: () => void): () => void {
  if (!listening) {
    window.addEventListener('scroll', onScroll, { passive: true });
    listening = true;
  }
  const since = performance.now() - lastScroll;
  if (since >= SETTLE_MS) {
    start();
    return () => {};
  }
  waiting.add(start);
  startIn(SETTLE_MS - since);
  return () => waiting.delete(start);
}
