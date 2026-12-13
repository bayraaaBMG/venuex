/**
 * Суудлын зөвлөмж. Зөвхөн загварын геометрээс тооцно: үнэ, сул суудал, бодит үзэгчийн талаар юу ч мэдэхгүй.
 * Оноо нь DEMO загвар доторх харьцуулалт, баталгаа биш.
 */
import { openSeats, type VenueModel } from './layouts'
import type { EventConfiguration, Seat } from './types'
import { nearestExit, seatMetrics, seatVisibility, type SeatMetrics, type SeatVisibility } from './view'

export type Preference = 'centre' | 'near' | 'economy' | 'exit' | 'clear' | 'family' | 'accessible'

export interface SeatScore extends SeatMetrics {
  seat: Seat
  /** Зэрэгцээ суух бүлгийн суудлууд (эхнийх нь seat байх албагүй). */
  group: Seat[]
  visibility: SeatVisibility
  exit: number | null
  /** 0–100: тухайн загвар дотор жишсэн оноо. */
  score: number
  reasons: string[]
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))

/** Нэг эгнээний дараалсан, хооронд нь гарц байхгүй суудлын хэсгүүд. */
export function runs(row: Seat[]): Seat[][] {
  const sorted = [...row].sort((a, b) => a.number - b.number)
  const gaps = sorted.slice(1).map((s, i) => Math.hypot(s.position.x - sorted[i].position.x, s.position.z - sorted[i].position.z))
  const pitch = Math.min(...gaps)
  const out: Seat[][] = []
  sorted.forEach((s, i) => {
    if (i && gaps[i - 1] < pitch * 1.4 && s.number === sorted[i - 1].number + 1) out.at(-1)!.push(s)
    else out.push([s])
  })
  return out
}

/** Харагдацын чанар, 0–1: ойр байх, тэнхлэгт байх, толгой өргөж/гудайлгахгүй байх. */
function viewQuality(m: SeatMetrics): number {
  const size = clamp((m.angularWidth - 6) / 34)
  const axis = m.horizontalAngle === null ? 1 : 1 - clamp((m.horizontalAngle - 5) / 55)
  // Доош 0–20° тухтай; дээш харах нь хүзүү ядраана.
  const tilt = m.verticalAngle > 0 ? 1 - clamp(m.verticalAngle / 30) : 1 - clamp((-m.verticalAngle - 20) / 30)
  return size * 0.4 + axis * 0.35 + tilt * 0.25
}

const RAYCAST = 48

export function recommendSeats(
  model: VenueModel,
  config: EventConfiguration,
  options: { preferences: Preference[]; group?: number; limit?: number },
): SeatScore[] {
  const { preferences, group: size = 1, limit = 3 } = options
  const want = new Set(preferences)
  const open = openSeats(model, config).filter((s) => (!want.has('economy') || s.category === 'economy') && (!want.has('accessible') || s.accessible || size > 1))

  const rows = new Map<string, Seat[]>()
  for (const s of open) {
    const key = `${s.section}/${s.row}`
    const row = rows.get(key)
    if (row) row.push(s)
    else rows.set(key, [s])
  }
  const distances = open.map((s) => seatMetrics(s, config).distance)
  const nearest = distances.reduce((a, b) => Math.min(a, b), Infinity)
  const farthest = distances.reduce((a, b) => Math.max(a, b), 0)
  const spread = Math.max(1, farthest - nearest)

  // 1-р шат: бүх эгнээний хамгийн сайн бүлгийг хямд үзүүлэлтээр эрэмбэлнэ.
  const rough: { seat: Seat; group: Seat[]; m: SeatMetrics; exit: number | null; base: number }[] = []
  for (const row of rows.values()) {
    let best: (typeof rough)[number] | null = null
    for (const run of runs(row)) {
      for (let i = 0; i + size <= run.length; i++) {
        const group = run.slice(i, i + size)
        if (want.has('accessible') && !group.some((s) => s.accessible)) continue
        const seat = want.has('accessible') ? group.find((s) => s.accessible)! : group[Math.floor(size / 2)]
        const m = seatMetrics(seat, config)
        const exit = nearestExit(seat, model.layout.doorways)?.distance ?? null
        const near = 1 - (m.distance - nearest) / spread
        const centre = m.horizontalAngle === null ? 1 - clamp(Math.abs(seat.position.z - config.focus.center.z) / (farthest || 1)) : 1 - clamp(m.horizontalAngle / 45)
        const close = exit === null ? 0 : 1 - clamp(exit / 40)
        let total = viewQuality(m) * 2
        let weight = 2
        const add = (on: boolean, value: number, w: number) => { if (on) { total += value * w; weight += w } }
        add(want.has('near'), near, 2)
        add(want.has('centre'), centre, 2)
        add(want.has('exit'), close, 2)
        add(want.has('family'), close * 0.6 + (m.verticalAngle > -25 ? 0.4 : 0), 1.5)
        const base = total / weight
        if (!best || base > best.base) best = { seat, group, m, exit, base }
      }
    }
    if (best) rough.push(best)
  }
  rough.sort((a, b) => b.base - a.base)

  // 2-р шат: шилдэг хэсэгт л халхлалтын цацраг татна.
  const scored = rough.slice(0, RAYCAST).map(({ seat, group, m, exit, base }): SeatScore => {
    const visibility = seatVisibility(seat, model.seats, config, model.layout.structures)
    const clear = visibility.visible / 100
    const weight = want.has('clear') ? 0.6 : 0.3
    const reasons = [
      `${config.focusLabel} хүртэл ${m.distance.toFixed(0)} м`,
      m.horizontalAngle !== null && m.horizontalAngle < 12 ? 'голын тэнхлэгт ойр' : m.horizontalAngle !== null ? `хажуу тийш ${Math.round(m.horizontalAngle)}°` : '',
      `${visibility.visible}% чөлөөтэй харагдана`,
      exit !== null && (want.has('exit') || want.has('family')) ? `гарц ${exit.toFixed(0)} м` : '',
      size > 1 ? `${size} зэрэгцээ суудал` : '',
    ].filter(Boolean)
    return { ...m, seat, group, visibility, exit, score: Math.round(100 * (base * (1 - weight) + clear * weight)), reasons }
  })
  scored.sort((a, b) => b.score - a.score || a.distance - b.distance)

  // Нэг сектороос зэргэлдээ эгнээнүүдийг л санал болгохгүй.
  const picked: SeatScore[] = []
  for (const s of scored) {
    if (picked.length === limit) break
    if (picked.some((p) => p.seat.section === s.seat.section && Math.abs(p.seat.row - s.seat.row) < 3)) continue
    picked.push(s)
  }
  return picked
}
