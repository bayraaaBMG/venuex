import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, SRGBColorSpace, Sphere, SphereGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { HEAD_RADIUS, SHOULDER_DROP, SHOULDER_RADIUS, seatBounds, type Bounds } from '../engine/geometry'
import { openSeats, type VenueModel } from '../engine/layouts'
import type { EventConfiguration, LayoutKind, Seat, SeatCategory, StructureKind } from '../engine/types'
import { drawFocusTexture } from './focusTexture'

export const SEAT_COLORS: Record<SeatCategory, number> = { vip: 0xe0a92e, standard: 0x3f74d9, economy: 0x7787a8 }
const PEOPLE = [0x2c3550, 0x3b3140, 0x27404a, 0x4a3a33, 0x343d63]
const STRUCTURES: Record<StructureKind, number> = { pillar: 0x8592ad, railing: 0x9aa7c2, slab: 0x4d5a78, booth: 0x5c6a8a }
const STEP = 0x3a4867
export const isOutdoor = (kind: LayoutKind) => kind === 'stadium' || kind === 'outdoor'

/** Нэг секторын суудлууд. Камерт харагдахгүй секторыг three.js бүхэлд нь алгасна. */
export interface Chunk {
  seats: Seat[]
  chairs: InstancedMesh
  people: InstancedMesh
  sphere: Sphere
}
export interface Hall {
  group: Group
  chunks: Chunk[]
  seats: Seat[]
  slots: Map<string, { chunk: Chunk; index: number }>
  bounds: Bounds
  minZ: number
  size: number
  background: number
  setDetail(chunk: Chunk, distance: number): void
  dispose(): void
}

const merge = (parts: BufferGeometry[]) => {
  const merged = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return merged
}

/** Үзэгчийн дүрс нь view.ts дахь халхлалтын загвартай ижил хэмжээтэй; холдох тусам цөөн гурвалжинтай. */
const person = (w: number, h: number) =>
  merge([new SphereGeometry(HEAD_RADIUS, w, h), new SphereGeometry(SHOULDER_RADIUS, w, h).translate(0, -SHOULDER_DROP, 0)])
const chair = () => merge([new BoxGeometry(0.46, 0.1, 0.44).translate(0, 0.43, 0), new BoxGeometry(0.46, 0.5, 0.07).translate(0, 0.7, 0.22)])

/** Хөдөлдөггүй бүх биетийг нэг mesh болгоно: нэг зурах дуудлага, нэг shader. */
class Statics {
  private parts: BufferGeometry[] = []
  private color = new Color()
  add(geometry: BufferGeometry, color: number, at: { x: number; y: number; z: number; yaw?: number }) {
    this.color.set(color)
    const n = geometry.getAttribute('position').count
    const colors = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) this.color.toArray(colors, i * 3)
    geometry.setAttribute('color', new BufferAttribute(colors, 3))
    geometry.applyMatrix4(new Matrix4().makeRotationY(-(at.yaw ?? 0)).setPosition(at.x, at.y, at.z))
    this.parts.push(geometry)
  }
  build(material: MeshLambertMaterial) {
    return new Mesh(merge(this.parts), material)
  }
}

export function buildHall(model: VenueModel, config: EventConfiguration): Hall {
  const { layout } = model
  const seats = openSeats(model, config)
  const group = new Group()
  const outdoor = isOutdoor(layout.kind)

  // Гурван материал = гурван shader: эхний зураг хурдан бэлэн болно.
  const tinted = new MeshLambertMaterial()
  const painted = new MeshLambertMaterial({ vertexColors: true })
  const chairs = [chair(), new BoxGeometry(0.46, 0.55, 0.4).translate(0, 0.62, 0.02)]
  const people = [person(14, 10), person(7, 5), person(4, 3)]
  const stepBox = new BoxGeometry(1, 0.3, 1)

  const pitch = new Map(
    layout.sections.map((s) => [s.id, s.shape.type === 'tables' ? { x: 0.6, z: 0.6 } : { x: s.shape.seatPitch + 0.06, z: s.shape.rowPitch }]),
  )
  const bySection = new Map<string, Seat[]>()
  for (const s of seats) {
    const list = bySection.get(s.section)
    if (list) list.push(s)
    else bySection.set(s.section, [s])
  }
  const chunks: Chunk[] = []
  const slots: Hall['slots'] = new Map()
  const dummy = new Object3D()
  const color = new Color()
  for (const [section, list] of bySection) {
    const b = seatBounds(list)
    const lowest = list.reduce((y, s) => Math.min(y, s.position.y), Infinity)
    const center = new Vector3((b.minX + b.maxX) / 2, (lowest + b.maxY) / 2 + 0.6, (b.minZ + b.maxZ) / 2)
    const sphere = new Sphere(center, Math.hypot(b.maxX - b.minX, b.maxY - lowest, b.maxZ - b.minZ) / 2 + 1.6)
    const chunk: Chunk = {
      seats: list, sphere,
      chairs: new InstancedMesh(chairs[0], tinted, list.length),
      people: new InstancedMesh(people[0], tinted, list.length),
    }
    const steps = new InstancedMesh(stepBox, tinted, list.length)
    const p = pitch.get(section)!
    list.forEach((seat, i) => {
      dummy.position.set(seat.position.x, seat.position.y, seat.position.z)
      dummy.rotation.set(0, -seat.yaw, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      chunk.chairs.setMatrixAt(i, dummy.matrix)
      chunk.chairs.setColorAt(i, color.set(SEAT_COLORS[seat.category]))
      dummy.position.y -= 0.15
      dummy.scale.set(p.x, 1, p.z)
      dummy.updateMatrix()
      steps.setMatrixAt(i, dummy.matrix)
      steps.setColorAt(i, color.set(STEP))
      chunk.people.setMatrixAt(i, dummy.matrix.makeTranslation(seat.eye.x, seat.eye.y, seat.eye.z))
      chunk.people.setColorAt(i, color.set(PEOPLE[(seat.row * 7 + seat.number * 3) % PEOPLE.length]))
      slots.set(seat.id, { chunk, index: i })
    })
    for (const mesh of [chunk.chairs, chunk.people, steps]) mesh.boundingSphere = sphere
    group.add(chunk.chairs, chunk.people, steps)
    chunks.push(chunk)
  }

  const statics = new Statics()
  for (const s of layout.sections) {
    if (s.shape.type !== 'tables') continue
    for (const t of s.shape.tables) statics.add(new SphereGeometry(0.85, 20, 8).scale(1, 0.05, 1), 0xe9edf6, { x: t.x, y: s.shape.baseY + 0.74, z: t.z })
  }
  for (const s of layout.structures) statics.add(new BoxGeometry(s.size.x, s.size.y, s.size.z), STRUCTURES[s.kind], { ...s.center, yaw: s.yaw })
  for (const d of layout.doorways) {
    const yaw = Math.atan2(d.position.x, -d.position.z)
    statics.add(new BoxGeometry(1.8, 2.2, 0.16), 0x2b3552, { ...d.position, y: d.position.y + 1.1, yaw })
    statics.add(new BoxGeometry(1.4, 0.32, 0.22), 0x2fae6d, { ...d.position, y: d.position.y + 2.5, yaw })
  }

  const texture = new CanvasTexture(drawFocusTexture(config.focus, config.focusLabel))
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  const surface = new MeshBasicMaterial({ map: texture, side: DoubleSide })
  buildFocus(config, statics, group, surface)

  const bounds = seatBounds(seats)
  const minZ = Math.min(bounds.minZ, config.focus.center.z - config.focus.depth)
  const size = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - minZ) + 30
  statics.add(new PlaneGeometry(size * 8, size * 8).rotateX(-Math.PI / 2), outdoor ? 0x5d7a55 : 0x17213b, { x: 0, y: -0.08, z: (bounds.maxZ + minZ) / 2 })
  const fixed = statics.build(painted)
  fixed.frustumCulled = false
  group.add(fixed)

  return {
    group, chunks, seats, slots, bounds, minZ, size, background: outdoor ? 0x8fb4de : 0x0a1226,
    // Камераас холдох тусам хялбар дүрс (LOD). Ойрын секторт чанар хэвээр.
    setDetail(chunk, distance) {
      chunk.people.geometry = people[distance < 18 ? 0 : distance < 55 ? 1 : 2]
      chunk.chairs.geometry = chairs[distance < 55 ? 0 : 1]
    },
    dispose() {
      group.traverse((o) => { if (o instanceof InstancedMesh) o.dispose() })
      for (const g of [...chairs, ...people, stepBox, fixed.geometry]) g.dispose()
      group.traverse((o) => { if (o instanceof Mesh && o.material === surface) o.geometry.dispose() })
      texture.dispose()
      tinted.dispose()
      painted.dispose()
      surface.dispose()
      group.clear()
    },
  }
}

function buildFocus({ focus }: EventConfiguration, statics: Statics, group: Group, surface: MeshBasicMaterial) {
  const yaw = focus.yaw ?? 0
  const { center: c } = focus
  // Гадаргуугийн өөрийн тэнхлэгээс танхимын координат руу.
  const at = (x: number, y: number, z: number) => ({ x: c.x + x * Math.cos(yaw) - z * Math.sin(yaw), y, z: c.z + x * Math.sin(yaw) + z * Math.cos(yaw), yaw })
  const performer = (x: number, y: number, z: number, i: number) => statics.add(performerGeometry(), i % 2 ? 0xf4f6fb : 0xff7a2f, at(x, y, z))

  if (focus.type === 'field') {
    const top = c.y
    if (top > 0) statics.add(new BoxGeometry(focus.width, top, focus.depth), 0x394a72, at(0, top / 2 - 0.02, 0))
    const plane = new Mesh(new PlaneGeometry(focus.width, focus.depth).rotateX(-Math.PI / 2), surface)
    const p = at(0, top + 0.01, 0)
    plane.position.set(p.x, p.y, p.z)
    plane.rotation.y = -yaw
    group.add(plane)
    if (focus.look === 'boxing') {
      const h = focus.width / 2
      for (const [x, z] of [[-h, -h], [h, -h], [h, h], [-h, h]]) statics.add(new BoxGeometry(0.12, 1.4, 0.12), 0xc23b3b, at(x, top + 0.7, z))
      for (const y of [0.45, 0.85, 1.25]) {
        for (const side of [-h, h]) {
          statics.add(new BoxGeometry(focus.width, 0.035, 0.035), 0xf4f6fb, at(0, top + y, side))
          statics.add(new BoxGeometry(0.035, 0.035, focus.width), 0xf4f6fb, at(side, top + y, 0))
        }
      }
    }
    const small = focus.width < 20 && focus.look !== 'basketball'
    const spots = focus.look === 'boxing' ? [[-0.8, 0], [0.8, 0.2]] : small ? [[-1, 0], [1, 0.6], [0.2, -1]] : [[-0.22, -0.3], [0.2, -0.18], [-0.1, 0.02], [0.27, 0.12], [-0.28, 0.25], [0.08, 0.34]]
    spots.forEach(([u, v], i) => (small ? performer(u, top, v, i) : performer(u * focus.width, top, v * focus.depth, i)))
    return
  }

  const base = c.y - focus.height / 2
  const isScreen = focus.depth < 1
  const panel = new Mesh(new PlaneGeometry(focus.width, focus.height), surface)
  const p = at(0, c.y, isScreen ? 0 : -focus.depth + 0.1)
  panel.position.set(p.x, p.y, p.z)
  panel.rotation.y = -yaw
  group.add(panel)
  if (isScreen) return
  statics.add(new BoxGeometry(focus.width + 1.5, base, focus.depth), 0x57678d, at(0, base / 2, -focus.depth / 2))
  for (const side of [-1, 1]) statics.add(new BoxGeometry(0.5, focus.height, focus.depth), 0x7a3030, at(side * (focus.width / 2 + 0.5), c.y, -focus.depth / 2))
  for (const [i, u] of [-0.28, -0.1, 0.1, 0.28].entries()) performer(u * focus.width, base, -focus.depth * 0.4, i)
}

/** 1.75 м өндөр дүрс: хэрэглэгчид зайны масштаб мэдрүүлнэ. */
function performerGeometry(): BufferGeometry {
  return merge([
    new SphereGeometry(0.12, 12, 10).translate(0, 1.63, 0),
    new SphereGeometry(0.25, 12, 10).scale(0.95, 1.45, 0.6).translate(0, 1.15, 0),
    new BoxGeometry(0.15, 0.85, 0.17).translate(-0.1, 0.43, 0),
    new BoxGeometry(0.15, 0.85, 0.17).translate(0.1, 0.43, 0),
  ])
}
