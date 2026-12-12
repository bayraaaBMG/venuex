import type { FocusSurface, LayoutKind } from '../engine/types'

/** Тайз, дэлгэц, талбайн гадаргууг зурж, жишээ загвар гэдгийг дээр нь бичнэ. */
export function drawFocusTexture(kind: LayoutKind, focus: FocusSurface, label: string): HTMLCanvasElement {
  const vertical = focus.type === 'plane' ? focus.height : focus.depth
  const scale = 1024 / Math.max(focus.width, vertical)
  const w = Math.round(focus.width * scale)
  const h = Math.round(vertical * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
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

  if (focus.type === 'field' && focus.center.y === 0 && focus.width > 10) {
    const ice = focus.width === 30
    const grass = kind === 'stadium'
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
  if (kind === 'cinema') {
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
  c.fillStyle = '#ffffff'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const size = Math.min(w / 11, h / 3.5)
  c.font = `650 ${size}px 'Geologica Variable', system-ui, sans-serif`
  c.fillText(`${label} · DEMO`, w / 2, h / 2)
  return canvas
}
