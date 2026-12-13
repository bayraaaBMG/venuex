import { EYE_HEIGHT, forward, rad, yawTowards } from './geometry'
import type { ArcShape, BlockShape, Seat, SectionDef, TablesShape, VenueLayout } from './types'

const AISLE_WIDTH = 1.2

/** Олон мянган суудал үүсгэдэг тул завсрын объект үүсгэхгүй, шууд дамжуулна. */
type Emit = (row: number, number: number, x: number, y: number, z: number, yaw: number) => void

function blockSeats(s: BlockShape, emit: Emit) {
  const yaw = s.yaw ?? 0
  const f = forward(yaw)
  const right = { x: -f.z, z: f.x }
  const offset = (i: number) => i * s.seatPitch + (s.aislesAfter ?? []).filter((a) => a <= i).length * AISLE_WIDTH
  const half = offset(s.seatsPerRow - 1) / 2
  for (let r = 0; r < s.rows; r++) {
    const back = r * s.rowPitch
    for (let i = 0; i < s.seatsPerRow; i++) {
      const side = offset(i) - half
      emit(r + 1, i + 1, s.x + right.x * side - f.x * back, s.baseY + r * s.rise, s.z + right.z * side - f.z * back, yaw)
    }
  }
}

function arcSeats(s: ArcShape, emit: Emit) {
  const STEPS = 64
  const centre = { x: s.cx, z: s.cz }
  for (let r = 0; r < s.rows; r++) {
    const rx = s.rx + r * s.rowPitch
    const rz = s.rz + r * s.rowPitch
    const angle = (t: number) => rad(s.fromDeg + (s.toDeg - s.fromDeg) * t)
    // Эллипсийн нумын уртыг тоон аргаар бодож, суудлыг жигд зайтай байрлуулна.
    const lengths = [0]
    let px = rx * Math.sin(angle(0))
    let pz = rz * Math.cos(angle(0))
    for (let i = 1; i <= STEPS; i++) {
      const a = angle(i / STEPS)
      const x = rx * Math.sin(a)
      const z = rz * Math.cos(a)
      lengths.push(lengths[i - 1] + Math.sqrt((x - px) ** 2 + (z - pz) ** 2))
      px = x
      pz = z
    }
    const total = lengths[STEPS]
    const count = Math.max(1, Math.floor(total / s.seatPitch))
    let k = 1
    for (let i = 0; i < count; i++) {
      const target = total / 2 + (i - (count - 1) / 2) * s.seatPitch
      while (k < STEPS && lengths[k] < target) k++
      const a = angle((k - 1 + (target - lengths[k - 1]) / (lengths[k] - lengths[k - 1])) / STEPS)
      const p = { x: s.cx + rx * Math.sin(a), z: s.cz + rz * Math.cos(a) }
      emit(r + 1, i + 1, p.x, s.baseY + r * s.rise, p.z, yawTowards(p, centre))
    }
  }
}

function tableSeats(s: TablesShape, emit: Emit) {
  for (const [t, table] of s.tables.entries()) {
    for (let i = 0; i < s.seatsPerTable; i++) {
      const a = ((i + 0.5) / s.seatsPerTable) * Math.PI * 2
      const p = { x: table.x + Math.sin(a) * s.radius, z: table.z + Math.cos(a) * s.radius }
      emit(t + 1, i + 1, p.x, s.baseY, p.z, yawTowards(p, table))
    }
  }
}

/** Хүртээмжтэй суудал бүрд нэг эгнээний хамгийн ойр чөлөөт суудлыг хамтрагчид онооно. */
function assignCompanions(section: Seat[]) {
  for (const a of section) {
    if (!a.accessible) continue
    let best: Seat | null = null
    for (const s of section) {
      if (s.row !== a.row || s.accessible || s.companion) continue
      if (!best || Math.abs(s.number - a.number) < Math.abs(best.number - a.number)) best = s
    }
    if (best) best.companion = true
  }
}

export function sectionSeats(layoutId: string, { id: section, sector, category, shape, accessible: list }: SectionDef): Seat[] {
  const seats: Seat[] = []
  const accessible = new Set(list)
  const emit: Emit = (row, number, x, y, z, yaw) => {
    const place = `${row}-${number}`
    const code = `${section}-${place}`
    seats.push({
      id: `${layoutId}/${code}`, code, sector, section, row, number, category, accessible: accessible.has(place), companion: false,
      position: { x, y, z }, yaw, eye: { x, y: y + EYE_HEIGHT, z },
    })
  }
  if (shape.type === 'block') blockSeats(shape, emit)
  else if (shape.type === 'arc') arcSeats(shape, emit)
  else tableSeats(shape, emit)
  if (accessible.size) assignCompanions(seats)
  return seats
}

export const generateSeats = (layout: VenueLayout): Seat[] => layout.sections.flatMap((s) => sectionSeats(layout.id, s))
