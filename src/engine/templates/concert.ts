import type { LayoutId, SeatCategory, SectionDef, Tier, VenueLayout } from '../types'
import { door, field, flatBlock, stage } from './shared'

export interface ConcertParams {
  id: LayoutId
  name: string
  floor: { rows: number; seats: number }
  lower: { radius: number; rows: number }
  upper: { radius: number; rows: number; baseY: number }
  /** Нэг давхрын секторын тоо, нэг секторын өнцөг. */
  sectors: number
  sectorDeg: number
  stage: { width: number; height: number; depth: number }
}

/** Концертын танхим: тайз руу чиглэсэн тахын хэлбэрийн хоёр давхар, урд нь зөөврийн суудал. */
export function concert(p: ConcertParams): VenueLayout {
  const middle = (p.sectors - 1) / 2
  const tier = (prefix: string, level: Tier, sector: string, category: SeatCategory, at: { r: number; rows: number; baseY: number; rise: number }) =>
    Array.from({ length: p.sectors }, (_, i): SectionDef => {
      const from = (i - p.sectors / 2) * p.sectorDeg
      return {
        id: `${prefix}${i + 1}`, tier: level, sector, name: `${sector}, ${i + 1}-р сектор`,
        category: prefix === 'A' && i === middle ? 'vip' : category,
        accessible: i === middle ? ['1-1', '1-2'] : undefined,
        shape: {
          type: 'arc', cx: 0, cz: 2, rx: at.r, rz: at.r, fromDeg: from + 1.5, toDeg: from + p.sectorDeg - 1.5,
          rows: at.rows, rowPitch: 0.9, seatPitch: 0.56, baseY: at.baseY, rise: at.rise,
        },
      }
    })
  const floor = { z: 6, ...p.floor }
  const dx = p.floor.seats * 0.55 + 1.1
  const back = 2 + p.upper.radius - 1
  return {
    id: p.id, kind: 'concert', name: p.name, version: 2, status: 'DEMO',
    sections: [
      flatBlock('F1', 'Талбай, зүүн', { ...floor, x: -dx }, 'vip'),
      flatBlock('F2', 'Талбай, төв', { ...floor, x: 0 }, 'vip', [`${floor.rows}-1`, `${floor.rows}-2`]),
      flatBlock('F3', 'Талбай, баруун', { ...floor, x: dx }, 'vip'),
      ...tier('A', 'lower', 'Доод давхар', 'standard', { r: p.lower.radius, rows: p.lower.rows, baseY: 1, rise: 0.36 }),
      ...tier('B', 'upper', 'Дээд давхар', 'economy', { r: p.upper.radius, rows: p.upper.rows, baseY: p.upper.baseY, rise: 0.55 }),
    ],
    structures: [{ kind: 'booth', label: 'Дууны пульт', center: { x: 0, y: 1.1, z: 6 + p.floor.rows * 0.95 + 1.3 }, size: { x: 4, y: 2.2, z: 1.6 } }],
    doorways: [
      door('A', 'entrance', 0, back, p.upper.baseY - 1.5), door('B', 'exit', -back * 0.72, back * 0.72, p.upper.baseY - 1.5),
      door('C', 'exit', back * 0.72, back * 0.72, p.upper.baseY - 1.5), door('D', 'exit', -p.lower.radius + 1.5, 2), door('E', 'exit', p.lower.radius - 1.5, 2),
    ],
    configurations: [
      stage('end-stage', 'Үндсэн тайз', { z: 0, ...p.stage, base: 1.1 }),
      field('centre-stage', 'Төв тайз', 'Төв тайз', 'stage', { width: 8, depth: 8, y: 1.2, z: 10 }, ['F1', 'F2', 'F3']),
    ],
  }
}
