import { describe, expect, it } from 'vitest'
import { legacy } from '../../data/curation.mjs'
import { districts, filterVenues, getVenue, regions, sources, venues } from '../../src/data/venues'
import { collections, dataSource, provenance, ticketProvider, venue } from '../../src/domain/schema'
import { isLayoutId } from '../../src/engine/layouts'
import { bookingLinks, ticketProviders } from '../../src/integrations/tickets/registry'

describe('газрын өгөгдөл', () => {
  it('бүх бичлэг schema-д нийцэж, эх сурвалж нь бүртгэлтэй', () => {
    for (const v of venues) {
      expect(venue.safeParse(v).error, v.id).toBeUndefined()
      expect(v.layoutId === null || isLayoutId(v.layoutId), v.id).toBe(true)
      for (const value of Object.values(v)) {
        if (value && typeof value === 'object' && 'source' in value) expect(sources).toHaveProperty(value.source)
      }
    }
  })
  it('ID давтагдашгүй', () => {
    expect(new Set(venues.map((v) => v.id)).size).toBe(venues.length)
  })
  it('MVP 0.1-ийн 36 газар бүгд хуучин ID-тайгаа үлдсэн', () => {
    expect(legacy).toHaveLength(36)
    legacy.forEach(([id], i) => expect(getVenue(id!)?.legacyId).toBe(i))
  })
  it('21 аймаг, нийслэл бүгд газартай; 9 дүүрэг бүрэн', () => {
    expect(regions).toHaveLength(22)
    expect(districts).toHaveLength(9)
    for (const r of regions) expect(venues.some((v) => v.region === r), r).toBe(true)
  })
  it('байгууллага батлаагүй мэдээллийг VERIFIED гэж тэмдэглээгүй', () => {
    expect(JSON.stringify(venues)).not.toContain('"VERIFIED"')
  })
  it('эх сурвалжууд schema-д нийцнэ', () => {
    for (const [id, s] of Object.entries(sources)) expect(dataSource.safeParse({ id, ...s }).error).toBeUndefined()
  })
})

describe('хайлт, шүүлт', () => {
  const ids = (q: string) => filterVenues({ q }).map((v) => v.id)
  it('том жижиг үсэг, ө/о, ү/у ялгахгүй', () => {
    expect(ids('ЧИНГИС ХААН')).toContain('chinggis-khaan-muzei')
    expect(ids('хошоо цайдам')).toContain('khushuu-tsaidam')
  })
  it('үгийн дараалал хамаарахгүй, байршлаар бас хайна', () => {
    expect(ids('театр ховд').length).toBeGreaterThan(0)
    expect(ids('театр ховд')).toEqual(ids('ховд театр'))
  })
  it('шүүлтүүрүүд хавсарна', () => {
    const list = filterVenues({ category: 'museum', region: 'Улаанбаатар', district: 'Сүхбаатар' })
    expect(list.length).toBeGreaterThan(0)
    expect(list.every((v) => v.category === 'museum' && v.district === 'Сүхбаатар')).toBe(true)
  })
  it('олдохгүй бол хоосон', () => expect(ids('zzzz')).toEqual([]))
})

describe('schema', () => {
  it('22 entity бүгд тодорхойлогдсон', () => expect(Object.keys(collections)).toHaveLength(22))
  it('нягталсан баримт огноогүй байж болохгүй', () => {
    expect(provenance.safeParse({ source: 'osm', status: 'SOURCED', checkedAt: null }).success).toBe(false)
    expect(provenance.safeParse({ source: 'osm', status: 'UNVERIFIED', checkedAt: null }).success).toBe(true)
  })
})

describe('тасалбарын adapter', () => {
  it('гэрээгүй тул бүгд redirect горимтой', () => {
    for (const p of ticketProviders) {
      expect(p.mode).toBe('redirect')
      expect(ticketProvider.safeParse(p).error).toBeUndefined()
    }
  })
  it('live горим гэрээний лавлагаагүй бол хүчингүй', () => {
    const live = { id: 'x', name: 'X', homeUrl: 'https://x.mn', mode: 'live' }
    expect(ticketProvider.safeParse(live).success).toBe(false)
    expect(ticketProvider.safeParse({ ...live, agreementRef: 'A-1' }).success).toBe(true)
  })
  it('байгууллагын өөрийн суваг эхэнд, бусдад зөвхөн нийтлэг суваг', () => {
    const providers = (id: string) => bookingLinks(getVenue(id)!).map((b) => b.provider.id)
    expect(providers('aic-steppe-arena')).toEqual(['steppe-arena', 'ticket-mn'])
    expect(providers('asa-arena')).toEqual(['ticket-mn'])
  })
})
