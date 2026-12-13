/** Хүсэлтийн файл. Энд бүх утга текст: жинхэнэ шалгалтыг pipeline (`npm run data -- import`) хийнэ. */
import type { RequestKind } from '../../domain/moderation'
import { venueTypeIds, type VenueType } from '../../domain/taxonomy'

export interface Draft {
  kind: RequestKind
  organization: string
  contactName: string
  contact: string
  venueId: string
  name: string
  nameEn: string
  type: VenueType
  region: string
  unit: string
  address: string
  phone: string
  email: string
  website: string
  openingHours: string
  capacity: string
  details: string
}
export type Errors = Partial<Record<keyof Draft | 'consent', string>>

export const requestKinds: { id: RequestKind; label: string }[] = [
  { id: 'create-organization', label: 'Шинэ байгууллага, газар бүртгүүлэх' },
  { id: 'claim-venue', label: 'Жагсаалтад байгаа газраа баталгаажуулах' },
  { id: 'edit-venue', label: 'Мэдээлэл засах' },
  { id: 'add-branch', label: 'Салбар нэмэх' },
  { id: 'add-hall', label: 'Танхим нэмэх' },
  { id: 'add-event', label: 'Арга хэмжээ нэмэх' },
  { id: 'import-seat-plan', label: 'Суудлын зураглал өгөх' },
  { id: 'upload-image', label: 'Зураг өгөх' },
  { id: 'upload-model', label: '3D загвар, 360° зураг өгөх' },
  { id: 'verify', label: 'Мэдээллээ албан ёсоор батлуулах' },
]
export const needsPlace = (kind: RequestKind) => kind === 'create-organization' || kind === 'add-branch'

export function validate(d: Draft, consent: boolean): Errors {
  const e: Errors = {}
  if (d.organization.trim().length < 2) e.organization = 'Байгууллагын нэрээ бичнэ үү'
  if (d.contactName.trim().length < 2) e.contactName = 'Холбоо барих хүний нэрийг бичнэ үү'
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(d.contact.trim()) && !/^\+?[\d\s-]{8,20}$/.test(d.contact.trim())) e.contact = 'Утас эсвэл имэйл хаяг бичнэ үү'
  if (needsPlace(d.kind)) {
    if (d.name.trim().length < 2) e.name = 'Газрын нэрийг бичнэ үү'
    if (!venueTypeIds.includes(d.type)) e.type = 'Төрлөө сонгоно уу'
    if (!d.region) e.region = 'Аймаг, нийслэлээ сонгоно уу'
  } else if (!d.venueId.trim()) e.venueId = 'Газрынхаа хуудасны холбоосыг оруулна уу'
  if (d.website && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(d.website.trim())) e.website = 'https:// гэж эхэлсэн хаяг оруулна уу'
  if (d.capacity && !/^[1-9]\d{0,5}$/.test(d.capacity.trim())) e.capacity = 'Бүхэл тоо оруулна уу'
  if (!needsPlace(d.kind) && d.details.trim().length < 10) e.details = 'Юуг өөрчлөх, нэмэхээ товч бичнэ үү'
  if (!consent) e.consent = 'Мэдээлэл өгөх эрхтэй гэдгээ батална уу'
  return e
}

/** venue хэсэг нь pipeline-ийн импортын баганатай яг таарна. Холбоо барих мэдээлэл нийтлэгдэхгүй тул тусдаа. */
export function toFile(d: Draft, createdAt: string) {
  const place = d.region === 'Улаанбаатар' ? { district: d.unit } : { soum: d.unit }
  const venue = {
    name: d.name, nameEn: d.nameEn, types: d.type as string, region: d.region, ...place, address: d.address, phone: d.phone, email: d.email,
    website: d.website, openingHours: d.openingHours, capacity: d.capacity,
  }
  return {
    format: 'venuex-request', version: 1, createdAt, kind: d.kind, status: 'draft',
    organization: d.organization.trim(),
    contact: { name: d.contactName.trim(), reach: d.contact.trim() },
    ...(needsPlace(d.kind)
      ? { venue: Object.fromEntries(Object.entries(venue).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)) }
      : { venueId: d.venueId.trim() }),
    details: d.details.trim(),
  }
}
