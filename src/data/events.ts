/**
 * Арга хэмжээ. Бодит бичлэг бүр эх сурвалжтай. DEMO нь зөвхөн загвар танхимд, өнөөдрөөс тооцсон өдрүүдэд байрлана:
 * бодит газар, бодит зохион байгуулагчийн нэрийг хэзээ ч ашиглахгүй.
 */
import { addDays, localDay, type EventInfo, type EventSession } from '../domain/calendar'
import type { LayoutId } from '../engine/types'

export const realEvents: EventInfo[] = [
  {
    id: 'naadam-2027', kind: 'real', title: 'Үндэсний их баяр наадам', category: 'sport',
    description: 'Улсын баяр наадам жил бүрийн 7 дугаар сарын 11–13-нд болно. Улсын наадмын гол арга хэмжээ уламжлал ёсоор Төв цэнгэлдэх хүрээлэнд болдог. 2027 оны хөтөлбөр, байршил, тасалбарыг зохион байгуулагч тусад нь зарлана.',
    source: { source: 'naadam-law', status: 'OFFICIAL', checkedAt: '2026-12-13' },
  },
]
export const realSessions: EventSession[] = [
  {
    id: 'naadam-2027-state', eventId: 'naadam-2027', venueId: 'tuv-tsengeldekh', region: 'Улаанбаатар', placeName: 'Төв цэнгэлдэх хүрээлэн, Улаанбаатар (уламжлалт байршил)',
    startsAt: '2027-07-11T00:00:00+08:00', endsAt: '2027-07-14T00:00:00+08:00', allDay: true, timeZone: 'Asia/Ulaanbaatar', status: 'scheduled',
  },
]

const demo: { title: string; category: EventInfo['category']; layoutId: LayoutId; configurationId: string; place: string; days: number; from: string; to: string; status?: EventSession['status'] }[] = [
  { title: 'Жишээ жүжиг', category: 'theatre', layoutId: 'theatre', configurationId: 'proscenium', place: 'Загвар театр', days: 0, from: '19:00', to: '21:30' },
  { title: 'Жишээ хөлбөмбөгийн тоглолт', category: 'sport', layoutId: 'stadium', configurationId: 'football', place: 'Загвар цэнгэлдэх', days: 1, from: '18:00', to: '20:00' },
  { title: 'Жишээ концерт', category: 'concert', layoutId: 'arena', configurationId: 'end-stage', place: 'Загвар арена', days: 3, from: '20:00', to: '22:30' },
  { title: 'Жишээ сагсан бөмбөг', category: 'sport', layoutId: 'arena', configurationId: 'game', place: 'Загвар арена', days: 5, from: '17:00', to: '19:00' },
  { title: 'Жишээ e-sport тэмцээн', category: 'entertainment', layoutId: 'esports', configurationId: 'screen', place: 'Загвар e-sport арена', days: 6, from: '12:00', to: '20:00', status: 'postponed' },
  { title: 'Жишээ цирк', category: 'concert', layoutId: 'circular', configurationId: 'ring', place: 'Загвар дугуй арена', days: 12, from: '16:00', to: '18:00' },
  { title: 'Жишээ лекц', category: 'event-hall', layoutId: 'exhibition', configurationId: 'lecture', place: 'Загвар лекцийн танхим', days: 18, from: '10:00', to: '12:00', status: 'cancelled' },
]

/** Календарийн бүх төлөвийг үзүүлэх жишээ. Огноо нь үргэлж өнөөдрөөс хойш. */
export function demoEvents(now: Date): { events: EventInfo[]; sessions: EventSession[] } {
  const today = localDay(now, 'Asia/Ulaanbaatar')
  return {
    events: demo.map((d, i) => ({
      id: `demo-${i + 1}`, kind: 'demo', title: d.title, category: d.category, description: 'Календарийн ажиллагааг үзүүлэх зохиомол арга хэмжээ. Бодит биш.',
      source: { source: 'submission', status: 'UNVERIFIED', checkedAt: null },
    })),
    sessions: demo.map((d, i) => {
      const day = addDays(today, d.days)
      return {
        id: `demo-${i + 1}-s`, eventId: `demo-${i + 1}`, layoutId: d.layoutId, configurationId: d.configurationId, placeName: d.place,
        startsAt: `${day}T${d.from}:00+08:00`, endsAt: `${day}T${d.to}:00+08:00`, allDay: false, timeZone: 'Asia/Ulaanbaatar', status: d.status ?? 'scheduled',
      }
    }),
  }
}
