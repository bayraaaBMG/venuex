import { typeLabel } from '../../domain/taxonomy'
import { categories, categoryLabels } from '../../data/labels'
import { readFilter, regions, typesIn, units } from '../../data/venues'

/** Жагсаалт, газрын зураг хоёрын нийтлэг шүүлтүүр. Нэг URL хоёр хуудсанд ижил үр дүн өгнө. */
export function VenueFilters({ filter, update }: { filter: ReturnType<typeof readFilter>; update: (changes: Record<string, string | null>) => void }) {
  const types = typesIn(filter.category)
  const unitKey = filter.region === 'Улаанбаатар' ? 'district' : 'soum'
  return (
    <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
      <label className="field wide">
        Хайх
        <input type="search" value={filter.q} onChange={(e) => update({ q: e.target.value })} placeholder="Газрын нэр, аймаг, сум, дүүрэг" />
      </label>
      <label className="field">
        Ангилал
        <select value={filter.category} onChange={(e) => update({ category: e.target.value, type: null })}>
          <option value="">Бүх ангилал</option>
          {categories.map((c) => <option key={c} value={c}>{categoryLabels[c]}</option>)}
        </select>
      </label>
      <label className="field">
        Төрөл
        <select value={filter.type} onChange={(e) => update({ type: e.target.value })}>
          <option value="">Бүх төрөл</option>
          {types.map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
        </select>
      </label>
      <label className="field">
        Аймаг, нийслэл
        <select value={filter.region} onChange={(e) => update({ region: e.target.value, district: null, soum: null })}>
          <option value="">Бүх байршил</option>
          {regions.map((r) => <option key={r}>{r}</option>)}
        </select>
      </label>
      {filter.region && (
        <label className="field">
          {unitKey === 'district' ? 'Дүүрэг' : 'Сум'}
          <select value={filter[unitKey]} onChange={(e) => update({ [unitKey]: e.target.value })}>
            <option value="">{unitKey === 'district' ? 'Бүх дүүрэг' : 'Бүх сум'}</option>
            {units.get(filter.region)?.map((u) => <option key={u}>{u}</option>)}
          </select>
        </label>
      )}
      <label className="check-field">
        <input type="checkbox" checked={filter.hall === '1'} onChange={(e) => update({ hall: e.target.checked ? '1' : null })} />
        3D загвартай
      </label>
    </form>
  )
}
