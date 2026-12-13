import type { FromWorker, SceneEvent, SceneInput, ToWorker } from './protocol'

const post = (message: FromWorker) => self.postMessage(message)
const emit = (event: SceneEvent) => post({ event })
let scene: SceneInput | null = null

self.onmessage = async ({ data }: MessageEvent<ToWorker>) => {
  if ('create' in data) {
    try {
      scene = data.create === 'seat'
        ? new (await import('./SeatScene')).SeatScene(data.surface, emit)
        : new (await import('./MediaScene')).MediaScene(data.surface, emit)
      post({ created: true })
    } catch {
      post({ created: false }) // Worker дотор WebGL дэмждэггүй хөтөч: үндсэн урсгал руу шилжинэ
    }
    return
  }
  try {
    const method = (scene as unknown as Record<string, (...args: unknown[]) => unknown>)[data.method]
    post({ id: data.id, value: await method.apply(scene, data.args) })
  } catch (e) {
    post({ id: data.id, error: e instanceof Error ? e.message : String(e) })
  }
}
