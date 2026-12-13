import { describe, expect, it } from 'vitest'
import { benchmarkModel } from '../../src/engine/benchmark'
import { getVenueModel, layoutIds, loadVenueModel, openSeats, pilotLayouts } from '../../src/engine/layouts'
import { recommendSeats, runs } from '../../src/engine/recommend'
import type { LayoutId } from '../../src/engine/types'
import { nearestExit, seatVisibility } from '../../src/engine/view'
import { venues } from '../../src/data/venues'

const recommend = (id: LayoutId, preferences: Parameters<typeof recommendSeats>[2]['preferences'], group = 1, config = 0) => {
  const model = getVenueModel(id)
  return recommendSeats(model, model.layout.configurations[config], { preferences, group })
}

describe('суудлын зөвлөмж', () => {
  it('бүх загвар, бүх тохиргоонд нээлттэй секторын, давхардаагүй суудал санал болгоно', () => {
    for (const id of layoutIds) {
      const model = getVenueModel(id)
      for (const config of model.layout.configurations) {
        const list = recommendSeats(model, config, { preferences: ['centre'] })
        expect(list.length, `${id}/${config.id}`).toBeGreaterThan(0)
        const open = new Set(openSeats(model, config))
        for (const r of list) {
          expect(open.has(r.seat)).toBe(true)
          expect(r.score).toBeGreaterThanOrEqual(0)
          expect(r.score).toBeLessThanOrEqual(100)
        }
        expect(new Set(list.map((r) => r.seat.code)).size).toBe(list.length)
      }
    }
  }, 30_000)
  it('шалгуур бүр үр дүнг зохих зүгт өөрчилнө', () => {
    expect(recommend('theatre', ['near'])[0].distance).toBeLessThan(recommend('theatre', ['economy'])[0].distance)
    expect(recommend('theatre', ['centre'])[0].horizontalAngle).toBeLessThan(6)
    expect(recommend('arena', ['exit'])[0].exit!).toBeLessThan(recommend('arena', ['near'])[0].exit!)
    expect(recommend('arena', ['economy']).every((r) => r.seat.category === 'economy')).toBe(true)
    expect(recommend('arena', ['accessible']).every((r) => r.seat.accessible)).toBe(true)
  })
  it('бүлэг бүгд нэг эгнээнд, гарцаар таслагдалгүй зэрэгцэнэ', () => {
    for (const size of [2, 4, 6]) {
      for (const { group } of recommend('cinema', ['family'], size)) {
        expect(group).toHaveLength(size)
        expect(new Set(group.map((s) => `${s.section}/${s.row}`)).size).toBe(1)
        const gaps = group.slice(1).map((s, i) => Math.hypot(s.position.x - group[i].position.x, s.position.z - group[i].position.z))
        expect(Math.max(...gaps)).toBeLessThan(Math.min(...gaps) * 1.4)
      }
    }
  })
  it('хүртээмжтэй байр хамтрагчтайгаа зэрэгцэнэ', () => {
    for (const { group } of recommend('arena', ['accessible'], 2)) expect(group.some((s) => s.accessible)).toBe(true)
  })
  it('хэт том бүлэгт хоосон буцаана, алдаа гаргахгүй', () => expect(recommend('banquet', [], 60)).toEqual([]))
  it('кино танхимын гарцын хоёр талын суудлыг зэрэгцээ гэж үзэхгүй', () => {
    const row = getVenueModel('cinema').seats.filter((s) => s.section === getVenueModel('cinema').seats[0].section && s.row === 1)
    expect(runs(row).map((r) => r.length)).toEqual([4, 12, 4])
  })
  it('тайлбар нь үнэ, сул суудлын талаар юу ч амлахгүй', () => {
    expect(JSON.stringify(recommend('theatre', ['economy']).map((r) => r.reasons))).not.toMatch(/үнэ|₮|хямд|сул/)
  })
})

describe('ойрын гарц, том танхим', () => {
  it('гарц олж, гарцгүй бол null', () => {
    const { seats, layout } = getVenueModel('theatre')
    const best = nearestExit(seats[0], layout.doorways)!
    for (const d of layout.doorways) expect(Math.hypot(seats[0].position.x - d.position.x, seats[0].position.y - d.position.y, seats[0].position.z - d.position.z)).toBeGreaterThanOrEqual(best.distance - 1e-9)
    expect(nearestExit(seats[0], [])).toBeNull()
  })
  it('хэсэгчлэн үүсгэсэн загвар синхрон хувилбартай ижил', async () => {
    const loaded = await loadVenueModel('esports')
    expect(loaded).toBe(getVenueModel('esports'))
    expect(new Set(loaded.seats.map((s) => s.id)).size).toBe(loaded.seats.length)
  })
  it.each([100, 5000, 20_000])('%i суудалтай benchmark загвар яг тоогоороо, давтагдашгүй', (n) => {
    const m = benchmarkModel(n)
    expect(m.seats).toHaveLength(n)
    expect(m.byCode.size).toBe(n)
    const start = performance.now()
    seatVisibility(m.seats[Math.floor(n / 2)], m.seats, m.layout.configurations[0], [])
    expect(performance.now() - start).toBeLessThan(500)
  })
})

describe('туршилтын гурван газар', () => {
  const venueOf: Record<string, string> = { 'ug-arena': 'ug-arena', 'tuv-tsengeldekh': 'tuv-tsengeldekh' }
  it('бүгд DEMO, нотолгоогүй, бүртгэлийн газартайгаа холбогдсон', () => {
    for (const id of pilotLayouts) {
      const { layout } = getVenueModel(id)
      expect(layout.status).toBe('DEMO')
      expect(layout.evidence).toBeUndefined()
      expect(venues.some((v) => v.layoutId === id), id).toBe(true)
    }
    for (const [layout, venue] of Object.entries(venueOf)) expect(venues.find((v) => v.id === venue)?.layoutId).toBe(layout)
  })
  it('UG Arena: сагс, төгсгөл/төв/хажуугийн тайз, бокс, хоёр давхар', () => {
    const { layout } = getVenueModel('ug-arena')
    expect(layout.configurations.map((c) => c.id)).toEqual(expect.arrayContaining(['game', 'end-stage', 'centre-stage', 'side-stage', 'boxing']))
    expect(new Set(layout.sections.map((s) => s.tier))).toEqual(new Set(['floor', 'lower', 'upper']))
  })
  it('Төв цэнгэлдэх: зууван аяга, хөлбөмбөг, концерт, наадам', () => {
    const { layout } = getVenueModel('tuv-tsengeldekh')
    expect(layout.configurations.length).toBeGreaterThanOrEqual(3)
    expect(layout.sections.filter((s) => s.shape.type === 'arc' && s.shape.rx !== s.shape.rz).length).toBeGreaterThan(20)
  })
})
