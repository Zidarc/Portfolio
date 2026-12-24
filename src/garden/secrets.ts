import { useSyncExternalStore } from 'react';
import { det, type Mat } from './linalg.ts';
import type { Numbers } from './views.ts';

/*
 * The secrets hidden in the garden and its paper. Which ones a visitor has found is a diagonal matrix, with a 1 for
 * each: its rank is how many they have, and its determinant stays 0 until they have them all.
 */

export interface Secret {
  id: string;
  name: string;
  /** It in one formula, for the note when it's found. */
  sign: string;
  clue: string;
  /** What it was, in words, for the paper. */
  say: string;
}

export const secrets: Secret[] = [
  { id: 'shear', sign: 'det = 1', name: 'A shear', clue: 'Lean on the title.', say: 'Slanted writing is upright writing times a shear. It slides the tops sideways and keeps every area the same, so its determinant is 1.' },
  { id: 'permutation', sign: 'P³ = I', name: 'A permutation', clue: 'Touch the little cloud.', say: 'Red turned yellow, yellow turned blue, blue turned red. This matrix only swaps the crayons round, so after three touches every colour is home again: P³ = I.' },
  { id: 'projection', sign: 'P² = P', name: 'A projection', clue: 'Make it rain.', say: 'Every petal that lands is projected onto the ground. Doing it twice changes nothing, because it’s flat already: P² = P.' },
  { id: 'inverse', sign: 'M⁻¹M = I', name: 'An inverse', clue: 'Stay for the night, then come back to the day.', say: 'One matrix turns every crayon into chalk, and its inverse turns the chalk back: M⁻¹M = I.' },
  { id: 'origin', sign: 'A0 = 0', name: 'The origin', clue: 'Find the one spot that no matrix can move.', say: 'A0 = 0, whatever A is. The whole garden went round this spot, and it stayed where it was.' },
  { id: 'diagonal', sign: 'xᵀDx', name: 'A diagonal matrix', clue: 'Straighten the ripples on the pond.', say: 'With no xy term the matrix is diagonal, so its eigenvectors are the x-axis and the y-axis themselves.' },
  { id: 'star', sign: 'R⁵ = I', name: 'Back where it began', clue: 'Grow a sunflower with exactly five arms.', say: 'Five turns of 144° are two whole circles, so R⁵ = I and every fifth seed lines up.' },
  { id: 'steady', sign: 'Px = x', name: 'A steady state', clue: 'Let the bee hop until nothing changes any more.', say: 'Px = x: the flower is now an eigenvector of her matrix, with eigenvalue 1. Google’s PageRank is the same idea, with web pages for petals.' },
  { id: 'loop', sign: 'R(360°) = I', name: 'A full turn', clue: 'Tap the bee while she’s in the air.', say: 'A loop-the-loop is a rotation by 360°, and that’s the identity. She comes out of it exactly as she went in.' },
  { id: 'identity', sign: 'Ix = x', name: 'The identity', clue: 'Type a matrix that does nothing at all.', say: 'Nothing happened, and that’s the point: Ix = x for every x.' },
  { id: 'zero', sign: '0x = 0', name: 'The zero matrix', clue: 'Type a matrix that makes the whole flower disappear.', say: 'Every petal went to the origin. The null space is the whole plane, and no matrix can undo it.' },
  { id: 'nilpotent', sign: 'N² = 0', name: 'A nilpotent matrix', clue: 'Type a matrix that isn’t zero, but is once you’ve used it twice.', say: 'N isn’t zero, but N² is. Both of its eigenvalues are 0.' },
  { id: 'i', sign: 'J² = −I', name: 'The square root of −1', clue: 'Type a matrix whose square is −I.', say: 'J² = −I, so J behaves exactly like the number i. Its eigenvalues are i and −i.' },
  { id: 'fibonacci', sign: 'λ = 1.618…', name: 'The Fibonacci matrix', clue: 'Type a matrix whose powers count 1, 1, 2, 3, 5, 8…', say: 'Its bigger eigenvalue is the golden ratio, 1.618…, and the sunflower’s 137.5° comes from that same number.' },
  { id: 'cat', sign: 'A¹² = I', name: 'The cat map', clue: 'Square the Fibonacci matrix, and look for Billo.', say: 'Wrapped round at the edges, this matrix tears a picture to pieces. Its determinant is 1, so no pixel is ever lost, and after 12 times Billo is back.' },
  { id: 'proof', sign: '∎', name: 'Q.E.D.', clue: 'Read this paper to the very end.', say: 'The little square that ends a proof is called a tombstone. You read as far as this one, so it’s yours.' },
];

const zero = (n: number) => Math.abs(n) < 1e-9;
const same = (free: readonly number[], ...entries: number[]) => entries.every((n, k) => zero(n - free[k]!));

/** These two count Fibonacci numbers, and these two are their squares (the same matrix, with x and y swapped). */
export const isFibonacci = (free: readonly number[]) => same(free, 1, 1, 1, 0) || same(free, 0, 1, 1, 1);
export const isCat = (free: readonly number[]) => same(free, 2, 1, 1, 1) || same(free, 1, 1, 1, 2);

function ofMatrix(free: readonly number[]): string | null {
  const [a, b, c, d] = free as [number, number, number, number];
  if (same(free, 1, 0, 0, 1)) return 'identity';
  if (same(free, 0, 0, 0, 0)) return 'zero';
  if (isFibonacci(free)) return 'fibonacci';
  if (isCat(free)) return 'cat';
  // any 2 x 2 matrix with trace 0 has A² = -det(A) I
  const A: Mat = [[a, b], [c, d]];
  if (zero(a + d)) return zero(det(A)) ? 'nilpotent' : zero(det(A) - 1) ? 'i' : null;
  return null;
}

/** The secret a view is showing, if its numbers have been left there. `still`: it isn't playing by itself. */
export function secretIn(view: string, { x, free }: Numbers, still: boolean): string | null {
  if (view === 'matrix') return x === 1 ? ofMatrix(free) : null;
  if (view === 'markov') return x === 12 ? 'steady' : null;
  if (!still) return null;
  // (a finger on a slider can't do better than this)
  if (view === 'spiral') return Math.abs(x - 144) < 0.4 ? 'star' : null;
  if (view === 'quadratic') return Math.abs(x) < 0.02 ? 'diagonal' : null;
  return null;
}

// ---------- which ones they have ----------

const KEY = 'garden-secrets';

interface Finds {
  found: readonly string[];
  /** The one found just now. */
  latest: string | null;
}

function load(): Finds {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return { found: secrets.map((s) => s.id).filter((id) => Array.isArray(saved) && saved.includes(id)), latest: null };
  } catch {
    return { found: [], latest: null }; // storage blocked, or not ours: start with none
  }
}

let finds: Finds | null = null;
const current = () => (finds ??= load());
const listeners = new Set<() => void>();

function change(next: Finds) {
  finds = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.found));
  } catch {
    // storage blocked: they last until they leave
  }
  listeners.forEach((notify) => notify());
}

export function find(id: string) {
  const { found } = current();
  if (!found.includes(id)) change({ found: [...found, id], latest: id });
}
export const hush = () => finds?.latest && change({ ...finds, latest: null });
export const startOver = () => change({ found: [], latest: null });

export const useSecrets = (): Finds =>
  useSyncExternalStore((notify) => {
    // back from the paper: the browser may show this page as it was, without what they found there
    const again = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      finds = load();
      notify();
    };
    listeners.add(notify);
    addEventListener('pageshow', again);
    return () => {
      listeners.delete(notify);
      removeEventListener('pageshow', again);
    };
  }, current);
