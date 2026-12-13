import type { LayoutId, VenueLayout } from '../types'
import { door, field, pillar, stage } from './shared'

export interface BanquetParams {
  id: LayoutId
  name: string
  seatsPerTable: number
  /** Зочдын ширээний баганын x, эгнээний z байрлал. */
  columns: number[]
  rows: number[]
  headTables: number[]
  danceFloor: { size: number; z: number }
}

/** Хурим, хүлээн авалт: дугуй ширээнүүд, голд бүжгийн талбай. */
export function banquet(p: BanquetParams): VenueLayout {
  const table = { type: 'tables' as const, seatsPerTable: p.seatsPerTable, radius: 1.35, baseY: 0 }
  const side = Math.max(...p.columns.map(Math.abs)) + 2.6
  const back = Math.max(...p.rows) + 3
  return {
    id: p.id, kind: 'banquet', name: p.name, version: 2, status: 'DEMO',
    sections: [
      { id: 'V', tier: 'floor', sector: 'Танхим', name: 'Хүндэт ширээ', category: 'vip', shape: { ...table, tables: p.headTables.map((x) => ({ x, z: 6 })) } },
      {
        id: 'T', tier: 'floor', sector: 'Танхим', name: 'Зочдын ширээ', category: 'standard', accessible: ['1-1', `${p.columns.length + 1}-1`],
        shape: { ...table, tables: p.rows.flatMap((z) => p.columns.map((x) => ({ x, z }))) },
      },
    ],
    structures: [-side, side].flatMap((x) => [8, 16].map((z) => pillar('Багана', x, z, 4.6, 0.6))),
    doorways: [door('A', 'entrance', 0, back), door('B', 'exit', -side, 3), door('C', 'exit', side, 3)],
    configurations: [
      stage('reception', 'Хүлээн авалт', { z: 0, width: 9, height: 3, depth: 4, base: 0.6 }),
      field('dance-floor', 'Төв бүжгийн талбай', 'Бүжгийн талбай', 'stage', { width: p.danceFloor.size, depth: p.danceFloor.size, z: p.danceFloor.z }),
    ],
  }
}
