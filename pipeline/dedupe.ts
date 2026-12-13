/** 4-р шат — Deduplicate: ойр байрлалтай, төстэй нэртэй хосыг олно. Эргэлзээтэйг автоматаар нэгтгэхгүй, хүнд үлдээнэ. */
import { fold } from './normalize.ts'

export interface Place {
  key: string
  name: string
  nameEn?: string
  aliases?: string[]
  types: readonly string[]
  lat?: number
  lng?: number
}
export interface Pair { a: string; b: string; distance: number; similarity: number; reason: string }

export function metres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad)
  return Math.hypot(x, (b.lat - a.lat) * rad) * 6_371_000
}

/** Хоёр үсгийн хослолоор бодсон Dice төстэй байдал, 0–1. */
export function similarity(a: string, b: string): number {
  const x = fold(a).replace(/ /g, '')
  const y = fold(b).replace(/ /g, '')
  if (x === y) return x ? 1 : 0
  if (x.length < 2 || y.length < 2) return 0
  const left = new Map<string, number>()
  for (let i = 1; i < x.length; i++) left.set(x.slice(i - 1, i + 1), (left.get(x.slice(i - 1, i + 1)) ?? 0) + 1)
  let hits = 0
  for (let i = 1; i < y.length; i++) {
    const n = left.get(y.slice(i - 1, i + 1)) ?? 0
    if (n) { hits++; left.set(y.slice(i - 1, i + 1), n - 1) }
  }
  return (2 * hits) / (x.length + y.length - 2)
}

const names = (p: Place) => [p.name, p.nameEn, ...(p.aliases ?? [])].filter((s): s is string => !!s)
const best = (a: Place, b: Place) => Math.max(...names(a).flatMap((x) => names(b).map((y) => similarity(x, y))))

/** merge: ижил нэр, ≤250 м, нийтлэг төрөл. review: хүн шийднэ. */
export function findDuplicates(places: Place[]): { merge: Pair[]; review: Pair[] } {
  const merge: Pair[] = []
  const review: Pair[] = []
  const located = places.filter((p): p is Place & { lat: number; lng: number } => p.lat !== undefined && p.lng !== undefined)
  for (let i = 0; i < located.length; i++) {
    for (let j = i + 1; j < located.length; j++) {
      const [a, b] = [located[i], located[j]]
      if (Math.abs(a.lat - b.lat) > 0.01) continue
      const distance = Math.round(metres(a, b))
      if (distance > 800) continue
      const s = +best(a, b).toFixed(2)
      const shared = a.types.some((t) => b.types.includes(t))
      const pair = { a: a.key, b: b.key, distance, similarity: s }
      if (s === 1 && shared && distance <= 250) merge.push({ ...pair, reason: 'ижил нэр, төрөл, 250 м дотор' })
      else if (s >= 0.6 && shared && (s === 1 || distance <= 300)) review.push({ ...pair, reason: 'төстэй нэр' })
      else if (shared && distance <= 60) review.push({ ...pair, reason: 'нэг барилгад ижил төрөл' })
    }
  }
  return { merge, review }
}
