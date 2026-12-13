import { EYE_HEIGHT } from './geometry'
import type { Seat, StructureBox, VenueLayout } from './types'

const MIN_GAP = 0.4

/** Суудлын цэг (сандлын түвшин) хатуу биет дотор байгаа эсэх. */
function insideBox({ position: p }: Seat, b: StructureBox, margin: number): boolean {
  const yaw = b.yaw ?? 0
  const dx = p.x - b.center.x
  const dz = p.z - b.center.z
  const x = Math.abs(dx * Math.cos(yaw) + dz * Math.sin(yaw))
  const z = Math.abs(-dx * Math.sin(yaw) + dz * Math.cos(yaw))
  return x < b.size.x / 2 + margin && z < b.size.z / 2 + margin && Math.abs(p.y + 0.45 - b.center.y) < b.size.y / 2
}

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

  if (!layout.doorways.length) errors.push('Орц, гарц алга')
  if (new Set(layout.doorways.map((d) => d.id)).size !== layout.doorways.length) errors.push('Хаалганы ID давхардсан')
  for (const s of seats) {
    if (Math.abs(s.eye.y - s.position.y - EYE_HEIGHT) > 1e-6 || s.eye.x !== s.position.x || s.eye.z !== s.position.z) errors.push(`${s.code}: нүдний цэг суудлаасаа зөрсөн`)
    for (const b of layout.structures) if (insideBox(s, b, 0.15)) errors.push(`${s.code}: «${b.label}» дотор байна`)
  }
  for (const config of layout.configurations) {
    const closed = new Set(config.closedSections)
    const { center, width, depth, type, yaw = 0 } = config.focus
    for (const s of seats) {
      if (closed.has(s.section)) continue
      const dx = s.position.x - center.x
      const dz = s.position.z - center.z
      const across = dx * Math.cos(yaw) + dz * Math.sin(yaw)
      const along = -dx * Math.sin(yaw) + dz * Math.cos(yaw)
      const inDepth = type === 'field' ? Math.abs(along) < depth / 2 : along < 0 && along > -depth
      if (Math.abs(across) < width / 2 && inDepth && s.position.y < center.y + 1) errors.push(`${config.id}: ${s.code} суудал ${config.focusLabel.toLowerCase()} дээр байна`)
    }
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
