import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Icon } from '../../components/Icon'
import { seatBounds } from '../../engine/geometry'
import type { Doorway, EventConfiguration, ModelStatus, Seat, StructureBox } from '../../engine/types'

export type SeatFilter = 'all' | Seat['category'] | 'accessible'
export const matchesFilter = (s: Seat, f: SeatFilter) => f === 'all' || (f === 'accessible' ? s.accessible : s.category === f)

interface Props {
  seats: Seat[]
  config: EventConfiguration
  structures: StructureBox[]
  doorways: Doorway[]
  status: ModelStatus
  selected: Seat
  compared: Seat[]
  filter: SeatFilter
  onSelect: (seat: Seat) => void
}

const MAX_ZOOM = 14
const PADDING = 14

/** Canvas дээрх 2D суудлын зураглал: олон мянган суудлыг гар утсанд гацалгүй зурна. */
export function SeatMap({ seats, config, structures, doorways, status, selected, compared, filter, onSelect }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [camera, setCamera] = useState({ zoom: 1, x: 0, y: 0 })
  const [theme, setTheme] = useState(0)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef({ moved: 0, pinch: 0 })

  const bounds = useMemo(() => {
    const b = seatBounds(seats)
    const { center, width, depth, type, yaw = 0 } = config.focus
    const halfX = Math.abs(Math.cos(yaw)) * (width / 2) + Math.abs(Math.sin(yaw)) * depth
    const halfZ = Math.abs(Math.sin(yaw)) * (width / 2) + Math.abs(Math.cos(yaw)) * (type === 'field' ? depth / 2 : Math.min(depth, 4))
    return {
      minX: Math.min(b.minX, center.x - halfX) - 1,
      maxX: Math.max(b.maxX, center.x + halfX) + 1,
      minZ: Math.min(b.minZ, center.z - halfZ) - 1,
      maxZ: Math.max(b.maxZ, center.z + halfZ) + 1,
    }
  }, [seats, config])

  const view = useMemo(() => {
    const spanX = bounds.maxX - bounds.minX
    const spanZ = bounds.maxZ - bounds.minZ
    const scale = Math.max(0.01, Math.min((size.w - PADDING * 2) / spanX, (size.h - PADDING * 2) / spanZ)) * camera.zoom
    return {
      scale,
      ox: size.w / 2 - ((bounds.minX + bounds.maxX) / 2) * scale + camera.x,
      oy: size.h / 2 - ((bounds.minZ + bounds.maxZ) / 2) * scale + camera.y,
    }
  }, [bounds, size, camera])

  useEffect(() => {
    const el = canvas.current!
    const resize = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    resize.observe(el)
    const themeChange = new MutationObserver(() => setTheme((t) => t + 1))
    themeChange.observe(document.documentElement, { attributeFilter: ['data-theme'] })
    return () => {
      resize.disconnect()
      themeChange.disconnect()
    }
  }, [])

  useEffect(() => {
    const el = canvas.current
    const c = el?.getContext('2d')
    if (!el || !c || !size.w) return
    const dpr = Math.min(window.devicePixelRatio, 2)
    el.width = size.w * dpr
    el.height = size.h * dpr
    const css = getComputedStyle(document.documentElement)
    const color = (name: string) => css.getPropertyValue(name).trim()
    const { scale, ox, oy } = view
    const sx = (x: number) => x * scale + ox
    const sy = (z: number) => z * scale + oy
    c.setTransform(dpr, 0, 0, dpr, 0, 0)

    const rotated = (x: number, z: number, yaw: number, draw: () => void) => {
      c.save()
      c.translate(sx(x), sy(z))
      c.rotate(yaw)
      draw()
      c.restore()
    }

    const { focus } = config
    rotated(focus.center.x, focus.center.z, focus.yaw ?? 0, () => {
      const w = focus.width * scale
      const d = (focus.type === 'field' ? focus.depth : Math.min(focus.depth, 4)) * scale
      const top = focus.type === 'field' ? -d / 2 : -d
      const h = Math.max(d, 6)
      c.fillStyle = color('--neutral-bg')
      c.strokeStyle = color('--line-strong')
      c.lineWidth = 1.5
      c.beginPath()
      c.roundRect(-w / 2, top, w, h, 4)
      c.fill()
      c.stroke()
      c.fillStyle = color('--text')
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.font = "600 13px 'Geologica Variable', system-ui, sans-serif"
      if (h > 18) c.fillText(config.focusLabel, 0, top + h / 2)
    })

    c.fillStyle = color('--line-strong')
    for (const s of structures) {
      if (s.kind === 'slab' || s.kind === 'railing') continue
      rotated(s.center.x, s.center.z, s.yaw ?? 0, () => c.fillRect((-s.size.x / 2) * scale, (-s.size.z / 2) * scale, s.size.x * scale, s.size.z * scale))
    }

    c.fillStyle = color('--ok')
    for (const d of doorways) {
      const half = Math.max(3, 0.5 * scale)
      c.fillRect(sx(d.position.x) - half, sy(d.position.z) - half, half * 2, half * 2)
    }

    const r = Math.max(1.1, 0.22 * scale)
    const fills = { vip: color('--seat-vip'), standard: color('--seat-standard'), economy: color('--seat-economy') }
    for (const s of seats) {
      const x = sx(s.position.x)
      const y = sy(s.position.z)
      if (x < -r || y < -r || x > size.w + r || y > size.h + r) continue
      c.globalAlpha = matchesFilter(s, filter) ? 1 : 0.16
      c.fillStyle = fills[s.category]
      c.beginPath()
      // Хүртээмжтэй суудлыг өнгөөр бус хэлбэрээр (дөрвөлжин, хүрээтэй) ялгана.
      if (s.accessible) c.rect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4)
      else c.arc(x, y, r, 0, Math.PI * 2)
      c.fill()
      if (s.accessible) {
        c.strokeStyle = color('--text')
        c.lineWidth = Math.max(1, r * 0.3)
        c.stroke()
      }
      if (r > 8) {
        c.fillStyle = color('--bg')
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.font = `600 ${r}px system-ui, sans-serif`
        c.fillText(String(s.number), x, y + 0.5)
      }
    }
    c.globalAlpha = 1

    const ring = (s: Seat, fill: string | null, radius: number) => {
      c.beginPath()
      c.arc(sx(s.position.x), sy(s.position.z), radius, 0, Math.PI * 2)
      if (fill) {
        c.fillStyle = fill
        c.fill()
      }
      c.strokeStyle = color('--text')
      c.lineWidth = 2
      c.stroke()
    }
    c.setLineDash([5, 4])
    c.strokeStyle = color('--text')
    c.lineWidth = 1.2
    c.beginPath()
    c.moveTo(sx(selected.position.x), sy(selected.position.z))
    c.lineTo(sx(focus.center.x), sy(focus.center.z))
    c.stroke()
    c.setLineDash([])
    for (const s of compared) ring(s, null, Math.max(r + 3, 6))
    ring(selected, '#ff7a2f', Math.max(r * 1.25, 7))
  }, [seats, config, structures, doorways, selected, compared, filter, view, size, theme])

  const toWorld = (x: number, y: number) => ({ x: (x - view.ox) / view.scale, z: (y - view.oy) / view.scale })

  const zoomAt = useCallback(
    (factor: number, px = size.w / 2, py = size.h / 2) =>
      setCamera((c) => {
        const zoom = Math.min(MAX_ZOOM, Math.max(1, c.zoom * factor))
        if (zoom === 1) return { zoom: 1, x: 0, y: 0 }
        const k = zoom / c.zoom
        const ax = px - size.w / 2
        const ay = py - size.h / 2
        return { zoom, x: ax - (ax - c.x) * k, y: ay - (ay - c.y) * k }
      }),
    [size],
  )

  useEffect(() => {
    const el = canvas.current!
    const onWheel = (e: WheelEvent) => {
      // Хуудас гүйлгэхэд саад болохгүйн тулд зөвхөн Ctrl/⌘ (trackpad pinch) үед томруулна.
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoomAt(Math.exp(-e.deltaY * 0.004), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  const local = (e: PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }

  const onPointerDown = (e: PointerEvent) => {
    pointers.current.set(e.pointerId, local(e))
    if (pointers.current.size === 1) gesture.current = { moved: 0, pinch: 0 }
  }
  const onPointerMove = (e: PointerEvent) => {
    const last = pointers.current.get(e.pointerId)
    if (!last) return
    const p = local(e)
    const dx = p.x - last.x
    const dy = p.y - last.y
    pointers.current.set(e.pointerId, p)
    gesture.current.moved += Math.abs(dx) + Math.abs(dy)
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const gap = Math.hypot(a.x - b.x, a.y - b.y)
      if (gesture.current.pinch) zoomAt(gap / gesture.current.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2)
      gesture.current.pinch = gap
    } else if (camera.zoom > 1 && gesture.current.moved > 6) {
      setCamera((c) => ({ ...c, x: c.x + dx, y: c.y + dy }))
    }
  }
  const release = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId)
    gesture.current.pinch = 0
  }
  const onPointerUp = (e: PointerEvent) => {
    const tap = pointers.current.size === 1 && gesture.current.moved <= 8
    release(e)
    if (!tap) return
    const p = local(e)
    const w = toWorld(p.x, p.y)
    // Жижиг суудалд ч хуруугаар онох боломжтой байхаар 18px хүртэлх хамгийн ойр суудлыг авна.
    let best: Seat | null = null
    let bestDistance = Math.max(18 / view.scale, 0.3)
    for (const s of seats) {
      if (!matchesFilter(s, filter)) continue
      const d = Math.hypot(s.position.x - w.x, s.position.z - w.z)
      if (d < bestDistance) {
        best = s
        bestDistance = d
      }
    }
    if (best) onSelect(best)
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
    const d = directions[e.key]
    if (e.key === '+' || e.key === '=') return zoomAt(1.5)
    if (e.key === '-') return zoomAt(1 / 1.5)
    if (!d) return
    e.preventDefault()
    let best: Seat | null = null
    let bestScore = Infinity
    for (const s of seats) {
      const dx = s.position.x - selected.position.x
      const dz = s.position.z - selected.position.z
      const along = dx * d[0] + dz * d[1]
      const across = Math.abs(dx * d[1]) + Math.abs(dz * d[0])
      if (along < 0.2 || !matchesFilter(s, filter)) continue
      const score = along + across * 2.5
      if (score < bestScore) {
        best = s
        bestScore = score
      }
    }
    if (best) onSelect(best)
  }

  return (
    <div className="seat-map">
      <canvas
        ref={canvas}
        tabIndex={0}
        role="application"
        aria-roledescription="2D суудлын зураглал"
        aria-label="Суудлын зураглал. Сумтай товчоор зэргэлдээ суудал руу шилжинэ. Мөн доорх жагсаалтаас сектор, эгнээ, суудлаа сонгож болно."
        style={{ touchAction: camera.zoom > 1 ? 'none' : 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={release}
        onPointerLeave={release}
        onKeyDown={onKeyDown}
      />
      <span className="watermark">{status}</span>
      <div className="tool-stack">
        <button type="button" className="icon-button" aria-label="Зураглалыг томруулах" onClick={() => zoomAt(1.6)}><Icon name="plus" /></button>
        <button type="button" className="icon-button" aria-label="Зураглалыг жижигрүүлэх" onClick={() => zoomAt(1 / 1.6)}><Icon name="minus" /></button>
        <button type="button" className="icon-button" aria-label="Зураглалыг бүтнээр харах" onClick={() => setCamera({ zoom: 1, x: 0, y: 0 })}><Icon name="reset" /></button>
      </div>
    </div>
  )
}
