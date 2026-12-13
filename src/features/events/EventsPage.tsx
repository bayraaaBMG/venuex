import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { useUrlState } from '../../app/useUrlState'
import { Icon, type IconName } from '../../components/Icon'
import { EmptyState, Note } from '../../components/ui'
import { categories, categoryLabels } from '../../data/labels'
import { demoEvents, realEvents, realSessions } from '../../data/events'
import { addDays, inPeriod, localDay, monthGrid, occurrences, periodLabels, type Occurrence, type Period } from '../../domain/calendar'
import { ticketProviders } from '../../integrations/tickets/registry'
import { EventRow } from './EventRow'

const views: { id: 'list' | 'calendar' | 'map'; label: string; icon: IconName }[] = [
  { id: 'list', label: 'Жагсаалт', icon: 'list' },
  { id: 'calendar', label: 'Хуанли', icon: 'calendar' },
  { id: 'map', label: 'Газрын зураг', icon: 'map' },
]
const weekdays = ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня']

export default function EventsPage() {
  usePageMeta('Үзвэр, арга хэмжээ', 'Арга хэмжээний хуанли: өдөр, долоо хоног, сар, ангилал, байршлаар шүүж, жагсаалт, хуанли, газрын зургаар харна.')
  const [params, update] = useUrlState()
  const [now] = useState(() => new Date())
  const demo = params.get('demo') === '1'
  const period = (Object.hasOwn(periodLabels, params.get('period') ?? '') ? params.get('period') : 'all') as Period
  const view = views.find((v) => v.id === params.get('view'))?.id ?? 'list'
  const category = params.get('category') ?? ''
  const region = params.get('region') ?? ''
  const q = (params.get('q') ?? '').toLowerCase()

  const all = useMemo(() => {
    const source = demo ? demoEvents(now) : { events: realEvents, sessions: realSessions }
    return occurrences(source.events, source.sessions)
  }, [demo, now])
  const regions = [...new Set(all.map((o) => o.session.region).filter((r) => r !== undefined))]
  const matched = all.filter(
    (o) =>
      (!category || o.event.category === category) &&
      (!region || o.session.region === region) &&
      (!q || `${o.event.title} ${o.session.placeName}`.toLowerCase().includes(q)),
  )
  const found = inPeriod(matched, period, now)

  return (
    <div className="wrap page">
      <div className="stack">
        <h1>Үзвэр, арга хэмжээ</h1>
        <div className="segmented" role="group" aria-label="Арга хэмжээний төрөл">
          <button type="button" aria-pressed={!demo} onClick={() => update({ demo: null, region: null })}>Бодит</button>
          <button type="button" aria-pressed={demo} onClick={() => update({ demo: '1', region: null })}>DEMO жишээ</button>
        </div>
      </div>
      {demo ? (
        <Note>Энэ хэсгийн бүх арга хэмжээ зохиомол. Хуанли, тайзны тохиргоо хэрхэн ажиллахыг үзүүлнэ.</Note>
      ) : (
        <Note plain icon="list">Зөвхөн эх сурвалжаар нотлогдсон арга хэмжээг оруулна. Тасалбарын системтэй гэрээ хийгээгүй тул хуваарь бүрэн биш.</Note>
      )}

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="field wide">
          Хайх
          <input type="search" value={params.get('q') ?? ''} onChange={(e) => update({ q: e.target.value })} placeholder="Арга хэмжээ, газрын нэр" />
        </label>
        <label className="field">
          Хугацаа
          <select value={period} onChange={(e) => update({ period: e.target.value === 'all' ? null : e.target.value })}>
            {(Object.keys(periodLabels) as Period[]).map((p) => <option key={p} value={p}>{periodLabels[p]}</option>)}
          </select>
        </label>
        <label className="field">
          Ангилал
          <select value={category} onChange={(e) => update({ category: e.target.value })}>
            <option value="">Бүх ангилал</option>
            {categories.filter((c) => all.some((o) => o.event.category === c)).map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}
          </select>
        </label>
        {regions.length > 0 && (
          <label className="field">
            Байршил
            <select value={region} onChange={(e) => update({ region: e.target.value })}>
              <option value="">Бүх байршил</option>
              {regions.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
        )}
      </form>

      <div className="row between">
        <p role="status" className="muted">{found.length} арга хэмжээ</p>
        <div className="segmented" role="group" aria-label="Харагдац">
          {views.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => update({ view: v.id === 'list' ? null : v.id })}><Icon name={v.icon} size={18} />{v.label}</button>
          ))}
        </div>
      </div>

      {view === 'calendar' ? (
        <Calendar list={matched} today={localDay(now, 'Asia/Ulaanbaatar')} month={params.get('month')} onMonth={(m) => update({ month: m })} />
      ) : view === 'map' ? (
        <EventMap list={found} />
      ) : found.length ? (
        <ul className="event-list">{found.map((o) => <EventRow key={o.session.id} item={o} heading="h2" />)}</ul>
      ) : (
        <EmptyState icon="calendar" title="Энэ хугацаанд арга хэмжээ алга">
          <p>Хугацаагаа өргөсгөх эсвэл доорх албан ёсны хуудсуудаас шалгана уу.</p>
        </EmptyState>
      )}

      <section className="stack" aria-labelledby="providers-title">
        <h2 id="providers-title">Тасалбарын албан ёсны хуудсууд</h2>
        <p className="lead">Хуваарь, үнэ, сул суудлыг борлуулагчийн өөрийн сайтаас шалгана. VenueX төлбөр, захиалга хүлээж авахгүй.</p>
        <dl className="facts">
          {ticketProviders.map((p) => (
            <div key={p.id}>
              <dt>{p.name}</dt>
              <dd>
                {p.description}
                <a className="button" href={p.homeUrl} target="_blank" rel="noopener">Сайт руу очих<Icon name="external" size={18} /></a>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}

function Calendar({ list, today, month, onMonth }: { list: Occurrence[]; today: string; month: string | null; onMonth: (month: string | null) => void }) {
  const upcoming = list.find((o) => o.to >= today)
  const shown = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : (upcoming && upcoming.from > today ? upcoming.from : today).slice(0, 7)
  const [year, number] = shown.split('-').map(Number)
  const days = monthGrid(shown)
  const inMonth = list.filter((o) => o.from.slice(0, 7) <= shown && o.to.slice(0, 7) >= shown)
  return (
    <section className="stack" aria-labelledby="month-title">
      <div className="row between">
        <h2 id="month-title" aria-live="polite">{year} оны {number}-р сар</h2>
        <div className="row">
          <button type="button" className="icon-button" aria-label="Өмнөх сар" onClick={() => onMonth(addDays(`${shown}-01`, -1).slice(0, 7))}><Icon name="left" /></button>
          <button type="button" className="button" onClick={() => onMonth(today.slice(0, 7))}>Энэ сар</button>
          <button type="button" className="icon-button" aria-label="Дараагийн сар" onClick={() => onMonth(addDays(`${shown}-28`, 7).slice(0, 7))}><Icon name="right" /></button>
        </div>
      </div>
      <table className="calendar">
        <thead><tr>{weekdays.map((d) => <th key={d} scope="col">{d}</th>)}</tr></thead>
        <tbody>
          {Array.from({ length: days.length / 7 }, (_, w) => (
            <tr key={days[w * 7]}>
              {days.slice(w * 7, w * 7 + 7).map((day) => {
                const own = list.filter((o) => o.from <= day && o.to >= day)
                return (
                  <td key={day} data-outside={day.slice(0, 7) !== shown || undefined} data-today={day === today || undefined} data-busy={own.length > 0 || undefined}>
                    <span className="day">{Number(day.slice(8))}</span>
                    {own.map((o) => <span key={o.session.id} className="event-chip" data-status={o.session.status}>{o.event.title}</span>)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {inMonth.length ? <ul className="event-list">{inMonth.map((o) => <EventRow key={o.session.id} item={o} heading="h3" />)}</ul> : <p className="muted">Энэ сард арга хэмжээ алга.</p>}
    </section>
  )
}

function EventMap({ list }: { list: Occurrence[] }) {
  const container = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  const ids = [...new Set(list.map((o) => o.session.venueId).filter((id) => id !== undefined))].join()
  useEffect(() => {
    if (!ids) return
    let disposed = false
    let destroy = () => {}
    // Бүтэн лавлах, Leaflet хоёрыг зөвхөн газрын зураг нээхэд татна.
    Promise.all([import('../map/VenueMap'), import('../../data/venues')])
      .then(([{ VenueMap }, { getVenue }]) => {
        if (disposed || !container.current) return
        const map = new VenueMap(container.current, { onOpen: (id) => navigate(`/venues/${id}`), onTileError: () => {} })
        destroy = () => map.destroy()
        map.show(ids.split(',').map(getVenue).filter((v) => v !== undefined))
      })
      .catch(() => !disposed && setFailed(true))
    return () => {
      disposed = true
      destroy()
    }
  }, [ids, navigate])
  if (!ids || failed) {
    return <EmptyState icon="map" title={failed ? 'Газрын зураг нээгдсэнгүй' : 'Зурагт харуулах байршил алга'}><p>Арга хэмжээг жагсаалт, хуанлиар үзнэ үү.</p></EmptyState>
  }
  return (
    <div className="stack">
      <div ref={container} className="map-canvas" role="region" aria-label="Арга хэмжээний байршил" />
      <ul className="event-list">{list.filter((o) => o.session.venueId).map((o) => <EventRow key={o.session.id} item={o} heading="h2" />)}</ul>
    </div>
  )
}
