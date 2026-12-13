import {
  AmbientLight, BufferGeometry, Color, DirectionalLight, HemisphereLight, Material, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, SRGBColorSpace,
  Scene, SphereGeometry, Texture, Vector3, WebGLRenderer, type Object3D,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Look } from '../data/media'
import { checkGlb, checkPanorama, download } from '../domain/media'
import type { MediaApi, Placement, SceneEvent, Surface } from './protocol'

const FOV = 70
const FOV_RANGE = [30, 90] as const

/** Статик 360 зураг, GLB загварыг үзүүлнэ. Engine-тэй ижил координат: метр, yaw 0 нь −z. Worker дотор ажиллана (host.ts). */
export class MediaScene implements MediaApi {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1.6, 0.05, 900)
  private content: Object3D | null = null
  private home: Look = { yaw: 0, pitch: 0 }
  private look: Look = { yaw: 0, pitch: 0 }
  private hotspots: Look[] = []
  private frame = 0
  private hidden = false
  private abort: AbortController | null = null
  private disposed = false
  private surface: Surface
  private emit: (event: SceneEvent) => void

  constructor(surface: Surface, emit: (event: SceneEvent) => void) {
    this.surface = surface
    this.emit = emit
    this.renderer = new WebGLRenderer({ canvas: surface.canvas, antialias: surface.ratio < 2, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(surface.ratio)
    ;(surface.canvas as EventTarget).addEventListener('webglcontextlost', () => !this.disposed && emit({ type: 'lost' }))
    this.scene.background = new Color(0x0a1226)
    const key = new DirectionalLight(0xffffff, 1.6)
    key.position.set(20, 45, 30)
    this.scene.add(new HemisphereLight(0xe8f0ff, 0x1a2238, 2.2), new AmbientLight(0xffffff, 0.5), key)
    this.resize(surface.width, surface.height)
  }

  async showPanorama(file: string, sizeBytes: number, look: Look, hotspots: Look[]) {
    const signal = this.begin()
    const bytes = await this.download(file, sizeBytes, signal)
    const image = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { imageOrientation: 'flipY' })
    checkPanorama(image)
    if (signal.aborted) return image.close()
    const texture = new Texture(image)
    texture.colorSpace = SRGBColorSpace
    texture.flipY = false // ImageBitmap дээр flipY үйлчилдэггүй тул дээр эргүүлсэн
    texture.needsUpdate = true
    // Дотор талаас харах бөмбөрцөг. Эргүүлэлт: зургийн төв (u = 0.5) нь yaw 0 буюу −z.
    const geometry = new SphereGeometry(50, 64, 40).scale(-1, 1, 1).rotateY(-Math.PI / 2)
    this.place(new Mesh(geometry, new MeshBasicMaterial({ map: texture })), { x: 0, y: 0, z: 0 }, look, hotspots)
  }

  async showModel(file: string, sizeBytes: number, scale: number, start: Placement) {
    const signal = this.begin()
    const bytes = await this.download(file, sizeBytes, signal)
    checkGlb(bytes)
    const { scene } = await new GLTFLoader().parseAsync(bytes, '')
    if (signal.aborted) return release(scene)
    scene.scale.setScalar(scale)
    this.place(scene, start.position, start, [])
  }

  private download(file: string, sizeBytes: number, signal: AbortSignal) {
    return download(file, sizeBytes, (ratio) => this.emit({ type: 'progress', ratio }), signal)
  }

  /** Загварын суудлын цэг рүү камерыг шилжүүлнэ. */
  moveTo(anchor: Placement) {
    this.aim(anchor.position, anchor)
  }

  turn(yaw: number, pitch = 0) {
    this.look = { yaw: this.look.yaw + yaw, pitch: MathUtils.clamp(this.look.pitch + pitch, -1.5, 1.5) }
    this.render()
  }

  drag(dx: number, dy: number) {
    const perPixel = MathUtils.degToRad(this.camera.fov) / this.surface.height
    this.turn(-dx * perPixel, dy * perPixel)
  }

  /** Суудлаас харахад байрлал тогтмол: зөөх, сонгох үйлдэл байхгүй. */
  pan() {}
  tap() {}

  setHidden(hidden: boolean) {
    this.hidden = hidden
    this.render()
  }

  resize(width: number, height: number) {
    this.surface.width = width
    this.surface.height = height
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.render()
  }

  zoom(factor: number) {
    this.camera.fov = MathUtils.clamp(this.camera.fov / factor, ...FOV_RANGE)
    this.render()
  }

  reset() {
    this.look = { ...this.home }
    this.camera.fov = FOV
    this.render()
  }

  dispose() {
    this.disposed = true
    this.abort?.abort()
    cancelAnimationFrame(this.frame)
    if (this.content) release(this.content)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }

  private begin() {
    this.abort?.abort()
    this.abort = new AbortController()
    return this.abort.signal
  }

  private place(content: Object3D, position: { x: number; y: number; z: number }, look: Look, hotspots: Look[]) {
    if (this.content) {
      this.scene.remove(this.content)
      release(this.content)
    }
    this.content = content
    this.scene.add(content)
    this.hotspots = hotspots
    this.aim(position, look)
  }

  private aim(position: { x: number; y: number; z: number }, { yaw, pitch }: Look) {
    this.camera.position.set(position.x, position.y, position.z)
    this.home = { yaw, pitch }
    this.reset()
  }

  private direction({ yaw, pitch }: Look) {
    return new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
  }

  private render() {
    if (this.frame || this.hidden) return
    this.frame = requestAnimationFrame(() => {
      this.frame = 0
      const { camera } = this
      camera.lookAt(camera.position.clone().add(this.direction(this.look)))
      camera.updateProjectionMatrix()
      this.renderer.render(this.scene, camera)
      const points = this.hotspots.map((h) => {
        const p = camera.position.clone().add(this.direction(h)).project(camera)
        const front = this.direction(h).dot(this.direction(this.look)) > 0
        return { x: ((p.x + 1) / 2) * 100, y: ((1 - p.y) / 2) * 100, visible: front && Math.abs(p.x) < 0.96 && Math.abs(p.y) < 0.94 }
      })
      if (points.length) this.emit({ type: 'hotspots', points })
    })
  }
}

function release(root: Object3D) {
  root.traverse((o) => {
    const { geometry, material } = o as { geometry?: BufferGeometry; material?: Material | Material[] }
    geometry?.dispose()
    for (const m of [material ?? []].flat()) {
      for (const value of Object.values(m)) {
        if (value instanceof Texture) {
          if (value.image instanceof ImageBitmap) value.image.close()
          value.dispose()
        }
      }
      m.dispose()
    }
  })
}
