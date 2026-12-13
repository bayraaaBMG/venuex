import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { toSubmission } from '../../pipeline/cli'
import { parseCsv, toCsv } from '../../pipeline/csv'
import { findDuplicates, metres, similarity } from '../../pipeline/dedupe'
import { cleanName, fold, isGeneric, normalize } from '../../pipeline/normalize'
import { build, changes, strongest } from '../../pipeline/publish'
import type { Venue } from '../../src/domain/types'

const at = (name: string, tags: Record<string, string> = {}) =>
  normalize('way/1', { lat: 47.9, lng: 106.9, region: 'Улаанбаатар', district: 'Сүхбаатар', tags: { name, ...tags } } as Parameters<typeof normalize>[1])
const typesOf = (r: ReturnType<typeof normalize>) => (r.ok ? r.candidate.types : r.reason)

describe('normalize', () => {
  it('нэрийг цэвэрлэж, ө/о ү/у ялгалгүй харьцуулна', () => {
    expect(cleanName('  "Өргөө"  кино ᠮᠣᠩᠭᠣᠯ ')).toBe('Өргөө кино')
    expect(fold('ӨРГӨӨ-Үзвэр')).toBe(fold('оргоо узвэр'))
  })
  it('нэрнээс төрлийг таньж, газар биш объектыг хасна', () => {
    expect(typesOf(at('Драмын театр', { amenity: 'theatre' }))).toContain('theatre')
    expect(typesOf(at('Байгалийн түүхийн музей', { tourism: 'museum' }))).toContain('museum')
    expect(at('Спорт дэлгүүр', { shop: 'sports' }).ok).toBe(false)
    expect(at('Театрын зогсоол', { amenity: 'parking' }).ok).toBe(false)
    expect(at('Караоке', { amenity: 'karaoke_box' }).ok).toBe(false)
  })
  it('ерөнхий нэрийг онцгой нэрээс ялгана', () => {
    expect(isGeneric('Соёлын төв')).toBe(true)
    expect(isGeneric('Буянт Ухаа спорт ордон')).toBe(false)
  })
})

describe('давхардал', () => {
  const place = (key: string, name: string, lat: number, types = ['museum']) => ({ key, name, lat, lng: 106.9, types }) as Parameters<typeof findDuplicates>[0][number]
  it('зай, төстэй байдлыг зөв бодно', () => {
    expect(metres({ lat: 47, lng: 106 }, { lat: 48, lng: 106 })).toBeGreaterThan(111_000)
    expect(similarity('Чингис хаан музей', 'чингис  ХААН музей')).toBe(1)
    expect(similarity('Чингис хаан музей', 'Боулинг төв')).toBeLessThan(0.4)
  })
  it('ижил нэр, төрөл, ойр зайтайг л автоматаар нэгтгэж, бусдыг хүнд үлдээнэ', () => {
    const r = findDuplicates([place('a', 'Чойжин лам музей', 47.9), place('b', 'Чойжин лам музей', 47.901), place('c', 'Чойжин лам сүм музей', 47.9015), place('d', 'Чойжин лам музей', 48.5)])
    expect(r.merge.map((p) => [p.a, p.b])).toEqual([['a', 'b']])
    expect(r.review.length).toBeGreaterThan(0)
    expect([...r.merge, ...r.review].some((p) => p.a === 'd' || p.b === 'd')).toBe(false)
  })
  it('ижил нэртэй ч өөр төрлийг нэгтгэхгүй', () => {
    expect(findDuplicates([place('a', 'Тэнгис', 47.9, ['cinema']), place('b', 'Тэнгис', 47.9, ['pool'])]).merge).toEqual([])
  })
})

describe('CSV', () => {
  it('таслал, хашилт, мөр шилжилттэй утгыг хоёр тал руу алдагдуулахгүй', () => {
    const rows = [{ name: 'А, "Б"', note: 'нэг\nхоёр' }]
    expect(parseCsv(toCsv(rows, ['name', 'note']))).toEqual(rows)
  })
  it('хүснэгтийн программд томьёо болж ажиллах утгыг саармагжуулна', () => {
    expect(toCsv([{ name: '=HYPERLINK("http://x")' }], ['name'])).not.toMatch(/(^|\n|,)"?=/)
  })
})

describe('импортын санал', () => {
  const row = { name: 'Жишээ театр', types: 'theatre', region: 'Дархан-Уул', soum: 'Дархан', lat: '49.48', lng: '105.95', capacity: '300', status: 'VERIFIED' }
  it('оруулагч VERIFIED гэж бичсэн ч UNVERIFIED болно', () => {
    const s = JSON.stringify(toSubmission(row, 2))
    expect(s).toContain('UNVERIFIED')
    expect(s).not.toContain('"VERIFIED"')
  })
  it.each([
    ['үл мэдэгдэх төрөл', { types: 'casino' }],
    ['координатын нэг нь дутуу', { lng: '' }],
    ['Монголоос гадуурх координат', { lat: '10' }],
    ['тоо биш багтаамж', { capacity: 'олон' }],
    ['нэргүй', { name: '' }],
  ])('%s бол татгалзана', (_, bad) => expect(() => toSubmission({ ...row, ...bad }, 7)).toThrow(/7-р мөр/))
  it('загвар CSV импортод тэнцэнэ', () => {
    for (const [i, r] of parseCsv(readFileSync('docs/templates/venues.csv', 'utf8')).entries()) expect(() => toSubmission(r, i + 2)).not.toThrow()
  })
})

describe('нийтлэл', () => {
  const b = build()
  const published = JSON.parse(readFileSync('src/data/venues.json', 'utf8')) as { venues: Venue[]; redirects: Record<string, string> }
  it('алдаагүй, нийтлэгдсэн файлтай яг ижил үр дүн өгнө', () => {
    expect(b.errors).toEqual([])
    expect(changes(new Map(published.venues.map((v) => [v.id, v])), b.venues, '2026-01-01')).toEqual([])
  })
  it('давхардал байж болзошгүй хосыг автоматаар нэгтгэхгүй, шийдвэрийн дараалалд үлдээнэ', () => {
    const queue = JSON.parse(readFileSync('data/review/queue.json', 'utf8')) as { duplicates: { a: string; b: string }[] }
    expect(queue.duplicates).toEqual(b.duplicates)
    const merged = new Set(b.merged.map((m) => JSON.stringify(m)))
    for (const p of b.duplicates) for (const m of merged) expect(m.includes(`"${p.a}"`) && m.includes(`"${p.b}"`)).toBe(false)
  })
  it('нэгтгэгдсэн id бүр амьд бичлэг рүү заана', () => {
    const ids = new Set(published.venues.map((v) => v.id))
    expect(Object.keys(published.redirects).length).toBeGreaterThan(0)
    for (const [old, next] of Object.entries(published.redirects)) {
      expect(ids.has(old), old).toBe(false)
      expect(ids.has(next), next).toBe(true)
    }
  })
  it('зөрчилд илүү баталгаатай эх сурвалж давна', () => {
    const osm = { value: 100, source: 'osm', status: 'SOURCED', checkedAt: '2026-12-01' } as const
    const site = { value: 120, source: 'official-site', status: 'OFFICIAL', checkedAt: '2026-01-01' } as const
    expect(strongest<number>(osm as never, site as never)?.value).toBe(120)
    expect(strongest<number>(site as never, osm as never)?.value).toBe(120)
  })
  it('өөрчлөлтийн түүх: нэмсэн, зассан, хассаныг ялгаж, зөвхөн шалгасан огноо өөрчлөгдсөнийг тооцохгүй', () => {
    const [x, y] = published.venues
    const before = new Map([[x.id, x], ['gone', { ...y, id: 'gone' }]])
    const touched = { ...x, listing: { ...x.listing, checkedAt: '2030-01-01' } }
    expect(changes(before, [touched, y], 'D')).toEqual([{ date: 'D', id: y.id, change: 'created' }, { date: 'D', id: 'gone', change: 'removed' }])
    expect(changes(new Map([[x.id, x]]), [{ ...x, name: 'Өөр' }], 'D')).toEqual([{ date: 'D', id: x.id, change: 'updated', fields: ['name'] }])
  })
})

describe('албан ёсны засаг захиргааны нэгж', () => {
  const admin = JSON.parse(readFileSync('src/data/admin.json', 'utf8')) as { name: string; soums: string[] }[]
  const aimags = admin.filter((u) => u.name !== 'Улаанбаатар')
  it('21 аймаг, 330 сум, 9 дүүрэг (ҮСХ, 2025)', () => {
    expect(aimags).toHaveLength(21)
    expect(aimags.flatMap((a) => a.soums)).toHaveLength(330)
    expect(admin.find((u) => u.name === 'Улаанбаатар')!.soums).toHaveLength(9)
    for (const a of aimags) expect(new Set(a.soums).size, a.name).toBe(a.soums.length)
  })
})
