import type { EventConfiguration, LayoutId, SurfaceLook, VenueLayout } from '../types'
import { field, flatBlock, ring, ringDoors, stage } from './shared'

export interface ArenaParams {
  id: LayoutId
  name: string
  /** Талбайн хэмжээ ба аяганы эхний эгнээний радиус. */
  width: number
  length: number
  rx: number
  rz: number
  game: { name: string; label: string; look: SurfaceLook }
  /** 4-т хуваагдах тоо. */
  sectors: number
  lowerRows: number
  upperRows: number
}

/** Нэг аяга, олон тохиргоо: спорт, төгсгөлийн тайз, хажуугийн тайз, төв тайз, бокс. */
export function arena(p: ArenaParams): VenueLayout {
  const floor = { z: -p.length * 0.16, rows: 12, seats: 11 }
  const gap = p.lowerRows * 0.85 + 1.85
  const quarter = p.sectors / 4
  const upperY = 1 + p.lowerRows * 0.4 + 1.8
  const near = (index: number, reach: number) =>
    ['A', 'B'].flatMap((x) => Array.from({ length: p.sectors }, (_, i) => i).filter((i) => Math.abs(i - index) <= reach).map((i) => `${x}${i + 1}`))
  const configurations: EventConfiguration[] = [
    field('game', p.game.name, p.game.label, p.game.look, { width: p.width, depth: p.length }, ['F1', 'F2']),
    // Тайзны ард үлдэх секторыг хаана.
    stage('end-stage', 'Тоглолт — төгсгөлийн тайз', { z: -p.length * 0.38, width: Math.min(p.width * 0.95, 18), height: 6, depth: 7, base: 1.1 }, near(p.sectors / 2, 1)),
    field('centre-stage', 'Тоглолт — төв тайз', 'Төв тайз', 'stage', { width: 8, depth: 8, y: 1.2 }, ['F1', 'F2']),
    field('boxing', 'Бокс, тулаан', 'Ринг', 'boxing', { width: 6.1, depth: 6.1, y: 1.1 }, ['F1', 'F2']),
    {
      id: 'side-stage', name: 'Тоглолт — хажуугийн тайз', focusLabel: 'Тайз', closedSections: ['F1', 'F2', ...near(quarter * 3, 2)],
      focus: { type: 'plane', center: { x: -p.width * 0.34, y: 4.1, z: 0 }, width: Math.min(p.length * 0.6, 18), height: 6, depth: 5, yaw: -Math.PI / 2, look: 'stage' },
    },
  ]
  return {
    id: p.id, kind: 'arena', name: p.name, version: 2, status: 'DEMO',
    sections: [
      ...ring({
        prefix: 'A', tier: 'lower', sector: 'Доод давхар', category: (i) => (i === quarter || i === quarter * 3 ? 'vip' : 'standard'),
        count: p.sectors, seatPitch: 0.55, rx: p.rx, rz: p.rz, rows: p.lowerRows, rise: 0.4, baseY: 1, gapDeg: 3.5,
      }),
      ...ring({
        prefix: 'B', tier: 'upper', sector: 'Дээд давхар', category: () => 'economy',
        count: p.sectors, seatPitch: 0.55, rx: p.rx + gap, rz: p.rz + gap, rows: p.upperRows, rise: 0.55, baseY: upperY, gapDeg: 3,
      }),
      flatBlock('F1', 'Талбай, зүүн', { ...floor, x: -p.width * 0.27 }, 'vip', ['12-1', '12-2']),
      flatBlock('F2', 'Талбай, баруун', { ...floor, x: p.width * 0.27 }, 'vip'),
    ],
    structures: [],
    doorways: ringDoors('', { count: 4, offsetDeg: 180 / p.sectors, rx: p.rx + gap - 0.8, rz: p.rz + gap - 0.8, y: upperY - 1.8 }),
    configurations,
  }
}
