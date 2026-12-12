import type { Seat, StructureBox, Vec3 } from './types'

export const EYE_HEIGHT = 1.2
export const HEAD_RADIUS = 0.1
export const SHOULDER_RADIUS = 0.21
/** Нүднээс мөрний төв хүртэлх босоо зай. */
export const SHOULDER_DROP = 0.36

export const deg = (radians: number) => (radians * 180) / Math.PI
export const rad = (degrees: number) => (degrees * Math.PI) / 180
export const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

/** yaw-ын дагуу урагш чиглэсэн нэгж вектор (xz хавтгайд). */
export const forward = (yaw: number) => ({ x: Math.sin(yaw), z: -Math.cos(yaw) })

/** `from` цэгээс `to` руу харах yaw. */
export const yawTowards = (from: { x: number; z: number }, to: { x: number; z: number }) =>
  Math.atan2(to.x - from.x, from.z - to.z)

/** a→b хэрчим бөмбөрцөгтэй огтлолцох эсэх. */
export function segmentHitsSphere(a: Vec3, b: Vec3, cx: number, cy: number, cz: number, r: number): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dz = b.z - a.z
  const t = ((cx - a.x) * dx + (cy - a.y) * dy + (cz - a.z) * dz) / (dx * dx + dy * dy + dz * dz)
  if (t <= 0 || t >= 1) return false
  const px = a.x + dx * t - cx
  const py = a.y + dy * t - cy
  const pz = a.z + dz * t - cz
  return px * px + py * py + pz * pz < r * r
}

/** a→b хэрчим эргүүлсэн хайрцагтай огтлолцох эсэх (slab арга). */
export function segmentHitsBox(a: Vec3, b: Vec3, box: StructureBox): boolean {
  const yaw = box.yaw ?? 0
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  const toLocal = (p: Vec3) => {
    const x = p.x - box.center.x
    const z = p.z - box.center.z
    return [x * cos + z * sin, p.y - box.center.y, -x * sin + z * cos]
  }
  const start = toLocal(a)
  const end = toLocal(b)
  const half = [box.size.x / 2, box.size.y / 2, box.size.z / 2]
  let near = 0
  let far = 1
  for (let axis = 0; axis < 3; axis++) {
    const d = end[axis] - start[axis]
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(start[axis]) > half[axis]) return false
      continue
    }
    const t1 = (-half[axis] - start[axis]) / d
    const t2 = (half[axis] - start[axis]) / d
    near = Math.max(near, Math.min(t1, t2))
    far = Math.min(far, Math.max(t1, t2))
    if (near > far) return false
  }
  return true
}

export interface Bounds {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  maxY: number
}

export function seatBounds(seats: Seat[]): Bounds {
  const b = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, maxY: 0 }
  for (const { position: p } of seats) {
    b.minX = Math.min(b.minX, p.x)
    b.maxX = Math.max(b.maxX, p.x)
    b.minZ = Math.min(b.minZ, p.z)
    b.maxZ = Math.max(b.maxZ, p.z)
    b.maxY = Math.max(b.maxY, p.y)
  }
  return b
}
