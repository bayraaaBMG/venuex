import type { FromWorker, SceneEvent, SceneInput, SceneKind, Scenes, Surface, ToWorker } from './protocol'

/** Арга бүр Promise буцаана: 3D тал Worker эсвэл үндсэн урсгал аль нь ч байж болно. */
export type Remote<T> = { [K in keyof T]: T[K] extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>> : never }
type Emit = (event: SceneEvent) => void

const newCanvas = (container: HTMLElement) => {
  const canvas = document.createElement('canvas')
  canvas.style.touchAction = 'none'
  container.append(canvas)
  return canvas
}

/** method → Promise. then-ийг хоосон буцаана: await хийхэд Promise гэж андуурахгүй. */
const remote = <T>(call: (method: string, args: unknown[]) => Promise<unknown>) =>
  new Proxy({} as Remote<T>, { get: (_, method) => (typeof method !== 'string' || method === 'then' ? undefined : (...args: unknown[]) => call(method, args)) })

/** 3D-г боломжтой бол Worker дотор зурна: WebGL эхлүүлэх, геометр байгуулах үед хуудас гацахгүй. signal зогсоход бүгдийг чөлөөлнө. */
export async function startScene<K extends SceneKind>(kind: K, container: HTMLElement, emit: Emit, signal: AbortSignal): Promise<Remote<Scenes[K]>> {
  const size = {
    width: container.clientWidth || 1, height: container.clientHeight || 1, ratio: Math.min(window.devicePixelRatio, 2),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }
  let canvas = newCanvas(container)
  try {
    let api = await inWorker(kind, canvas, size, emit, signal)
    signal.throwIfAborted()
    if (!api) {
      canvas.remove()
      canvas = newCanvas(container)
      api = await onMainThread(kind, { ...size, canvas }, emit)
    }
    const input = api as Remote<SceneInput>
    const release = listen(canvas, container, input)
    const stop = () => {
      release()
      void input.dispose()
      canvas.remove()
    }
    if (signal.aborted) stop()
    signal.throwIfAborted()
    signal.addEventListener('abort', stop, { once: true })
    return api
  } catch (error) {
    canvas.remove()
    throw error
  }
}

async function inWorker<K extends SceneKind>(kind: K, canvas: HTMLCanvasElement, rest: Omit<Surface, 'canvas'>, emit: Emit, signal: AbortSignal) {
  if (typeof Worker === 'undefined' || !('transferControlToOffscreen' in canvas)) return null
  const worker = new Worker(new URL('./scene.worker.ts', import.meta.url), { type: 'module' })
  await new Promise((resolve) => setTimeout(resolve)) // Worker үүсгэх, canvas шилжүүлэх хоёрыг нэг урт ажил болгохгүй
  const waiting = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
  const created = await new Promise<boolean>((resolve) => {
    signal.addEventListener('abort', () => resolve(false), { once: true })
    worker.onerror = () => resolve(false)
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if ('created' in data) return resolve(data.created)
      if ('event' in data) return emit(data.event)
      const call = waiting.get(data.id)
      waiting.delete(data.id)
      if (data.error) call?.reject(new Error(data.error))
      else call?.resolve(data.value)
    }
    const offscreen = canvas.transferControlToOffscreen()
    worker.postMessage({ create: kind, surface: { ...rest, canvas: offscreen } } satisfies ToWorker, [offscreen])
  })
  if (!created) {
    worker.terminate()
    return null
  }
  let next = 0
  return remote<Scenes[K]>(async (method, args) => {
    const id = next++
    const done = new Promise<unknown>((resolve, reject) => waiting.set(id, { resolve, reject }))
    worker.postMessage({ id, method, args } satisfies ToWorker)
    try {
      return await done
    } finally {
      if (method === 'dispose') worker.terminate() // GPU-ийн санах ой чөлөөлөгдсөний дараа
    }
  })
}

async function onMainThread<K extends SceneKind>(kind: K, surface: Surface, emit: Emit) {
  const scene: unknown = kind === 'seat' ? new (await import('./SeatScene')).SeatScene(surface, emit) : new (await import('./MediaScene')).MediaScene(surface, emit)
  return remote<Scenes[K]>(async (method, args) => (scene as Record<string, (...args: unknown[]) => unknown>)[method](...args))
}

/** Хулгана, хуруу, дэлгэцийн хэмжээг энгийн командууд болгоно. */
function listen(canvas: HTMLCanvasElement, container: HTMLElement, api: Remote<SceneInput>) {
  const pointers = new Map<number, { x: number; y: number }>()
  let moved = 0
  let pinch: { gap: number; x: number; y: number } | null = null
  canvas.addEventListener('pointerdown', (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.size === 1) moved = 0
    pinch = null
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', (e) => {
    const last = pointers.get(e.pointerId)
    if (!last) return
    const dx = e.clientX - last.x
    const dy = e.clientY - last.y
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    moved += Math.abs(dx) + Math.abs(dy)
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const now = { gap: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (pinch) {
        void api.zoom(now.gap / pinch.gap)
        void api.pan(now.x - pinch.x, now.y - pinch.y)
      }
      pinch = now
    } else if (e.buttons === 2 || e.shiftKey) void api.pan(dx, dy)
    else void api.drag(dx, dy)
  })
  canvas.addEventListener('pointerup', (e) => {
    const tap = moved < 6 && pointers.size === 1
    pointers.delete(e.pointerId)
    pinch = null
    if (!tap) return
    const r = canvas.getBoundingClientRect()
    void api.tap(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2)
  })
  canvas.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId)
    pinch = null
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      void api.zoom(Math.exp(-e.deltaY * 0.0012))
    },
    { passive: false },
  )
  const onVisibility = () => void api.setHidden(document.hidden)
  document.addEventListener('visibilitychange', onVisibility)
  const resize = new ResizeObserver(() => {
    if (container.clientWidth && container.clientHeight) void api.resize(container.clientWidth, container.clientHeight)
  })
  resize.observe(container)
  return () => {
    document.removeEventListener('visibilitychange', onVisibility)
    resize.disconnect()
  }
}
