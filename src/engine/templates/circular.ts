import type { LayoutId, VenueLayout } from '../types'
import { field, ring, ringDoors, stage } from './shared'

export interface CircularParams {
  id: LayoutId
  name: string
  /** Дугуй тавцангийн радиус. */
  ringRadius: number
  sectors: number
  lowerRows: number
  upperRows: number
}

/** Дугуй арена: цирк, бөхийн өргөө. Үзэгчид тавцанг бүх талаас нь тойрно. */
export function circular(p: CircularParams): VenueLayout {
  const r = p.ringRadius + 3
  const upper = r + p.lowerRows * 0.85 + 1.8
  const upperY = 0.6 + p.lowerRows * 0.38 + 1.4
  const back = Array.from({ length: p.sectors }, (_, i) => i).filter((i) => Math.abs(i - p.sectors / 2) <= 1)
  const size = p.ringRadius * 2
  return {
    id: p.id, kind: 'circular', name: p.name, version: 1, status: 'DEMO',
    sections: [
      ...ring({
        prefix: 'A', tier: 'lower', sector: 'Доод тойрог', category: (i) => (i === 0 ? 'vip' : 'standard'), count: p.sectors,
        rx: r, rz: r, rows: p.lowerRows, rise: 0.38, baseY: 0.6, seatPitch: 0.55, gapDeg: 5,
      }),
      ...ring({
        prefix: 'B', tier: 'upper', sector: 'Дээд тойрог', category: () => 'economy', count: p.sectors,
        rx: upper, rz: upper, rows: p.upperRows, rise: 0.5, baseY: upperY, seatPitch: 0.55, gapDeg: 4,
      }),
    ],
    structures: [],
    doorways: ringDoors('', { count: 4, offsetDeg: 180 / p.sectors, rx: upper - 0.7, rz: upper - 0.7, y: upperY - 1.4 }),
    configurations: [
      field('ring', 'Цирк, дугуй тавцан', 'Тавцан', 'ring', { width: size, depth: size }),
      field('wrestling', 'Бөхийн барилдаан', 'Дэвжээ', 'mat', { width: size * 0.92, depth: size * 0.92 }),
      field('boxing', 'Бокс, тулаан', 'Ринг', 'boxing', { width: 6.1, depth: 6.1, y: 1.1 }),
      stage('stage', 'Тоглолт — ар талын тайз', { z: -p.ringRadius * 0.45, width: size * 0.9, height: 5, depth: 5, base: 1 }, back.flatMap((i) => [`A${i + 1}`, `B${i + 1}`])),
    ],
  }
}
