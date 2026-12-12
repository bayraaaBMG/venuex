import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { EmptyState } from '../../components/ui'
import type { VenueModel } from '../../engine/layouts'
import type { EventConfiguration, Seat } from '../../engine/types'
import type { SceneView, SeatScene } from '../../scene/SeatScene'

export interface SeatViewerHandle {
  turn(yaw: number, pitch?: number): void
  zoom(factor: number): void
  reset(): void
  snapshot(seat: Seat): string | null
}

interface Props {
  model: VenueModel
  config: EventConfiguration
  seat: Seat
  view: SceneView
  people: boolean
  label: string
  onPick: (seat: Seat) => void
  /** Загвар бэлэн болох (эсвэл тохиргоо солигдох) бүрд дуудагдана. */
  onReady: () => void
  ref: Ref<SeatViewerHandle>
}

/** Three.js-ийг хуудасны текст зурагдсаны дараа татна: эхний дэлгэц (LCP) хурдан гарна. */
export default function SeatViewer({ model, config, seat, view, people, label, onPick, onReady, ref }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<SeatScene | null>(null)
  const [isReady, setReadyState] = useState(false)
  const [failed, setFailed] = useState(false)
  const pick = useEffectEvent(onPick)
  const ready = useEffectEvent(onReady)

  useEffect(() => {
    let disposed = false
    let instance: SeatScene | null = null
    import('../../scene/SeatScene')
      .then(({ SeatScene }) => {
        if (disposed || !container.current) return
        instance = new SeatScene(container.current, {
          onPick: (s) => pick(s),
          onReady: () => {
            setReadyState(true)
            ready()
          },
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        })
        instance.canvas.addEventListener('webglcontextlost', () => setFailed(true))
        setScene(instance)
      })
      .catch((error: unknown) => {
        console.warn('3D харагдац эхэлсэнгүй', error)
        if (!disposed) setFailed(true)
      })
    return () => {
      disposed = true
      instance?.dispose()
    }
  }, [])

  // Дараалал чухал: загвар → суудал → горим.
  useEffect(() => scene?.setModel(model, config), [scene, model, config])
  useEffect(() => scene?.setSeat(seat), [scene, model, config, seat])
  useEffect(() => scene?.setView(view), [scene, view])
  useEffect(() => scene?.setPeopleVisible(people), [scene, people])

  useImperativeHandle(
    ref,
    () => ({
      turn: (yaw, pitch) => scene?.turn(yaw, pitch),
      zoom: (factor) => scene?.zoom(factor),
      reset: () => scene?.reset(),
      snapshot: (s) => (scene && !failed ? scene.snapshot(s) : null),
    }),
    [scene, failed],
  )

  const onKeyDown = (e: KeyboardEvent) => {
    const step = 0.12
    const actions: Record<string, () => void> = {
      ArrowLeft: () => scene?.turn(-step),
      ArrowRight: () => scene?.turn(step),
      ArrowUp: () => scene?.turn(0, step),
      ArrowDown: () => scene?.turn(0, -step),
      '+': () => scene?.zoom(1.2),
      '=': () => scene?.zoom(1.2),
      '-': () => scene?.zoom(1 / 1.2),
      '0': () => scene?.reset(),
    }
    if (!actions[e.key]) return
    e.preventDefault()
    actions[e.key]()
  }

  if (failed) {
    return (
      <EmptyState icon="cube" title="3D харагдац нээгдсэнгүй">
        <p>Таны хөтөч WebGL-ийг дэмжихгүй эсвэл хаасан байна. 2D зураглал, зай болон өнцгийн тооцоо хэвийн ажиллана.</p>
      </EmptyState>
    )
  }
  return (
    <div
      ref={container}
      className="scene"
      data-ready={isReady}
      role="application"
      aria-roledescription="3D харагдац"
      aria-label={`${label}. Сумтай товчоор эргүүлж, + болон − товчоор ойртуулна.`}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      {!isReady && <p className="scene-loading" role="status">3D загвар ачаалж байна…</p>}
    </div>
  )
}
