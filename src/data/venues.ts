import type { DataSource, FactStatus, SourceId, Venue, VenueCategory } from '../domain/types'
import raw from './venues.json'

export const venues = raw.venues as Venue[]
export const regions = raw.regions
export const districts = raw.districts
export const osmDate = raw.osmDate

const byId = new Map(venues.map((v) => [v.id, v]))
export const getVenue = (id: string | undefined) => (id ? byId.get(id) : undefined)

export const categoryLabels: Record<VenueCategory, string> = {
  sport: 'Спорт',
  concert: 'Тоглолт',
  theatre: 'Театр',
  culture: 'Соёлын төв',
  cinema: 'Кино',
  museum: 'Музей, галерей',
  'event-hall': 'Эвент танхим',
  park: 'Парк, амралт',
  entertainment: 'Тоглоом, цэнгээн',
}
export const categories = Object.keys(categoryLabels) as VenueCategory[]

export const statusLabels: Record<FactStatus, { label: string; description: string }> = {
  VERIFIED: { label: 'Баталгаажсан', description: 'Байгууллага өөрөө мэдээллээ хянаж баталсан.' },
  OFFICIAL: { label: 'Албан сайтаас', description: 'Байгууллагын албан ёсны вэбсайтад бичсэнийг тэмдэглэсэн огноонд шалгасан.' },
  SOURCED: { label: 'Нээлттэй эх сурвалж', description: 'OpenStreetMap, Wikipedia зэрэг нээлттэй эх сурвалжаас авсан. Байгууллага баталгаажуулаагүй.' },
  UNVERIFIED: { label: 'Нягтлаагүй', description: 'Бие даасан эх сурвалжаар хараахан нягтлаагүй мэдээлэл.' },
}

const OFFICIAL_SITE = 'Байгууллагын өөрийн сайт. Зөвхөн баримт авч, холбоос заана.'
const WIKIPEDIA = 'Wikipedia, CC BY-SA 4.0. Зөвхөн тоон баримт авсан.'

export const sources: Record<SourceId, DataSource> = {
  osm: { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', license: 'ODbL 1.0, © OpenStreetMap contributors' },
  'steppe-about': { name: 'AIC Steppe Arena — Бидний тухай', url: 'https://steppearena.mn/?p=20', license: OFFICIAL_SITE },
  'wikipedia-stadium': { name: 'Wikipedia — National Sports Stadium', url: 'https://en.wikipedia.org/wiki/National_Sports_Stadium_(Mongolia)', license: WIKIPEDIA },
  'wikipedia-buyant': { name: 'Wikipedia — Buyant Ukhaa Sport Palace', url: 'https://en.wikipedia.org/wiki/Buyant_Ukhaa_Sport_Palace', license: WIKIPEDIA },
  'wikipedia-bukh': { name: 'Wikipedia — Bökhiin Örgöö', url: 'https://en.wikipedia.org/wiki/B%C3%B6khiin_%C3%96rg%C3%B6%C3%B6', license: WIKIPEDIA },
  culture: { name: 'Соёл урлагийн газар — байгууллагын зураг', url: 'https://culture.gov.mn/map/', license: OFFICIAL_SITE },
  ministry: { name: 'Соёлын яам', url: 'https://mocsty.gov.mn/', license: OFFICIAL_SITE },
  ticket: { name: 'Ticket.mn', url: 'https://ticket.mn/', license: 'Зөвхөн холбоос заана. Өгөгдөл хуулаагүй.' },
  museum: { name: 'Travel Hub Mongolia — музейнүүд', url: 'https://www.travelhubmongolia.com/things-to-do/museums', license: 'Зөвхөн холбоос заана.' },
  ub: { name: 'Travel Hub Mongolia — Улаанбаатар', url: 'https://www.travelhubmongolia.com/province/ulaanbaatar', license: 'Зөвхөн холбоос заана.' },
  stadium: { name: 'stadium.mn', url: 'https://www.stadium.mn/', license: 'Зөвхөн холбоос заана.' },
  steppe: { name: 'AIC Steppe Arena — тасалбар', url: 'https://www.steppearena.mn/our-service/ticket-information/', license: OFFICIAL_SITE },
  loca: { name: 'Loca.mn — event танхим', url: 'https://loca.mn/category/venue', license: 'Зөвхөн холбоос заана.' },
  tuv: { name: 'Төв аймгийн музей', url: 'https://tuvprovincemuseum.mn/places-to-visit', license: OFFICIAL_SITE },
}

/** Хайлтад ө/о, ү/у, ё/е-г адилтгаж, тэмдэгт алгасна. */
const fold = (s: string) =>
  s.toLowerCase().replace(/ө/g, 'о').replace(/ү/g, 'у').replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const haystack = new Map(
  venues.map((v) => [v.id, fold([v.name, v.osmName, v.region, v.district, categoryLabels[v.category], v.id].join(' '))]),
)

export interface VenueFilter {
  q?: string
  category?: string
  region?: string
  district?: string
}

export function filterVenues({ q = '', category, region, district }: VenueFilter, list = venues): Venue[] {
  const words = fold(q).split(' ').filter(Boolean)
  return list.filter(
    (v) =>
      (!category || v.category === category) &&
      (!region || v.region === region) &&
      (!district || v.district === district) &&
      words.every((w) => haystack.get(v.id)!.includes(w)),
  )
}
