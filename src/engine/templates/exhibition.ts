import type { LayoutId, VenueLayout } from '../types'
import { door, flatBlock, pillar, stage } from './shared'

export interface ExhibitionParams {
  id: LayoutId
  name: string
  block: { rows: number; seats: number }
  stage: { width: number; height: number; depth: number }
}

/** Үзэсгэлэн, хурлын танхим: тэгш шал, зөөврийн сандал, дотор баганууд. */
export function exhibition(p: ExhibitionParams): VenueLayout {
  const block = { z: 4, ...p.block }
  const dx = p.block.seats * 0.55 + 0.8
  const end = 4 + p.block.rows * 0.95
  return {
    id: p.id, kind: 'exhibition', name: p.name, version: 2, status: 'DEMO',
    sections: [
      flatBlock('A', 'Зүүн блок', { ...block, x: -dx }, 'standard', undefined, 'Танхим'),
      flatBlock('B', 'Төв блок', { ...block, x: 0 }, 'vip', ['1-1', `1-${p.block.seats}`], 'Танхим'),
      flatBlock('C', 'Баруун блок', { ...block, x: dx }, 'standard', undefined, 'Танхим'),
    ],
    structures: [-dx / 2, dx / 2].flatMap((x) => [2.6, 9.2].map((z) => pillar('Багана', x, z, 4.4, 0.4))),
    doorways: [door('A', 'entrance', 0, end + 2), door('B', 'exit', dx * 1.5 + 1.5, end / 2)],
    configurations: [
      stage('lecture', 'Лекц, танилцуулга', { z: 0, ...p.stage, base: 0.4 }),
      {
        id: 'side-stage', name: 'Хажуугийн тайз', focusLabel: 'Тайз', closedSections: [],
        focus: { type: 'plane', center: { x: -dx * 2.1, y: 1.7, z: 7.5 }, width: 7, height: 2.6, depth: 3, yaw: -Math.PI / 2, look: 'stage' },
      },
    ],
  }
}
