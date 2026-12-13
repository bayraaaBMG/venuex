import type { LayoutId, SectionDef, VenueLayout } from '../types'
import { door, field, flatBlock } from './shared'

export interface EsportsParams {
  id: LayoutId
  name: string
  floor: { rows: number; seats: number }
  stand: { rows: number; seats: number }
  screen: { width: number; height: number }
}

/** E-sport арена: багуудын тавцан, дээр нь том дэлгэц, урдаа тэгш суудал, ардаа шаталсан трибун. */
export function esports(p: EsportsParams): VenueLayout {
  const floor = { z: 9, ...p.floor }
  const dx = p.floor.seats * 0.275 + 0.9
  const standZ = 9 + p.floor.rows * 0.95 + 1.8
  const sx = p.stand.seats * 0.55 + 1.6
  const stand = (id: string, name: string, x: number, yaw: number): SectionDef => ({
    id, tier: 'lower', sector: 'Трибун', name, category: id === 'B' ? 'standard' : 'economy', accessible: id === 'B' ? ['1-1', '1-2'] : undefined,
    shape: { type: 'block', x, z: standZ - Math.abs(x) * 0.25, yaw, rows: p.stand.rows, seatsPerRow: p.stand.seats, seatPitch: 0.55, rowPitch: 0.9, baseY: 0.5, rise: 0.4 },
  })
  return {
    id: p.id, kind: 'esports', name: p.name, version: 1, status: 'DEMO',
    sections: [
      flatBlock('F1', 'Урд хэсэг, зүүн', { ...floor, x: -dx }, 'vip'),
      flatBlock('F2', 'Урд хэсэг, баруун', { ...floor, x: dx }, 'vip', [`${p.floor.rows}-1`, `${p.floor.rows}-2`]),
      stand('A', 'Трибун, зүүн', -sx, 0.3),
      stand('B', 'Трибун, төв', 0, 0),
      stand('C', 'Трибун, баруун', sx, -0.3),
    ],
    structures: [
      { kind: 'booth', label: 'Тайлбарлагчийн ширээ', center: { x: -p.screen.width / 2 - 2, y: 1, z: 5 }, size: { x: 2.6, y: 2, z: 1.4 } },
    ],
    doorways: [door('A', 'entrance', 0, standZ + p.stand.rows * 0.9 + 1.5, p.stand.rows * 0.4), door('B', 'exit', -sx * 1.6, 8), door('C', 'exit', sx * 1.6, 8)],
    configurations: [
      {
        id: 'screen', name: 'Тэмцээн — том дэлгэц', focusLabel: 'Дэлгэц', closedSections: [],
        focus: { type: 'plane', center: { x: 0, y: 2.6 + p.screen.height / 2, z: 0 }, width: p.screen.width, height: p.screen.height, depth: 0.2, look: 'screen' },
      },
      field('players', 'Тэмцээн — тоглогчдын тавцан', 'Тавцан', 'stage', { width: 12, depth: 4, y: 1, z: 4 }),
    ],
  }
}
