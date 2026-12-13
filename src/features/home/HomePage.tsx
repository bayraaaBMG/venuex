import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { Icon, type IconName } from '../../components/Icon'
import { FactBadge, VenueCard, type CardVenue } from '../../components/ui'
import { categories, categoryLabels, statusLabels } from '../../data/labels'
import summary from '../../data/summary.json'
import type { FactStatus } from '../../domain/types'
import { layoutIds, layoutNames, pilotLayouts } from '../../engine/layouts'
import { HeroPlan } from './HeroPlan'
import { UpcomingEvents } from './UpcomingEvents'

const featured = summary.featured as CardVenue[]
const regions = Object.keys(summary.byRegion).sort((a, b) => a.localeCompare(b, 'mn'))
const statuses: FactStatus[] = ['VERIFIED', 'OFFICIAL', 'SOURCED', 'UNVERIFIED']
const journey: { icon: IconName; title: string; text: string }[] = [
  { icon: 'search', title: 'Газраа олох', text: 'Нэр, төрөл, аймаг, дүүргээр хайна.' },
  { icon: 'grid', title: 'Танхим, тайзаа сонгох', text: 'Сагсан бөмбөг, концерт, бокс: нэг танхим хэд хэдэн зохион байгуулалттай.' },
  { icon: 'seat', title: 'Суудлаас харах', text: 'Зай, өнцөг, халхлалтыг 3D загвар дээр шалгана.' },
  { icon: 'people', title: 'Харьцуулах', text: 'Гурван суудлыг зэрэгцүүлж, аль нь тохирохыг шийднэ.' },
  { icon: 'ticket', title: 'Албан ёсны касс руу', text: 'Худалдан авалт борлуулагчийн өөрийн сайтад хийгдэнэ.' },
]

export default function HomePage() {
  usePageMeta('Суудлаа мэдэрч сонго', 'Монголын 21 аймаг, нийслэлийн театр, спортын ордон, кино, музейн лавлах. Суудлын харагдацыг 3D загвар дээр туршиж үзээрэй.')
  const navigate = useNavigate()
  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const params = new URLSearchParams()
    for (const [key, value] of new FormData(e.currentTarget)) if (typeof value === 'string' && value.trim()) params.set(key, value.trim())
    navigate(`/venues?${params}`)
  }
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="stack">
            <h1>Суудлаа мэдэрч сонго</h1>
            <p>Монголын үзвэр, спорт, соёлын газруудын нэгдсэн лавлах. Тасалбар авахаасаа өмнө тухайн суудлаас тайз хэр хол, ямар өнцгөөс харагдахыг туршиж үзээрэй.</p>
            <form action="/venues" role="search" className="hero-search" onSubmit={search}>
              <label className="field">
                Газар, төрөл
                <input type="search" name="q" placeholder="Жишээ нь: драмын театр" />
              </label>
              <label className="field">
                Байршил
                <select name="region" defaultValue="">
                  <option value="">Монгол даяар</option>
                  {regions.map((r) => <option key={r}>{r}</option>)}
                </select>
              </label>
              <button className="button primary"><Icon name="search" />Хайх</button>
            </form>
            <p className="small">{summary.total} газар, 21 аймаг ба нийслэл. <Link to="/map">Газрын зургаас үзэх</Link></p>
          </div>
          <HeroPlan />
        </div>
      </section>

      <div className="wrap page home-page">
        <section className="stack" aria-labelledby="find-title">
          <h2 id="find-title">Ангиллаар үзэх</h2>
          <nav className="category-list" aria-label="Ангилал">
            {categories.map((c) => (
              <Link key={c} to={`/venues?category=${c}`}>
                <Icon name={c} />
                {categoryLabels[c]}
                <span>{summary.byCategory[c]}</span>
              </Link>
            ))}
          </nav>
        </section>

        <section className="stack" aria-labelledby="featured-title">
          <div className="row between">
            <h2 id="featured-title">Суудлыг нь 3D-ээр турших газрууд</h2>
            <Link to="/venues?hall=1">Бүгдийг үзэх ({summary.withHall})</Link>
          </div>
          <div className="venue-grid">{featured.map((v) => <VenueCard key={v.id} venue={v} />)}</div>
          <p className="small muted">Бүх 3D загвар DEMO: танхимын төрлийг төлөөлөх жишээ, бодит хэмжилт биш.</p>
        </section>

        <section className="stack" aria-labelledby="journey-title">
          <h2 id="journey-title">Хайлтаас суудал хүртэл</h2>
          <ol className="journey">
            {journey.map((j) => (
              <li key={j.title}><Icon name={j.icon} /><h3>{j.title}</h3><p className="small muted">{j.text}</p></li>
            ))}
          </ol>
        </section>

        <UpcomingEvents />

        <section className="stack" aria-labelledby="halls-title">
          <h2 id="halls-title">Загвар танхимууд</h2>
          <p className="lead">Танхимын төрөл бүрийн суудлын байрлалыг туршиж үзэх жишээ загварууд. Бодит байгууламжийн хэмжилт биш.</p>
          <nav className="category-list" aria-label="Загвар танхим">
            {layoutIds.filter((id) => !pilotLayouts.includes(id)).map((id) => (
              <Link key={id} to={`/halls/${id}`}><Icon name="cube" />{layoutNames[id]}</Link>
            ))}
            <Link to="/panorama"><Icon name="panorama" />360° харагдац (DEMO)</Link>
          </nav>
        </section>

        <section className="org-call" aria-labelledby="org-title">
          <div className="stack">
            <h2 id="org-title">Танай байгууллага энд бий юу?</h2>
            <p>Мэдээллээ засах, танхим, арга хэмжээ нэмэх, суудлын зураглалаа өгөх хүсэлтийн файлаа бэлдээрэй.</p>
          </div>
          <Link className="button primary" to="/register"><Icon name="building" />Байгууллага бүртгүүлэх</Link>
        </section>

        <section className="stack" aria-labelledby="trust-title">
          <h2 id="trust-title">Мэдээлэл бүр эх сурвалжтай</h2>
          <p className="lead">Баримт бүрийн хажууд хаанаас, хэзээ авсныг харуулна. Мэдэхгүй зүйлээ таамаглаж бөглөхгүй.</p>
          <dl className="facts">
            {statuses.map((s) => (
              <div key={s}><dt><FactBadge status={s} /></dt><dd>{statusLabels[s].description}</dd></div>
            ))}
          </dl>
          <p><Link to="/about">Эх сурвалж, хамрах хүрээг дэлгэрэнгүй үзэх</Link></p>
        </section>
      </div>
    </>
  )
}
