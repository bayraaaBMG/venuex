import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { SourceLine } from '../../components/ui'
import { categoryLabels } from '../../data/labels'
import { localTime, type Occurrence, type SessionStatus } from '../../domain/calendar'

export const statusText: Record<SessionStatus, string> = { scheduled: '', postponed: 'Хойшилсон', cancelled: 'Цуцлагдсан', completed: 'Болж өнгөрсөн' }

const months = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар']
/** «2027 оны 7-р сарын 11–13». */
export function dateText({ from, to }: Pick<Occurrence, 'from' | 'to'>): string {
  const [y, m, d] = from.split('-').map(Number)
  const [y2, m2, d2] = to.split('-').map(Number)
  const start = `${y} оны ${months[m - 1]}ын ${d}`
  if (from === to) return start
  return y === y2 && m === m2 ? `${start}–${d2}` : `${start} – ${y2} оны ${months[m2 - 1]}ын ${d2}`
}

export function EventRow({ item, heading: Heading }: { item: Occurrence; heading: 'h2' | 'h3' }) {
  const { event, session } = item
  const west = session.timeZone === 'Asia/Hovd'
  const [, month, day] = item.from.split('-').map(Number)
  return (
    <li className="event-row" data-status={session.status}>
      <time dateTime={item.from} aria-hidden="true"><b>{day}</b>{months[month - 1]}</time>
      <div className="stack">
        <Heading>{event.title}</Heading>
        <p className="row small muted">
          <span>{dateText(item)}</span>
          {!session.allDay && <span>{localTime(session.startsAt, session.timeZone)}–{localTime(session.endsAt, session.timeZone)}{west && ' (Ховдын цаг)'}</span>}
          <span>{categoryLabels[event.category]}</span>
        </p>
        <p className="row small">
          <Icon name="pin" size={16} />
          {session.venueId ? <Link to={`/venues/${session.venueId}`}>{session.placeName}</Link> : session.layoutId ? <Link to={`/halls/${session.layoutId}?config=${session.configurationId}`}>{session.placeName}, суудлаас харах</Link> : session.placeName}
        </p>
        <p className="small">{event.description}</p>
        <div className="row small">
          {statusText[session.status] && <span className="badge warn"><Icon name="alert" />{statusText[session.status]}</span>}
          {event.kind === 'demo' ? <span className="badge warn"><Icon name="alert" />DEMO арга хэмжээ</span> : <SourceLine fact={event.source} />}
          {session.bookingUrl && <a href={session.bookingUrl} target="_blank" rel="noopener">Албан ёсны тасалбар</a>}
        </div>
      </div>
    </li>
  )
}
