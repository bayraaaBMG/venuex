import { useEffect, useMemo, useRef, useState } from 'react'
import { preconnect } from 'react-dom'
import { useNavigate } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { useUrlState } from '../../app/useUrlState'
import { EmptyState, Note, VenueCard } from '../../components/ui'
import { filterVenues, getVenue, readFilter } from '../../data/venues'
import { VenueFilters } from '../venues/Filters'
import type { Venue } from '../../domain/types'
import type { VenueMap } from './VenueMap'

/** Leaflet-ийн төлөвийг тусад нь барина. */
function MapCanvas({ venues, selected, onProblem }: { venues: Venue[]; selected?: Venue; onProblem: (problem: 'tiles' | 'failed') => void }) {
  const navigate = useNavigate()
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<VenueMap | null>(null)

  useEffect(() => {
    let disposed = false
    let instance: VenueMap | null = null
    import('./VenueMap')
      .then(({ VenueMap }) => {
        if (disposed || !container.current) return
        instance = new VenueMap(container.current, { onOpen: (id) => navigate(`/venues/${id}`), onTileError: () => onProblem('tiles') })
        setMap(instance)
      })
      .catch(() => !disposed && onProblem('failed'))
    return () => {
      disposed = true
      instance?.destroy()
    }
  }, [navigate, onProblem])

  useEffect(() => map?.show(venues, selected), [map, venues, selected])

  return <div ref={container} className="map-canvas" data-testid="map" role="region" aria-label="Газруудын байршлын зураг" />
}

export default function MapPage() {
  preconnect('https://tile.openstreetmap.org')
  usePageMeta('Газрын зураг', 'Үзвэр, үйлчилгээний газруудын байршлыг OpenStreetMap газрын зураг дээр харах.')
  const [params, update] = useUrlState()
  const [problem, setProblem] = useState<'none' | 'tiles' | 'failed'>('none')

  const selected = getVenue(params.get('venue') ?? undefined)
  const query = params.toString()
  const filter = useMemo(() => readFilter(new URLSearchParams(query)), [query])
  const found = useMemo(() => filterVenues(filter), [filter])
  const placed = useMemo(() => found.filter((v) => v.location), [found])

  // Газрын зураг ачаалагдахад, алдаа гарахад карт, шүүлтүүрийг дахин зурахгүй.
  const cards = useMemo(() => <div className="venue-grid">{found.slice(0, 12).map((v) => <VenueCard key={v.id} venue={v} />)}</div>, [found])

  return (
    <div className="wrap page">
      <h1>Газрын зураг</h1>
      <VenueFilters filter={filter} update={(changes) => update({ venue: null, ...changes })} />

      {problem === 'tiles' && <Note>Газрын зургийн дэвсгэр бүрэн ачаалагдсангүй. Байршлын цэгүүд хэвийн ажиллана.</Note>}
      {problem === 'failed' ? (
        <EmptyState icon="map" title="Газрын зураг нээгдсэнгүй"><p>Холболтоо шалгаад хуудсаа дахин ачаална уу. Доорх жагсаалт хэвийн ажиллана.</p></EmptyState>
      ) : (
        <MapCanvas venues={placed} selected={selected} onProblem={setProblem} />
      )}
      <p className="small muted" role="status">
        {placed.length} газрын байршлыг харуулж байна.
        {found.length > placed.length && ` ${found.length - placed.length} газрын координат хараахан тодорхойгүй.`}{' '}
        <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Газрын зургийн алдаа мэдээлэх</a>
      </p>

      {selected ? (
        <section className="stack" aria-label="Сонгосон газар"><h2>Сонгосон газар</h2><VenueCard venue={selected} /></section>
      ) : found.length ? (
        <section className="stack" aria-labelledby="map-list">
          <h2 id="map-list">Жагсаалтаар</h2>
          {cards}
        </section>
      ) : (
        <EmptyState icon="search" title="Тохирох газар олдсонгүй"><p>Шүүлтүүрээ өөрчлөөд үзээрэй.</p></EmptyState>
      )}
    </div>
  )
}
