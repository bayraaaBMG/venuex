import { EYE_HEIGHT, forward, rad, yawTowards } from './geometry'
import type { ArcShape, BlockShape, Seat, SectionDef, TablesShape, VenueLayout } from './types'

const AISLE_WIDTH = 1.2

interface RawSeat {
  row: number
  number: number
  x: number
  y: number
  z: number
  yaw: number
}

function* blockSeats(s: BlockShape): Generator<RawSeat> {
  const yaw = s.yaw ?? 0
  const f = forward(yaw)
  const right = { x: -f.z, z: f.x }
  const offset = (i: number) => i * s.seatPitch + (s.aislesAfter ?? []).filter((a) => a <= i).length * AISLE_WIDTH
  const half = offset(s.seatsPerRow - 1) / 2
  for (let r = 0; r < s.rows; r++) {
    const back = r * s.rowPitch
    for (let i = 0; i < s.seatsPerRow; i++) {
      const side = offset(i) - half
      yield {
        row: r + 1,
        number: i + 1,
        yaw,
        x: s.x + right.x * side - f.x * back,
        y: s.baseY + r * s.rise,
        z: s.z + right.z * side - f.z * back,
      }
    }
  }
}

function* arcSeats(s: ArcShape): Generator<RawSeat> {
  const STEPS = 64
  for (let r = 0; r < s.rows; r++) {
    const rx = s.rx + r * s.rowPitch
    const rz = s.rz + r * s.rowPitch
    const at = (t: number) => {
      const a = rad(s.fromDeg + (s.toDeg - s.fromDeg) * t)
      return { x: s.cx + rx * Math.sin(a), z: s.cz + rz * Math.cos(a) }
    }
    // Эллипсийн нумын уртыг тоон аргаар бодож, суудлыг жигд зайтай байрлуулна.
    const lengths = [0]
    for (let i = 1; i <= STEPS; i++) {
      const a = at((i - 1) / STEPS)
      const b = at(i / STEPS)
      lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.z - a.z))
    }
    const total = lengths[STEPS]
    const count = Math.max(1, Math.floor(total / s.seatPitch))
    let k = 1
    for (let i = 0; i < count; i++) {
      const target = total / 2 + (i - (count - 1) / 2) * s.seatPitch
      while (k < STEPS && lengths[k] < target) k++
      const p = at((k - 1 + (target - lengths[k - 1]) / (lengths[k] - lengths[k - 1])) / STEPS)
      yield { row: r + 1, number: i + 1, ...p, y: s.baseY + r * s.rise, yaw: yawTowards(p, { x: s.cx, z: s.cz }) }
    }
  }
}

function* tableSeats(s: TablesShape): Generator<RawSeat> {
  for (const [t, table] of s.tables.entries()) {
    for (let i = 0; i < s.seatsPerTable; i++) {
      const a = ((i + 0.5) / s.seatsPerTable) * Math.PI * 2
      const p = { x: table.x + Math.sin(a) * s.radius, z: table.z + Math.cos(a) * s.radius }
      yield { row: t + 1, number: i + 1, ...p, y: s.baseY, yaw: yawTowards(p, table) }
    }
  }
}

function rawSeats({ shape }: SectionDef) {
  if (shape.type === 'block') return blockSeats(shape)
  if (shape.type === 'arc') return arcSeats(shape)
  return tableSeats(shape)
}

export function generateSeats(layout: VenueLayout): Seat[] {
  const seats: Seat[] = []
  for (const section of layout.sections) {
    const accessible = new Set(section.accessible)
    for (const { row, number, yaw, ...position } of rawSeats(section)) {
      const code = `${section.id}-${row}-${number}`
      seats.push({
        id: `${layout.id}/${code}`,
        code,
        sector: section.sector,
        section: section.id,
        row,
        number,
        category: section.category,
        accessible: accessible.has(`${row}-${number}`),
        position,
        yaw,
        eye: { ...position, y: position.y + EYE_HEIGHT },
      })
    }
  }
  return seats
}
