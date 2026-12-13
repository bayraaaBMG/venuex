/** Загваруудын нийтлэг хэсгүүд. Хэмжээ бүгд параметр: бодит хэмжилт ирэхэд тоог нь солино. */
import { rad } from '../geometry'
import type { Doorway, EventConfiguration, SeatCategory, SectionDef, StructureBox, StructureKind, SurfaceLook, Tier } from '../types'

/** Нуман хашлага/хавтанг богино хайрцгуудаар ойролцоолно. */
export function arcBoxes(
  kind: StructureKind,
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
      kind,
      label,
      center: { x: arc.cx + Math.sin(t) * arc.r, y, z: arc.cz + Math.cos(t) * arc.r },
      size: { x: rad(step) * (arc.r + depth / 2), y: height, z: depth },
      yaw: -t,
    }
  })
}

export const pillar = (label: string, x: number, z: number, height: number, width: number): StructureBox => ({
  kind: 'pillar',
  label,
  center: { x, y: height / 2, z },
  size: { x: width, y: height, z: width },
})

interface RingOptions {
  prefix: string
  tier: Tier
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
export function ring(o: RingOptions): SectionDef[] {
  const span = 360 / o.count
  return Array.from({ length: o.count }, (_, i) => ({
    id: `${o.prefix}${i + 1}`,
    tier: o.tier,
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

export function flatBlock(
  id: string,
  name: string,
  at: { x: number; z: number; rows: number; seats: number },
  category: SeatCategory,
  accessible?: string[],
  sector = 'Талбай',
): SectionDef {
  const { x, z, rows, seats } = at
  return {
    id, tier: 'floor', sector, name, category, accessible,
    shape: { type: 'block', x, z, rows, seatsPerRow: seats, seatPitch: 0.55, rowPitch: 0.95, baseY: 0, rise: 0 },
  }
}

export const stage = (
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
    look: 'stage',
  },
})

export const field = (
  id: string,
  name: string,
  focusLabel: string,
  look: SurfaceLook,
  at: { width: number; depth: number; y?: number; z?: number },
  closedSections: string[] = [],
): EventConfiguration => ({
  id,
  name,
  focusLabel,
  closedSections,
  focus: { type: 'field', center: { x: 0, y: at.y ?? 0, z: at.z ?? 0 }, width: at.width, height: 0, depth: at.depth, look },
})

/** Хаалга. Өндөр нь тухайн түвшний шалных. */
export const door = (id: string, kind: Doorway['kind'], x: number, z: number, y = 0): Doorway => ({
  id, kind, label: kind === 'entrance' ? `Орц ${id}` : `Гарц ${id}`, position: { x, y, z },
})

/** Эллипсийн дагуух гарцууд: секторуудын завсарт, эхнийх нь үндсэн орц. */
export const ringDoors = (prefix: string, o: { count: number; offsetDeg: number; rx: number; rz: number; y: number }): Doorway[] =>
  Array.from({ length: o.count }, (_, i) => {
    const a = rad(o.offsetDeg + (360 / o.count) * i)
    return door(`${prefix}${i + 1}`, i === 0 ? 'entrance' : 'exit', Math.sin(a) * o.rx, Math.cos(a) * o.rz, o.y)
  })
