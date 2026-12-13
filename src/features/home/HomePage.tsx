import { Form, Link } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { Icon } from '../../components/Icon'
import { FactBadge, VenueCard } from '../../components/ui'
import { categories, categoryLabels, getVenue, statusLabels, venues } from '../../data/venues'
import type { FactStatus, Venue } from '../../domain/types'
import { getLayout, layoutIds } from '../../engine/layouts'
import { HeroPlan } from './HeroPlan'

const featured = ['tuv-tsengeldekh', 'aic-steppe-arena', 'asa-arena', 'dramiin-teatr', 'duuri-bujgiin-teatr', 'chinggis-khaan-muzei']
  .map(getVenue)
  .filter((v): v is Venue => !!v)
const statuses: FactStatus[] = ['VERIFIED', 'OFFICIAL', 'SOURCED', 'UNVERIFIED']

export default function HomePage() {
  usePageMeta('Суудлаа мэдэрч сонго', 'Монголын 21 аймаг, нийслэлийн театр, спортын ордон, кино, музейн лавлах. Суудлын харагдацыг 3D загвар дээр туршиж үзээрэй.')
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div className="stack">
            <h1>Суудлаа мэдэрч сонго</h1>
            <p>Тасалбар авахаасаа өмнө тухайн суудлаас тайз хэр хол, ямар өнцгөөс харагдахыг туршиж үзээрэй. Зураг дээрх аль ч суудлыг сонгоно уу.</p>
            <div className="row">
              <Link className="button primary" to="/venues"><Icon name="search" />Газар хайх</Link>
              <Link className="button" to="/map"><Icon name="map" />Газрын зургаас үзэх</Link>
            </div>
          </div>
          <HeroPlan />
        </div>
      </section>

      <div className="wrap page" style={{ gap: 52 }}>
        <section className="stack" aria-labelledby="find-title">
          <h2 id="find-title">{venues.length} газар, 21 аймаг ба нийслэл</h2>
          <Form action="/venues" role="search" className="row">
            <label className="field" style={{ flex: '1 1 260px' }}>
              Газрын нэр, аймаг, дүүрэг
              <input type="search" name="q" placeholder="Жишээ нь: драмын театр" />
            </label>
            <button className="button primary" style={{ alignSelf: 'end' }}>Хайх</button>
          </Form>
          <nav className="category-list" aria-label="Ангилал">
            {categories.map((c) => (
              <Link key={c} to={`/venues?category=${c}`}>
                <Icon name={c} />
                {categoryLabels[c]}
                <span>{venues.filter((v) => v.category === c).length}</span>
              </Link>
            ))}
          </nav>
        </section>

        <section className="stack" aria-labelledby="featured-title">
          <h2 id="featured-title">Нийслэлийн томоохон газрууд</h2>
          <div className="venue-grid">{featured.map((v) => <VenueCard key={v.id} venue={v} />)}</div>
        </section>

        <section className="stack" aria-labelledby="halls-title">
          <h2 id="halls-title">Загвар танхимууд</h2>
          <p className="lead">Танхимын төрөл бүрийн суудлын байрлалыг туршиж үзэх жишээ загварууд. Бодит байгууламжийн хэмжилт биш.</p>
          <nav className="category-list" aria-label="Загвар танхим">
            {layoutIds.map((id) => (
              <Link key={id} to={`/halls/${id}`}><Icon name="cube" />{getLayout(id).name}</Link>
            ))}
          </nav>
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
