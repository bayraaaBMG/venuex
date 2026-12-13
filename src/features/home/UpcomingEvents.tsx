import { useState } from 'react'
import { Link } from 'react-router'
import { realEvents, realSessions } from '../../data/events'
import { inPeriod, occurrences } from '../../domain/calendar'
import { EventRow } from '../events/EventRow'

/** Нүүрт зөвхөн бодит, эх сурвалжтай арга хэмжээг харуулна. */
export function UpcomingEvents() {
  const [now] = useState(() => new Date())
  const next = inPeriod(occurrences(realEvents, realSessions), 'all', now).slice(0, 3)
  return (
    <section className="stack" aria-labelledby="events-title">
      <div className="row between">
        <h2 id="events-title">Үзвэрийн хуанли</h2>
        <Link to="/events">Хуанлиар харах</Link>
      </div>
      {next.length ? <ul className="event-list">{next.map((o) => <EventRow key={o.session.id} item={o} heading="h3" />)}</ul> : <p className="muted">Эх сурвалжтай арга хэмжээ одоогоор алга.</p>}
    </section>
  )
}
