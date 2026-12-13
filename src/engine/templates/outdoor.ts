import type { LayoutId, VenueLayout } from '../types'
import { door, flatBlock, pillar, stage } from './shared'

export interface OutdoorParams {
  id: LayoutId
  name: string
  vip: { rows: number; seats: number }
  side: { rows: number; seats: number }
  centreSeats: number
  rear: { rows: number; seats: number }
  stage: { width: number; height: number; depth: number }
}

/** Задгай арга хэмжээ: тэгш газар, зөөврийн сандал, дуу, чанга яригчийн цамхаг. */
export function outdoor(p: OutdoorParams): VenueLayout {
  const vip = { z: 8, ...p.vip }
  const side = { z: 8 + p.vip.rows * 0.95 + 2.9, ...p.side }
  const mixer = side.z + p.side.rows * 0.95 + 2.2
  const dx = (p.centreSeats + p.side.seats) * 0.275 + 2
  const tower = p.stage.width / 2 + 3.5
  return {
    id: p.id, kind: 'outdoor', name: p.name, version: 2, status: 'DEMO',
    sections: [
      flatBlock('V1', 'VIP, зүүн', { ...vip, x: -(p.vip.seats * 0.275 + 1.1) }, 'vip'),
      flatBlock('V2', 'VIP, баруун', { ...vip, x: p.vip.seats * 0.275 + 1.1 }, 'vip', [`${p.vip.rows}-1`, `${p.vip.rows}-2`]),
      flatBlock('A', 'Зүүн сектор', { ...side, x: -dx }, 'standard'),
      flatBlock('B', 'Төв сектор', { ...side, x: 0, seats: p.centreSeats }, 'standard', ['1-1', '1-2']),
      flatBlock('C', 'Баруун сектор', { ...side, x: dx }, 'standard'),
      flatBlock('D', 'Ар сектор', { x: 0, z: mixer + 4, ...p.rear }, 'economy'),
    ],
    structures: [
      { kind: 'booth', label: 'Дууны цамхаг', center: { x: 0, y: 1.9, z: mixer }, size: { x: 4, y: 3.8, z: 3 } },
      pillar('Чанга яригчийн цамхаг', -tower, 1, 8, 1.6),
      pillar('Чанга яригчийн цамхаг', tower, 1, 8, 1.6),
    ],
    doorways: [
      door('A', 'entrance', 0, mixer + p.rear.rows * 0.95 + 8), door('B', 'exit', -dx * 1.6, side.z + 6), door('C', 'exit', dx * 1.6, side.z + 6),
    ],
    configurations: [
      stage('festival', 'Наадам, фестиваль', { z: 0, ...p.stage, base: 1.6 }),
      stage('wide', 'Өргөн тайз, VIP хэсэггүй', { z: -3, ...p.stage, width: p.stage.width + 4, base: 1.6 }, ['V1', 'V2']),
    ],
  }
}
