import { layWax, type WaxJob } from './wax.ts';

/** Lays wax off the main thread (see useWax.ts). */
onmessage = (e: MessageEvent<{ id: number; job: WaxJob }>) => {
  const wax = layWax(e.data.job);
  // handed over, not copied
  postMessage({ id: e.data.id, wax }, { transfer: [wax.at.buffer, wax.cover.buffer] });
};
