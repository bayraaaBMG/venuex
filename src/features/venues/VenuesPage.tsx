import { useState } from 'react'
import { Link } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { useUrlState } from '../../app/useUrlState'
import { Icon } from '../../components/Icon'
import { EmptyState, VenueCard } from '../../components/ui'
import { filterKeys, filterVenues, readFilter } from '../../data/venues'
import { VenueFilters } from './Filters'

const PAGE_SIZE = 24

export default function VenuesPage() {
  usePageMeta('Үзвэр, үйлчилгээний газрууд', 'Монголын 21 аймаг, нийслэлийн театр, музей, кино, спортын байгууламжийг нэр, ангилал, байршлаар хайх лавлах.')
  const [params, update] = useUrlState()
  const filter = readFilter(params)
  const found = filterVenues(filter)
  const key = params.toString()
  const [page, setPage] = useState({ key, count: PAGE_SIZE })
  const limit = page.key === key ? page.count : PAGE_SIZE // шүүлт өөрчлөгдөхөд эхнээс нь харуулна
  const clear = () => update(Object.fromEntries(filterKeys.map((k) => [k, null])))

  return (
    <div className="wrap page">
      <h1>Үзвэр, үйлчилгээний газрууд</h1>
      <VenueFilters filter={filter} update={update} />

      <div className="row between">
        <p role="status" className="muted">{found.length} газар олдлоо</p>
        <Link to={`/map?${params}`} className="row"><Icon name="map" />Газрын зураг дээр харах</Link>
      </div>

      {found.length ? (
        <>
          <div className="venue-grid">{found.slice(0, limit).map((v) => <VenueCard key={v.id} venue={v} heading="h2" />)}</div>
          {found.length > limit && (
            <button type="button" className="button" style={{ justifySelf: 'center' }} onClick={() => setPage({ key, count: limit + PAGE_SIZE })}>
              Дараагийн {Math.min(PAGE_SIZE, found.length - limit)} газрыг харах
            </button>
          )}
        </>
      ) : (
        <EmptyState icon="search" title="Тохирох газар олдсонгүй">
          <p>Хайлтын үгээ богиносгох эсвэл шүүлтүүрээ цэвэрлээд үзээрэй. Манай лавлахад бүх газар хараахан ороогүй.</p>
          <button type="button" className="button primary" onClick={clear}>Шүүлтүүр цэвэрлэх</button>
        </EmptyState>
      )}
    </div>
  )
}
