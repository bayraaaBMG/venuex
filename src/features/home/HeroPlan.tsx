import { useState, type MouseEvent } from 'react'
import { Link } from 'react-router'
import { Icon } from '../../components/Icon'
import { getVenueModel } from '../../engine/layouts'
import type { Seat } from '../../engine/types'
import { seatMetrics } from '../../engine/view'

const SCALE = 20
const px = (n: number) => +(n * SCALE).toFixed(1)
const { seats: allSeats, byCode, layout } = getVenueModel('theatre')
const config = layout.configurations[0]
// Тагт, ложа нь партерын дээр давхцдаг тул дээрээс харсан зурагт оруулахгүй.
const seats = allSeats.filter((s) => ['A', 'B', 'C', 'D'].includes(s.section))
/** Олон зуун <circle>-ийн оронд тэг урттай, дугуй үзүүртэй зураасуудаас бүрдсэн нэг path: DOM хөнгөн байна. */
const dots = (list: Seat[]) => list.map((s) => `M${px(s.position.x)} ${px(s.position.z)}h0`).join('')
const vipDots = dots(seats.filter((s) => s.category === 'vip'))
const otherDots = dots(seats.filter((s) => s.category !== 'vip'))

/** Нүүр хуудасны амьд зураглал: суудал дээр дарахад зай, өнцөг нь тэр даруй өөрчлөгдөнө. */
export function HeroPlan() {
  const [seat, setSeat] = useState(() => byCode.get('B-6-5')!)
  const m = seatMetrics(seat, config)

  const pick = (e: MouseEvent<SVGSVGElement>) => {
    const matrix = e.currentTarget.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    let best = seat
    let bestDistance = 1.2 // м: үүнээс хол дарвал сонголт өөрчлөгдөхгүй
    for (const s of seats) {
      const d = Math.hypot(s.position.x - p.x / SCALE, s.position.z - p.y / SCALE)
      if (d < bestDistance) {
        best = s
        bestDistance = d
      }
    }
    setSeat(best)
  }

  const { x, z } = seat.position
  const half = config.focus.width / 2
  return (
    <div className="hero-plan">
      <svg
        viewBox="-262 -78 524 548"
        role="img"
        aria-label={`Жишээ театрын суудлын зураг. Сонгосон суудал: ${seat.row}-р эгнээ, ${seat.number}-р суудал.`}
        onClick={pick}
        onPointerMove={(e) => e.pointerType === 'mouse' && pick(e)}
      >
        <path d={`M${px(-half)} 0 L${px(x)} ${px(z)} L${px(half)} 0Z`} fill="#ff7a2f" opacity={0.24} />
        <rect x={px(-half)} y={-70} width={px(half * 2)} height={70} rx={6} fill="#1b3568" stroke="#6f86b8" />
        <text x={0} y={-28} textAnchor="middle" fill="#e6edfc" fontSize={21} fontWeight={600}>Тайз</text>
        <path d={otherDots} stroke="#7fa8f5" strokeWidth={8.6} strokeLinecap="round" />
        <path d={vipDots} stroke="#f2be4a" strokeWidth={8.6} strokeLinecap="round" />
        <circle cx={px(x)} cy={px(z)} r={10} fill="#ff7a2f" stroke="#fff" strokeWidth={3} />
      </svg>
      <div className="row between">
        <p className="hero-readout">
          <span><b>{seat.row}</b>-р эгнээ, <b>{seat.number}</b>-р суудал</span>
          <span>тайз хүртэл <b>{m.distance.toFixed(1)} м</b></span>
          <span>хажуу өнцөг <b>{Math.round(m.horizontalAngle ?? 0)}°</b></span>
        </p>
        <Link className="button" to={`/halls/theatre?seat=${seat.code}`}><Icon name="cube" />Эндээс 3D-ээр харах</Link>
      </div>
    </div>
  )
}
