import type { LayoutId, SeatCategory, SectionDef, Tier, VenueLayout } from '../types'
import { arcBoxes, door, pillar, stage } from './shared'

export interface TheatreParams {
  id: LayoutId
  name: string
  stalls: { radius: number; rows: number; rise: number; halfAngle: number }
  circle?: { radius: number; rows: number; rise: number; baseY: number; halfAngle: number }
  balcony?: { radius: number; rows: number; rise: number; baseY: number; halfAngle: number }
  /** Хажуугийн VIP ложа: тал бүрд хэд. */
  boxes?: { perSide: number; x: number; z: number; y: number }
  pillars?: { x: number; z: number }
  stage: { width: number; height: number; depth: number; base: number }
}

/** Театр: тайзны ард төвтэй нуман эгнээ, амфитеатр, тагт, хажуугийн ложа. */
export function theatre(p: TheatreParams): VenueLayout {
  const CZ = -10
  const wedge = (
    id: string, tier: Tier, [sector, name]: [string, string], category: SeatCategory,
    at: { r: number; from: number; to: number; rows: number; baseY: number; rise: number }, accessible?: string[],
  ): SectionDef => ({
    id, tier, sector, name, category, accessible,
    shape: {
      type: 'arc', cx: 0, cz: CZ, rx: at.r, rz: at.r, fromDeg: at.from, toDeg: at.to,
      rows: at.rows, rowPitch: 0.95, seatPitch: 0.56, baseY: at.baseY, rise: at.rise,
    },
  })
  const s = { r: p.stalls.radius, rows: p.stalls.rows, baseY: 0, rise: p.stalls.rise }
  const h = p.stalls.halfAngle
  const back = p.stalls.radius + p.stalls.rows * 0.95 + CZ
  const { circle: c, balcony: b, boxes: v } = p
  const boxes = v
    ? [-1, 1].flatMap((side) =>
        Array.from({ length: v.perSide }, (_, i): SectionDef => {
          const z = v.z + i * 3.2
          return {
            id: `${side < 0 ? 'L' : 'R'}${i + 1}`, tier: 'box', sector: 'VIP ложа', category: 'vip',
            name: `${side < 0 ? 'Зүүн' : 'Баруун'} ложа ${i + 1}`,
            shape: { type: 'block', x: side * v.x, z, yaw: Math.atan2(-side * v.x, z + 3), rows: 1, seatsPerRow: 4, seatPitch: 0.62, rowPitch: 1, baseY: v.y, rise: 0 },
          }
        }),
      )
    : []
  return {
    id: p.id, kind: 'theatre', name: p.name, version: 2, status: 'DEMO',
    sections: [
      wedge('A', 'floor', ['Партер', 'Партер, зүүн'], 'standard', { ...s, from: -h, to: -h + 17 }),
      wedge('B', 'floor', ['Партер', 'Партер, төв'], 'vip', { ...s, from: -h + 19, to: h - 19 }, [`${s.rows}-1`, `${s.rows}-2`]),
      wedge('C', 'floor', ['Партер', 'Партер, баруун'], 'standard', { ...s, from: h - 17, to: h }),
      ...(c ? [wedge('D', 'lower', ['Амфитеатр', 'Амфитеатр'], 'standard', { r: c.radius, from: -c.halfAngle, to: c.halfAngle, rows: c.rows, baseY: c.baseY, rise: c.rise })] : []),
      ...(b ? [wedge('E', 'balcony', ['Тагт', 'Тагт'], 'economy', { r: b.radius, from: -b.halfAngle, to: b.halfAngle, rows: b.rows, baseY: b.baseY, rise: b.rise })] : []),
      ...boxes,
    ],
    structures: [
      ...(b
        ? [
            ...arcBoxes('railing', 'Тагтны хашлага', { cx: 0, cz: CZ, fromDeg: -b.halfAngle - 2, toDeg: b.halfAngle + 2, r: b.radius - 0.7 }, b.baseY + 0.35, 0.8, 0.12),
            ...arcBoxes('slab', 'Тагтны хавтан', { cx: 0, cz: CZ, fromDeg: -b.halfAngle - 2, toDeg: b.halfAngle + 2, r: b.radius + 2.2 }, b.baseY - 0.35, 0.3, 6),
          ]
        : []),
      ...(p.pillars ? [-1, 1].map((side) => pillar('Багана', side * p.pillars!.x, p.pillars!.z, 5.7, 0.5)) : []),
    ],
    doorways: [
      door('A', 'entrance', 0, back + 2.5), door('B', 'exit', -(back * 0.72 + 3), back - 4), door('C', 'exit', back * 0.72 + 3, back - 4),
      ...(b ? [door('D', 'exit', -14, back + 4, b.baseY), door('E', 'exit', 14, back + 4, b.baseY)] : []),
    ],
    configurations: [
      stage('proscenium', 'Үндсэн тайз', { z: 0, ...p.stage }),
      stage('thrust', 'Урагш гарсан тайз', { z: 2.6, width: p.stage.width * 0.65, height: 3, depth: 6, base: p.stage.base }),
    ],
  }
}
