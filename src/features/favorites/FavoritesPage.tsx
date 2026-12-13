import { Link } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { EmptyState, VenueCard } from '../../components/ui'
import { getVenue } from '../../data/venues'
import { useFavorites } from './store'

export default function FavoritesPage() {
  usePageMeta('Хадгалсан газрууд', 'Таны хадгалсан үзвэр, үйлчилгээний газрууд.')
  const favorites = [...new Set(useFavorites().map(getVenue))].filter((v) => v !== undefined)
  return (
    <div className="wrap page">
      <div className="stack">
        <h1>Хадгалсан газрууд</h1>
        <p className="lead">Жагсаалт зөвхөн энэ төхөөрөмжийн хөтөч дээр хадгалагдана.</p>
      </div>
      {favorites.length ? (
        <div className="venue-grid">{favorites.map((v) => <VenueCard key={v.id} venue={v} heading="h2" />)}</div>
      ) : (
        <EmptyState icon="heart" title="Хадгалсан газар алга">
          <p>Газрын нэрийн хажуух зүрхэн дээр дарахад энд нэмэгдэнэ.</p>
          <Link className="button primary" to="/venues">Газрууд үзэх</Link>
        </EmptyState>
      )}
    </div>
  )
}
