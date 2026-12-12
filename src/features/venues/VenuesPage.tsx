import { useState } from 'react'
import { Link } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { useUrlState } from '../../app/useUrlState'
import { Icon } from '../../components/Icon'
import { EmptyState, VenueCard } from '../../components/ui'
import { categories, categoryLabels, districts, filterVenues, regions } from '../../data/venues'

const PAGE_SIZE = 24

export default function VenuesPage() {
  usePageMeta('Үзвэр, үйлчилгээний газрууд', 'Монголын 21 аймаг, нийслэлийн театр, музей, кино, спортын байгууламжийг нэр, ангилал, байршлаар хайх лавлах.')
  const [params, update] = useUrlState()
  const get = (key: string) => params.get(key) ?? ''
  const filter = { q: get('q'), category: get('category'), region: get('region'), district: get('district') }
  const found = filterVenues(filter)
  const key = params.toString()
  const [page, setPage] = useState({ key, count: PAGE_SIZE })
  const limit = page.key === key ? page.count : PAGE_SIZE // шүүлт өөрчлөгдөхөд эхнээс нь харуулна

  const set = (name: string, value: string) =>
    update({ [name]: value, ...(name === 'region' && { district: null }) })
  const clear = () => update({ q: null, category: null, region: null, district: null })

  return (
    <div className="wrap page">
      <h1>Үзвэр, үйлчилгээний газрууд</h1>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="field wide">
          Хайх
          <input type="search" value={filter.q} onChange={(e) => set('q', e.target.value)} placeholder="Газрын нэр, аймаг, дүүрэг" />
        </label>
        <label className="field">
          Ангилал
          <select value={filter.category} onChange={(e) => set('category', e.target.value)}>
            <option value="">Бүх ангилал</option>
            {categories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}
          </select>
        </label>
        <label className="field">
          Аймаг, нийслэл
          <select value={filter.region} onChange={(e) => set('region', e.target.value)}>
            <option value="">Бүх байршил</option>
            {regions.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        {filter.region === 'Улаанбаатар' && (
          <label className="field">
            Дүүрэг
            <select value={filter.district} onChange={(e) => set('district', e.target.value)}>
              <option value="">Бүх дүүрэг</option>
              {districts.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
        )}
      </form>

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
