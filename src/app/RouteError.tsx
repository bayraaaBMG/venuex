import { useRouteError } from 'react-router'
import { EmptyState } from '../components/ui'

export function RouteError() {
  const error = useRouteError()
  console.error(error)
  return (
    <main className="wrap page">
      <h1>Алдаа гарлаа</h1>
      <EmptyState icon="alert" title="Хуудсыг нээж чадсангүй">
        <p>Интернет холболтоо шалгаад дахин оролдоно уу.</p>
        <button type="button" className="button primary" onClick={() => location.reload()}>Дахин ачаалах</button>
      </EmptyState>
    </main>
  )
}
