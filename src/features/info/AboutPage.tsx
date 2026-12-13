import { Link } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { Note } from '../../components/ui'
import { sources } from '../../data/labels'
import { osmDate, regions, units, venues } from '../../data/venues'

const coverage = regions
  .map((region) => {
    const list = venues.filter((v) => v.region === region)
    return { region, total: list.length, located: list.filter((v) => v.location).length, units: `${new Set(list.map((v) => v.soum ?? v.district).filter(Boolean)).size}/${units.get(region)!.length}`, unverified: list.filter((v) => v.listing.status === 'UNVERIFIED').length }
  })
  .sort((a, b) => b.total - a.total)

export default function AboutPage() {
  usePageMeta('Мэдээллийн эх сурвалж', 'VenueX-ийн өгөгдлийн эх сурвалж, лиценз, аймаг бүрийн хамрах хүрээ, одоогийн хязгаарлалт.')
  return (
    <div className="wrap page">
      <div className="stack">
        <h1>Мэдээллийн эх сурвалж ба хамрах хүрээ</h1>
        <p className="lead">VenueX бол Монголын үзвэр, үйлчилгээний газрын лавлах, суудлын 3D туршилтын платформ. Одоогийн хувилбар 0.3.</p>
      </div>
      <Note>Одоогоор бүх 3D танхим DEMO загвар. Бодит цагийн сул суудал, үнэ, захиалга, төлбөр холбогдоогүй.</Note>

      <div className="stack">
        <h2 id="sources-title">Эх сурвалж, ашиглах нөхцөл</h2>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="sources-title">
          <table>
            <thead><tr><th scope="col">Эх сурвалж</th><th scope="col">Нөхцөл</th></tr></thead>
            <tbody>
              {Object.entries(sources).map(([id, s]) => (
                <tr key={id}><td>{s.url ? <a href={s.url} target="_blank" rel="noopener">{s.name}</a> : s.name}</td><td>{s.license}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">OpenStreetMap-ийн өгөгдлийг {osmDate}-ний байдлаар авсан. Google Maps-аас өгөгдөл хуулаагүй, зөвхөн хайлтын холбоос ашиглана.</p>
      </div>

      <div className="stack">
        <h2 id="coverage-title">Аймаг бүрийн хамрах хүрээ</h2>
        <p className="lead">Жагсаалт бүрэн биш. Боулинг, VR, escape room, батут парк болон хуримын танхимуудын ихэнх нь нээлттэй эх сурвалжид хараахан алга. Зарим газрын ангиллыг нэр, шошгоор нь автоматаар тогтоосон.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="coverage-title">
          <table>
            <thead><tr><th scope="col">Байршил</th><th scope="col" className="num">Газар</th><th scope="col" className="num">Сум, дүүрэг</th><th scope="col" className="num">Координаттай</th><th scope="col" className="num">Нягтлаагүй</th></tr></thead>
            <tbody>
              {coverage.map((c) => (
                <tr key={c.region}><td><Link to={`/venues?region=${c.region}`}>{c.region}</Link></td><td className="num">{c.total}</td><td className="num">{c.units}</td><td className="num">{c.located}</td><td className="num">{c.unverified}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
