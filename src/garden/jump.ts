import type { MouseEvent } from 'react';

/**
 * Straight to what the link in the address points at in the paper. The garden only lays the paper out near the screen
 * (garden.css), so its parts would change height as they go by and push the target away: here all of it is laid out first.
 */
export function jumpToLinked() {
  const to = document.getElementById(location.hash.slice(1));
  if (!to) return;
  to.closest('.garden__words')?.classList.add('is-whole');
  to.scrollIntoView({ behavior: 'instant' });
  // (without the # the same link works a second time)
  history.replaceState(null, '', location.pathname);
}

/**
 * For the links into the paper. The browser would follow them with a smooth scroll of its own, and on a busy phone the
 * part of it that's already done is added to the jump, which then lands too low.
 */
export function jumpOnClick(e: MouseEvent<HTMLAnchorElement>) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // (a new tab)
  e.preventDefault();
  history.pushState(null, '', e.currentTarget.hash);
  dispatchEvent(new HashChangeEvent('hashchange'));
}
