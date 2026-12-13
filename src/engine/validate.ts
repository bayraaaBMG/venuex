import type { Seat, VenueLayout } from './types'

const MIN_GAP = 0.4

/** Загварын өгөгдлийн зөрчлийг текстээр буцаана; хоосон массив = зөв. */
export function validateLayout(layout: VenueLayout, seats: Seat[]): string[] {
  const errors: string[] = []

  // Бодит хэмжилтгүй загварыг бодит мэт харуулахаас хамгаалах үндсэн дүрэм.
  if (layout.status !== 'DEMO' && !layout.evidence) errors.push(`${layout.status} төлөвт эх сурвалж (evidence) шаардлагатай`)
  if (layout.status === 'VERIFIED' && !layout.evidence?.verifiedBy) errors.push('VERIFIED төлөвт хэмжилт баталсан этгээд шаардлагатай')

  const sections = new Set(layout.sections.map((s) => s.id))
  if (sections.size !== layout.sections.length) errors.push('Секторын ID давхардсан')
  if (!layout.configurations.length) errors.push('Тайзны тохиргоо алга')
  for (const config of layout.configurations) {
    for (const id of config.closedSections) if (!sections.has(id)) errors.push(`${config.id}: «${id}» сектор байхгүй`)
  }

  const codes = new Set(seats.map((s) => s.code))
  if (codes.size !== seats.length) errors.push('Суудлын ID давхардсан')
  for (const s of layout.sections) {
    for (const key of s.accessible ?? []) if (!codes.has(`${s.id}-${key}`)) errors.push(`${s.id}: хүртээмжтэй суудал ${key} байхгүй`)
  }

  // Орон зайн тор ашиглан хоорондоо давхцсан суудлыг илрүүлнэ.
  const grid = new Map<string, Seat[]>()
  for (const s of seats) {
    const { x, y, z } = s.position
    if (![x, y, z, s.yaw].every(Number.isFinite)) {
      errors.push(`${s.code}: координат буруу`)
      continue
    }
    const gx = Math.floor(x)
    const gz = Math.floor(z)
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const { code, position: o } of grid.get(`${gx + i},${gz + j}`) ?? []) {
          if (Math.abs(o.y - y) < 1.5 && Math.hypot(o.x - x, o.z - z) < MIN_GAP) errors.push(`${s.code} ба ${code} давхцсан`)
        }
      }
    }
    const key = `${gx},${gz}`
    grid.set(key, [...(grid.get(key) ?? []), s])
  }
  return errors
}
