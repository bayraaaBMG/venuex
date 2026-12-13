import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { placeName } from '../data/place'
import { sources, statusLabels } from '../data/labels'
import { typeLabel } from '../domain/taxonomy'
import type { FactStatus, Provenance, Venue } from '../domain/types'
import type { ModelStatus } from '../engine/types'
import { toggleFavorite, useFavorites } from '../features/favorites/store'
import { Icon, type IconName } from './Icon'

const factStyle: Record<FactStatus, { tone: string; icon: IconName }> = {
  VERIFIED: { tone: 'ok', icon: 'shield' },
  OFFICIAL: { tone: 'ok', icon: 'check' },
  SOURCED: { tone: 'info', icon: 'list' },
  UNVERIFIED: { tone: 'warn', icon: 'question' },
}

export function FactBadge({ status }: { status: FactStatus }) {
  const { tone, icon } = factStyle[status]
  return (
    <span className={`badge ${tone}`} title={statusLabels[status].description}>
      <Icon name={icon} />
      {statusLabels[status].label}
    </span>
  )
}

const modelLabels: Record<ModelStatus, { tone: string; icon: IconName; label: string }> = {
  DEMO: { tone: 'warn', icon: 'alert', label: 'DEMO загвар' },
  APPROXIMATE: { tone: 'info', icon: 'question', label: 'APPROXIMATE — ойролцоо загвар' },
  VERIFIED: { tone: 'ok', icon: 'shield', label: 'VERIFIED — хэмжилттэй загвар' },
}

export function ModelBadge({ status }: { status: ModelStatus }) {
  const { tone, icon, label } = modelLabels[status]
  return (
    <span className={`badge ${tone}`}>
      <Icon name={icon} />
      {label}
    </span>
  )
}

/** Баримтын эх сурвалж, шалгасан огноо, төлөв. */
export function SourceLine({ fact }: { fact: Provenance }) {
  const source = sources[fact.source]
  return (
    <span className="row small muted">
      <FactBadge status={fact.status} />
      <span>
        {source.url ? <a href={source.url} target="_blank" rel="noopener">{source.name}</a> : source.name}
        {fact.checkedAt ? `, ${fact.checkedAt}` : ', огноо тэмдэглээгүй'}
      </span>
    </span>
  )
}

export function FavoriteButton({ venue, withLabel = false }: { venue: Pick<Venue, 'id' | 'name'>; withLabel?: boolean }) {
  const saved = useFavorites().includes(venue.id)
  return (
    <button
      type="button"
      className={withLabel ? 'button icon-label' : 'icon-button'}
      aria-pressed={saved}
      aria-label={withLabel ? undefined : `${venue.name}: хадгалах`}
      onClick={() => toggleFavorite(venue.id)}
    >
      <Icon name="heart" />
      {withLabel && (saved ? 'Хадгалсан' : 'Хадгалах')}
    </button>
  )
}

export type CardVenue = Pick<Venue, 'id' | 'name' | 'category' | 'types' | 'region' | 'soum' | 'district' | 'listing' | 'layoutId' | 'operation'>

/** `heading`: хуудасны гарчгийн шатлалыг алгасахгүйн тулд h1-ийн шууд доор байвал h2 дамжуулна. */
export function VenueCard({ venue, heading: Heading = 'h3' }: { venue: CardVenue; heading?: 'h2' | 'h3' }) {
  return (
    <article className="venue-card">
      <span className="category-mark">
        <Icon name={venue.category} />
      </span>
      <div className="body">
        <Heading>
          <Link to={`/venues/${venue.id}`}>{venue.name}</Link>
        </Heading>
        <p className="small muted">
          {typeLabel(venue.types[0])}, {placeName(venue)}
        </p>
        <div className="row tight">
          <FactBadge status={venue.listing.status} />
          {venue.operation && venue.operation.value !== 'active' && (
            <span className="badge warn"><Icon name="alert" />{venue.operation.value === 'closed' ? 'Хаагдсан' : 'Түр хаалттай'}</span>
          )}
          {venue.layoutId && <span className="badge"><Icon name="cube" />3D DEMO</span>}
        </div>
      </div>
      <FavoriteButton venue={venue} />
    </article>
  )
}

export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} />
      <h2>{title}</h2>
      {children}
    </div>
  )
}

export function Note({ icon = 'alert', plain = false, children }: { icon?: IconName; plain?: boolean; children: ReactNode }) {
  return (
    <div className={plain ? 'note plain' : 'note'}>
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="wrap page" role="status">
      <span className="sr-only">Ачаалж байна</span>
      <div className="skeleton" style={{ height: 44, width: '55%' }} />
      <div className="skeleton" style={{ height: 320 }} />
    </div>
  )
}
