import { describe, expect, it } from 'vitest'
import { eventConfiguration, seat as seatSchema } from '../../src/domain/schema'
import { generateSeats } from '../../src/engine/generate'
import { forward, segmentHitsBox, segmentHitsSphere, yawTowards } from '../../src/engine/geometry'
import { defaultSeat, getVenueModel, isLayoutId, layoutIds, openSeats } from '../../src/engine/layouts'
import type { EventConfiguration, Seat, VenueLayout } from '../../src/engine/types'
import { validateLayout } from '../../src/engine/validate'
import { seatMetrics, seatVisibility } from '../../src/engine/view'

/** Нүдний түвшинд байрлах 4 м өргөн нарийн дэлгэц: гараар тооцоолж шалгахад хялбар. */
const screen: EventConfiguration = {
  id: 'test', name: 'Тест', focusLabel: 'Дэлгэц', closedSections: [],
  focus: { type: 'plane', center: { x: 0, y: 1.2, z: 0 }, width: 4, height: 0.1, depth: 0.1, look: 'screen' },
}
const seatAt = (x: number, z: number, y = 0): Seat => ({
  id: `t/T-${x}-${z}`, code: `T-${x}-${z}`, sector: 'T', section: 'T', row: 1, number: 1, category: 'standard', accessible: false, companion: false,
  position: { x, y, z }, yaw: 0, eye: { x, y: y + 1.2, z },
})

describe('геометр', () => {
  it('yaw 0 нь тайз руу (−z), эерэг нь +x руу харна', () => {
    expect(forward(0).z).toBeCloseTo(-1)
    expect(forward(Math.PI / 2).x).toBeCloseTo(1)
    expect(yawTowards({ x: 0, z: 5 }, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 4)
  })
  it('хэрчим ба бөмбөрцөг', () => {
    const a = { x: 0, y: 0, z: 10 }
    const b = { x: 0, y: 0, z: 0 }
    expect(segmentHitsSphere(a, b, 0, 0.05, 5, 0.1)).toBe(true)
    expect(segmentHitsSphere(a, b, 0, 0.2, 5, 0.1)).toBe(false)
    expect(segmentHitsSphere(a, b, 0, 0, 12, 0.1)).toBe(false)
  })
  it('эргүүлсэн хайрцаг', () => {
    const wall = { kind: 'pillar' as const, label: 'хана', center: { x: 0, y: 0, z: 5 }, size: { x: 4, y: 2, z: 0.2 } }
    const a = { x: 1.5, y: 0, z: 10 }
    const b = { x: 1.5, y: 0, z: 0 }
    expect(segmentHitsBox(a, b, wall)).toBe(true)
    expect(segmentHitsBox(a, b, { ...wall, yaw: Math.PI / 2 })).toBe(false)
  })
})

describe('суудлын үзүүлэлт', () => {
  it('зай, хажуу ба босоо өнцөг', () => {
    const m = seatMetrics(seatAt(10, 10), screen)
    expect(m.distance).toBeCloseTo(Math.SQRT2 * 10)
    expect(m.horizontalAngle).toBeCloseTo(45)
    expect(m.verticalAngle).toBeCloseTo(0)
    expect(seatMetrics(seatAt(0, 10, 10), screen).verticalAngle).toBeCloseTo(-45)
    expect(seatMetrics(seatAt(0, 2), screen).angularWidth).toBeCloseTo(90)
  })
  it('эргүүлсэн тайзны өнцгийг тайзны өөрийнх нь чиглэлээс тооцно', () => {
    const config = getVenueModel('exhibition').layout.configurations.find((c) => c.id === 'side-stage')!
    expect(seatMetrics(seatAt(0, 7.5), config).horizontalAngle).toBeCloseTo(0)
  })
  it('бүх талаас харах талбайд хажуу өнцөг байхгүй', () => {
    const { layout, seats } = getVenueModel('arena')
    expect(seatMetrics(seats[0], layout.configurations[0]).horizontalAngle).toBeNull()
  })
})

describe('халхлалт', () => {
  const viewer = seatAt(0, 10)
  it('хоосон танхимд бүрэн харагдана', () => {
    const clear = { visible: 100, blockedByStructure: 0, blockedByPeople: 0, obstacles: [] }
    expect(seatVisibility(viewer, [viewer], screen, [])).toEqual(clear)
  })
  it('яг урд, ижил түвшинд суусан хүн хэсэгчлэн халхална', () => {
    const v = seatVisibility(viewer, [viewer, seatAt(0, 9)], screen, [])
    expect(v.blockedByPeople).toBeGreaterThan(0)
    expect(v.visible).toBeLessThan(100)
  })
  it('өндөр эгнээнээс урдах хүн халхлахгүй', () => {
    const high = seatAt(0, 10, 2)
    expect(seatVisibility(high, [high, seatAt(0, 9, 1.2)], screen, []).visible).toBe(100)
  })
  it('хаалттай сектор, ард суугч нөлөөлөхгүй', () => {
    const closed = { ...screen, closedSections: ['T'] }
    expect(seatVisibility(viewer, [viewer, seatAt(0, 9)], closed, []).visible).toBe(100)
    expect(seatVisibility(viewer, [viewer, seatAt(0, 11)], screen, []).visible).toBe(100)
  })
  it('багана халхалж, нэрээ мэдээлнэ', () => {
    const pillar = { kind: 'pillar' as const, label: 'Багана', center: { x: 0, y: 2, z: 5 }, size: { x: 1, y: 4, z: 1 } }
    const v = seatVisibility(viewer, [viewer], screen, [pillar])
    expect(v.blockedByStructure).toBeGreaterThan(20)
    expect(v.obstacles).toEqual(['Багана'])
  })
})

describe.each(layoutIds)('загвар: %s', (id) => {
  const model = getVenueModel(id)
  it('өгөгдөл зөрчилгүй, DEMO төлөвтэй', () => {
    expect(validateLayout(model.layout, model.seats)).toEqual([])
    expect(model.layout.status).toBe('DEMO')
  })
  it('schema-д нийцнэ', () => {
    for (const s of model.seats) expect(seatSchema.safeParse(s).error).toBeUndefined()
    for (const c of model.layout.configurations) {
      expect(eventConfiguration.safeParse({ ...c, layoutId: id }).error).toBeUndefined()
    }
  })
  it('тохиргоо бүрд анхдагч суудал нээлттэй, хүртээмжтэй суудал бий', () => {
    for (const c of model.layout.configurations) {
      expect(c.closedSections).not.toContain(defaultSeat(model, c).section)
      expect(openSeats(model, c).some((s) => s.accessible)).toBe(true)
    }
  })
  it('халхлалтын хувь нийлбэрээрээ 100, тооцоо нэг суудалд 100 мс-ээс хурдан', () => {
    const c = model.layout.configurations[0]
    const open = openSeats(model, c)
    const picked = Array.from({ length: 20 }, (_, i) => open[Math.floor((i / 20) * open.length)])
    const times: number[] = []
    for (const s of picked) {
      const start = performance.now()
      const v = seatVisibility(s, model.seats, c, model.layout.structures)
      times.push(performance.now() - start)
      expect(Math.abs(v.visible + v.blockedByPeople + v.blockedByStructure - 100)).toBeLessThanOrEqual(1)
    }
    // Медиан: машин түр завгүй болоход тест санамсаргүй унахгүй.
    expect(times.sort((a, b) => a - b)[times.length / 2]).toBeLessThan(100)
  })
})

describe('загварын шалгалт', () => {
  const { layout: base } = getVenueModel('cinema')
  const check = (change: Partial<VenueLayout>) => {
    const layout = { ...base, ...change }
    return validateLayout(layout, generateSeats(layout))
  }
  const evidence = { sourceUrl: 'https://example.mn', checkedAt: '2026-01-01' }
  it('нотолгоогүй APPROXIMATE/VERIFIED-ийг хориглоно', () => {
    expect(check({ status: 'APPROXIMATE' })).toHaveLength(1)
    expect(check({ status: 'VERIFIED', evidence })).toHaveLength(1)
    expect(check({ status: 'VERIFIED', evidence: { ...evidence, verifiedBy: 'surveyor' } })).toEqual([])
  })
  it('давхардсан болон байхгүй секторыг илрүүлнэ', () => {
    expect(check({ sections: [...base.sections, base.sections[0]] })).not.toEqual([])
    expect(check({ configurations: [{ ...base.configurations[0], closedSections: ['ZZ'] }] })).toEqual([
      'screen: «ZZ» сектор байхгүй',
    ])
  })
  it('танихгүй layout ID-г зөвшөөрөхгүй', () => {
    expect(isLayoutId('theatre')).toBe(true)
    expect(isLayoutId('toString')).toBe(false)
    expect(isLayoutId(undefined)).toBe(false)
  })
})
