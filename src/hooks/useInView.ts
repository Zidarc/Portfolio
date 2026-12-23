import { startTransition, useEffect, useState, type RefObject } from 'react';
import { whenScrollSettles } from '../idle.ts';

/**
 * True once the element has scrolled into view.
 * `once: false`: follows it out of view and back in too, but only when the page has come to rest, so nothing
 * reacts to an element that's just passing by.
 * `background`: the change only starts preparation work (planning a drawing, building a scene), so React
 * may do it in small slices instead of one long freeze when several things come near at once.
 */
export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  {
    once = true,
    rootMargin = '0px 0px -15% 0px',
    background = false,
  }: { once?: boolean; rootMargin?: string; background?: boolean } = {},
): boolean {
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let stopWaiting: (() => void) | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const seen = entry?.isIntersecting ?? false;
        if (!once) {
          stopWaiting?.();
          stopWaiting = whenScrollSettles(() => setInView(seen));
        } else if (seen) {
          observer.disconnect();
          if (background) startTransition(() => setInView(true));
          else setInView(true);
        }
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => {
      stopWaiting?.();
      observer.disconnect();
    };
  }, [ref, once, rootMargin, background]);

  return inView;
}
