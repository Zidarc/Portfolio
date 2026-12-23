/* For work that would get in the visitor's way if it ran right now. Both return a function that cancels the wait. */

/** Runs `fn` when the browser has a spare moment, `timeout` ms from now at the latest. */
export function idle(fn: () => void, timeout = 2000): () => void {
  // Safari has no requestIdleCallback
  if (typeof requestIdleCallback !== 'function') {
    const id = setTimeout(fn, timeout / 10);
    return () => clearTimeout(id);
  }
  const id = requestIdleCallback(fn, { timeout });
  return () => cancelIdleCallback(id);
}

/** How long the page must be still to count as settled, in ms. */
const SETTLE_MS = 160;

let lastScroll = -Infinity;
let timer = 0;
let listening = false;
const waiting = new Set<() => void>();

function settled() {
  for (const fn of waiting) {
    waiting.delete(fn);
    fn();
  }
}

function settleIn(ms: number) {
  clearTimeout(timer);
  timer = window.setTimeout(settled, ms);
}

/** Runs `fn` as soon as the page isn't scrolling: straight away, or once it has come to rest. */
export function whenScrollSettles(fn: () => void): () => void {
  if (!listening) {
    window.addEventListener(
      'scroll',
      () => {
        lastScroll = performance.now();
        if (waiting.size) settleIn(SETTLE_MS);
      },
      { passive: true },
    );
    listening = true;
  }
  const since = performance.now() - lastScroll;
  if (since >= SETTLE_MS) {
    fn();
    return () => {};
  }
  waiting.add(fn);
  settleIn(SETTLE_MS - since);
  return () => waiting.delete(fn);
}
