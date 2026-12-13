import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { useUrlState } from '../../app/useUrlState'
import { Icon } from '../../components/Icon'
import { EmptyState, ModelBadge, Note } from '../../components/ui'
import { models, panoramas, type Model } from '../../data/media'
import type { ModelStatus } from '../../engine/types'
import { startScene, type Remote } from '../../scene/host'
import type { MediaApi, Projected } from '../../scene/protocol'
import '../../styles/viewer.css'
import './panorama.css'

const megabytes = (n: number) => `${(n / 1_000_000).toFixed(2)} МБ`
const items = [...panoramas, ...models]
const isModel = (m: (typeof items)[number]): m is Model => 'anchors' in m

export default function PanoramaPage() {
  usePageMeta('360° харагдац', 'Жишээ танхимыг 360 градусын зураг, GLB загвараар үзэх DEMO.')
  const [params, update] = useUrlState()
  const item = items.find((i) => i.id === params.get('view')) ?? items[0]
  const container = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<Remote<MediaApi> | null>(null)
  const [progress, setProgress] = useState(0)
  const [shown, setShown] = useState('')
  const [error, setError] = useState<{ id: string; text: string } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [points, setPoints] = useState<Projected[]>([])
  const hotspots = isModel(item) ? [] : item.hotspots
  const failed = error?.id === item.id || error?.id === '*'

  useEffect(() => {
    const stop = new AbortController()
    startScene('media', container.current!, (event) => {
      if (event.type === 'progress') setProgress(event.ratio)
      if (event.type === 'hotspots') setPoints(event.points)
      if (event.type === 'lost') setError({ id: '*', text: 'Хөтчийн 3D горим зогслоо.' })
    }, stop.signal)
      .then(setScene)
      .catch(() => !stop.signal.aborted && setError({ id: '*', text: 'Таны хөтөч WebGL-ийг дэмжихгүй эсвэл хаасан байна.' }))
    return () => stop.abort()
  }, [])

  useEffect(() => {
    if (!scene) return
    let current = true
    ;(isModel(item) ? scene.showModel(item.file, item.sizeBytes, item.scale, item.anchors[0]) : scene.showPanorama(item.file, item.sizeBytes, item.look, item.hotspots))
      .then(() => current && setShown(item.id))
      .catch((e: unknown) => {
        if (!current) return
        console.warn('Үзүүлэх файл нээгдсэнгүй', e)
        setError({ id: item.id, text: 'Файлыг татаж чадсангүй. Интернэт холболтоо шалгана уу.' })
      })
    return () => {
      current = false
    }
  }, [scene, item, attempt])

  const open = (id: string) => {
    setProgress(0)
    update({ view: id })
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const actions: Record<string, () => void> = {
      ArrowLeft: () => scene?.turn(-0.12), ArrowRight: () => scene?.turn(0.12), ArrowUp: () => scene?.turn(0, 0.12), ArrowDown: () => scene?.turn(0, -0.12),
      '+': () => scene?.zoom(1.2), '=': () => scene?.zoom(1.2), '-': () => scene?.zoom(1 / 1.2), '0': () => scene?.reset(),
    }
    if (!actions[e.key]) return
    e.preventDefault()
    actions[e.key]()
  }
  const ready = shown === item.id

  return (
    <div className="wrap page">
      <div className="stack">
        <div className="row between">
          <h1>360° харагдац</h1>
          <ModelBadge status={item.status as ModelStatus} />
        </div>
        <Note>
          Эдгээр нь VenueX-ийн өөрийн үүсгэсэн жишээ танхим. Бодит газрын гэрэл зураг биш. Байгууллага зөвшөөрөл өгч, зураг авахуулсны дараа бодит 360° зураг энд орно.
        </Note>
      </div>

      <div className="legend" role="group" aria-label="Үзэх зүйл сонгох">
        {items.map((i) => (
          <button key={i.id} type="button" aria-pressed={i === item} onClick={() => open(i.id)}>
            <Icon name={isModel(i) ? 'cube' : 'panorama'} size={18} />
            {isModel(i) ? 'GLB загвар' : `360°: ${i.title.split(': ')[1]}`}
          </button>
        ))}
      </div>

      <div className="media-stage">
        {failed ? (
          <EmptyState icon="panorama" title="Харагдац нээгдсэнгүй">
            <p>{error.text}</p>
            <div className="row">
              {error.id !== '*' && <button type="button" className="button" onClick={() => { setError(null); setAttempt(attempt + 1) }}>Дахин оролдох</button>}
              <Link className="button" to="/halls/theatre">2D, 3D суудлын зураглал үзэх</Link>
            </div>
          </EmptyState>
        ) : null}
        <div
          ref={container}
          className="scene"
          hidden={failed}
          role="application"
          aria-roledescription="360° харагдац"
          aria-label={`${item.title}. Сумтай товчоор эргүүлж, + болон − товчоор ойртуулна.`}
          tabIndex={0}
          data-ready={ready}
          onKeyDown={onKeyDown}
        />
        {!failed && (
          <>
            <span className="watermark">{item.status}</span>
            {!ready && (
              <p className="media-progress" role="status">
                <progress value={progress} max={1} aria-label="Татаж байна" /> Татаж байна: {Math.round(progress * 100)}%
              </p>
            )}
            {ready && hotspots.map((h, i) => points[i]?.visible && (
              h.targetId
                ? <button key={h.label} type="button" className="hotspot" style={{ left: `${points[i].x}%`, top: `${points[i].y}%` }} onClick={() => open(h.targetId!)}><Icon name="panorama" size={16} />{h.label}</button>
                : <span key={h.label} className="hotspot" style={{ left: `${points[i].x}%`, top: `${points[i].y}%` }}>{h.label}</span>
            ))}
            <div className="tool-row">
              <button type="button" className="icon-button" aria-label="Зүүн тийш эргүүлэх" onClick={() => scene?.turn(-0.3)}><Icon name="left" /></button>
              <button type="button" className="icon-button" aria-label="Тайз руу төвлөрүүлэх" onClick={() => scene?.reset()}><Icon name="reset" /></button>
              <button type="button" className="icon-button" aria-label="Баруун тийш эргүүлэх" onClick={() => scene?.turn(0.3)}><Icon name="right" /></button>
              <button type="button" className="icon-button" aria-label="Ойртуулах" onClick={() => scene?.zoom(1.25)}><Icon name="plus" /></button>
              <button type="button" className="icon-button" aria-label="Холдуулах" onClick={() => scene?.zoom(1 / 1.25)}><Icon name="minus" /></button>
            </div>
          </>
        )}
      </div>

      {isModel(item) && !failed && (
        <div className="row" role="group" aria-label="Суудлын цэг">
          {item.anchors.map((a) => <button key={a.id} type="button" className="button" disabled={!ready} onClick={() => scene?.moveTo(a)}><Icon name="seat" />{a.label}</button>)}
        </div>
      )}
      <p className="small muted">
        {item.title}. Хувилбар {item.version}, {megabytes(item.sizeBytes)}, {item.createdAt}. {item.license}.
      </p>
    </div>
  )
}
