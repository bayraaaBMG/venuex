import {
  HEAD_RADIUS, SHOULDER_DROP, SHOULDER_RADIUS, deg, distance, forward, segmentHitsBox, segmentHitsSphere,
} from './geometry'
import type { Doorway, EventConfiguration, FocusSurface, Seat, StructureBox, Vec3 } from './types'

export interface SeatMetrics {
  /** Нүднээс тайз/талбайн төв хүртэлх шулуун зай, м. */
  distance: number
  /** Тайзны голын тэнхлэгээс хажуу тийш хазайсан өнцөг, 0–180°. Бүх талаас харах талбайд null. */
  horizontalAngle: number | null
  /** Харцны босоо өнцөг: сөрөг = доош харна. */
  verticalAngle: number
  /** Тайз/талбайн өргөн харааны талбарт эзлэх өнцөг. */
  angularWidth: number
}

export interface SeatVisibility {
  /** Юугаар ч халхлагдаагүй хувь (0–100). */
  visible: number
  /** Багана, хашлага, хавтангаар халхлагдсан хувь. */
  blockedByStructure: number
  /** Зөвхөн урд суугчдаар халхлагдсан хувь (дүүрэн танхим гэж үзнэ). */
  blockedByPeople: number
  /** Халхалж буй байгууламжийн нэрс. */
  obstacles: string[]
}

/** Гадаргуугийн өргөний дагуух нэгж вектор. */
const widthAxis = (focus: FocusSurface) => ({ x: Math.cos(focus.yaw ?? 0), z: Math.sin(focus.yaw ?? 0) })

/** Тайз/талбайн гадаргуу дээрх шалгах цэгүүд. */
export function focusSamples({ focus }: EventConfiguration, columns = 11, rows = 5): Vec3[] {
  const points: Vec3[] = []
  const r = widthAxis(focus)
  const c = focus.center
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const u = ((i + 0.5) / columns - 0.5) * focus.width
      const v = (j + 0.5) / rows - 0.5
      if (focus.type === 'plane') {
        points.push({ x: c.x + r.x * u, y: c.y + v * focus.height, z: c.z + r.z * u })
      } else {
        const w = v * focus.depth
        points.push({ x: c.x + r.x * u - r.z * w, y: c.y, z: c.z + r.z * u + r.x * w })
      }
    }
  }
  return points
}

export function seatMetrics({ eye }: Seat, { focus }: EventConfiguration): SeatMetrics {
  const c = focus.center
  const flat = Math.hypot(c.x - eye.x, c.z - eye.z)
  let horizontalAngle: number | null = null
  if (focus.type === 'plane') {
    const f = forward(focus.yaw ?? 0)
    // Тайзны урд нормаль нь үзэгчийн харах чиглэлийн эсрэг.
    const cos = ((c.x - eye.x) * f.x + (c.z - eye.z) * f.z) / flat
    horizontalAngle = deg(Math.acos(Math.min(1, Math.max(-1, cos))))
  }
  const r = widthAxis(focus)
  const edge = (side: number) => ({
    x: c.x + r.x * side * focus.width - eye.x,
    z: c.z + r.z * side * focus.width - eye.z,
  })
  const a = edge(-0.5)
  const b = edge(0.5)
  return {
    distance: distance(eye, c),
    horizontalAngle,
    verticalAngle: deg(Math.atan2(c.y - eye.y, flat)),
    angularWidth: deg(Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z))),
  }
}

/** Хамгийн ойр гарц хүртэлх шулуун зай, м. Алхах замын урт биш. */
export function nearestExit({ position }: Seat, doorways: Doorway[]): { doorway: Doorway; distance: number } | null {
  let best: { doorway: Doorway; distance: number } | null = null
  for (const doorway of doorways) {
    const d = distance(position, doorway.position)
    if (!best || d < best.distance) best = { doorway, distance: d }
  }
  return best
}

/**
 * Нүднээс тайзны цэг бүр рүү цацраг татаж халхлалтыг тооцно.
 * Бусад үзэгчийг толгой + мөрний хоёр бөмбөрцгөөр төлөөлүүлж, танхим дүүрэн гэж үзнэ (хамгийн муу тохиолдол).
 */
export function seatVisibility(
  seat: Seat,
  seats: Seat[],
  config: EventConfiguration,
  structures: StructureBox[],
): SeatVisibility {
  const samples = focusSamples(config)
  const closed = new Set(config.closedSections)
  const { eye } = seat
  const reach = Math.max(...samples.map((p) => distance(eye, p)))
  const highest = Math.max(eye.y, ...samples.map((p) => p.y))
  // Тайзны зүг рүү нээгдэх шаантаг доторх хүн л халхалж чадна: 20,000 суудалтай танхимд шалгах хүний тоог олон дахин багасгана.
  const axis = { x: config.focus.center.x - eye.x, z: config.focus.center.z - eye.z }
  const turn = (x: number, z: number) => Math.atan2(axis.x * z - axis.z * x, axis.x * x + axis.z * z)
  const turns = samples.map((p) => turn(p.x - eye.x, p.z - eye.z))
  const [left, right] = [Math.min(...turns), Math.max(...turns)]
  // Талбайн ирмэг дээр шууд дээрээс харах үед шаантаг утгагүй: бүгдийг шалгана.
  const wide = right - left > Math.PI * 0.9
  const people = seats.filter((s) => {
    if (s.id === seat.id || closed.has(s.section) || s.eye.y - SHOULDER_DROP - SHOULDER_RADIUS >= highest) return false
    const x = s.eye.x - eye.x
    const z = s.eye.z - eye.z
    const flat = Math.hypot(x, z)
    if (flat > reach) return false
    if (wide || flat < 1) return distance(s.eye, eye) < reach
    const margin = Math.asin(SHOULDER_RADIUS / flat)
    const t = turn(x, z)
    return t > left - margin && t < right + margin && distance(s.eye, eye) < reach
  })
  const obstacles = new Set<string>()
  let structure = 0
  let heads = 0
  for (const point of samples) {
    const box = structures.find((s) => segmentHitsBox(eye, point, s))
    if (box) {
      structure++
      obstacles.add(box.label)
    } else if (
      people.some(
        ({ eye: e }) =>
          segmentHitsSphere(eye, point, e.x, e.y, e.z, HEAD_RADIUS) ||
          segmentHitsSphere(eye, point, e.x, e.y - SHOULDER_DROP, e.z, SHOULDER_RADIUS),
      )
    ) {
      heads++
    }
  }
  const percent = (n: number) => Math.round((n / samples.length) * 100)
  return {
    visible: percent(samples.length - structure - heads),
    blockedByStructure: percent(structure),
    blockedByPeople: percent(heads),
    obstacles: [...obstacles],
  }
}
