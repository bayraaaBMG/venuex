import { useEffect, useEffectEvent, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { EmptyState } from '../../components/ui'
import type { VenueModel } from '../../engine/layouts'
import type { EventConfiguration, Seat } from '../../engine/types'
import { startScene, type Remote } from '../../scene/host'
import type { SceneView, SeatApi } from '../../scene/protocol'

export interface SeatViewerHandle {
  turn(yaw: number, pitch?: number): void
  zoom(factor: number): void
  reset(): void
  snapshot(seat: Seat): Promise<string | null>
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

/** Текст, 2D зураг дэлгэцэнд гарч, хөтөч сул болсны дараа. */
const afterPaint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => resolve(), { timeout: 1500 }) : resolve()))),
  )

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })

/** Three.js-ийг хуудасны текст зурагдсаны дараа татна: эхний дэлгэц (LCP) хурдан гарна. */
export default function SeatViewer({ model, config, seat, view, people, label, onPick, onReady, ref }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<Remote<SeatApi> | null>(null)
  const [isReady, setReadyState] = useState(false)
  const [failed, setFailed] = useState(false)
  const pick = useEffectEvent((code: string) => {
    const picked = model.byCode.get(code)
    if (picked) onPick(picked)
  })
  const ready = useEffectEvent(onReady)

  useEffect(() => {
    const stop = new AbortController()
    afterPaint()
      .then(() =>
        startScene('seat', container.current!, (event) => {
          if (event.type === 'pick') pick(event.code)
          if (event.type === 'lost') setFailed(true)
          if (event.type === 'ready') {
            setReadyState(true)
            ready()
          }
        }, stop.signal),
      )
      .then(setScene)
      .catch((error: unknown) => {
        if (stop.signal.aborted) return
        console.warn('3D харагдац эхэлсэнгүй', error)
        setFailed(true)
      })
    return () => stop.abort()
  }, [])

  // Дараалал чухал: загвар → суудал → горим.
  useEffect(() => void scene?.setModel(model.layout.id, config.id), [scene, model, config])
  useEffect(() => void scene?.setSeat(seat.code), [scene, model, config, seat])
  useEffect(() => void scene?.setView(view), [scene, view])
  useEffect(() => void scene?.setPeopleVisible(people), [scene, people])

  useImperativeHandle(
    ref,
    () => ({
      turn: (yaw, pitch) => void scene?.turn(yaw, pitch),
      zoom: (factor) => void scene?.zoom(factor),
      reset: () => void scene?.reset(),
      snapshot: async (s) => (scene && !failed ? toDataUrl(await scene.snapshot(s.code, 480, 300)) : null),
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
