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
