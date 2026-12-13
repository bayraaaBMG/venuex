/** scripts/benchmark.mjs энэ хуудсыг нээж хэмжинэ. Build-д орохгүй. */
import { startScene } from '../../src/scene/host'

const stage = document.getElementById('stage')!
async function measure(seats: number, frames: number, width: number, height: number) {
  Object.assign(stage.style, { width: `${width}px`, height: `${height}px` })
  const stop = new AbortController()
  const start = performance.now()
  const scene = await startScene('seat', stage, () => {}, stop.signal)
  const initMs = performance.now() - start
  const result = await scene.benchmark(seats, frames)
  stop.abort()
  return { initMs, ...result }
}
Object.assign(window, { measure })
