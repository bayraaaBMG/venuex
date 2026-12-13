/**
 * Загварын бүртгэл: параметрт загвар + тоон утга. Хэмжээ нь нийтлэг төсөөлөл бөгөөд АЛЬ Ч бодит байгууламжийн хэмжилт биш.
 * Бодит хэмжилттэй байгууламж нэмэх заавар: docs/3D_ENGINE.md
 */
import { layoutNames } from './catalog'
import { generateSeats, sectionSeats } from './generate'
import { arena } from './templates/arena'
import { banquet } from './templates/banquet'
import { cinema } from './templates/cinema'
import { circular } from './templates/circular'
import { concert } from './templates/concert'
import { esports } from './templates/esports'
import { exhibition } from './templates/exhibition'
import { outdoor } from './templates/outdoor'
import { stadium } from './templates/stadium'
import { theatre } from './templates/theatre'
import type { EventConfiguration, LayoutId, Seat, VenueLayout } from './types'

export { layoutNames, pilotLayouts } from './catalog'

const basketball = { name: 'Сагсан бөмбөг', label: 'Талбай', look: 'basketball' as const }

const builders: Record<LayoutId, () => VenueLayout> = {
  theatre: () =>
    theatre({
      id: 'theatre', name: layoutNames.theatre,
      stalls: { radius: 15, rows: 12, rise: 0.1, halfAngle: 27 },
      circle: { radius: 28, rows: 6, rise: 0.35, baseY: 1.6, halfAngle: 22 },
      balcony: { radius: 30, rows: 6, rise: 0.55, baseY: 6.2, halfAngle: 24 },
      boxes: { perSide: 3, x: 13.5, z: 4, y: 3 },
      pillars: { x: 7.5, z: 16.2 },
      stage: { width: 14, height: 5.5, depth: 8, base: 1 },
    }),
  concert: () =>
    concert({
      id: 'concert', name: layoutNames.concert, floor: { rows: 14, seats: 10 }, lower: { radius: 21, rows: 10 }, upper: { radius: 31.5, rows: 7, baseY: 6.2 },
      sectors: 5, sectorDeg: 32, stage: { width: 18, height: 7, depth: 9 },
    }),
  arena: () =>
    arena({ id: 'arena', name: layoutNames.arena, width: 15, length: 28, rx: 12.5, rz: 18.5, game: basketball, sectors: 12, lowerRows: 9, upperRows: 6 }),
  'ice-arena': () =>
    arena({
      id: 'ice-arena', name: layoutNames['ice-arena'], width: 30, length: 60, rx: 18, rz: 33, game: { name: 'Хоккей', label: 'Мөсөн талбай', look: 'ice' },
      sectors: 12, lowerRows: 9, upperRows: 6,
    }),
  stadium: () => stadium({ id: 'stadium', name: layoutNames.stadium, rx: 47, rz: 66, sectors: 20, rows: 14, pitch: { width: 68, length: 105 } }),
  cinema: () =>
    cinema({
      id: 'cinema', name: layoutNames.cinema, seatsPerRow: 20, aislesAfter: [4, 16], frontRows: 4, middleRows: 6, vip: { rows: 2, seatsPerRow: 12 },
      screen: { width: 15, height: 6.4 },
    }),
  outdoor: () =>
    outdoor({
      id: 'outdoor', name: layoutNames.outdoor, vip: { rows: 8, seats: 16 }, side: { rows: 14, seats: 18 }, centreSeats: 22, rear: { rows: 10, seats: 40 },
      stage: { width: 18, height: 7, depth: 10 },
    }),
  banquet: () =>
    banquet({
      id: 'banquet', name: layoutNames.banquet, seatsPerTable: 10, columns: [-8.4, -4.2, 4.2, 8.4], rows: [10.2, 14.4, 18.6], headTables: [-6, 0, 6],
      danceFloor: { size: 5, z: 14.4 },
    }),
  exhibition: () => exhibition({ id: 'exhibition', name: layoutNames.exhibition, block: { rows: 8, seats: 8 }, stage: { width: 8, height: 2.6, depth: 3 } }),
  circular: () => circular({ id: 'circular', name: layoutNames.circular, ringRadius: 6.5, sectors: 10, lowerRows: 9, upperRows: 5 }),
  esports: () => esports({ id: 'esports', name: layoutNames.esports, floor: { rows: 8, seats: 12 }, stand: { rows: 8, seats: 14 }, screen: { width: 16, height: 5 } }),

  // Туршилтын гурван газар. Өөрийн зураг төсөл, хэмжилт байхгүй тул тоо нь таамаг: DEMO хэвээр.
  'ug-arena': () =>
    arena({ id: 'ug-arena', name: layoutNames['ug-arena'], width: 15, length: 28, rx: 13.5, rz: 19.5, game: basketball, sectors: 16, lowerRows: 11, upperRows: 7 }),
  rtsnk: () =>
    theatre({
      id: 'rtsnk', name: layoutNames.rtsnk, stalls: { radius: 14, rows: 14, rise: 0.14, halfAngle: 25 }, stage: { width: 11, height: 5, depth: 7, base: 1 },
    }),
  'tuv-tsengeldekh': () =>
    stadium({ id: 'tuv-tsengeldekh', name: layoutNames['tuv-tsengeldekh'], rx: 50, rz: 72, sectors: 24, rows: 18, pitch: { width: 68, length: 105 } }),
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
  return models.get(id) ?? remember(id, generateSeats(getLayout(id)))
}

function remember(id: LayoutId, seats: Seat[]): VenueModel {
  const model = { layout: getLayout(id), seats, byCode: new Map(seats.map((s) => [s.code, s])) }
  models.set(id, model)
  return model
}

const loading = new Map<LayoutId, Promise<VenueModel>>()
const SLICE_MS = 6

/** getVenueModel-ийн хэсэгчилсэн хувилбар: олон мянган суудал үүсгэх хооронд товшилт, гүйлгэлтэд ээлж өгнө. */
export function loadVenueModel(id: LayoutId): Promise<VenueModel> {
  let promise = loading.get(id)
  if (!promise) loading.set(id, (promise = build(id)))
  return promise
}

async function build(id: LayoutId): Promise<VenueModel> {
  const seats: Seat[] = []
  let start = performance.now()
  for (const section of getLayout(id).sections) {
    if (models.has(id)) return getVenueModel(id)
    seats.push(...sectionSeats(id, section))
    if (performance.now() - start < SLICE_MS) continue
    await new Promise((resolve) => setTimeout(resolve))
    start = performance.now()
  }
  return models.get(id) ?? remember(id, seats)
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
