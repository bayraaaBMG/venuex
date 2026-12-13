import { rad } from '../geometry'
import type { LayoutId, SeatCategory, VenueLayout } from '../types'
import { field, flatBlock, pillar, ring, ringDoors, stage } from './shared'

export interface StadiumParams {
  id: LayoutId
  name: string
  rx: number
  rz: number
  /** 4-т хуваагдах тоо. */
  sectors: number
  rows: number
  upper?: { rows: number }
  pitch: { width: number; length: number }
}

/** Задгай зууван цэнгэлдэх: трибун, талбай, саравчны багана, концертын тохиргоо. */
export function stadium(p: StadiumParams): VenueLayout {
  const n = p.sectors
  const category = (i: number): SeatCategory => (Math.abs(i - n / 4) <= 1 ? 'vip' : i === 0 || i === n / 2 ? 'economy' : 'standard')
  const floor = { z: -p.pitch.length * 0.286, rows: 24, seats: 24 }
  const depth = p.rows * 0.85
  const behind = Array.from({ length: n }, (_, i) => i).filter((i) => Math.abs(i - n / 2) <= Math.round(n / 10))
  const prefixes = p.upper ? ['S', 'U'] : ['S']
  const step = 360 / n
  return {
    id: p.id, kind: 'stadium', name: p.name, version: 2, status: 'DEMO',
    sections: [
      ...ring({ prefix: 'S', tier: 'lower', sector: 'Трибун', category, count: n, rx: p.rx, rz: p.rz, rows: p.rows, rise: 0.42, baseY: 1.5, seatPitch: 0.62, gapDeg: 1.6 }),
      ...(p.upper
        ? ring({
            prefix: 'U', tier: 'upper', sector: 'Дээд трибун', category: () => 'economy', count: n, rx: p.rx + depth + 2, rz: p.rz + depth + 2,
            rows: p.upper.rows, rise: 0.55, baseY: 1.5 + p.rows * 0.42 + 2.4, seatPitch: 0.62, gapDeg: 1.6,
          })
        : []),
      flatBlock('F1', 'Талбай, зүүн', { ...floor, x: -8 }, 'vip'),
      flatBlock('F2', 'Талбай, баруун', { ...floor, x: 8 }, 'vip', ['24-23', '24-24']),
    ],
    // Багануудыг сектор хоорондын гарцад байрлуулна.
    structures: [-1.5, -0.5, 0.5, 1.5].map((k) => {
      const a = rad(90 + k * step)
      return pillar('Саравчны багана', Math.sin(a) * (p.rx + 6), Math.cos(a) * (p.rz + 6), 13, 0.5)
    }),
    doorways: ringDoors('', { count: 8, offsetDeg: step / 2, rx: p.rx + depth + 1, rz: p.rz + depth + 1, y: 1.5 + p.rows * 0.42 }),
    configurations: [
      field('football', 'Хөлбөмбөг', 'Талбай', 'football', { width: p.pitch.width, depth: p.pitch.length }, ['F1', 'F2']),
      stage(
        'end-stage', 'Тоглолт — төгсгөлийн тайз', { z: -p.pitch.length * 0.4, width: 30, height: 10, depth: 14, base: 1.8 },
        prefixes.flatMap((x) => behind.map((i) => `${x}${i + 1}`)),
      ),
      field('centre-stage', 'Тоглолт — төв тайз', 'Төв тайз', 'stage', { width: 14, depth: 14, y: 1.8 }, ['F1', 'F2']),
    ],
  }
}
