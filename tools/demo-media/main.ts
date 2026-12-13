/**
 * Жишээ танхимын 360 зураг, GLB-г engine-ээс өөрсдөө үүсгэнэ: гадны эрхтэй файл ашиглахгүй.
 * scripts/build-demo-media.mjs энэ хуудсыг Vite dev сервер дээр нээж ажиллуулна; build-д орохгүй.
 */
import {
  AmbientLight, Color, CubeCamera, DirectionalLight, HalfFloatType, HemisphereLight, LinearMipmapLinearFilter, Matrix4, Mesh, OrthographicCamera, PlaneGeometry, Scene,
  ShaderMaterial, WebGLCubeRenderTarget, WebGLRenderer,
} from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { getVenueModel } from '../../src/engine/layouts'
import type { Seat } from '../../src/engine/types'
import { buildHall } from '../../src/scene/hall'

const WIDTH = 4096
const layoutId = 'theatre'
const model = getVenueModel(layoutId)
const config = model.layout.configurations[0]
const hall = buildHall(model, config)
const scene = new Scene()
scene.background = new Color(hall.background)
const key = new DirectionalLight(0xffffff, 1.5)
key.position.set(20, 45, 30)
scene.add(new HemisphereLight(0xe8f0ff, 0x1a2238, 1.5), new AmbientLight(0xffffff, 0.45), key, hall.group)

const seatAt = (tier: string, at: number) => {
  const sections = model.layout.sections.filter((s) => s.tier === tier).map((s) => s.id)
  const list = model.seats.filter((s) => sections.includes(s.section)).sort((a, b) => Math.abs(a.position.x) - Math.abs(b.position.x) || a.position.z - b.position.z).slice(0, 40)
  list.sort((a, b) => a.position.z - b.position.z)
  return list[Math.floor((list.length - 1) * at)]
}
const points = [
  { id: 'theatre-parter', title: 'Жишээ театр: партерын төв', seat: seatAt('floor', 0.45) },
  { id: 'theatre-balcony', title: 'Жишээ театр: тагт', seat: seatAt('balcony', 0) },
]
const direction = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) => {
  const x = to.x - from.x
  const z = to.z - from.z
  return { yaw: Math.atan2(x, -z), pitch: Math.atan2(to.y - from.y, Math.hypot(x, z)) }
}

async function panorama(seat: Seat) {
  const renderer = new WebGLRenderer({ preserveDrawingBuffer: true, antialias: true })
  const target = new WebGLCubeRenderTarget(3072, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
  const cube = new CubeCamera(0.05, 900, target)
  cube.position.set(seat.eye.x, seat.eye.y, seat.eye.z)
  for (const c of hall.chunks) hall.setDetail(c, Math.max(0, cube.position.distanceTo(c.sphere.center) - c.sphere.radius))
  const { chunk, index } = hall.slots.get(seat.id)!
  const body = new Matrix4()
  chunk.people.getMatrixAt(index, body)
  chunk.people.setMatrixAt(index, new Matrix4().makeScale(0, 0, 0))
  chunk.people.instanceMatrix.needsUpdate = true
  cube.update(renderer, scene)
  chunk.people.setMatrixAt(index, body)
  chunk.people.instanceMatrix.needsUpdate = true

  const quad = new Scene()
  quad.add(new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { env: { value: target.texture } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform samplerCube env; varying vec2 vUv;
      void main(){ float yaw = (vUv.x - .5) * 6.283185307; float p = (vUv.y - .5) * 3.1415926535;
        gl_FragColor = textureCube(env, vec3(sin(yaw) * cos(p), sin(p), -cos(yaw) * cos(p)));
        #include <colorspace_fragment>
      }`,
  })))
  renderer.setSize(WIDTH, WIDTH / 2, false)
  renderer.render(quad, new OrthographicCamera())
  const url = renderer.domElement.toDataURL('image/webp', 0.82)
  renderer.dispose()
  return url.split(',')[1]
}

async function glb() {
  for (const c of hall.chunks) hall.setDetail(c, 30) // хөтчид зориулсан дунд нарийвчлал
  const buffer = (await new GLTFExporter().parseAsync(hall.group, { binary: true })) as ArrayBuffer
  const bytes = new Uint8Array(buffer)
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

async function exportMedia() {
  const focus = config.focus.center
  const stage = (seat: Seat) => ({ ...direction(seat.eye, focus), label: config.focusLabel })
  return {
    layoutId,
    panoramas: await Promise.all(points.map(async ({ id, title, seat }) => {
      const other = points.find((p) => p.id !== id)!
      const doors = model.layout.doorways.map((d) => ({ ...direction(seat.eye, { ...d.position, y: d.position.y + 2 }), label: d.label }))
      return {
        id, title, width: WIDTH, height: WIDTH / 2, eye: seat.eye, look: direction(seat.eye, focus),
        hotspots: [stage(seat), ...doors, { ...direction(seat.eye, other.seat.eye), label: `Шилжих: ${other.title.split(': ')[1]}`, targetId: other.id }],
        data: await panorama(seat),
      }
    })),
    model: {
      id: 'theatre-model', title: 'Жишээ театрын GLB загвар',
      anchors: points.map(({ id, title, seat }) => ({ id, label: title.split(': ')[1], seatCode: seat.code, position: seat.eye, ...direction(seat.eye, focus) })),
      data: await glb(),
    },
  }
}
Object.assign(window, { exportMedia })
