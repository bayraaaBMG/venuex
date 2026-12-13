import { typeLabel, venueTypes, type VenueType } from '../domain/taxonomy'
import type { Organization, Venue } from '../domain/types'
import admin from './admin.json'
import { categoryLabels } from './labels'
import raw from './venues.json'

export const venues = raw.venues as Venue[]
export const organizations = raw.organizations as Organization[]
export const osmDate = raw.osmDate
/** Аймаг, нийслэл → сум, дүүрэг. Газаргүй сум ч жагсаалтад бий. */
export const units: ReadonlyMap<string, string[]> = new Map(admin.map((u) => [u.name, u.soums]))
export const regions = [...units.keys()]
export const districts = units.get('Улаанбаатар')!

const byId = new Map(venues.map((v) => [v.id, v]))
const redirects = new Map<string, string>(Object.entries(raw.redirects))
/** Нэгтгэгдсэн газрын хуучин id-г үлдсэн бичлэг рүү нь заана. */
export const getVenue = (id: string | undefined) => (id ? byId.get(redirects.get(id) ?? id) : undefined)
export const branches = (v: Venue) => (v.organizationId ? venues.filter((x) => x.organizationId === v.organizationId && x !== v) : [])

/** Хайлтад ө/о, ү/у, ё/е-г адилтгаж, тэмдэгт алгасна. */
const fold = (s: string) =>
  s.toLowerCase().replace(/ө/g, 'о').replace(/ү/g, 'у').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Анхны үгэн хайлт хүртэл бэлдэхгүй: хуудас нээгдэхийг удаашруулахгүй. */
let haystack: Map<Venue, string> | null = null
const searchText = (v: Venue) => {
  haystack ??= new Map(
    venues.map((x) => [
      x,
      fold([x.name, x.nameEn, x.aliases?.join(' '), x.osmName, x.region, x.district, x.soum, categoryLabels[x.category], ...x.types.map(typeLabel), x.id].join(' ')),
    ]),
  )
  return haystack.get(v) ?? ''
}

export interface VenueFilter {
  q?: string
  category?: string
  type?: string
  region?: string
  district?: string
  soum?: string
  /** '1' бол зөвхөн 3D загвартай. */
  hall?: string
}
export const filterKeys = ['q', 'category', 'type', 'region', 'district', 'soum', 'hall'] as const
export const readFilter = (params: URLSearchParams) =>
  Object.fromEntries(filterKeys.map((k) => [k, params.get(k) ?? ''])) as Record<(typeof filterKeys)[number], string>

export function filterVenues({ q = '', category, type, region, district, soum, hall }: VenueFilter, list = venues): Venue[] {
  const words = fold(q).split(' ').filter(Boolean)
  return list.filter(
    (v) =>
      (!category || v.category === category) &&
      (!type || v.types.includes(type as VenueType)) &&
      (!region || v.region === region) &&
      (!district || v.district === district) &&
      (!soum || v.soum === soum) &&
      (!hall || v.layoutId !== null) &&
      words.every((w) => searchText(v).includes(w)),
  )
}

/** Жагсаалтад дор хаяж нэг газартай төрлүүд, сонгосон ангилалд хамаарахаар. */
export const typesIn = (category: string): VenueType[] =>
  (Object.keys(venueTypes) as VenueType[]).filter((t) => venues.some((v) => v.types.includes(t) && (!category || v.category === category)))
