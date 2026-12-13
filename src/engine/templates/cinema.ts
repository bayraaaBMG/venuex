import type { LayoutId, VenueLayout } from '../types'
import { door } from './shared'

export interface CinemaParams {
  id: LayoutId
  name: string
  seatsPerRow: number
  aislesAfter: number[]
  frontRows: number
  middleRows: number
  vip: { rows: number; seatsPerRow: number }
  screen: { width: number; height: number }
}

/** Кино танхим: шулуун эгнээ, шаталсан шал, ард VIP. */
export function cinema(p: CinemaParams): VenueLayout {
  const n = p.seatsPerRow
  const rows = { type: 'block' as const, seatsPerRow: n, seatPitch: 0.6, rowPitch: 1.15, aislesAfter: p.aislesAfter, x: 0 }
  const middle = 6 + p.frontRows * 1.15 + 0.6
  const vip = middle + p.middleRows * 1.15 + 0.5
  const middleY = p.frontRows * 0.3 + 0.2
  const vipY = middleY + p.middleRows * 0.42 + 0.18
  return {
    id: p.id, kind: 'cinema', name: p.name, version: 2, status: 'DEMO',
    sections: [
      {
        id: 'A', tier: 'floor', sector: 'Урд', name: 'Урд эгнээ', category: 'economy', accessible: ['1-1', '1-2', `1-${n - 1}`, `1-${n}`],
        shape: { ...rows, z: 6, rows: p.frontRows, baseY: 0, rise: 0.3 },
      },
      { id: 'B', tier: 'lower', sector: 'Дунд', name: 'Дунд эгнээ', category: 'standard', shape: { ...rows, z: middle, rows: p.middleRows, baseY: middleY, rise: 0.42 } },
      {
        id: 'V', tier: 'lower', sector: 'VIP', name: 'VIP эгнээ', category: 'vip',
        shape: { type: 'block', x: 0, z: vip, rows: p.vip.rows, seatsPerRow: p.vip.seatsPerRow, seatPitch: 0.95, rowPitch: 1.6, baseY: vipY, rise: 0.5, aislesAfter: [p.vip.seatsPerRow / 2] },
      },
    ],
    structures: [],
    doorways: [door('A', 'entrance', -n * 0.36, 3.5), door('B', 'exit', n * 0.36, 3.5), door('C', 'exit', -n * 0.36, vip + p.vip.rows * 1.6, vipY)],
    configurations: [
      {
        id: 'screen', name: 'Кино үзвэр', focusLabel: 'Дэлгэц', closedSections: [],
        focus: { type: 'plane', center: { x: 0, y: 1 + p.screen.height / 2, z: 0 }, width: p.screen.width, height: p.screen.height, depth: 0.2, look: 'screen' },
      },
    ],
  }
}
