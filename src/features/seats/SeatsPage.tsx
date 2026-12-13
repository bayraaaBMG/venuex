import { use, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { NotFound } from '../../app/NotFound'
import { usePageMeta } from '../../app/usePageMeta'
import { useUrlState } from '../../app/useUrlState'
import { Icon } from '../../components/Icon'
import { ModelBadge, Note } from '../../components/ui'
import { getVenue } from '../../data/venues'
import { defaultSeat, isLayoutId, loadVenueModel, openSeats, pilotLayouts, type VenueModel } from '../../engine/layouts'
import type { LayoutId, Seat, SeatCategory } from '../../engine/types'
import { runs } from '../../engine/recommend'
import { nearestExit, seatMetrics, seatVisibility } from '../../engine/view'
import { bookingLinks } from '../../integrations/tickets/registry'
import type { Venue } from '../../domain/types'
import { Recommendations } from './Recommendations'
import { SeatMap, type SeatFilter } from './SeatMap'
import SeatViewer, { type SeatViewerHandle } from './SeatViewer'
import '../../styles/viewer.css'
import './seats.css'

const MAX_COMPARED = 3
const categoryNames: Record<SeatCategory, string> = { vip: 'VIP', standard: 'Энгийн', economy: 'Эконом' }
const filterNames: Record<SeatFilter, string> = { all: 'Бүгд', ...categoryNames, accessible: 'Хүртээмжтэй' }

const numbers = new Intl.NumberFormat('mn-MN')
const metres = (n: number) => `${n.toFixed(1)} м`
const degrees = (n: number) => `${Math.round(n)}°`
const vertical = (n: number) => (Math.abs(n) < 0.5 ? 'Шулуун' : `${degrees(Math.abs(n))} ${n < 0 ? 'доош' : 'дээш'}`)
const range = (seats: Seat[], pick: (s: Seat) => number) => [...new Set(seats.map(pick))].sort((a, b) => a - b)

export default function SeatsPage() {
  const { venueId, layoutId } = useParams()
  const venue = getVenue(venueId)
  const id = venueId ? venue?.layoutId : layoutId
  const layout = id ?? undefined
  if (!isLayoutId(layout)) return <NotFound />
  // key: өөр танхим руу шилжихэд дотоод төлөв цэвэрлэгдэнэ.
  return <LoadedPicker key={`${venueId}/${layout}`} venue={venue} layout={layout} />
}

const LoadedPicker = ({ venue, layout }: { venue?: Venue; layout: LayoutId }) => <SeatPicker venue={venue} model={use(loadVenueModel(layout))} />

function SeatPicker({ venue, model }: { venue?: Venue; model: VenueModel }) {
  const { layout, byCode } = model
  const [params, update] = useUrlState()
  const [view, setView] = useState<'seat' | 'overview' | 'map'>('seat')
  const [people, setPeople] = useState(true)
  const [filter, setFilter] = useState<SeatFilter>('all')
  const [fullscreen, setFullscreen] = useState(false)
  const [snapshots, setSnapshots] = useState<Record<string, string>>({})
  const [sceneVersion, setSceneVersion] = useState(0)
  const viewer = useRef<SeatViewerHandle>(null)
  /** Зургийг нь аль хэдийн хүссэн суудлууд. */
  const captured = useRef(new Set<string>())
  const stage = useRef<HTMLDivElement>(null)

  const title = venue ? `${venue.name}: суудлын харагдац` : `${layout.name}: загвар танхим`
  usePageMeta(title, `${title}. Суудлаа сонгож, тайз хүртэлх зай, харах өнцөг, халхлалтыг 3D DEMO загвар дээр туршина.`)

  // URL бол үнэний эх сурвалж: холбоосыг хуваалцахад яг тэр суудал нээгдэнэ. Буруу утгыг анхдагчаар солино.
  const config = layout.configurations.find((c) => c.id === params.get('config')) ?? layout.configurations[0]
  const seats = useMemo(() => openSeats(model, config), [model, config])
  const isOpen = (s: Seat | undefined): s is Seat => !!s && !config.closedSections.includes(s.section)
  const requested = byCode.get(params.get('seat') ?? '')
  const seat = isOpen(requested) ? requested : defaultSeat(model, config)
  const compareParam = params.get('compare') ?? ''
  const compared = useMemo(
    () =>
      [...new Set(compareParam.split(','))]
        .map((code) => byCode.get(code))
        .filter((s): s is Seat => !!s && !config.closedSections.includes(s.section))
        .slice(0, MAX_COMPARED),
    [compareParam, byCode, config],
  )

  const select = (s: Seat) => update({ seat: s.code })

  const metrics = useMemo(() => seatMetrics(seat, config), [seat, config])
  const exit = nearestExit(seat, layout.doorways)
  const visibility = useMemo(() => seatVisibility(seat, model.seats, config, layout.structures), [seat, model, config, layout])

  // Харьцуулах суудлуудын зургийг 3D бэлэн болсон үед нэг удаа авна.
  useEffect(() => {
    if (!sceneVersion) return
    for (const s of compared) {
      const key = `${config.id}/${s.code}`
      if (captured.current.has(key)) continue
      captured.current.add(key)
      viewer.current?.snapshot(s).then((image) => image && setSnapshots((all) => ({ ...all, [key]: image }))).catch(() => captured.current.delete(key))
    }
  }, [compared, config, sceneVersion])

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === stage.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // iPhone Safari Fullscreen API-г элемент дээр дэмждэггүй тул CSS-ээр дэлгэц дүүргэнэ.
  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.fullscreenElement && setFullscreen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [fullscreen])
  const toggleFullscreen = async () => {
    if (document.fullscreenElement) return document.exitFullscreen()
    if (fullscreen) return setFullscreen(false)
    try {
      await stage.current!.requestFullscreen()
    } catch {
      setFullscreen(true)
    }
  }

  const inSection = seats.filter((s) => s.section === seat.section)
  const inRow = inSection.filter((s) => s.row === seat.row)
  const together = runs(inRow).find((r) => r.includes(seat))!
  const section = layout.sections.find((s) => s.id === seat.section)!
  const rowWord = section.shape.type === 'tables' ? 'Ширээ' : 'Эгнээ'
  const seatName = (s: Seat) => `${layout.sections.find((x) => x.id === s.section)!.name}, ${s.row}-р ${rowWord.toLowerCase()}, ${s.number}-р суудал`
  const pickIn = (list: Seat[]) => select(list.find((s) => s.number === seat.number) ?? list[Math.floor(list.length / 2)])

  const isCompared = compared.some((s) => s.code === seat.code)
  const setCompared = (list: Seat[]) => update({ compare: list.map((s) => s.code).join(','), seat: seat.code })

  const filters = (['all', 'vip', 'standard', 'economy', 'accessible'] as const).filter((f) => f === 'all' || seats.some((s) => (f === 'accessible' ? s.accessible : s.category === f)))
  const blockers = [
    visibility.blockedByStructure > 0 && `${visibility.obstacles.join(', ').toLowerCase()} ${visibility.blockedByStructure}%`,
    visibility.blockedByPeople > 0 && `урд талын үзэгчид ${visibility.blockedByPeople}%`,
  ].filter(Boolean)

  return (
    <div className="wrap page seats-page">
      <div className="stack">
        <nav aria-label="Байршил" className="small">
          {venue ? <Link to={`/venues/${venue.id}`}>{venue.name}</Link> : <Link to="/">Нүүр</Link>}
        </nav>
        <div className="row between">
          <h1>{venue ? 'Суудлаа сонгох' : layout.name}</h1>
          <ModelBadge status={layout.status} />
        </div>
        {layout.status === 'DEMO' && (
          <Note>
            {venue && pilotLayouts.includes(layout.id)
              ? `Туршилтын DEMO загвар. ${venue.name}-ийн бодит суудлын байрлал биш: зураг төсөл, хэмжилт авсны дараа нарийвчилна.`
              : venue ? `Энэ бол «${layout.name}» төрлийн жишээ загвар. ${venue.name}-ийн бодит суудлын байрлал биш.` : 'Энэ бол жишээ загвар. Аль ч бодит танхимын хэмжилт биш.'}{' '}
            Сул суудал, үнийн мэдээлэл агуулаагүй.
          </Note>
        )}
      </div>

      <div className="row between toolbar">
        {layout.configurations.length > 1 && (
          <label className="field config-field">
            Тайзны байрлал
            <select value={config.id} onChange={(e) => update({ config: e.target.value, seat: seat.code })}>
              {layout.configurations.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
        )}
        <div className="segmented" role="group" aria-label="Харах горим">
          <button type="button" aria-pressed={view === 'seat'} onClick={() => setView('seat')}><Icon name="seat" size={18} />Суудлаас</button>
          <button type="button" aria-pressed={view === 'overview'} onClick={() => setView('overview')}><Icon name="cube" size={18} />3D тойм</button>
          <button type="button" className="map-tab" aria-pressed={view === 'map'} onClick={() => setView('map')}><Icon name="grid" size={18} />2D зураг</button>
        </div>
      </div>

      <div className="seat-layout" data-view={view}>
        <div ref={stage} className={`stage-panel${fullscreen ? ' is-fullscreen' : ''}`}>
          <SeatViewer
            ref={viewer}
            model={model}
            config={config}
            seat={seat}
            view={view === 'overview' ? 'overview' : 'seat'}
            people={people}
            label={view === 'overview' ? 'Танхимын 3D тойм' : `${seatName(seat)}-аас харагдах байдал`}
            onPick={select}
            onReady={() => setSceneVersion((v) => v + 1)}
          />
          <span className="watermark">{layout.status}</span>
          <div className="tool-stack">
            <button type="button" className="icon-button" aria-label={fullscreen ? 'Бүтэн дэлгэцээс гарах' : 'Бүтэн дэлгэцээр харах'} onClick={toggleFullscreen}><Icon name={fullscreen ? 'shrink' : 'expand'} /></button>
            <button type="button" className="icon-button" aria-label="Ойртуулах" onClick={() => viewer.current?.zoom(1.25)}><Icon name="plus" /></button>
            <button type="button" className="icon-button" aria-label="Холдуулах" onClick={() => viewer.current?.zoom(1 / 1.25)}><Icon name="minus" /></button>
          </div>
          <div className="tool-row">
            <button type="button" className="icon-button" aria-label="Зүүн тийш эргүүлэх" onClick={() => viewer.current?.turn(-0.2)}><Icon name="left" /></button>
            <button type="button" className="icon-button" aria-label="Тайз руу төвлөрүүлэх" onClick={() => viewer.current?.reset()}><Icon name="reset" /></button>
            <button type="button" className="icon-button" aria-label="Баруун тийш эргүүлэх" onClick={() => viewer.current?.turn(0.2)}><Icon name="right" /></button>
            <button type="button" className="icon-button" aria-label="Бусад үзэгчийг харуулах" aria-pressed={people} onClick={() => setPeople(!people)}><Icon name="people" /></button>
          </div>
        </div>

        <div className="map-panel">
          <SeatMap seats={seats} config={config} structures={layout.structures} doorways={layout.doorways} status={layout.status} selected={seat} compared={compared} filter={filter} onSelect={select} />
          <div className="legend" role="group" aria-label="Суудлын ангиллаар шүүх">
            {filters.map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f !== 'all' && <i className={`swatch ${f}`} />}
                {filterNames[f]}
              </button>
            ))}
          </div>
          <div className="seat-selects">
            <label className="field">
              Сектор
              <select value={seat.section} onChange={(e) => pickIn(seats.filter((s) => s.section === e.target.value && s.row === 1))}>
                {layout.sections.filter((s) => !config.closedSections.includes(s.id)).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              {rowWord}
              <select value={seat.row} onChange={(e) => pickIn(inSection.filter((s) => s.row === Number(e.target.value)))}>
                {range(inSection, (s) => s.row).map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <label className="field">
              Суудал
              <select value={seat.number} onChange={(e) => select(inRow.find((s) => s.number === Number(e.target.value))!)}>
                {range(inRow, (s) => s.number).map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
          </div>
          {view === 'map' && (
            <button type="button" className="button primary map-only" onClick={() => setView('seat')}><Icon name="seat" />Энэ суудлаас харах</button>
          )}
        </div>
      </div>

      <section className="seat-summary" aria-label="Сонгосон суудал">
        <div className="row between">
          <div>
            <h2 aria-live="polite" data-testid="selected-seat">{seatName(seat)}</h2>
            <p className="muted row small">
              {categoryNames[seat.category]}
              {seat.accessible && <span className="badge info"><Icon name="wheelchair" />Хүртээмжтэй суудал</span>}
              {seat.companion && <span className="badge info"><Icon name="people" />Хамтрагчийн суудал</span>}
            </p>
          </div>
          <div className="row">
            <button type="button" className="button" disabled={isCompared || compared.length === MAX_COMPARED} onClick={() => setCompared([...compared, seat])}>
              <Icon name="plus" />
              {isCompared ? 'Харьцуулалтад орсон' : compared.length === MAX_COMPARED ? `Дээд тал нь ${MAX_COMPARED} суудал` : 'Харьцуулалтад нэмэх'}
            </button>
            {venue && <a className="button primary" href={bookingLinks(venue)[0].url} target="_blank" rel="noopener"><Icon name="ticket" />{bookingLinks(venue)[0].provider.name}</a>}
          </div>
        </div>
        <dl className="metrics">
          <div><dt>{config.focusLabel} хүртэл</dt><dd data-testid="distance">{metres(metrics.distance)}</dd></div>
          <div><dt>Хажуу өнцөг</dt><dd>{metrics.horizontalAngle === null ? 'Бүх талаас' : degrees(metrics.horizontalAngle)}</dd></div>
          <div><dt>Харц</dt><dd>{vertical(metrics.verticalAngle)}</dd></div>
          <div><dt>Чөлөөтэй харагдах хэсэг</dt><dd data-testid="visibility">{visibility.visible}%</dd></div>
          {exit && <div><dt>Ойрын гарц</dt><dd data-testid="exit">{metres(exit.distance)}</dd></div>}
          <div><dt>Зэрэгцээ суудал</dt><dd>{together.length}</dd></div>
        </dl>
        <p className="small muted">
          {blockers.length ? `Халхалж байгаа: ${blockers.join('; ')}.` : 'Загварт халхлах зүйл илрээгүй.'} Танхим дүүрэн, бүх үзэгч ижил өндөртэй гэж тооцов.{exit && ' Гарц хүртэлх зай нь шулуун шугамаар, DEMO байрлалаас.'}
        </p>
      </section>

      <Recommendations model={model} config={config} seatName={seatName} onSelect={(s) => { select(s); setView('seat'); stage.current?.scrollIntoView({ block: 'center' }) }} />

      {compared.length > 0 && (
        <section className="stack" aria-labelledby="compare-title">
          <div className="row between">
            <h2 id="compare-title">Суудал харьцуулах</h2>
            <button type="button" className="button" onClick={() => setCompared([])}>Цэвэрлэх</button>
          </div>
          <ul className="compare">
            {compared.map((s) => {
              const m = seatMetrics(s, config)
              const v = seatVisibility(s, model.seats, config, layout.structures)
              const image = snapshots[`${config.id}/${s.code}`]
              return (
                <li key={s.code}>
                  <button type="button" className="compare-view" onClick={() => { select(s); setView('seat') }} aria-label={`${seatName(s)}: энэ суудлаас харах`}>
                    {image ? <img src={image} alt="" width={480} height={300} /> : <span className="compare-placeholder"><Icon name="seat" /></span>}
                  </button>
                  <div className="row between">
                    <h3>{seatName(s)}</h3>
                    <button type="button" className="icon-button" aria-label={`${seatName(s)}: харьцуулалтаас хасах`} onClick={() => setCompared(compared.filter((x) => x !== s))}><Icon name="close" size={18} /></button>
                  </div>
                  <dl>
                    <div><dt>Зай</dt><dd>{metres(m.distance)}</dd></div>
                    <div><dt>Хажуу өнцөг</dt><dd>{m.horizontalAngle === null ? '—' : degrees(m.horizontalAngle)}</dd></div>
                    <div><dt>Харагдах хэсэг</dt><dd>{v.visible}%</dd></div>
                  </dl>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <p className="small muted">
        Загварт {numbers.format(seats.length)} суудал нээлттэй байна. Энэ тоо нь бодит багтаамж биш.
      </p>
    </div>
  )
}
