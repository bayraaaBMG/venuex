/**
 * Арга хэмжээний календарь. Бүх «өнөөдөр», «энэ долоо хоног» тухайн арга хэмжээний цагийн бүсээр тодорхойлогдоно.
 * Баян-Өлгий, Увс, Ховд: UTC+7 (Asia/Hovd). Бусад нь UTC+8 (Asia/Ulaanbaatar). Зуны цаг 2017 оноос хэрэглэхгүй.
 */
import type { Fact, Provenance } from './types'
import type { VenueCategory } from './taxonomy'
import type { LayoutId } from '../engine/types'

export type TimeZone = 'Asia/Ulaanbaatar' | 'Asia/Hovd'
const WESTERN = new Set(['Баян-Өлгий', 'Увс', 'Ховд'])
export const zoneOf = (region: string | undefined): TimeZone => (region && WESTERN.has(region) ? 'Asia/Hovd' : 'Asia/Ulaanbaatar')

export interface EventInfo {
  id: string
  kind: 'real' | 'demo'
  title: string
  description: string
  category: VenueCategory
  source: Provenance
}
export type SessionStatus = 'scheduled' | 'postponed' | 'cancelled' | 'completed'
export interface EventSession {
  id: string
  eventId: string
  venueId?: string
  layoutId?: LayoutId
  configurationId?: string
  /** Газаргүй бол: улс даяар эсвэл аймгийн хэмжээнд. */
  region?: string
  placeName: string
  startsAt: string
  endsAt: string
  allDay: boolean
  timeZone: TimeZone
  status: SessionStatus
  bookingUrl?: string
  priceFrom?: Fact<number>
}

const formatters = new Map<string, Intl.DateTimeFormat>()
/** Тухайн бүсийн хуанлийн өдөр, YYYY-MM-DD. */
export function localDay(at: Date, timeZone: TimeZone): string {
  let f = formatters.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    formatters.set(timeZone, f)
  }
  const part = Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value]))
  return `${part.year}-${part.month}-${part.day}`
}
export const localTime = (iso: string, timeZone: TimeZone) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso))

const utc = (day: string) => new Date(`${day}T00:00:00Z`)
export const addDays = (day: string, n: number) => new Date(utc(day).getTime() + n * 86_400_000).toISOString().slice(0, 10)
/** 0 = Даваа. */
export const weekday = (day: string) => (utc(day).getUTCDay() + 6) % 7
export const monthEnd = (day: string) => {
  const d = utc(day)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10)
}

export type Period = 'all' | 'today' | 'tomorrow' | 'week' | 'weekend' | 'month'
export const periodLabels: Record<Period, string> = {
  all: 'Бүх хугацаа', today: 'Өнөөдөр', tomorrow: 'Маргааш', week: 'Энэ долоо хоног', weekend: 'Амралтын өдөр', month: 'Энэ сар',
}

/** [эхлэх, дуусах] өдөр, хоёр захаа оруулна. */
export function periodRange(period: Period, today: string): [string, string] {
  const monday = addDays(today, -weekday(today))
  switch (period) {
    case 'all': return [today, '9999-12-31']
    case 'today': return [today, today]
    case 'tomorrow': return [addDays(today, 1), addDays(today, 1)]
    case 'week': return [today, addDays(monday, 6)]
    case 'weekend': return [weekday(today) === 6 ? today : addDays(monday, 5), addDays(monday, 6)]
    case 'month': return [today, monthEnd(today)]
  }
}

export interface Occurrence {
  event: EventInfo
  session: EventSession
  /** Орон нутгийн эхлэх, дуусах өдөр. */
  from: string
  to: string
}

export function occurrences(events: EventInfo[], sessions: EventSession[]): Occurrence[] {
  const byId = new Map(events.map((e) => [e.id, e]))
  return sessions
    .map((session) => ({
      event: byId.get(session.eventId)!, session,
      from: localDay(new Date(session.startsAt), session.timeZone),
      // Шөнө дунд яг дуусдаг арга хэмжээг дараагийн өдөрт тооцохгүй.
      to: localDay(new Date(Date.parse(session.endsAt) - 1000), session.timeZone),
    }))
    .filter((o) => o.event)
    .sort((a, b) => a.session.startsAt.localeCompare(b.session.startsAt))
}

export function inPeriod(list: Occurrence[], period: Period, now: Date): Occurrence[] {
  return list.filter((o) => {
    const [from, to] = periodRange(period, localDay(now, o.session.timeZone))
    return o.from <= to && o.to >= from
  })
}

/** Сарын тор: Даваагаар эхэлсэн бүтэн долоо хоногууд. */
export function monthGrid(month: string): string[] {
  const first = `${month}-01`
  const start = addDays(first, -weekday(first))
  const last = monthEnd(first)
  const days: string[] = []
  for (let d = start; d <= last || weekday(d) !== 0; d = addDays(d, 1)) days.push(d)
  return days
}
