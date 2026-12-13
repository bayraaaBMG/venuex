import {
  AmbientLight, BoxGeometry, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Group, HemisphereLight,
  InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PerspectiveCamera,
  PlaneGeometry, Quaternion, Raycaster, SRGBColorSpace, Scene, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { HEAD_RADIUS, SHOULDER_DROP, SHOULDER_RADIUS, seatBounds } from '../engine/geometry'
import { openSeats, type VenueModel } from '../engine/layouts'
import type { EventConfiguration, LayoutKind, Seat, SeatCategory } from '../engine/types'
import { drawFocusTexture } from './focusTexture'

export type SceneView = 'seat' | 'overview'

const SEAT_COLORS: Record<SeatCategory, number> = { vip: 0xe0a92e, standard: 0x3f74d9, economy: 0x7787a8 }
const SELECTED = 0xff7a2f
const OUTDOOR: LayoutKind[] = ['stadium', 'outdoor']
const DEFAULT_FOV = 50
const FOV_RANGE = [22, 78] as const
const TRANSITION_MS = 650

/**
 * Суудлын 3D орчин. React-аас хамаарахгүй; зөвхөн өөрчлөлт гарсан үед зурна (гар утасны батарей хэмнэнэ).
 */
export class SeatScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(DEFAULT_FOV, 1.6, 0.05, 900)
  private controls: OrbitControls
  private hall = new Group()
  private chairs: InstancedMesh | null = null
  private people: InstancedMesh | null = null
  private seats: Seat[] = []
  private seatIndex = new Map<string, number>()
  private config: EventConfiguration | null = null
  private selected: Seat | null = null
  private view: SceneView = 'seat'
  private showPeople = true
  private look = { yaw: 0, pitch: 0 }
  private seatFov = DEFAULT_FOV
  private frame = 0
  private compileTimer = 0
  private transition: { from: Vector3; fromQ: Quaternion; fromFov: number; start: number } | null = null
  private pointers = new Map<number, Vector2>()
  private moved = 0
  private pinch = 0
  private resizeObserver: ResizeObserver
  private container: HTMLElement
  private onPick: (seat: Seat) => void
  private onReady: () => void
  private reducedMotion: boolean
  readonly canvas: HTMLCanvasElement

  constructor(container: HTMLElement, options: { onPick: (seat: Seat) => void; onReady: () => void; reducedMotion: boolean }) {
    this.container = container
    this.onPick = options.onPick
    this.onReady = options.onReady
    this.reducedMotion = options.reducedMotion
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    // Shader-ийн төлөвийг синхрон асуух нь үндсэн урсгалыг блоклодог.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    this.canvas = this.renderer.domElement
    this.canvas.style.touchAction = 'none'
    container.append(this.canvas)

    this.scene.add(new HemisphereLight(0xe8f0ff, 0x1a2238, 1.5), new AmbientLight(0xffffff, 0.45))
    const key = new DirectionalLight(0xffffff, 1.5)
    key.position.set(20, 45, 30)
    this.scene.add(key, this.hall)

    this.controls = new OrbitControls(this.camera, this.canvas)
    this.controls.enabled = false
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04
    this.controls.addEventListener('change', this.requestRender)

    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    this.canvas.addEventListener('pointermove', this.onPointerMove)
    this.canvas.addEventListener('pointerup', this.onPointerUp)
    this.canvas.addEventListener('pointercancel', this.onPointerCancel)
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false })
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(container)
    this.resize()
  }

  setModel(model: VenueModel, config: EventConfiguration) {
    this.clearHall()
    this.config = config
    this.seats = openSeats(model, config)
    this.seatIndex = new Map(this.seats.map((s, i) => [s.id, i]))
    const outdoor = OUTDOOR.includes(model.layout.kind)
    this.scene.background = new Color(outdoor ? 0x8fb4de : 0x0a1226)

    this.buildSeats(model)
    this.buildPeople()
    this.buildFocus(model.layout.kind, config)
    for (const s of model.layout.structures) {
      const mesh = new Mesh(new BoxGeometry(s.size.x, s.size.y, s.size.z), new MeshLambertMaterial({ color: 0x66738f }))
      mesh.position.set(s.center.x, s.center.y, s.center.z)
      mesh.rotation.y = -(s.yaw ?? 0)
      this.hall.add(mesh)
    }

    const b = seatBounds(this.seats)
    const c = config.focus.center
    const minZ = Math.min(b.minZ, c.z - config.focus.depth)
    const size = Math.max(b.maxX - b.minX, b.maxZ - minZ) + 30
    const ground = new Mesh(new PlaneGeometry(size * 2, size * 2), new MeshLambertMaterial({ color: outdoor ? 0x5d7a55 : 0x17213b }))
    ground.rotation.x = -Math.PI / 2
    ground.position.set(0, -0.08, (b.maxZ + minZ) / 2)
    this.hall.add(ground)

    this.controls.target.set((b.minX + b.maxX) / 2, 0, (b.maxZ + minZ) / 2)
    this.controls.minDistance = 4
    this.controls.maxDistance = size * 1.8
    this.setPeopleVisible(this.showPeople)
    this.compileThenRender()
  }

  /** Shader-үүдийг GPU драйверт зэрэг compile хийлгэж, бэлэн болтол хуудсыг гацаахгүй хүлээнэ. */
  private compileThenRender() {
    clearTimeout(this.compileTimer)
    this.renderer.compile(this.scene, this.camera)
    const poll = () => {
      const programs = (this.renderer.info.programs ?? []) as unknown as { isReady(): boolean }[]
      if (programs.every((p) => p.isReady())) {
        this.compileTimer = 0
        this.requestRender()
        this.onReady()
      } else this.compileTimer = window.setTimeout(poll, 16)
    }
    this.compileTimer = window.setTimeout(poll, 0)
  }

  setSeat(seat: Seat) {
    this.paint(this.selected, false)
    this.selected = seat
    this.paint(seat, true)
    this.look = { yaw: 0, pitch: 0 }
    if (this.view === 'seat') this.startTransition()
    this.requestRender()
  }

  setView(view: SceneView) {
    if (view === this.view) return
    this.view = view
    this.controls.enabled = view === 'overview'
    this.look = { yaw: 0, pitch: 0 }
    this.seatFov = DEFAULT_FOV
    this.setBody(this.selected, view === 'overview')
    this.startTransition()
  }

  setPeopleVisible(visible: boolean) {
    this.showPeople = visible
    if (this.people) this.people.visible = visible
    this.requestRender()
  }

  /** Товч, гараар харц эргүүлэх (радиан). Тойм горимд камерыг тойруулна. */
  turn(yaw: number, pitch = 0) {
    if (this.view === 'seat') {
      this.look.yaw += yaw
      this.look.pitch = MathUtils.clamp(this.look.pitch + pitch, -1.2, 1.2)
      this.transition = null
    } else {
      const offset = this.camera.position.clone().sub(this.controls.target)
      offset.applyAxisAngle(this.camera.up, -yaw)
      this.camera.position.copy(this.controls.target).add(offset)
      this.controls.update()
    }
    this.requestRender()
  }

  zoom(factor: number) {
    if (this.view === 'seat') {
      this.seatFov = MathUtils.clamp(this.seatFov / factor, ...FOV_RANGE)
    } else {
      const offset = this.camera.position.clone().sub(this.controls.target).divideScalar(factor)
      offset.clampLength(this.controls.minDistance, this.controls.maxDistance)
      this.camera.position.copy(this.controls.target).add(offset)
      this.controls.update()
    }
    this.requestRender()
  }

  reset() {
    this.look = { yaw: 0, pitch: 0 }
    this.seatFov = DEFAULT_FOV
    this.startTransition()
  }

  /** Сонгосон суудлын харагдацыг зураг болгож буцаана (харьцуулалтад). */
  snapshot(seat: Seat, width = 480, height = 300): string {
    const { position, quaternion, fov, aspect } = this.camera
    const saved = { position: position.clone(), quaternion: quaternion.clone(), fov, aspect }
    const ratio = this.renderer.getPixelRatio()
    const size = this.renderer.getSize(new Vector2())

    this.setBody(this.selected, true)
    this.setBody(seat, false)
    this.applyPose(this.seatPose(seat, { yaw: 0, pitch: 0 }), DEFAULT_FOV)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(width, height, false)
    this.renderer.render(this.scene, this.camera)
    const image = this.canvas.toDataURL('image/jpeg', 0.82)

    this.setBody(seat, true)
    this.setBody(this.selected, this.view === 'overview')
    this.camera.position.copy(saved.position)
    this.camera.quaternion.copy(saved.quaternion)
    this.camera.fov = saved.fov
    this.camera.aspect = saved.aspect
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(size.x, size.y, false)
    this.renderer.render(this.scene, this.camera)
    return image
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    clearTimeout(this.compileTimer)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.clearHall()
    this.renderer.dispose()
    this.canvas.remove()
  }

  // ---------- Геометр ----------

  private buildSeats(model: VenueModel) {
    const base = new BoxGeometry(0.46, 0.1, 0.44).translate(0, 0.43, 0)
    const back = new BoxGeometry(0.46, 0.5, 0.07).translate(0, 0.7, 0.22)
    const chair = mergeGeometries([base, back])
    base.dispose()
    back.dispose()
    const chairs = new InstancedMesh(chair, new MeshLambertMaterial(), this.seats.length)
    const steps = new InstancedMesh(new BoxGeometry(1, 0.3, 1), new MeshLambertMaterial({ color: 0x3a4867 }), this.seats.length)
    const pitch = new Map(
      model.layout.sections.map((s) => [s.id, s.shape.type === 'tables' ? { x: 0.6, z: 0.6 } : { x: s.shape.seatPitch + 0.06, z: s.shape.rowPitch }]),
    )
    const dummy = new Object3D()
    const color = new Color()
    this.seats.forEach((seat, i) => {
      dummy.position.set(seat.position.x, seat.position.y, seat.position.z)
      dummy.rotation.set(0, -seat.yaw, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      chairs.setMatrixAt(i, dummy.matrix)
      chairs.setColorAt(i, color.set(SEAT_COLORS[seat.category]))
      const p = pitch.get(seat.section)!
      dummy.position.y -= 0.15
      dummy.scale.set(p.x, 1, p.z)
      dummy.updateMatrix()
      steps.setMatrixAt(i, dummy.matrix)
    })
    this.chairs = chairs
    this.hall.add(chairs, steps)

    for (const s of model.layout.sections) {
      if (s.shape.type !== 'tables') continue
      const top = new SphereGeometry(0.85, 20, 8).scale(1, 0.05, 1)
      for (const t of s.shape.tables) {
        const mesh = new Mesh(top, new MeshLambertMaterial({ color: 0xe9edf6 }))
        mesh.position.set(t.x, 0.74, t.z)
        this.hall.add(mesh)
      }
    }
  }

  /** Үзэгчдийн дүрс нь view.ts дахь халхлалтын загвартай ижил хэмжээтэй. */
  private buildPeople() {
    const head = new SphereGeometry(HEAD_RADIUS, 14, 10)
    const body = new SphereGeometry(SHOULDER_RADIUS, 14, 10).translate(0, -SHOULDER_DROP, 0)
    const geometry = mergeGeometries([head, body])
    head.dispose()
    body.dispose()
    const people = new InstancedMesh(geometry, new MeshLambertMaterial(), this.seats.length)
    const matrix = new Matrix4()
    const color = new Color()
    const tones = [0x2c3550, 0x3b3140, 0x27404a, 0x4a3a33, 0x343d63]
    this.seats.forEach((seat, i) => {
      people.setMatrixAt(i, matrix.makeTranslation(seat.eye.x, seat.eye.y, seat.eye.z))
      people.setColorAt(i, color.set(tones[(seat.row * 7 + seat.number * 3) % tones.length]))
    })
    this.people = people
    this.hall.add(people)
  }

  private buildFocus(kind: LayoutKind, { focus, focusLabel }: EventConfiguration) {
    const group = new Group()
    group.position.set(focus.center.x, 0, focus.center.z)
    group.rotation.y = -(focus.yaw ?? 0)
    const texture = new CanvasTexture(drawFocusTexture(kind, focus, focusLabel))
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    const surface = new MeshBasicMaterial({ map: texture, side: DoubleSide })
    const person = this.performerGeometry()
    const addPerformer = (x: number, y: number, z: number, color: number) => {
      const mesh = new Mesh(person, new MeshLambertMaterial({ color }))
      mesh.position.set(x, y, z)
      group.add(mesh)
    }

    if (focus.type === 'field') {
      const top = focus.center.y
      if (top > 0) {
        const deck = new Mesh(new BoxGeometry(focus.width, top, focus.depth), new MeshLambertMaterial({ color: 0x394a72 }))
        deck.position.y = top / 2 - 0.02
        group.add(deck)
      }
      const plane = new Mesh(new PlaneGeometry(focus.width, focus.depth), surface)
      plane.rotation.x = -Math.PI / 2
      plane.position.y = top + 0.01
      group.add(plane)
      const spread = top > 0 ? [[-1, 0], [1, 0.6], [0.2, -1]] : [[-0.22, -0.3], [0.2, -0.18], [-0.1, 0.02], [0.27, 0.12], [-0.28, 0.25], [0.08, 0.34]]
      spread.forEach(([u, v], i) => {
        const [x, z] = top > 0 ? [u, v] : [u * focus.width, v * focus.depth]
        addPerformer(x, top, z, i % 2 ? 0xf4f6fb : 0xff7a2f)
      })
    } else {
      const base = focus.center.y - focus.height / 2
      const isScreen = focus.depth < 1
      const panel = new Mesh(new PlaneGeometry(focus.width, focus.height), surface)
      panel.position.set(0, focus.center.y, isScreen ? 0 : -focus.depth + 0.1)
      group.add(panel)
      if (!isScreen) {
        const deck = new Mesh(new BoxGeometry(focus.width + 1.5, base, focus.depth), new MeshLambertMaterial({ color: 0x57678d }))
        deck.position.set(0, base / 2, -focus.depth / 2)
        group.add(deck)
        for (const side of [-1, 1]) {
          const wing = new Mesh(new BoxGeometry(0.5, focus.height, focus.depth), new MeshLambertMaterial({ color: 0x7a3030 }))
          wing.position.set(side * (focus.width / 2 + 0.5), focus.center.y, -focus.depth / 2)
          group.add(wing)
        }
        for (const [i, u] of [-0.28, -0.1, 0.1, 0.28].entries()) addPerformer(u * focus.width, base, -focus.depth * 0.4, i % 2 ? 0xf4f6fb : 0xff7a2f)
      }
    }
    this.hall.add(group)
  }

  /** 1.75 м өндөр дүрс: хэрэглэгчид зайны масштаб мэдрүүлнэ. */
  private performerGeometry(): BufferGeometry {
    const parts = [
      new SphereGeometry(0.12, 12, 10).translate(0, 1.63, 0),
      new SphereGeometry(0.25, 12, 10).scale(0.95, 1.45, 0.6).translate(0, 1.15, 0),
      new BoxGeometry(0.15, 0.85, 0.17).translate(-0.1, 0.43, 0),
      new BoxGeometry(0.15, 0.85, 0.17).translate(0.1, 0.43, 0),
    ]
    const merged = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    return merged
  }

  private clearHall() {
    this.hall.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.geometry.dispose()
      const material = o.material as MeshLambertMaterial | MeshBasicMaterial
      material.map?.dispose()
      material.dispose()
      if (o instanceof InstancedMesh) o.dispose()
    })
    this.hall.clear()
    this.chairs = this.people = null
    this.selected = null
  }

  private paint(seat: Seat | null, active: boolean) {
    const i = seat ? this.seatIndex.get(seat.id) : undefined
    if (i === undefined || !seat) return
    if (this.chairs) {
      this.chairs.setColorAt(i, new Color(active ? SELECTED : SEAT_COLORS[seat.category]))
      if (this.chairs.instanceColor) this.chairs.instanceColor.needsUpdate = true
    }
    // Суудлаас харах үед өөрийн биеийг нууна.
    this.setBody(seat, !active || this.view === 'overview')
  }

  private setBody(seat: Seat | null, visible: boolean) {
    const i = seat ? this.seatIndex.get(seat.id) : undefined
    if (!this.people || !seat || i === undefined) return
    const scale = visible ? 1 : 0
    this.people.setMatrixAt(i, new Matrix4().makeScale(scale, scale, scale).setPosition(seat.eye.x, seat.eye.y, seat.eye.z))
    this.people.instanceMatrix.needsUpdate = true
  }

  // ---------- Камер ----------

  private seatPose(seat: Seat, look: { yaw: number; pitch: number }) {
    const position = new Vector3(seat.eye.x, seat.eye.y, seat.eye.z)
    const c = this.config!.focus.center
    const direction = new Vector3(c.x, c.y, c.z).sub(position)
    const yaw = Math.atan2(direction.x, -direction.z) + look.yaw
    const pitch = MathUtils.clamp(Math.atan2(direction.y, Math.hypot(direction.x, direction.z)) + look.pitch, -1.45, 1.45)
    direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
    return { position, target: position.clone().add(direction) }
  }

  private overviewPose() {
    const target = this.controls.target.clone()
    const b = seatBounds(this.seats)
    const span = Math.max(b.maxX - b.minX, b.maxZ - target.z + 10)
    // Нарийн дэлгэцэд танхим бүтэн багтахаар зайг нэмнэ.
    const reach = span * Math.max(0.75, 1.05 / this.camera.aspect)
    return { position: new Vector3(target.x + reach * 0.25, reach * 0.85 + b.maxY, target.z + reach), target }
  }

  private applyPose({ position, target }: { position: Vector3; target: Vector3 }, fov: number) {
    this.camera.position.copy(position)
    this.camera.lookAt(target)
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
  }

  private startTransition() {
    if (!this.selected) return
    this.controls.enabled = false
    this.transition = {
      from: this.camera.position.clone(),
      fromQ: this.camera.quaternion.clone(),
      fromFov: this.camera.fov,
      start: this.reducedMotion ? -Infinity : performance.now(),
    }
    this.requestRender()
  }

  private updateCamera(now: number) {
    if (this.transition) {
      const { from, fromQ, fromFov, start } = this.transition
      const t = Math.min(1, (now - start) / TRANSITION_MS)
      const eased = 1 - (1 - t) ** 3
      if (this.view === 'seat') this.applyPose(this.seatPose(this.selected!, this.look), this.seatFov)
      else this.applyPose(this.overviewPose(), 50)
      if (t < 1) {
        this.camera.position.lerpVectors(from, this.camera.position.clone(), eased)
        this.camera.quaternion.slerpQuaternions(fromQ, this.camera.quaternion.clone(), eased)
        this.camera.fov = MathUtils.lerp(fromFov, this.camera.fov, eased)
        this.camera.updateProjectionMatrix()
        this.requestRender()
      } else {
        this.transition = null
        this.controls.enabled = this.view === 'overview'
        if (this.controls.enabled) this.controls.update()
      }
    } else if (this.view === 'seat' && this.selected) {
      this.applyPose(this.seatPose(this.selected, this.look), this.seatFov)
    }
  }

  private requestRender = () => {
    if (this.frame || this.compileTimer) return
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0
      if (!this.config || !this.container.clientWidth) return
      this.updateCamera(now)
      this.renderer.render(this.scene, this.camera)
    })
  }

  private resize = () => {
    const { clientWidth: w, clientHeight: h } = this.container
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.requestRender()
  }

  // ---------- Оролт ----------

  private onPointerDown = (e: PointerEvent) => {
    this.pointers.set(e.pointerId, new Vector2(e.clientX, e.clientY))
    this.moved = 0
    this.pinch = 0
    if (this.view === 'seat') this.canvas.setPointerCapture(e.pointerId)
  }

  private onPointerMove = (e: PointerEvent) => {
    const last = this.pointers.get(e.pointerId)
    if (!last) return
    const dx = e.clientX - last.x
    const dy = e.clientY - last.y
    last.set(e.clientX, e.clientY)
    this.moved += Math.abs(dx) + Math.abs(dy)
    if (this.view !== 'seat') return
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      const gap = a.distanceTo(b)
      if (this.pinch) this.zoom(gap / this.pinch)
      this.pinch = gap
    } else {
      const perPixel = MathUtils.degToRad(this.camera.fov) / this.container.clientHeight
      this.turn(-dx * perPixel, dy * perPixel)
    }
  }

  private onPointerUp = (e: PointerEvent) => {
    const wasTap = this.moved < 6 && this.pointers.size === 1
    this.pointers.delete(e.pointerId)
    this.pinch = 0
    if (wasTap && this.view === 'overview') this.pick(e)
  }

  private onPointerCancel = (e: PointerEvent) => {
    this.pointers.delete(e.pointerId)
    this.pinch = 0
  }

  private onWheel = (e: WheelEvent) => {
    if (this.view !== 'seat') return
    e.preventDefault()
    this.zoom(Math.exp(-e.deltaY * 0.0012))
  }

  private pick(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect()
    const pointer = new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    const raycaster = new Raycaster()
    raycaster.setFromCamera(pointer, this.camera)
    const targets = [this.chairs, this.showPeople ? this.people : null].filter((m) => m !== null)
    const hit = raycaster.intersectObjects(targets, false)[0]
    if (hit?.instanceId !== undefined) this.onPick(this.seats[hit.instanceId])
  }
}
