import type { FocusSurface } from '../engine/types'

type Canvas = HTMLCanvasElement | OffscreenCanvas
type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/** Тайз, дэлгэц, талбайн гадаргууг зурж, жишээ загвар гэдгийг дээр нь бичнэ. */
export function drawFocusTexture(focus: FocusSurface, label: string): Canvas {
  const vertical = focus.type === 'plane' ? focus.height : focus.depth
  const scale = 1024 / Math.max(focus.width, vertical)
  const w = Math.round(focus.width * scale)
  const h = Math.round(vertical * scale)
  // Worker дотор document байхгүй.
  const canvas: Canvas = typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
  const c = canvas.getContext('2d') as Context
  const m = (metres: number) => metres * scale
  const line = (...points: [number, number][]) => {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.stroke()
  }
  const circle = (x: number, y: number, r: number) => {
    c.beginPath()
    c.arc(x, y, m(r), 0, Math.PI * 2)
    c.stroke()
  }

  if (focus.look === 'ring' || focus.look === 'mat') {
    const mat = focus.look === 'mat'
    c.fillStyle = mat ? '#3f7d4e' : '#17213b'
    c.fillRect(0, 0, w, h)
    const disc = (r: number, fill: string) => {
      c.beginPath()
      c.arc(w / 2, h / 2, m(r), 0, Math.PI * 2)
      c.fillStyle = fill
      c.fill()
    }
    const r = focus.width / 2
    if (mat) {
      disc(r * 0.9, '#d9b23c')
      disc(r * 0.82, '#2f6b8f')
    } else {
      disc(r, '#b3372f')
      disc(r * 0.94, '#c9a063')
      disc(r * 0.3, '#b3372f')
    }
    demoLabel(c, label, w, h, m(1.1))
    return canvas
  }
  if (focus.look === 'boxing') {
    c.fillStyle = '#dfe6f2'
    c.fillRect(0, 0, w, h)
    c.lineWidth = m(0.3)
    c.strokeStyle = '#2d62c4'
    c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth)
    c.fillStyle = '#c23b3b'
    c.fillRect(0, 0, m(0.9), m(0.9))
    c.fillRect(w - m(0.9), h - m(0.9), m(0.9), m(0.9))
    demoLabel(c, label, w, h, m(0.6), '#0b1a36')
    return canvas
  }
  if (focus.look === 'football' || focus.look === 'ice' || focus.look === 'basketball') {
    const ice = focus.look === 'ice'
    const grass = focus.look === 'football'
    c.fillStyle = grass ? '#3f8a4b' : ice ? '#e8f2fb' : '#c98d52'
    c.fillRect(0, 0, w, h)
    if (grass) {
      c.fillStyle = '#478f52'
      for (let y = 0; y < h; y += m(14)) c.fillRect(0, y, w, m(7))
    }
    c.lineWidth = Math.max(3, m(grass ? 0.25 : 0.08))
    c.strokeStyle = ice ? '#c23b3b' : '#ffffff'
    const inset = c.lineWidth
    c.strokeRect(inset, inset, w - inset * 2, h - inset * 2)
    line([0, h / 2], [w, h / 2])
    circle(w / 2, h / 2, grass ? 9.15 : ice ? 4.5 : 1.8)
    for (const end of [0, 1]) {
      const y = (metres: number) => (end ? h - m(metres) : m(metres))
      if (grass) {
        line([w / 2 - m(20), y(0)], [w / 2 - m(20), y(16.5)], [w / 2 + m(20), y(16.5)], [w / 2 + m(20), y(0)])
        line([w / 2 - m(9), y(0)], [w / 2 - m(9), y(5.5)], [w / 2 + m(9), y(5.5)], [w / 2 + m(9), y(0)])
      } else if (ice) {
        line([0, y(4)], [w, y(4)])
        circle(w / 4, y(10), 4.5)
        circle((w * 3) / 4, y(10), 4.5)
        c.strokeStyle = '#2d62c4'
        line([0, y(22.5)], [w, y(22.5)])
        c.strokeStyle = '#c23b3b'
      } else {
        line([w / 2 - m(2.45), y(0)], [w / 2 - m(2.45), y(5.8)], [w / 2 + m(2.45), y(5.8)], [w / 2 + m(2.45), y(0)])
        circle(w / 2, y(1.6), 6.75)
      }
    }
    return canvas
  }

  const gradient = c.createLinearGradient(0, 0, 0, h)
  if (focus.look === 'screen') {
    gradient.addColorStop(0, '#f2c9a0')
    gradient.addColorStop(0.55, '#e98a4e')
    gradient.addColorStop(1, '#1d3767')
  } else {
    gradient.addColorStop(0, '#203a75')
    gradient.addColorStop(1, '#3a63b5')
  }
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
  // 1 метрийн тор: хол, ойрын ялгааг мэдрүүлнэ.
  c.strokeStyle = 'rgba(255,255,255,0.16)'
  c.lineWidth = 2
  for (let x = w / 2; x < w; x += m(1)) {
    line([x, 0], [x, h])
    line([w - x, 0], [w - x, h])
  }
  for (let y = h; y > 0; y -= m(1)) line([0, y], [w, y])
  demoLabel(c, label, w, h, Math.min(w / 11, h / 3.5))
  return canvas
}

function demoLabel(c: Context, label: string, w: number, h: number, size: number, fill = '#ffffff') {
  c.fillStyle = fill
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `650 ${size}px 'Geologica Variable', system-ui, sans-serif`
  c.fillText(`${label} · DEMO`, w / 2, h / 2)
}
