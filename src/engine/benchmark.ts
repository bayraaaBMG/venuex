import { generateSeats } from './generate'
import type { VenueModel } from './layouts'
import { arena } from './templates/arena'

/** Яг `count` суудалтай туршилтын арена. Зөвхөн хурд хэмжихэд: хэрэглэгчид харагдахгүй. */
export function benchmarkModel(count: number): VenueModel {
  const size = Math.sqrt(count / 3500)
  const rows = Math.max(3, Math.round(11 * Math.sqrt(size)))
  for (let scale = Math.max(0.8, size); ; scale *= 1.15) {
    const layout = arena({
      id: 'arena', name: 'Benchmark', width: 15, length: 28, rx: 12.5 * scale, rz: 18.5 * scale,
      game: { name: 'Benchmark', label: 'Талбай', look: 'basketball' }, sectors: 12, lowerRows: rows, upperRows: Math.max(2, Math.round(rows * 0.7)),
    })
    const seats = generateSeats(layout)
    if (seats.length < count) continue
    const kept = seats.slice(0, count)
    return { layout, seats: kept, byCode: new Map(kept.map((s) => [s.code, s])) }
  }
}
