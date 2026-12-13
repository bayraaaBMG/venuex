import { useEffect, useMemo, useRef, useState } from 'react'
import { preconnect } from 'react-dom'
import { useNavigate } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { useUrlState } from '../../app/useUrlState'
import { EmptyState, Note, VenueCard } from '../../components/ui'
import { categories, categoryLabels, filterVenues, getVenue, regions } from '../../data/venues'
import type { VenueMap } from './VenueMap'

export default function MapPage() {
  preconnect('https://tile.openstreetmap.org')
  usePageMeta('Газрын зураг', 'Үзвэр, үйлчилгээний газруудын байршлыг OpenStreetMap газрын зураг дээр харах.')
  const [params, update] = useUrlState()
  const navigate = useNavigate()
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<VenueMap | null>(null)
  const [problem, setProblem] = useState<'none' | 'tiles' | 'failed'>('none')

  const q = params.get('q') ?? ''
  const category = params.get('category') ?? ''
  const region = params.get('region') ?? ''
  const district = params.get('district') ?? ''
  const selected = getVenue(params.get('venue') ?? undefined)
  const found = useMemo(() => filterVenues({ q, category, region, district }), [q, category, region, district])
  const placed = useMemo(() => found.filter((v) => v.location), [found])

  useEffect(() => {
    let disposed = false
    let instance: VenueMap | null = null
    import('./VenueMap')
      .then(({ VenueMap }) => {
        if (disposed || !container.current) return
        instance = new VenueMap(container.current, { onOpen: (id) => navigate(`/venues/${id}`), onTileError: () => setProblem('tiles') })
        setMap(instance)
      })
      .catch(() => !disposed && setProblem('failed'))
    return () => {
      disposed = true
      instance?.destroy()
    }
  }, [navigate])

  useEffect(() => map?.show(placed, selected), [map, placed, selected])

  const set = (name: string, value: string) =>
    update({ venue: null, ...(name === 'region' && { district: null }), [name]: value })

  return (
    <div className="wrap page">
      <h1>Газрын зураг</h1>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <label className="field">
          Хайх
          <input type="search" value={q} onChange={(e) => set('q', e.target.value)} placeholder="Газрын нэр" />
        </label>
        <label className="field">
          Ангилал
          <select value={category} onChange={(e) => set('category', e.target.value)}>
            <option value="">Бүх ангилал</option>
            {categories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}
          </select>
        </label>
        <label className="field">
          Аймаг, нийслэл
          <select value={region} onChange={(e) => set('region', e.target.value)}>
            <option value="">Бүх байршил</option>
            {regions.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
      </form>

      {problem === 'tiles' && <Note>Газрын зургийн дэвсгэр бүрэн ачаалагдсангүй. Байршлын цэгүүд хэвийн ажиллана.</Note>}
      {problem === 'failed' ? (
        <EmptyState icon="map" title="Газрын зураг нээгдсэнгүй"><p>Холболтоо шалгаад хуудсаа дахин ачаална уу. Доорх жагсаалт хэвийн ажиллана.</p></EmptyState>
      ) : (
        <div ref={container} className="map-canvas" data-testid="map" role="region" aria-label="Газруудын байршлын зураг" />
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
          <div className="venue-grid">{found.slice(0, 12).map((v) => <VenueCard key={v.id} venue={v} />)}</div>
        </section>
      ) : (
        <EmptyState icon="search" title="Тохирох газар олдсонгүй"><p>Шүүлтүүрээ өөрчлөөд үзээрэй.</p></EmptyState>
      )}
    </div>
  )
}
