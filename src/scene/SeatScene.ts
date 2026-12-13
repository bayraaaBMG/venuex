import {
  AmbientLight, Color, DirectionalLight, HemisphereLight, InstancedMesh, MathUtils, Matrix4, PerspectiveCamera, Quaternion, Raycaster, Scene, Spherical, Vector2, Vector3,
  WebGLRenderer,
} from 'three'
import { getVenueModel, type VenueModel } from '../engine/layouts'
import type { EventConfiguration, LayoutId, Seat } from '../engine/types'
import { SEAT_COLORS, buildHall, type Hall } from './hall'
import type { BenchmarkResult, SceneEvent, SceneView, SeatApi, Surface } from './protocol'

const SELECTED = 0xff7a2f
const DEFAULT_FOV = 50
const FOV_RANGE = [22, 78] as const
const TRANSITION_MS = 650
/** Хөдөлгөөний үед кадр удааширвал нягтралыг шаталж бууруулна; зогсоход бүрэн чанараар дахин зурна. */
const QUALITY = [1, 0.75, 0.5]
const SLOW_FRAME_MS = 34
const FAST_FRAME_MS = 15
const SETTLE_MS = 180

/**
 * Суудлын 3D орчин. DOM, React-аас хамаарахгүй тул Worker дотор ажиллана (host.ts).
 * Зөвхөн өөрчлөлт гарсан үед зурна: гар утасны батарей хэмнэнэ.
 */
export class SeatScene implements SeatApi {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(DEFAULT_FOV, 1.6, 0.05, 1500)
  private hall: Hall | null = null
  private model: VenueModel | null = null
  private config: EventConfiguration | null = null
  private selected: Seat | null = null
  private view: SceneView = 'seat'
  private showPeople = true
  private hidden = false
  private look = { yaw: 0, pitch: 0 }
  private seatFov = DEFAULT_FOV
  private target = new Vector3()
  private frame = 0
  private compileTimer: ReturnType<typeof setTimeout> | null = null
  private settleTimer: ReturnType<typeof setTimeout> | undefined
  private quality = 0
  private lastFrame = 0
  private frameTime = 16
  /** Зогссон үед бүрэн чанараар зурсан: дараагийн хөдөлгөөнд бууруулсан түвшин рүү буцна. */
  private restoreRatio = false
  private transition: { from: Vector3; fromQ: Quaternion; fromFov: number; start: number } | null = null
  private surface: Surface
  private emit: (event: SceneEvent) => void
  private disposed = false

  constructor(surface: Surface, emit: (event: SceneEvent) => void) {
    this.surface = surface
    this.emit = emit
    this.renderer = new WebGLRenderer({ canvas: surface.canvas, antialias: surface.ratio < 2, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(surface.ratio)
    // Shader-ийн төлөвийг синхрон асуух нь GPU-г хүлээж зогсоодог.
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    ;(surface.canvas as EventTarget).addEventListener('webglcontextlost', () => !this.disposed && emit({ type: 'lost' }))

    this.scene.add(new HemisphereLight(0xe8f0ff, 0x1a2238, 1.5), new AmbientLight(0xffffff, 0.45))
    const key = new DirectionalLight(0xffffff, 1.5)
    key.position.set(20, 45, 30)
    this.scene.add(key)
    this.resize(surface.width, surface.height)
  }

  setModel(layout: LayoutId, configuration: string) {
    const model = getVenueModel(layout)
    this.load(model, model.layout.configurations.find((c) => c.id === configuration) ?? model.layout.configurations[0])
    this.compileThenRender()
  }

  private load(model: VenueModel, config: EventConfiguration) {
    this.clearHall()
    this.model = model
    this.config = config
    const hall = (this.hall = buildHall(model, config))
    this.scene.background = new Color(hall.background)
    this.scene.add(hall.group)
    this.centre()
    this.setPeopleVisible(this.showPeople)
  }

  private centre() {
    const { bounds: b, minZ } = this.hall!
    this.target.set((b.minX + b.maxX) / 2, 0, (b.maxZ + minZ) / 2)
  }

  /** Shader-үүдийг GPU драйверт зэрэг compile хийлгэж, бэлэн болтол хүлээнэ. */
  private compileThenRender() {
    if (this.compileTimer) clearTimeout(this.compileTimer)
    this.renderer.compile(this.scene, this.camera)
    const poll = () => {
      const programs = (this.renderer.info.programs ?? []) as unknown as { isReady(): boolean }[]
      if (programs.every((p) => p.isReady())) {
        this.compileTimer = null
        this.requestRender()
        this.emit({ type: 'ready' })
      } else this.compileTimer = setTimeout(poll, 16)
    }
    this.compileTimer = setTimeout(poll, 0)
  }

  setSeat(code: string) {
    const seat = this.model?.byCode.get(code)
    if (!seat) return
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
    this.look = { yaw: 0, pitch: 0 }
    this.seatFov = DEFAULT_FOV
    this.setBody(this.selected, view === 'overview')
    this.startTransition()
  }

  setPeopleVisible(visible: boolean) {
    this.showPeople = visible
    for (const c of this.hall?.chunks ?? []) c.people.visible = visible
    this.requestRender()
  }

  setHidden(hidden: boolean) {
    this.hidden = hidden
    this.requestRender()
  }

  /** Товч, гараар харц эргүүлэх (радиан). Тойм горимд камерыг тойруулна. */
  turn(yaw: number, pitch = 0) {
    if (this.view === 'seat') {
      this.look.yaw += yaw
      this.look.pitch = MathUtils.clamp(this.look.pitch + pitch, -1.2, 1.2)
      this.transition = null
      this.requestRender()
    } else this.orbit(-yaw, -pitch)
  }

  drag(dx: number, dy: number) {
    const angle = this.view === 'seat' ? MathUtils.degToRad(this.camera.fov) : 2 * Math.PI
    const perPixel = angle / this.surface.height
    if (this.view === 'seat') this.turn(-dx * perPixel, dy * perPixel)
    else this.orbit(-dx * perPixel, -dy * perPixel)
  }

  pan(dx: number, dy: number) {
    if (this.view === 'seat' || !this.hall) return
    this.finishTransition()
    const offset = this.camera.position.clone().sub(this.target)
    const perPixel = (2 * offset.length() * Math.tan(MathUtils.degToRad(this.camera.fov / 2))) / this.surface.height
    const back = offset.clone().setY(0).normalize()
    const right = new Vector3(back.z, 0, -back.x)
    const limit = this.hall.size / 2
    this.target.addScaledVector(right, -dx * perPixel).addScaledVector(back, -dy * perPixel).clampScalar(-limit, limit).setY(0)
    this.camera.position.copy(this.target).add(offset)
    this.requestRender()
  }

  private orbit(yaw: number, pitch: number) {
    if (!this.hall) return
    this.finishTransition()
    const offset = new Spherical().setFromVector3(this.camera.position.clone().sub(this.target))
    offset.theta += yaw
    offset.phi = MathUtils.clamp(offset.phi + pitch, 0.02, Math.PI / 2 - 0.04)
    this.camera.position.setFromSpherical(offset).add(this.target)
    this.camera.lookAt(this.target)
    this.requestRender()
  }

  zoom(factor: number) {
    if (this.view === 'seat') this.seatFov = MathUtils.clamp(this.seatFov / factor, ...FOV_RANGE)
    else if (this.hall) {
      this.finishTransition()
      const offset = this.camera.position.clone().sub(this.target).divideScalar(factor).clampLength(4, this.hall.size * 2.4)
      this.camera.position.copy(this.target).add(offset)
    }
    this.requestRender()
  }

  reset() {
    this.look = { yaw: 0, pitch: 0 }
    this.seatFov = DEFAULT_FOV
    if (this.hall) this.centre()
    this.startTransition()
  }

  tap(x: number, y: number) {
    const seat = this.view === 'overview' && this.hit(x, y)
    if (seat) this.emit({ type: 'pick', code: seat.code })
  }

  private hit(x: number, y: number): Seat | undefined {
    const raycaster = new Raycaster()
    raycaster.setFromCamera(new Vector2(x, y), this.camera)
    let best: { distance: number; seat: Seat } | null = null
    for (const c of this.hall?.chunks ?? []) {
      const hit = raycaster.intersectObjects(this.showPeople ? [c.chairs, c.people] : [c.chairs], false)[0]
      if (hit?.instanceId !== undefined && (!best || hit.distance < best.distance)) best = { distance: hit.distance, seat: c.seats[hit.instanceId] }
    }
    return best?.seat
  }

  /** Өгсөн суудлын харагдацыг зураг болгоно (харьцуулалтад). Дэлгэц дээрх харагдац хэвээр үлдэнэ. */
  async snapshot(code: string, width: number, height: number): Promise<Blob> {
    const seat = this.model!.byCode.get(code)!
    const { position, quaternion, fov, aspect } = this.camera
    const saved = { position: position.clone(), quaternion: quaternion.clone(), fov, aspect }
    const ratio = this.renderer.getPixelRatio()

    this.setBody(this.selected, true)
    this.setBody(seat, false)
    this.applyPose(this.seatPose(seat, { yaw: 0, pitch: 0 }), DEFAULT_FOV)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(width, height, false)
    this.draw()
    const { canvas } = this.surface
    const image =
      'convertToBlob' in canvas
        ? canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 })
        : new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Зураг үүссэнгүй'))), 'image/jpeg', 0.82))

    this.setBody(seat, true)
    this.setBody(this.selected, this.view === 'overview')
    this.camera.position.copy(saved.position)
    this.camera.quaternion.copy(saved.quaternion)
    this.camera.fov = saved.fov
    this.camera.aspect = saved.aspect
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(this.surface.width, this.surface.height, false)
    this.draw()
    return image
  }

  /** Өгсөн тооны суудалтай туршилтын арена дээр хурд хэмжинэ (scripts/benchmark.mjs). */
  async benchmark(seats: number, frames: number): Promise<BenchmarkResult> {
    const { benchmarkModel } = await import('../engine/benchmark')
    const model = benchmarkModel(seats)
    const gl = this.renderer.getContext()
    const pixel = new Uint8Array(4)
    const timed = (work: () => void) => {
      const start = performance.now()
      work()
      return performance.now() - start
    }
    const render = () => {
      this.draw()
      // GPU ажлаа дуустал хүлээнэ. Эс бөгөөс зөвхөн команд илгээх хугацаа гарна.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    }
    const buildMs = timed(() => this.load(model, model.layout.configurations[0]))
    const seat = model.seats[Math.floor(model.seats.length / 3)]
    const overview = this.overviewPose()
    this.applyPose(overview, DEFAULT_FOV)
    const firstFrameMs = timed(render)
    const times: number[] = []
    for (let i = 0; i < frames; i++) {
      // Нэг кадр тойм (хамгийн хүнд), нэг кадр суудлаас.
      const angle = (i / frames) * Math.PI * 2
      if (i % 2) this.applyPose(this.seatPose(seat, { yaw: Math.sin(angle) * 0.6, pitch: 0 }), DEFAULT_FOV)
      else {
        const position = overview.position.clone().sub(overview.target).applyAxisAngle(this.camera.up, angle).add(overview.target)
        this.applyPose({ position, target: overview.target }, DEFAULT_FOV)
      }
      times.push(timed(render))
    }
    this.applyPose(overview, DEFAULT_FOV)
    render()
    const { calls, triangles } = this.renderer.info.render
    const tapMs = timed(() => this.hit(0.2, -0.2))
    times.sort((a, b) => a - b)
    let gpuBytes = 0
    this.hall!.group.traverse((o) => {
      if (o instanceof InstancedMesh) gpuBytes += o.instanceMatrix.array.byteLength + (o.instanceColor?.array.byteLength ?? 0)
    })
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      seats: model.seats.length, buildMs, firstFrameMs, tapMs, drawCalls: calls, triangles, gpuBytes,
      frameMs: { median: times[Math.floor(frames / 2)], p95: times[Math.floor(frames * 0.95)] },
      gpu: String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    }
  }

  resize(width: number, height: number) {
    this.surface.width = width
    this.surface.height = height
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.requestRender()
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frame)
    if (this.compileTimer) clearTimeout(this.compileTimer)
    clearTimeout(this.settleTimer)
    this.clearHall()
    this.renderer.dispose()
    // Хөтөч цөөн WebGL context зөвшөөрдөг: garbage collector-ыг хүлээхгүй шууд чөлөөлнө.
    this.renderer.forceContextLoss()
  }

  private clearHall() {
    if (this.hall) {
      this.scene.remove(this.hall.group)
      this.hall.dispose()
    }
    this.hall = null
    this.selected = null
  }

  private paint(seat: Seat | null, active: boolean) {
    const slot = seat && this.hall?.slots.get(seat.id)
    if (!slot) return
    slot.chunk.chairs.setColorAt(slot.index, new Color(active ? SELECTED : SEAT_COLORS[seat.category]))
    slot.chunk.chairs.instanceColor!.needsUpdate = true
    // Суудлаас харах үед өөрийн биеийг нууна.
    this.setBody(seat, !active || this.view === 'overview')
  }

  private setBody(seat: Seat | null, visible: boolean) {
    const slot = seat && this.hall?.slots.get(seat.id)
    if (!slot) return
    const scale = visible ? 1 : 0
    slot.chunk.people.setMatrixAt(slot.index, new Matrix4().makeScale(scale, scale, scale).setPosition(seat.eye.x, seat.eye.y, seat.eye.z))
    slot.chunk.people.instanceMatrix.needsUpdate = true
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
    const target = this.target.clone()
    const b = this.hall!.bounds
    // Танхимыг хүрээлсэн бөмбөрцөг дэлгэцийн нарийн талд багтах зай.
    const radius = Math.hypot(b.maxX - b.minX, b.maxZ - this.hall!.minZ) / 2
    const half = MathUtils.degToRad(DEFAULT_FOV / 2)
    const distance = (radius / Math.sin(Math.atan(Math.tan(half) * Math.min(1, this.camera.aspect)))) * 0.76
    return { position: target.clone().add(new Vector3(0.2, 0.75, 0.8).normalize().multiplyScalar(distance)), target }
  }

  private applyPose({ position, target }: { position: Vector3; target: Vector3 }, fov: number) {
    this.camera.position.copy(position)
    this.camera.lookAt(target)
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
  }

  private applyCurrentPose() {
    if (this.view === 'seat') this.applyPose(this.seatPose(this.selected!, this.look), this.seatFov)
    else this.applyPose(this.overviewPose(), DEFAULT_FOV)
  }

  private startTransition() {
    if (!this.selected) return
    this.transition = {
      from: this.camera.position.clone(),
      fromQ: this.camera.quaternion.clone(),
      fromFov: this.camera.fov,
      start: this.surface.reducedMotion ? -Infinity : performance.now(),
    }
    this.requestRender()
  }

  private finishTransition() {
    if (this.transition) this.applyCurrentPose()
    this.transition = null
  }

  private updateCamera(now: number) {
    if (this.transition) {
      const { from, fromQ, fromFov, start } = this.transition
      const t = Math.min(1, (now - start) / TRANSITION_MS)
      const eased = 1 - (1 - t) ** 3
      this.applyCurrentPose()
      if (t < 1) {
        this.camera.position.lerpVectors(from, this.camera.position.clone(), eased)
        this.camera.quaternion.slerpQuaternions(fromQ, this.camera.quaternion.clone(), eased)
        this.camera.fov = MathUtils.lerp(fromFov, this.camera.fov, eased)
        this.camera.updateProjectionMatrix()
        this.requestRender()
      } else this.transition = null
    } else if (this.view === 'seat' && this.selected) this.applyCurrentPose()
  }

  // ---------- Зурах ----------

  private ratio = () => this.surface.ratio * QUALITY[this.quality]

  private draw() {
    const eye = this.camera.position
    const coarse = 1 + this.quality // удаан төхөөрөмжид хөдлөх үед хялбар дүрс рүү эрт шилжинэ
    for (const c of this.hall?.chunks ?? []) this.hall!.setDetail(c, Math.max(0, eye.distanceTo(c.sphere.center) - c.sphere.radius) * coarse)
    this.renderer.render(this.scene, this.camera)
  }

  private requestRender() {
    if (this.frame || this.compileTimer || this.hidden || !this.hall) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      if (!this.hall) return
      const now = performance.now() // Worker-ийн rAF өөр цаг өгч болох тул нэг л цаг ашиглана
      this.adaptQuality(now)
      this.updateCamera(now)
      this.draw()
    })
  }

  private adaptQuality(now: number) {
    const gap = now - this.lastFrame
    this.lastFrame = now
    clearTimeout(this.settleTimer)
    // Дараалсан кадр л хурдыг илтгэнэ: хооронд нь амарсан бол хэмжихгүй.
    if (gap < 400) {
      this.frameTime = this.frameTime * 0.7 + gap * 0.3
      const next = this.frameTime > SLOW_FRAME_MS ? this.quality + 1 : this.frameTime < FAST_FRAME_MS ? this.quality - 1 : this.quality
      if (next !== this.quality && QUALITY[next] !== undefined) {
        this.quality = next
        this.frameTime = 24
        this.renderer.setPixelRatio(this.ratio())
      }
    }
    if (this.quality === 0) return
    this.settleTimer = setTimeout(() => {
      const level = this.quality
      this.quality = 0
      this.renderer.setPixelRatio(this.ratio())
      this.draw()
      this.quality = level
      this.restoreRatio = true
    }, SETTLE_MS)
    if (this.restoreRatio) {
      this.restoreRatio = false
      this.renderer.setPixelRatio(this.ratio())
    }
  }
}
