import { usePageMeta } from '../../app/usePageMeta'
import { Icon } from '../../components/Icon'
import { EmptyState } from '../../components/ui'
import { ticketProviders } from '../../integrations/tickets/registry'

export default function EventsPage() {
  usePageMeta('Үзвэр, арга хэмжээ', 'Арга хэмжээний хуваарь, тасалбарыг албан ёсны борлуулагчийн хуудаснаас шалгах холбоосууд.')
  return (
    <div className="wrap page">
      <h1>Үзвэр, арга хэмжээ</h1>
      <EmptyState icon="ticket" title="Хуваарь хараахан холбогдоогүй">
        <p>Тасалбарын системүүдтэй албан ёсоор холбогдсоны дараа арга хэмжээний хуваарь энд гарна. Одоогоор доорх албан ёсны хуудаснаас шалгана уу.</p>
      </EmptyState>
      <section className="stack" aria-labelledby="providers-title">
        <h2 id="providers-title">Тасалбарын албан ёсны хуудсууд</h2>
        <dl className="facts">
          {ticketProviders.map((p) => (
            <div key={p.id}>
              <dt>{p.name}</dt>
              <dd>
                {p.description}
                <a className="button" href={p.homeUrl} target="_blank" rel="noopener">Хуваарь, тасалбар үзэх<Icon name="external" size={18} /></a>
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
