/**
 * Жишээ (DEMO) танхимын загварууд. Хэмжээ нь нийтлэг төсөөлөл бөгөөд АЛЬ Ч бодит байгууламжийн хэмжилт биш.
 * Бодит хэмжилттэй байгууламж нэмэх заавар: docs/3D_ENGINE.md
 */
import { generateSeats } from './generate'
import { rad } from './geometry'
import type { EventConfiguration, LayoutId, Seat, SeatCategory, SectionDef, StructureBox, VenueLayout } from './types'

/** Нуман хашлага/хавтанг богино хайрцгуудаар ойролцоолно. */
function arcBoxes(
  label: string,
  arc: { cx: number; cz: number; r: number; fromDeg: number; toDeg: number },
  y: number,
  height: number,
  depth: number,
): StructureBox[] {
  const n = Math.ceil((arc.toDeg - arc.fromDeg) / 6)
  const step = (arc.toDeg - arc.fromDeg) / n
  return Array.from({ length: n }, (_, i) => {
    const t = rad(arc.fromDeg + step * (i + 0.5))
    return {
      label,
      center: { x: arc.cx + Math.sin(t) * arc.r, y, z: arc.cz + Math.cos(t) * arc.r },
      size: { x: rad(step) * (arc.r + depth / 2), y: height, z: depth },
      yaw: -t,
    }
  })
}

const pillar = (label: string, x: number, z: number, height: number, width: number): StructureBox => ({
  label,
  center: { x, y: height / 2, z },
  size: { x: width, y: height, z: width },
})

interface RingOptions {
  prefix: string
  sector: string
  category: (index: number) => SeatCategory
  count: number
  rx: number
  rz: number
  rows: number
  rise: number
  baseY: number
  seatPitch: number
  gapDeg: number
}

/** Талбайг тойрсон эллипс секторууд. 1-р сектор +z талд, цааш +x чиглэлд дугаарлана. */
function ring(o: RingOptions): SectionDef[] {
  const span = 360 / o.count
  return Array.from({ length: o.count }, (_, i) => ({
    id: `${o.prefix}${i + 1}`,
    sector: o.sector,
    name: `${o.sector}, ${i + 1}-р сектор`,
    category: o.category(i),
    accessible: i % 3 === 0 ? ['1-1', '1-2'] : undefined,
    shape: {
      type: 'arc',
      cx: 0,
      cz: 0,
      rx: o.rx,
      rz: o.rz,
      fromDeg: span * (i - 0.5) + o.gapDeg / 2,
      toDeg: span * (i + 0.5) - o.gapDeg / 2,
      rows: o.rows,
      rowPitch: 0.85,
      seatPitch: o.seatPitch,
      baseY: o.baseY,
      rise: o.rise,
    },
  }))
}

function flatBlock(
  id: string,
  name: string,
  at: { x: number; z: number; rows: number; seats: number },
  category: SeatCategory,
  accessible?: string[],
  sector = 'Талбай',
): SectionDef {
  const { x, z, rows, seats } = at
  return {
    id, sector, name, category, accessible,
    shape: { type: 'block', x, z, rows, seatsPerRow: seats, seatPitch: 0.55, rowPitch: 0.95, baseY: 0, rise: 0 },
  }
}

const stage = (
  id: string,
  name: string,
  at: { z: number; width: number; height: number; depth: number; base: number },
  closedSections: string[] = [],
): EventConfiguration => ({
  id,
  name,
  focusLabel: 'Тайз',
  closedSections,
  focus: {
    type: 'plane',
    center: { x: 0, y: at.base + at.height / 2, z: at.z },
    width: at.width,
    height: at.height,
    depth: at.depth,
  },
})

const field = (
  id: string,
  name: string,
  focusLabel: string,
  at: { width: number; depth: number; y?: number; z?: number },
  closedSections: string[] = [],
): EventConfiguration => ({
  id,
  name,
  focusLabel,
  closedSections,
  focus: { type: 'field', center: { x: 0, y: at.y ?? 0, z: at.z ?? 0 }, width: at.width, height: 0, depth: at.depth },
})

function theatre(): VenueLayout {
  const CZ = -10
  const wedge = (
    id: string,
    [sector, name]: [string, string],
    category: SeatCategory,
    at: { r: number; from: number; to: number; rows: number; baseY: number; rise: number },
    accessible?: string[],
  ): SectionDef => ({
    id, sector, name, category, accessible,
    shape: {
      type: 'arc', cx: 0, cz: CZ, rx: at.r, rz: at.r, fromDeg: at.from, toDeg: at.to,
      rows: at.rows, rowPitch: 0.95, seatPitch: 0.56, baseY: at.baseY, rise: at.rise,
    },
  })
  const stalls = { r: 15, rows: 12, baseY: 0, rise: 0.1 }
  const balcony = { cx: 0, cz: CZ, fromDeg: -26, toDeg: 26 }
  return {
    id: 'theatre', kind: 'theatre', name: 'Театр', version: 1, status: 'DEMO',
    sections: [
      wedge('A', ['Партер', 'Партер, зүүн'], 'standard', { ...stalls, from: -27, to: -10 }),
      wedge('B', ['Партер', 'Партер, төв'], 'vip', { ...stalls, from: -8, to: 8 }, ['12-1', '12-2']),
      wedge('C', ['Партер', 'Партер, баруун'], 'standard', { ...stalls, from: 10, to: 27 }),
      wedge('D', ['Амфитеатр', 'Амфитеатр'], 'standard', { r: 28, from: -22, to: 22, rows: 6, baseY: 1.6, rise: 0.35 }),
      wedge('E', ['Тагт', 'Тагт'], 'economy', { r: 30, from: -24, to: 24, rows: 6, baseY: 6.2, rise: 0.55 }),
    ],
    structures: [
      ...arcBoxes('Тагтны хашлага', { ...balcony, r: 29.3 }, 6.55, 0.8, 0.12),
      ...arcBoxes('Тагтны хавтан', { ...balcony, r: 32.2 }, 5.85, 0.3, 6),
      pillar('Багана', -7.5, 16.2, 5.7, 0.5),
      pillar('Багана', 7.5, 16.2, 5.7, 0.5),
    ],
    configurations: [
      stage('proscenium', 'Үндсэн тайз', { z: 0, width: 14, height: 5.5, depth: 8, base: 1 }),
      stage('thrust', 'Урагш гарсан тайз', { z: 2.6, width: 9, height: 3, depth: 6, base: 1 }),
    ],
  }
}

function cinema(): VenueLayout {
  const rows = { seatsPerRow: 20, seatPitch: 0.6, rowPitch: 1.15, aislesAfter: [4, 16], x: 0 }
  return {
    id: 'cinema', kind: 'cinema', name: 'Кино танхим', version: 1, status: 'DEMO',
    sections: [
      {
        id: 'A', sector: 'Урд', name: 'Урд эгнээ', category: 'economy', accessible: ['1-1', '1-2', '1-19', '1-20'],
        shape: { type: 'block', ...rows, z: 6, rows: 4, baseY: 0, rise: 0.3 },
      },
      {
        id: 'B', sector: 'Дунд', name: 'Дунд эгнээ', category: 'standard',
        shape: { type: 'block', ...rows, z: 11.2, rows: 6, baseY: 1.4, rise: 0.42 },
      },
      {
        id: 'V', sector: 'VIP', name: 'VIP эгнээ', category: 'vip',
        shape: { type: 'block', x: 0, z: 18.6, rows: 2, seatsPerRow: 12, seatPitch: 0.95, rowPitch: 1.6, baseY: 4.1, rise: 0.5, aislesAfter: [6] },
      },
    ],
    structures: [],
    configurations: [
      {
        id: 'screen', name: 'Кино үзвэр', focusLabel: 'Дэлгэц', closedSections: [],
        focus: { type: 'plane', center: { x: 0, y: 4.2, z: 0 }, width: 15, height: 6.4, depth: 0.2 },
      },
    ],
  }
}

/** Спортын арена: талбайн хэмжээ болон аяганы радиусыг өгөгдлөөр тохируулна. */
function arena(
  id: LayoutId,
  name: string,
  f: { width: number; length: number; rx: number; rz: number; label: string; game: string },
): VenueLayout {
  const bowl = { count: 12, seatPitch: 0.55 }
  const floor = { z: -f.length * 0.16, rows: 12, seats: 11 }
  return {
    id, kind: 'arena', name, version: 1, status: 'DEMO',
    sections: [
      ...ring({
        ...bowl, prefix: 'A', sector: 'Доод давхар', category: (i) => (i === 3 || i === 9 ? 'vip' : 'standard'),
        rx: f.rx, rz: f.rz, rows: 9, rise: 0.4, baseY: 1, gapDeg: 3.5,
      }),
      ...ring({
        ...bowl, prefix: 'B', sector: 'Дээд давхар', category: () => 'economy',
        rx: f.rx + 9.5, rz: f.rz + 9.5, rows: 6, rise: 0.55, baseY: 6.4, gapDeg: 3,
      }),
      flatBlock('F1', 'Талбай, зүүн', { ...floor, x: -f.width * 0.27 }, 'vip', ['12-1', '12-2']),
      flatBlock('F2', 'Талбай, баруун', { ...floor, x: f.width * 0.27 }, 'vip'),
    ],
    structures: [],
    configurations: [
      field('game', f.game, f.label, { width: f.width, depth: f.length }, ['F1', 'F2']),
      stage(
        'end-stage',
        'Тоглолт — төгсгөлийн тайз',
        { z: -f.length * 0.38, width: Math.min(f.width * 0.95, 18), height: 6, depth: 7, base: 1.1 },
        ['A6', 'A7', 'A8', 'B6', 'B7', 'B8'],
      ),
      field('centre-stage', 'Тоглолт — төв тайз', 'Төв тайз', { width: 8, depth: 8, y: 1.2 }, ['F1', 'F2']),
    ],
  }
}

function concert(): VenueLayout {
  const tier = (
    prefix: string,
    sector: string,
    category: SeatCategory,
    at: { r: number; rows: number; baseY: number; rise: number },
  ) =>
    [-80, -48, -16, 16, 48].map(
      (from, i): SectionDef => ({
        id: `${prefix}${i + 1}`,
        sector,
        name: `${sector}, ${i + 1}-р сектор`,
        category: prefix === 'A' && i === 2 ? 'vip' : category,
        accessible: i === 2 ? ['1-1', '1-2'] : undefined,
        shape: {
          type: 'arc', cx: 0, cz: 2, rx: at.r, rz: at.r, fromDeg: from + 1.5, toDeg: from + 30.5,
          rows: at.rows, rowPitch: 0.9, seatPitch: 0.56, baseY: at.baseY, rise: at.rise,
        },
      }),
    )
  const floor = { z: 6, rows: 14, seats: 10 }
  return {
    id: 'concert', kind: 'concert', name: 'Концертын танхим', version: 1, status: 'DEMO',
    sections: [
      flatBlock('F1', 'Талбай, зүүн', { ...floor, x: -6.6 }, 'vip'),
      flatBlock('F2', 'Талбай, төв', { ...floor, x: 0 }, 'vip', ['14-1', '14-2']),
      flatBlock('F3', 'Талбай, баруун', { ...floor, x: 6.6 }, 'vip'),
      ...tier('A', 'Доод давхар', 'standard', { r: 21, rows: 10, baseY: 1, rise: 0.36 }),
      ...tier('B', 'Дээд давхар', 'economy', { r: 31.5, rows: 7, baseY: 6.2, rise: 0.55 }),
    ],
    structures: [{ label: 'Дууны пульт', center: { x: 0, y: 1.1, z: 20.6 }, size: { x: 4, y: 2.2, z: 1.6 } }],
    configurations: [
      stage('end-stage', 'Үндсэн тайз', { z: 0, width: 18, height: 7, depth: 9, base: 1.1 }),
      field('centre-stage', 'Төв тайз', 'Төв тайз', { width: 8, depth: 8, y: 1.2, z: 10 }, ['F1', 'F2', 'F3']),
    ],
  }
}

function stadium(): VenueLayout {
  const category = (i: number): SeatCategory => (i >= 4 && i <= 6 ? 'vip' : i === 0 || i === 10 ? 'economy' : 'standard')
  const floor = { z: -30, rows: 24, seats: 24 }
  return {
    id: 'stadium', kind: 'stadium', name: 'Цэнгэлдэх хүрээлэн', version: 1, status: 'DEMO',
    sections: [
      ...ring({
        prefix: 'S', sector: 'Трибун', category, count: 20, rx: 47, rz: 66,
        rows: 14, rise: 0.42, baseY: 1.5, seatPitch: 0.62, gapDeg: 1.6,
      }),
      flatBlock('F1', 'Талбай, зүүн', { ...floor, x: -8 }, 'vip'),
      flatBlock('F2', 'Талбай, баруун', { ...floor, x: 8 }, 'vip', ['24-23', '24-24']),
    ],
    // Багануудыг сектор хоорондын гарцад байрлуулна.
    structures: [63, 81, 99, 117].map((d) =>
      pillar('Саравчны багана', Math.sin(rad(d)) * 53, Math.cos(rad(d)) * 72, 13, 0.5),
    ),
    configurations: [
      field('football', 'Хөлбөмбөг', 'Талбай', { width: 68, depth: 105 }, ['F1', 'F2']),
      stage(
        'end-stage',
        'Тоглолт — төгсгөлийн тайз',
        { z: -42, width: 30, height: 10, depth: 14, base: 1.8 },
        ['S9', 'S10', 'S11', 'S12', 'S13'],
      ),
    ],
  }
}

function exhibition(): VenueLayout {
  const block = { z: 4, rows: 8, seats: 8 }
  return {
    id: 'exhibition', kind: 'exhibition', name: 'Үзэсгэлэн, лекцийн танхим', version: 1, status: 'DEMO',
    sections: [
      flatBlock('A', 'Зүүн блок', { ...block, x: -5.2 }, 'standard', undefined, 'Танхим'),
      flatBlock('B', 'Төв блок', { ...block, x: 0 }, 'vip', ['1-1', '1-8'], 'Танхим'),
      flatBlock('C', 'Баруун блок', { ...block, x: 5.2 }, 'standard', undefined, 'Танхим'),
    ],
    structures: [-2.6, 2.6].flatMap((x) => [2.6, 9.2].map((z) => pillar('Багана', x, z, 4.4, 0.4))),
    configurations: [
      stage('lecture', 'Лекц, танилцуулга', { z: 0, width: 8, height: 2.6, depth: 3, base: 0.4 }),
      {
        id: 'side-stage', name: 'Хажуугийн тайз', focusLabel: 'Тайз', closedSections: [],
        focus: { type: 'plane', center: { x: -11, y: 1.7, z: 7.5 }, width: 7, height: 2.6, depth: 3, yaw: -Math.PI / 2 },
      },
    ],
  }
}

function banquet(): VenueLayout {
  const tables = (zs: number[], xs: number[]) => zs.flatMap((z) => xs.map((x) => ({ x, z })))
  const table = { type: 'tables' as const, seatsPerTable: 10, radius: 1.35, baseY: 0 }
  return {
    id: 'banquet', kind: 'banquet', name: 'Хурим, хүлээн авалтын танхим', version: 1, status: 'DEMO',
    sections: [
      { id: 'V', sector: 'Танхим', name: 'Хүндэт ширээ', category: 'vip', shape: { ...table, tables: tables([6], [-6, 0, 6]) } },
      {
        id: 'T', sector: 'Танхим', name: 'Зочдын ширээ', category: 'standard', accessible: ['1-1', '5-1'],
        shape: { ...table, tables: tables([10.2, 14.4, 18.6], [-8.4, -4.2, 4.2, 8.4]) },
      },
    ],
    structures: [-11, 11].flatMap((x) => [8, 16].map((z) => pillar('Багана', x, z, 4.6, 0.6))),
    configurations: [
      stage('reception', 'Хүлээн авалт', { z: 0, width: 9, height: 3, depth: 4, base: 0.6 }),
      field('dance-floor', 'Төв бүжгийн талбай', 'Бүжгийн талбай', { width: 5, depth: 5, z: 14.4 }),
    ],
  }
}

function outdoor(): VenueLayout {
  const vip = { z: 8, rows: 8, seats: 16 }
  const side = { z: 18.5, rows: 14, seats: 18 }
  return {
    id: 'outdoor', kind: 'outdoor', name: 'Задгай тайз', version: 1, status: 'DEMO',
    sections: [
      flatBlock('V1', 'VIP, зүүн', { ...vip, x: -5.5 }, 'vip'),
      flatBlock('V2', 'VIP, баруун', { ...vip, x: 5.5 }, 'vip', ['8-1', '8-2']),
      flatBlock('A', 'Зүүн сектор', { ...side, x: -13 }, 'standard'),
      flatBlock('B', 'Төв сектор', { ...side, x: 0, seats: 22 }, 'standard', ['1-1', '1-2']),
      flatBlock('C', 'Баруун сектор', { ...side, x: 13 }, 'standard'),
      flatBlock('D', 'Ар сектор', { x: 0, z: 38, rows: 10, seats: 40 }, 'economy'),
    ],
    structures: [
      { label: 'Дууны цамхаг', center: { x: 0, y: 1.9, z: 34 }, size: { x: 4, y: 3.8, z: 3 } },
      pillar('Чанга яригчийн цамхаг', -12.5, 1, 8, 1.6),
      pillar('Чанга яригчийн цамхаг', 12.5, 1, 8, 1.6),
    ],
    configurations: [
      stage('festival', 'Наадам, фестиваль', { z: 0, width: 18, height: 7, depth: 10, base: 1.6 }),
      stage('wide', 'Өргөн тайз, VIP хэсэггүй', { z: -3, width: 22, height: 7, depth: 10, base: 1.6 }, ['V1', 'V2']),
    ],
  }
}

const builders: Record<LayoutId, () => VenueLayout> = {
  theatre,
  concert,
  arena: () =>
    arena('arena', 'Спортын арена', { width: 15, length: 28, rx: 12.5, rz: 18.5, label: 'Талбай', game: 'Сагсан бөмбөг' }),
  'ice-arena': () =>
    arena('ice-arena', 'Мөсөн арена', { width: 30, length: 60, rx: 18, rz: 33, label: 'Мөсөн талбай', game: 'Хоккей' }),
  stadium,
  cinema,
  outdoor,
  banquet,
  exhibition,
}

export const layoutIds = Object.keys(builders) as LayoutId[]
export const isLayoutId = (id: string | undefined): id is LayoutId => !!id && Object.hasOwn(builders, id)

export interface VenueModel {
  layout: VenueLayout
  seats: Seat[]
  byCode: Map<string, Seat>
}

const layouts = new Map<LayoutId, VenueLayout>()
const models = new Map<LayoutId, VenueModel>()

/** Суудлыг үүсгэхгүй: нэр, төлөв зэрэг тодорхойлолт л хэрэгтэй үед ашиглана. */
export function getLayout(id: LayoutId): VenueLayout {
  let layout = layouts.get(id)
  if (!layout) {
    layout = builders[id]()
    layouts.set(id, layout)
  }
  return layout
}

export function getVenueModel(id: LayoutId): VenueModel {
  let model = models.get(id)
  if (!model) {
    const layout = getLayout(id)
    const seats = generateSeats(layout)
    model = { layout, seats, byCode: new Map(seats.map((s) => [s.code, s])) }
    models.set(id, model)
  }
  return model
}

export function openSeats(model: VenueModel, config: EventConfiguration): Seat[] {
  const closed = new Set(config.closedSections)
  return model.seats.filter((s) => !closed.has(s.section))
}

/** Анхны сонголт: эхний гуравны нэгийн зайд, тайзны голын тэнхлэгт (талбайн хувьд урт талын голд) байх суудал. */
export function defaultSeat(model: VenueModel, config: EventConfiguration): Seat {
  const open = openSeats(model, config)
  const { center, type } = config.focus
  const offAxis = (s: Seat) => Math.abs(type === 'plane' ? s.eye.x - center.x : s.eye.z - center.z)
  const distances = open.map((s) => Math.hypot(s.eye.x - center.x, s.eye.z - center.z))
  const min = Math.min(...distances)
  const target = min + (Math.max(...distances) - min) * 0.35
  let best = open[0]
  let bestScore = Infinity
  open.forEach((s, i) => {
    const score = Math.abs(distances[i] - target) + offAxis(s) * 1.5
    if (score < bestScore) {
      best = s
      bestScore = score
    }
  })
  return best
}
