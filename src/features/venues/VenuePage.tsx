import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { NotFound } from '../../app/NotFound'
import { usePageMeta } from '../../app/usePageMeta'
import { Icon } from '../../components/Icon'
import { FavoriteButton, ModelBadge, SourceLine } from '../../components/ui'
import { placeName } from '../../data/place'
import { categoryLabels, getVenue, sources } from '../../data/venues'
import type { Fact, Venue } from '../../domain/types'
import { getLayout } from '../../engine/layouts'
import { bookingLinks } from '../../integrations/tickets/registry'

const wheelchairLabels: Record<string, string> = {
  yes: 'Тэргэнцэртэй хүн нэвтрэх боломжтой',
  limited: 'Тэргэнцэртэй хүн хэсэгчлэн нэвтэрнэ',
  no: 'Тэргэнцэртэй хүн нэвтрэх боломжгүй',
}

export default function VenuePage() {
  const venue = getVenue(useParams().venueId)
  return venue ? <VenueDetail venue={venue} /> : <NotFound />
}

function FactRow<T>({ label, fact, children }: { label: string; fact?: Fact<T>; children: (value: T) => ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      {fact ? (
        <dd>
          <span className="value">{children(fact.value)}</span>
          {fact.note && <span className="small muted">{fact.note}</span>}
          <SourceLine fact={fact} />
        </dd>
      ) : (
        <dd className="muted">Мэдээлэл хараахан алга</dd>
      )}
    </div>
  )
}

function VenueDetail({ venue }: { venue: Venue }) {
  const place = placeName(venue)
  usePageMeta(venue.name, `${venue.name}, ${place}: байршил, холбоо барих мэдээлэл, эх сурвалж.${venue.layoutId ? ' 3D жишээ загвар дээр суудлын харагдац турших.' : ''}`)
  const query = encodeURIComponent(`${venue.name} ${venue.region} Монгол`)
  const hint = venue.hintSource && sources[venue.hintSource]
  const bookings = bookingLinks(venue)

  return (
    <div className="wrap page">
      <div className="stack">
        <nav className="small" aria-label="Байршил"><Link to="/venues">Бүх газар</Link></nav>
        <div className="row between">
          <h1>{venue.name}</h1>
          <FavoriteButton venue={venue} withLabel />
        </div>
        <p className="muted row"><Icon name={venue.category} />{categoryLabels[venue.category]}, {place}</p>
      </div>

      <div className="split">
        <section className="stack" aria-labelledby="facts-title">
          <h2 id="facts-title">Мэдээлэл</h2>
          <dl className="facts">
            <div>
              <dt>Бүртгэл</dt>
              <dd>
                <SourceLine fact={venue.listing} />
                {venue.osmName && venue.osmName !== venue.name && <span className="small muted">OpenStreetMap дахь нэр: {venue.osmName}</span>}
                {hint && <span className="small muted">Нэмэлт лавлагаа: <a href={hint.url} target="_blank" rel="noopener">{hint.name}</a></span>}
              </dd>
            </div>
            <FactRow label="Хаяг" fact={venue.address}>{(v) => v}</FactRow>
            <FactRow label="Байршил" fact={venue.location}>
              {(v) => <Link to={`/map?venue=${venue.id}`}>{v.lat.toFixed(4)}, {v.lng.toFixed(4)} — зураг дээр харах</Link>}
            </FactRow>
            <FactRow label="Багтаамж" fact={venue.capacity}>{(v) => `${v.toLocaleString('mn-MN')} суудал`}</FactRow>
            <FactRow label="Вэбсайт" fact={venue.website}>{(v) => <a href={v} target="_blank" rel="noopener">{new URL(v).hostname}</a>}</FactRow>
            <FactRow label="Утас" fact={venue.phone}>{(v) => <a href={`tel:${v.replace(/\s/g, '')}`}>{v}</a>}</FactRow>
            {venue.email && <FactRow label="И-мэйл" fact={venue.email}>{(v) => <a href={`mailto:${v}`}>{v}</a>}</FactRow>}
            <FactRow label="Хүртээмж" fact={venue.wheelchair}>{(v) => wheelchairLabels[v] ?? v}</FactRow>
          </dl>
        </section>

        <div className="stack">
          {venue.layoutId && (
            <section className="panel" aria-labelledby="seats-title">
              <h2 id="seats-title">Суудлын харагдац</h2>
              <div><ModelBadge status={getLayout(venue.layoutId).status} /></div>
              <p>«{getLayout(venue.layoutId).name}» төрлийн жишээ загвар. Энэ газрын бодит хэмжилт хараахан хийгдээгүй.</p>
              <Link className="button primary" to={`/venues/${venue.id}/seats`}><Icon name="cube" />3D загвар дээр турших</Link>
            </section>
          )}
          <section className="panel" aria-labelledby="ticket-title">
            <h2 id="ticket-title">Тасалбар</h2>
            <p>VenueX тасалбар борлуулахгүй. Хуваарь, үнэ, сул суудлыг борлуулагчийн сайтаас шалгана уу.</p>
            {bookings.map(({ provider, url }) => (
              <a key={provider.id} className="button" href={url} target="_blank" rel="noopener">{provider.name} дээр шалгах<Icon name="external" size={18} /></a>
            ))}
          </section>
          <section className="panel" aria-labelledby="route-title">
            <h2 id="route-title">Замын заавар</h2>
            {venue.osmRef && <a className="button" href={`https://www.openstreetmap.org/${venue.osmRef}`} target="_blank" rel="noopener">OpenStreetMap дээр нээх<Icon name="external" size={18} /></a>}
            <a className="button" href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noopener">Google Maps дээр хайх<Icon name="external" size={18} /></a>
          </section>
        </div>
      </div>
    </div>
  )
}
