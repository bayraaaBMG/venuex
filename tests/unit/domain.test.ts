import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import manifest from '../../src/data/media.json'
import { demoEvents, realEvents, realSessions } from '../../src/data/events'
import { getVenue } from '../../src/data/venues'
import { addDays, inPeriod, localDay, monthGrid, occurrences, periodRange, zoneOf, type EventSession } from '../../src/domain/calendar'
import { MediaError, checkGlb, checkPanorama } from '../../src/domain/media'
import { WorkflowError, canCreate, memoryStore, transition, type Actor, type ChangeRequest } from '../../src/domain/moderation'
import { changeRequest, event, eventSession, mediaManifest } from '../../src/domain/schema'
import { getVenueModel } from '../../src/engine/layouts'

describe('календарь', () => {
  it('баруун гурван аймаг UTC+7, бусад нь UTC+8', () => {
    expect(['Баян-Өлгий', 'Увс', 'Ховд', 'Улаанбаатар', undefined].map(zoneOf)).toEqual(['Asia/Hovd', 'Asia/Hovd', 'Asia/Hovd', 'Asia/Ulaanbaatar', 'Asia/Ulaanbaatar'])
    const at = new Date('2026-12-13T16:30:00Z')
    expect(localDay(at, 'Asia/Ulaanbaatar')).toBe('2026-12-14')
    expect(localDay(at, 'Asia/Hovd')).toBe('2026-12-13')
  })
  it('хугацааны мужууд: долоо хоног Ням гарагт дуусна', () => {
    const friday = '2026-12-11'
    expect(periodRange('today', friday)).toEqual([friday, friday])
    expect(periodRange('tomorrow', friday)).toEqual(['2026-12-12', '2026-12-12'])
    expect(periodRange('week', friday)).toEqual([friday, '2026-12-13'])
    expect(periodRange('weekend', friday)).toEqual(['2026-12-12', '2026-12-13'])
    expect(periodRange('weekend', '2026-12-13')).toEqual(['2026-12-13', '2026-12-13'])
    expect(periodRange('month', '2028-02-10')).toEqual(['2028-02-10', '2028-02-29'])
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('сарын тор бүтэн долоо хоногуудаас бүрдэнэ', () => {
    for (const m of ['2026-02', '2026-12', '2027-03']) expect(monthGrid(m).length % 7).toBe(0)
    expect(monthGrid('2027-02')).toHaveLength(28)
  })
  it('олон өдрийн арга хэмжээ явагдаж байх бүх өдөрт харагдаж, дууссаны дараа алга болно', () => {
    const list = occurrences(realEvents, realSessions)
    expect(list[0]).toMatchObject({ from: '2027-07-11', to: '2027-07-13' })
    expect(inPeriod(list, 'today', new Date('2027-07-13T10:00:00+08:00'))).toHaveLength(1)
    expect(inPeriod(list, 'all', new Date('2027-07-14T00:00:00+08:00'))).toHaveLength(0)
  })
  it('цагийн бүс тус бүрийн «өнөөдөр»-ийг хэрэглэнэ', () => {
    const session = { ...realSessions[0], region: 'Ховд', timeZone: 'Asia/Hovd', startsAt: '2027-01-10T23:30:00+07:00', endsAt: '2027-01-10T23:50:00+07:00' } as EventSession
    const now = new Date('2027-01-10T23:40:00+07:00') // Улаанбаатарт аль хэдийн 11-ний 00:40
    expect(inPeriod(occurrences(realEvents, [session]), 'today', now)).toHaveLength(1)
  })
})

describe('арга хэмжээний өгөгдөл', () => {
  const full = { createdAt: '2026-12-13T00:00:00Z', updatedAt: '2026-12-13T00:00:00Z' }
  it('бодит бичлэг эх сурвалжтай, газар нь бүртгэлд бий', () => {
    for (const e of realEvents) {
      expect(e.kind).toBe('real')
      expect(e.source.checkedAt).toBeTruthy()
      expect(event.safeParse({ ...e, status: 'published', ...full }).error).toBeUndefined()
    }
    for (const s of realSessions) expect(getVenue(s.venueId)).toBeTruthy()
  })
  it('DEMO бичлэг бодит газар, тасалбарын холбоос, үнэгүй, зөвхөн загвар танхимд', () => {
    const { events, sessions } = demoEvents(new Date('2026-12-13T00:00:00Z'))
    expect(events.every((e) => e.kind === 'demo')).toBe(true)
    for (const s of sessions) {
      expect([s.venueId, s.bookingUrl, s.priceFrom]).toEqual([undefined, undefined, undefined])
      expect(getVenueModel(s.layoutId!).layout.configurations.some((c) => c.id === s.configurationId), s.id).toBe(true)
    }
    expect(sessions.map((s) => s.status)).toEqual(expect.arrayContaining(['postponed', 'cancelled']))
  })
  it('дуусах цаг эхлэхээс өмнө байж болохгүй', () => {
    const [s] = realSessions
    const ok = { ...s, placeName: undefined, ...full }
    expect(eventSession.safeParse(ok).error).toBeUndefined()
    expect(eventSession.safeParse({ ...ok, endsAt: '2027-07-01T00:00:00+08:00' }).success).toBe(false)
  })
})

describe('хүсэлтийн урсгал', () => {
  const author: Actor = { id: 'u1', role: 'venue_staff', organizationIds: ['org-a'] }
  const admin: Actor = { id: 'boss', role: 'admin', organizationIds: [] }
  const at = '2026-12-13T00:00:00Z'
  const draft: ChangeRequest = { id: 'r1', kind: 'edit-venue', organizationId: 'org-a', venueId: 'asa-arena', requestedBy: 'u1', payload: {}, evidence: [], status: 'draft', createdAt: at, updatedAt: at }
  it('илгээх → хянах → нэмэлт асуух → дахин илгээх → батлах, алхам бүр audit-тай', async () => {
    const store = memoryStore([draft])
    let request = draft
    for (const [action, actor, note] of [['submit', author], ['start-review', admin], ['ask-info', admin, 'Гэрээ хавсаргана уу'], ['submit', author], ['start-review', admin], ['approve', admin]] as const) {
      const step = transition(request, action, actor, at, note)
      await store.commit(step.request, step.audit)
      request = step.request
      expect(changeRequest.safeParse(request).error).toBeUndefined()
    }
    expect((await store.get('r1'))?.status).toBe('approved')
    expect((await store.history('r1')).map((a) => a.after.status)).toEqual(['submitted', 'in-review', 'needs-info', 'submitted', 'in-review', 'approved'])
    expect(await store.list('draft')).toEqual([])
  })
  it('алхам алгасах, өөр хүний өмнөөс илгээх, эрхгүй батлахыг хориглоно', () => {
    const review = { ...draft, status: 'in-review' } as const
    expect(() => transition(draft, 'approve', admin, at)).toThrow(WorkflowError)
    expect(() => transition(review, 'approve', author, at)).toThrow('Зөвхөн админ')
    expect(() => transition(draft, 'submit', { ...author, id: 'u2' }, at)).toThrow('Зөвхөн илгээсэн')
    expect(() => transition({ ...review, requestedBy: 'boss' }, 'approve', admin, at)).toThrow('Өөрийн хүсэлтийг')
    expect(() => transition(review, 'reject', admin, at)).toThrow('Шалтгаан')
  })
  it('нотолгоогүй бол баталгаажуулах хүсэлт илгээгдэхгүй', () => {
    expect(() => transition({ ...draft, kind: 'verify' }, 'submit', author, at)).toThrow('нотолгоо')
    expect(transition({ ...draft, kind: 'verify', evidence: ['https://example.mn/plan.pdf'] }, 'submit', author, at).request.status).toBe('submitted')
  })
  it('өөр байгууллагын өмнөөс хүсэлт үүсгэхгүй', () => {
    expect(canCreate(author, 'add-hall', 'org-a')).toBe(true)
    expect(canCreate(author, 'add-hall', 'org-b')).toBe(false)
    expect(canCreate({ ...author, role: 'organizer' }, 'add-event', 'org-a')).toBe(true)
    expect(canCreate({ ...author, role: 'organizer' }, 'edit-venue', 'org-a')).toBe(false)
    expect(canCreate({ id: 'x', role: 'user', organizationIds: [] }, 'claim-venue')).toBe(true)
  })
})

describe('360 зураг, GLB', () => {
  it('бүртгэл schema-д нийцэж, файл бүрийн хэмжээ, хэш, төрөл таарна', () => {
    expect(mediaManifest.safeParse(manifest).error).toBeUndefined()
    for (const m of [...manifest.panoramas, ...manifest.models]) {
      const bytes = readFileSync(`public${m.file}`)
      expect(bytes.length, m.file).toBe(m.sizeBytes)
      expect(createHash('sha256').update(bytes).digest('hex'), m.file).toBe(m.sha256)
      expect(m.status).toBe('DEMO')
      if (m.file.endsWith('.glb')) checkGlb(new Uint8Array(bytes).buffer)
      else expect(bytes.toString('latin1', 8, 12)).toBe('WEBP')
    }
  })
  it('камерын цэг нь engine-ийн суудлын нүдний байрлалтай давхцана', () => {
    const { byCode } = getVenueModel('theatre')
    for (const a of manifest.models[0].anchors) {
      const { eye } = byCode.get(a.seatCode)!
      expect(Math.hypot(eye.x - a.position.x, eye.y - a.position.y, eye.z - a.position.z)).toBeLessThan(0.001)
    }
  })
  it('шилжих цэг бүр бодит зураг руу заана', () => {
    const ids = manifest.panoramas.map((p) => p.id)
    for (const h of manifest.panoramas.flatMap((p) => p.hotspots)) if ('targetId' in h) expect(ids).toContain(h.targetId)
  })
  it('DEMO биш файл нотолгоо, зөвшөөрөлгүй бол хүчингүй', () => {
    const [p] = manifest.panoramas
    const bad = { ...manifest, panoramas: [{ ...p, status: 'VERIFIED' }] }
    expect(mediaManifest.safeParse(bad).success).toBe(false)
    const evidence = { sourceUrl: 'https://example.mn/plan', checkedAt: '2026-12-13', verifiedBy: 'admin-1' }
    expect(mediaManifest.safeParse({ ...manifest, panoramas: [{ ...p, status: 'VERIFIED', evidence }] }).success).toBe(false)
    expect(mediaManifest.safeParse({ ...manifest, panoramas: [{ ...p, status: 'VERIFIED', evidence, consentRef: 'consent-1' }] }).success).toBe(true)
  })
  it('эвдэрсэн файлыг үзүүлэхгүй', () => {
    expect(() => checkGlb(new ArrayBuffer(4))).toThrow(MediaError)
    const cut = new Uint8Array(readFileSync(`public${manifest.models[0].file}`)).slice(0, 5000)
    expect(() => checkGlb(cut.buffer)).toThrow('дутуу')
    expect(() => checkPanorama({ width: 1000, height: 1000 })).toThrow('2:1')
  })
})
