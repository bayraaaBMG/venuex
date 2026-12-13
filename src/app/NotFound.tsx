import { Link } from 'react-router'
import { EmptyState } from '../components/ui'
import { usePageMeta } from './usePageMeta'

export function NotFound() {
  usePageMeta('Хуудас олдсонгүй', 'Хайсан хуудас байхгүй байна.')
  return (
    <div className="wrap page">
      <h1>Хуудас олдсонгүй</h1>
      <EmptyState icon="search" title="Энэ хаягт хуудас алга">
        <p>Холбоос хуучирсан эсвэл буруу бичигдсэн байж магадгүй.</p>
        <Link className="button primary" to="/venues">Газрын лавлах руу очих</Link>
      </EmptyState>
    </div>
  )
}
