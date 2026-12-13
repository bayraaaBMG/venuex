import { useDeferredValue, useMemo, useState } from 'react'
import { Icon } from '../../components/Icon'
import type { VenueModel } from '../../engine/layouts'
import { recommendSeats, type Preference } from '../../engine/recommend'
import type { EventConfiguration, Seat } from '../../engine/types'

const GROUPS = [1, 2, 3, 4, 5, 6]

interface Props {
  model: VenueModel
  config: EventConfiguration
  seatName: (seat: Seat) => string
  onSelect: (seat: Seat) => void
}

export function Recommendations({ model, config, seatName, onSelect }: Props) {
  const [preferences, setPreferences] = useState<Preference[]>(['centre', 'clear'])
  const [group, setGroup] = useState(1)
  const [asked, setAsked] = useState(false)
  const outdoorField = config.focus.type === 'field'
  const options: { id: Preference; name: string; available: boolean }[] = [
    { id: 'centre', name: 'Төвд', available: true },
    { id: 'near', name: outdoorField ? 'Талбайд ойр' : 'Тайзанд ойр', available: true },
    { id: 'clear', name: 'Халхлалт бага', available: true },
    { id: 'economy', name: 'Эконом ангилал', available: model.seats.some((s) => s.category === 'economy') },
    { id: 'exit', name: 'Гарцад ойр', available: model.layout.doorways.length > 0 },
    { id: 'family', name: 'Гэр бүлд', available: model.layout.doorways.length > 0 },
    { id: 'accessible', name: 'Хүртээмжтэй', available: model.seats.some((s) => s.accessible) },
  ]
  // Том танхимд тооцоо хэдэн зуун мс авдаг: хуудас нээхэд биш, хүссэн үед л хийнэ.
  const query = useDeferredValue(useMemo(() => ({ preferences, group }), [preferences, group]))
  const results = useMemo(() => (asked ? recommendSeats(model, config, query) : null), [asked, model, config, query])

  return (
    <section className="stack recommend" aria-labelledby="recommend-title">
      <div>
        <h2 id="recommend-title">Надад суудал санал болго</h2>
        <p className="small muted">
          Зөвхөн DEMO загварын хэмжээнээс тооцсон харьцуулалт, баталгаа биш. Сул суудал, үнийг харгалзаагүй.
        </p>
      </div>
      <div className="row recommend-options">
        <div className="legend" role="group" aria-label="Юуг чухалчлах вэ">
          {options.filter((o) => o.available).map(({ id, name }) => {
            const on = preferences.includes(id)
            return (
              <button key={id} type="button" aria-pressed={on} onClick={() => setPreferences(on ? preferences.filter((p) => p !== id) : [...preferences, id])}>
                {name}
              </button>
            )
          })}
        </div>
        <label className="field">
          Хэдүүлээ
          <select value={group} onChange={(e) => setGroup(Number(e.target.value))}>
            {GROUPS.map((n) => <option key={n} value={n}>{n === 1 ? 'Ганцаараа' : `${n} зэрэгцээ`}</option>)}
          </select>
        </label>
        {!asked && <button type="button" className="button primary" onClick={() => setAsked(true)}><Icon name="spark" />Суудал олох</button>}
      </div>
      {!results ? null : results.length ? (
        <ol className="recommend-list" data-testid="recommendations">
          {results.map((r) => (
            <li key={r.seat.code}>
              <button type="button" onClick={() => onSelect(r.seat)}>
                <span className="recommend-score"><b>{r.score}</b><small>DEMO оноо</small></span>
                <span>
                  <strong>{seatName(r.seat)}</strong>
                  <small>{r.reasons.join(', ')}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p role="status">Энэ загварт тохирох зэрэгцээ суудал алга. Хүний тоо эсвэл шалгуураа өөрчилнө үү.</p>
      )}
    </section>
  )
}
