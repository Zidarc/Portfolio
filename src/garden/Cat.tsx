import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../crayon/usePrefersReducedMotion.ts';
import { doodleLines } from '../crayon/doodles.ts';
import { HOME, SIDE, stir } from './cat.ts';

const STEP_MS = 700;
/** Which of the cat doodle's lines are filled in: her head, ears and body, then her eyes. */
const FUR = [0, 1, 2, 13];
const EYES = [3, 4];

/** Billo, small enough to count her pixels. */
function paint(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = '#f6d774';
  ctx.fillRect(0, 0, SIDE, SIDE);
  const lines = doodleLines('cat', 7);
  const paths = lines.map((pts) => {
    const path = new Path2D();
    // (the doodle is about 310 units high, from 95 above its middle to 200 below)
    for (const { x, y } of pts) path.lineTo(SIDE / 2 - 4 + x * 0.44, 46 + y * 0.44);
    return path;
  });
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = ctx.fillStyle = '#2f2c2a';
  for (const i of FUR) ctx.fill(paths[i]!);
  paths.forEach((path, i) => {
    ctx.strokeStyle = i > 4 && i < 13 ? '#fbf7ee' : '#2f2c2a';
    ctx.lineWidth = i > 4 && i < 13 ? 1.6 : 3;
    ctx.stroke(path);
  });
  ctx.fillStyle = '#9cd75b';
  for (const i of EYES) ctx.fill(paths[i]!);
}

/** The cat map at work on a picture of Billo, once through until she's back. Tap her to do it again. */
export function Cat() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [times, setTimes] = useState(0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    const ctx = ref.current!.getContext('2d', { willReadFrequently: true })!;
    paint(ctx);
    setTimes(0);
    // (twelve pictures of noise are a lot of flicker for someone who asked for less motion)
    if (reducedMotion) return;
    const image = ctx.getImageData(0, 0, SIDE, SIDE);
    let pixels = new Uint32Array(image.data.buffer.slice(0));
    let k = 0;
    const timer = setInterval(() => {
      pixels = stir(pixels);
      image.data.set(new Uint8ClampedArray(pixels.buffer));
      ctx.putImageData(image, 0, 0);
      setTimes(++k);
      if (k === HOME) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [round, reducedMotion]);

  return (
    <button type="button" className="garden__cat" onClick={() => setRound((n) => n + 1)} aria-label="Billo the cat, scrambled by the matrix. Again">
      <canvas ref={ref} width={SIDE} height={SIDE} />
      <span>
        {times === 0 ? (
          'Billo'
        ) : (
          <>
            A<sup>{times}</sup>
            {times === HOME && ' · Billo’s back!'}
          </>
        )}
      </span>
    </button>
  );
}
