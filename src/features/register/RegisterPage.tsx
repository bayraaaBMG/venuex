import { useState, type FormEvent, type HTMLInputTypeAttribute } from 'react'
import { Link, useSearchParams } from 'react-router'
import { usePageMeta } from '../../app/usePageMeta'
import { Icon } from '../../components/Icon'
import { Note } from '../../components/ui'
import admin from '../../data/admin.json'
import { groupLabels, typeLabel, venueTypeIds, venueTypes, type VenueGroup } from '../../domain/taxonomy'
import { needsPlace, requestKinds, toFile, validate, type Draft, type Errors } from './draft'

const empty: Draft = {
  kind: 'create-organization', organization: '', contactName: '', contact: '', venueId: '', name: '', nameEn: '', type: 'theatre', region: '', unit: '',
  address: '', phone: '', email: '', website: '', openingHours: '', capacity: '', details: '',
}

export default function RegisterPage() {
  usePageMeta('Байгууллага бүртгүүлэх', 'Газраа бүртгүүлэх, мэдээллээ засах, танхим, арга хэмжээ нэмэх хүсэлтийн файл бэлдэх.')
  const [params] = useSearchParams()
  const [draft, setDraft] = useState<Draft>(() => {
    const venueId = params.get('venue')
    return venueId ? { ...empty, kind: 'claim-venue', venueId } : empty
  })
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [saved, setSaved] = useState('')
  const set = (key: keyof Draft, value: string) => {
    setSaved('')
    setDraft((d) => ({ ...d, ...(key === 'region' && { unit: '' }), [key]: value }) as Draft)
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const found = validate(draft, consent)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) return e.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus()
    const url = URL.createObjectURL(new Blob([JSON.stringify(toFile(draft, new Date().toISOString()), null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `venuex-${draft.kind}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setSaved(a.download)
  }

  const input = (key: keyof Draft, label: string, options: { type?: HTMLInputTypeAttribute; placeholder?: string; required?: boolean } = {}) => (
    <label className="field">
      {label}{!options.required && ' (заавал биш)'}
      <input
        name={key}
        type={options.type ?? 'text'}
        value={draft[key]}
        placeholder={options.placeholder}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={!!errors[key]}
        aria-describedby={errors[key] ? `${key}-error` : undefined}
      />
      {errors[key] && <span id={`${key}-error`} className="field-error">{errors[key]}</span>}
    </label>
  )
  const place = needsPlace(draft.kind)

  return (
    <div className="wrap page">
      <div className="stack">
        <h1>Байгууллага бүртгүүлэх</h1>
        <p className="lead">Хүсэлтийнхээ файлыг эндээс бэлдэнэ. Нэвтрэх эрх, хамгаалалт бэлэн болоогүй тул сайт мэдээллийг хүлээж авахгүй, таны төхөөрөмжөөс гадагш илгээхгүй.</p>
      </div>
      <form className="stack form" onSubmit={submit} noValidate>
        <fieldset>
          <legend>Хүсэлт</legend>
          <label className="field">
            Юу хийх вэ?
            <select name="kind" value={draft.kind} onChange={(e) => set('kind', e.target.value)}>
              {requestKinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </label>
          {input('organization', 'Байгууллагын нэр', { required: true })}
          {input('contactName', 'Холбоо барих хүн', { required: true })}
          {input('contact', 'Утас эсвэл имэйл', { required: true })}
          {!place && input('venueId', 'Газрын хуудасны холбоос эсвэл код', { required: true, placeholder: 'aic-steppe-arena' })}
        </fieldset>
        {place && (
          <fieldset>
            <legend>Газрын мэдээлэл</legend>
            {input('name', 'Нэр', { required: true })}
            {input('nameEn', 'Англи нэр')}
            <label className="field">
              Төрөл
              <select name="type" value={draft.type} onChange={(e) => set('type', e.target.value)}>
                {(Object.keys(groupLabels) as VenueGroup[]).map((g) => (
                  <optgroup key={g} label={groupLabels[g]}>
                    {venueTypeIds.filter((t) => venueTypes[t][2] === g).map((t) => <option key={t} value={t}>{typeLabel(t)}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <label className="field">
              Аймаг, нийслэл
              <select name="region" value={draft.region} onChange={(e) => set('region', e.target.value)} aria-invalid={!!errors.region} aria-describedby={errors.region ? 'region-error' : undefined}>
                <option value="">Сонгоно уу</option>
                {admin.map((u) => <option key={u.name}>{u.name}</option>)}
              </select>
              {errors.region && <span id="region-error" className="field-error">{errors.region}</span>}
            </label>
            <label className="field">
              Сум, дүүрэг
              <select name="unit" value={draft.unit} disabled={!draft.region} onChange={(e) => set('unit', e.target.value)}>
                <option value="">Сонгоно уу</option>
                {admin.find((u) => u.name === draft.region)?.soums.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            {input('address', 'Хаяг')}
            {input('phone', 'Нийтийн утас', { type: 'tel' })}
            {input('email', 'Нийтийн имэйл', { type: 'email' })}
            {input('website', 'Вэбсайт', { type: 'url', placeholder: 'https://' })}
            {input('openingHours', 'Цагийн хуваарь')}
            {input('capacity', 'Нийт суудал')}
          </fieldset>
        )}
        <label className="field">
          {place ? 'Нэмэлт тайлбар (заавал биш)' : 'Тайлбар'}
          <textarea
            name="details"
            rows={5}
            value={draft.details}
            onChange={(e) => set('details', e.target.value)}
            aria-invalid={!!errors.details}
            aria-describedby={errors.details ? 'details-error' : undefined}
          />
          {errors.details && <span id="details-error" className="field-error">{errors.details}</span>}
        </label>
        <div>
          <label className="check-field">
            <input name="consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'consent-error' : undefined} />
            Энэ мэдээллийг өгөх эрхтэй бөгөөд хянасны дараа нийтлэхийг зөвшөөрч байна
          </label>
          {errors.consent && <span id="consent-error" className="field-error">{errors.consent}</span>}
        </div>
        <div><button className="button primary"><Icon name="download" />Хүсэлтийн файл татах</button></div>
        <div role="status">
          {saved && <Note plain icon="check">«{saved}» файл таны төхөөрөмжид хадгалагдлаа. Хаана ч илгээгдээгүй. Хүсэлт хүлээн авах суваг нээгдэхэд энэ файлаа ашиглана.</Note>}
        </div>
      </form>
      <p className="small muted">Газраа <Link to="/venues">жагсаалтаас</Link> олж, хуудаснаас нь «мэдээллээ баталгаажуулах»-ыг сонгож болно.</p>
    </div>
  )
}
